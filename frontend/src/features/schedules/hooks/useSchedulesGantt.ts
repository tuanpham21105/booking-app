import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { servicesApi } from '@/features/services/api/services.api';
import type { ServiceItem } from '@/features/services/types/services.types';
import { schedulesApi } from '@/features/schedules/api/schedules.api';
import type { ScheduleItem } from '@/features/schedules/types/schedules.types';
import {
  addDaysToKey,
  generateDateRange,
  toDateKey,
} from '@/features/schedules/utils/schedule-date.utils';
import { extractErrorMessage } from '@/lib/axios';

export const GANTT_WINDOW_DAYS = 10;
export const GANTT_SERVICE_PAGE_SIZE = 10;
export const GANTT_SCHEDULE_PAGE_LIMIT = 100;
export const MAX_DATE_WINDOWS = 3;
export const MAX_SERVICE_PAGES = 3;
export const MAX_CLIENT_SCHEDULES = 300;

interface DateWindow {
  key: string;
  fromDate: string;
  toDate: string;
  scheduleIds: number[];
}

function createInitialWindow(): DateWindow {
  const fromDate = toDateKey(new Date());
  const toDate = addDaysToKey(fromDate, GANTT_WINDOW_DAYS - 1);
  return {
    key: `${fromDate}_${toDate}`,
    fromDate,
    toDate,
    scheduleIds: [],
  };
}

async function fetchSchedulesForWindow(
  fromDate: string,
  toDate: string,
  serviceId?: number,
): Promise<ScheduleItem[]> {
  const firstPage = await schedulesApi.getSchedules({
    page: 1,
    limit: GANTT_SCHEDULE_PAGE_LIMIT,
    fromDate,
    toDate,
    serviceId,
  });

  const collected = [...firstPage.data];
  const totalPages = Math.min(firstPage.meta.totalPages || 1, 3);

  for (let p = 2; p <= totalPages; p += 1) {
    if (collected.length >= MAX_CLIENT_SCHEDULES) break;
    const nextPage = await schedulesApi.getSchedules({
      page: p,
      limit: GANTT_SCHEDULE_PAGE_LIMIT,
      fromDate,
      toDate,
      serviceId,
    });
    collected.push(...nextPage.data);
  }

  return collected;
}

function pruneSchedulesMap(
  windows: DateWindow[],
  prevMap: Map<number, ScheduleItem>,
  incoming: ScheduleItem[],
): Map<number, ScheduleItem> {
  const activeIds = new Set<number>();
  for (const w of windows) {
    for (const id of w.scheduleIds) {
      activeIds.add(id);
    }
  }

  const nextMap = new Map<number, ScheduleItem>();
  for (const [id, item] of prevMap.entries()) {
    if (activeIds.has(id)) {
      nextMap.set(id, item);
    }
  }
  for (const item of incoming) {
    if (activeIds.has(item.id)) {
      nextMap.set(item.id, item);
    }
  }

  if (nextMap.size > MAX_CLIENT_SCHEDULES) {
    const excess = nextMap.size - MAX_CLIENT_SCHEDULES;
    let removed = 0;
    for (const id of nextMap.keys()) {
      if (removed >= excess) break;
      nextMap.delete(id);
      removed += 1;
    }
  }

  return nextMap;
}

export function useSchedulesGantt() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialServiceIdParam = Number(searchParams.get('serviceId'));
  const initialServiceId =
    !Number.isNaN(initialServiceIdParam) && initialServiceIdParam > 0
      ? initialServiceIdParam
      : undefined;

  const [filterServiceId, setFilterServiceIdState] = useState<number | undefined>(
    initialServiceId,
  );

  // Danh sách dịch vụ cho dropdown lọc & tạo lịch
  const [serviceOptions, setServiceOptions] = useState<ServiceItem[]>([]);

  // Trục dọc: phân trang 10 service/trang, lưu tối đa MAX_SERVICE_PAGES trang
  const [totalServices, setTotalServices] = useState(0);
  const [totalServicePages, setTotalServicePages] = useState(1);
  const [servicePagesMap, setServicePagesMap] = useState<
    Map<number, ServiceItem[]>
  >(() => new Map());
  const inFlightServicePagesRef = useRef<Set<number>>(new Set());

  // Trục ngang: cửa sổ 10 ngày/chunk, lưu tối đa MAX_DATE_WINDOWS cửa sổ
  const [dateWindows, setDateWindows] = useState<DateWindow[]>(() => [
    createInitialWindow(),
  ]);
  const [schedulesMap, setSchedulesMap] = useState<Map<number, ScheduleItem>>(
    () => new Map(),
  );
  const inFlightWindowsRef = useRef<Set<string>>(new Set());
  const dateWindowsRef = useRef<DateWindow[]>(dateWindows);
  useEffect(() => {
    dateWindowsRef.current = dateWindows;
  }, [dateWindows]);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMoreHorizontal, setIsLoadingMoreHorizontal] = useState(false);
  const [isLoadingMoreVertical, setIsLoadingMoreVertical] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tải danh sách dịch vụ gọn cho dropdown bộ lọc & form tạo lịch
  useEffect(() => {
    let active = true;
    servicesApi
      .getServices({ page: 1, limit: 100 })
      .then((res) => {
        if (active) setServiceOptions(res.data);
      })
      .catch(() => {
        // Không chặn trang lịch nếu dropdown lỗi nhẹ
      });
    return () => {
      active = false;
    };
  }, []);

  const loadServicePage = useCallback(
    async (page: number, centerPage: number) => {
      if (filterServiceId !== undefined) return;
      if (inFlightServicePagesRef.current.has(page)) return;

      inFlightServicePagesRef.current.add(page);
      setIsLoadingMoreVertical(true);

      try {
        const res = await servicesApi.getServices({
          page,
          limit: GANTT_SERVICE_PAGE_SIZE,
        });
        setTotalServices(res.meta.total);
        setTotalServicePages(Math.max(1, res.meta.totalPages));

        setServicePagesMap((prev) => {
          const next = new Map(prev);
          next.set(page, res.data);

          while (next.size > MAX_SERVICE_PAGES) {
            let furthestPage = -1;
            let maxDistance = -1;
            for (const p of next.keys()) {
              if (p === page) continue;
              const dist = Math.abs(p - centerPage);
              if (dist > maxDistance) {
                maxDistance = dist;
                furthestPage = p;
              }
            }
            if (furthestPage !== -1) {
              next.delete(furthestPage);
            } else {
              break;
            }
          }
          return next;
        });
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        inFlightServicePagesRef.current.delete(page);
        setIsLoadingMoreVertical(false);
      }
    },
    [filterServiceId],
  );

  // Khởi tạo dữ liệu ban đầu (trang service 1 + cửa sổ 10 ngày đầu tiên)
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const initialWin = createInitialWindow();

    Promise.all([
      filterServiceId !== undefined
        ? servicesApi.getServiceDetail(filterServiceId).then((detail) => ({
            items: [
              {
                id: detail.id,
                providerId: detail.providerId,
                providerName: detail.provider?.name,
                name: detail.name,
                description: detail.description,
                price: detail.price,
                createdAt: detail.createdAt,
              } satisfies ServiceItem,
            ],
            total: 1,
            totalPages: 1,
          }))
        : servicesApi
            .getServices({ page: 1, limit: GANTT_SERVICE_PAGE_SIZE })
            .then((res) => ({
              items: res.data,
              total: res.meta.total,
              totalPages: Math.max(1, res.meta.totalPages),
            })),
      fetchSchedulesForWindow(
        initialWin.fromDate,
        initialWin.toDate,
        filterServiceId,
      ),
    ])
      .then(([serviceResult, schedules]) => {
        if (!active) return;
        setTotalServices(serviceResult.total);
        setTotalServicePages(serviceResult.totalPages);
        setServicePagesMap(new Map([[1, serviceResult.items]]));

        const filledWin: DateWindow = {
          ...initialWin,
          scheduleIds: schedules.map((s) => s.id),
        };
        const nextWindows = [filledWin];
        setDateWindows(nextWindows);
        setSchedulesMap(pruneSchedulesMap(nextWindows, new Map(), schedules));
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setIsInitialLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filterServiceId, reloadKey]);

  const resetToToday = useCallback(() => {
    setIsInitialLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  // Tính các trang service cần tải dựa trên vị trí cuộn dọc
  const ensureServicePagesForRange = useCallback(
    (startRow: number, endRow: number) => {
      if (filterServiceId !== undefined || totalServices === 0) return;

      const startPage = Math.max(
        1,
        Math.floor(startRow / GANTT_SERVICE_PAGE_SIZE) + 1,
      );
      const endPage = Math.min(
        totalServicePages,
        Math.max(startPage, Math.floor(endRow / GANTT_SERVICE_PAGE_SIZE) + 1),
      );
      const centerPage = (startPage + endPage) / 2;

      for (let p = startPage; p <= endPage; p += 1) {
        if (!servicePagesMap.has(p) && !inFlightServicePagesRef.current.has(p)) {
          void loadServicePage(p, centerPage);
        }
      }
    },
    [
      filterServiceId,
      loadServicePage,
      servicePagesMap,
      totalServicePages,
      totalServices,
    ],
  );

  // Kéo ngang sang trái -> nạp thêm 10 ngày quá khứ
  const loadOlderWindow = useCallback(async (): Promise<{
    prependedDays: number;
  }> => {
    const currentWindows = dateWindowsRef.current;
    if (currentWindows.length === 0) return { prependedDays: 0 };

    const oldestFrom = currentWindows[0].fromDate;
    const toDate = addDaysToKey(oldestFrom, -1);
    const fromDate = addDaysToKey(oldestFrom, -GANTT_WINDOW_DAYS);
    const key = `${fromDate}_${toDate}`;

    if (
      inFlightWindowsRef.current.has(key) ||
      currentWindows.some((w) => w.key === key)
    ) {
      return { prependedDays: 0 };
    }

    inFlightWindowsRef.current.add(key);
    setIsLoadingMoreHorizontal(true);

    try {
      const schedules = await fetchSchedulesForWindow(
        fromDate,
        toDate,
        filterServiceId,
      );
      const newWin: DateWindow = {
        key,
        fromDate,
        toDate,
        scheduleIds: schedules.map((s) => s.id),
      };

      const nextWindows = [newWin, ...dateWindowsRef.current];
      if (nextWindows.length > MAX_DATE_WINDOWS) {
        nextWindows.pop();
      }

      setDateWindows(nextWindows);
      setSchedulesMap((prev) => pruneSchedulesMap(nextWindows, prev, schedules));
      return { prependedDays: GANTT_WINDOW_DAYS };
    } catch (err) {
      setError(extractErrorMessage(err));
      return { prependedDays: 0 };
    } finally {
      inFlightWindowsRef.current.delete(key);
      setIsLoadingMoreHorizontal(false);
    }
  }, [filterServiceId]);

  // Kéo ngang sang phải -> nạp thêm 10 ngày tương lai
  const loadNewerWindow = useCallback(async (): Promise<{
    evictedLeftDays: number;
  }> => {
    const currentWindows = dateWindowsRef.current;
    if (currentWindows.length === 0) return { evictedLeftDays: 0 };

    const newestTo = currentWindows[currentWindows.length - 1].toDate;
    const fromDate = addDaysToKey(newestTo, 1);
    const toDate = addDaysToKey(newestTo, GANTT_WINDOW_DAYS);
    const key = `${fromDate}_${toDate}`;

    if (
      inFlightWindowsRef.current.has(key) ||
      currentWindows.some((w) => w.key === key)
    ) {
      return { evictedLeftDays: 0 };
    }

    inFlightWindowsRef.current.add(key);
    setIsLoadingMoreHorizontal(true);

    try {
      const schedules = await fetchSchedulesForWindow(
        fromDate,
        toDate,
        filterServiceId,
      );
      const newWin: DateWindow = {
        key,
        fromDate,
        toDate,
        scheduleIds: schedules.map((s) => s.id),
      };

      let evictedLeftDays = 0;
      const nextWindows = [...dateWindowsRef.current, newWin];
      if (nextWindows.length > MAX_DATE_WINDOWS) {
        nextWindows.shift();
        evictedLeftDays = GANTT_WINDOW_DAYS;
      }

      setDateWindows(nextWindows);
      setSchedulesMap((prev) => pruneSchedulesMap(nextWindows, prev, schedules));
      return { evictedLeftDays };
    } catch (err) {
      setError(extractErrorMessage(err));
      return { evictedLeftDays: 0 };
    } finally {
      inFlightWindowsRef.current.delete(key);
      setIsLoadingMoreHorizontal(false);
    }
  }, [filterServiceId]);

  // Làm mới các cửa sổ ngày đang mở sau khi Tạo / Sửa / Xóa lịch
  const refreshCurrentView = useCallback(async () => {
    const windows = dateWindowsRef.current;
    if (windows.length === 0) return;

    try {
      const results = await Promise.all(
        windows.map((w) =>
          fetchSchedulesForWindow(w.fromDate, w.toDate, filterServiceId),
        ),
      );
      const updatedWindows = windows.map((w, idx) => ({
        ...w,
        scheduleIds: results[idx].map((s) => s.id),
      }));
      const allIncoming = results.flat();
      setDateWindows(updatedWindows);
      setSchedulesMap(pruneSchedulesMap(updatedWindows, new Map(), allIncoming));
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [filterServiceId]);

  const setFilterServiceId = useCallback(
    (nextServiceId?: number) => {
      setIsInitialLoading(true);
      setFilterServiceIdState(nextServiceId);
      if (nextServiceId !== undefined) {
        setSearchParams({ serviceId: String(nextServiceId) });
      } else {
        setSearchParams({});
      }
    },
    [setSearchParams],
  );

  // Danh sách ngày liên tục từ cửa sổ cũ nhất đến mới nhất
  const dates = useMemo(() => {
    if (dateWindows.length === 0) return [];
    const fromDate = dateWindows[0].fromDate;
    const toDate = dateWindows[dateWindows.length - 1].toDate;
    return generateDateRange(fromDate, toDate);
  }, [dateWindows]);

  // Gom lịch theo serviceId để render nhanh từng dòng
  const schedulesByServiceId = useMemo(() => {
    const grouped = new Map<number, ScheduleItem[]>();
    for (const schedule of schedulesMap.values()) {
      const list = grouped.get(schedule.serviceId);
      if (list) {
        list.push(schedule);
      } else {
        grouped.set(schedule.serviceId, [schedule]);
      }
    }
    return grouped;
  }, [schedulesMap]);

  return {
    dates,
    dateWindows,
    totalServices,
    servicePagesMap,
    schedulesByServiceId,
    cachedScheduleCount: schedulesMap.size,
    serviceOptions,
    filterServiceId,
    setFilterServiceId,
    isInitialLoading,
    isLoadingMoreHorizontal,
    isLoadingMoreVertical,
    error,
    ensureServicePagesForRange,
    loadOlderWindow,
    loadNewerWindow,
    refreshCurrentView,
    resetToToday,
  };
}
