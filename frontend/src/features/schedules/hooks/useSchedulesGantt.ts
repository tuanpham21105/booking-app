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
export const MAX_DATE_WINDOWS = 3;
export const MAX_SERVICE_PAGES = 3;

interface DateWindow {
  key: string;
  fromDate: string;
  toDate: string;
}

interface CellFetchTarget {
  page: number;
  services: ServiceItem[];
  win: DateWindow;
}

function getCellKey(servicePage: number, windowKey: string): string {
  return `${servicePage}:${windowKey}`;
}

function parseCellKey(cellKey: string): {
  servicePage: number;
  windowKey: string;
} {
  const sepIndex = cellKey.indexOf(':');
  return {
    servicePage: Number(cellKey.slice(0, sepIndex)),
    windowKey: cellKey.slice(sepIndex + 1),
  };
}

function createInitialWindow(): DateWindow {
  const fromDate = toDateKey(new Date());
  const toDate = addDaysToKey(fromDate, GANTT_WINDOW_DAYS - 1);
  return {
    key: `${fromDate}_${toDate}`,
    fromDate,
    toDate,
  };
}

function buildAdjacentWindow(
  windows: DateWindow[],
  direction: 'older' | 'newer',
): DateWindow | null {
  if (windows.length === 0) return null;

  const fromDate =
    direction === 'older'
      ? addDaysToKey(windows[0].fromDate, -GANTT_WINDOW_DAYS)
      : addDaysToKey(windows[windows.length - 1].toDate, 1);
  const toDate =
    direction === 'older'
      ? addDaysToKey(windows[0].fromDate, -1)
      : addDaysToKey(windows[windows.length - 1].toDate, GANTT_WINDOW_DAYS);

  return { key: `${fromDate}_${toDate}`, fromDate, toDate };
}

function evictFurthestServicePage(
  prevPages: Map<number, ServiceItem[]>,
  keepPage: number,
  services: ServiceItem[],
  centerPage: number,
): Map<number, ServiceItem[]> {
  const nextPages = new Map(prevPages);
  nextPages.set(keepPage, services);

  while (nextPages.size > MAX_SERVICE_PAGES) {
    let furthestPage = -1;
    let maxDistance = -1;
    for (const p of nextPages.keys()) {
      if (p === keepPage) continue;
      const dist = Math.abs(p - centerPage);
      if (dist > maxDistance) {
        maxDistance = dist;
        furthestPage = p;
      }
    }
    if (furthestPage === -1) break;
    nextPages.delete(furthestPage);
  }

  return nextPages;
}

async function fetchTimelineForServices(
  services: ServiceItem[],
  fromDate: string,
  toDate: string,
): Promise<ScheduleItem[]> {
  if (services.length === 0) return [];
  const res = await schedulesApi.getSchedulesTimeline({
    serviceIds: services.map((s) => s.id),
    fromDate,
    toDate,
  });
  return res.data;
}

function pruneTimelineCells(
  prevCells: Map<string, ScheduleItem[]>,
  validServicePages: Set<number>,
  validWindowKeys: Set<string>,
): Map<string, ScheduleItem[]> {
  const nextCells = new Map<string, ScheduleItem[]>();
  for (const [cellKey, items] of prevCells.entries()) {
    const { servicePage, windowKey } = parseCellKey(cellKey);
    if (validServicePages.has(servicePage) && validWindowKeys.has(windowKey)) {
      nextCells.set(cellKey, items);
    }
  }
  return nextCells;
}

export function useSchedulesGantt() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialServiceIdParam = Number(searchParams.get('serviceId'));
  const initialServiceId =
    !Number.isNaN(initialServiceIdParam) && initialServiceIdParam > 0
      ? initialServiceIdParam
      : undefined;

  const [filterServiceId, setFilterServiceIdState] = useState<
    number | undefined
  >(initialServiceId);

  const [totalServices, setTotalServices] = useState(0);
  const [totalServicePages, setTotalServicePages] = useState(1);
  const [servicePagesMap, setServicePagesMap] = useState<
    Map<number, ServiceItem[]>
  >(() => new Map());
  const [dateWindows, setDateWindows] = useState<DateWindow[]>(() => [
    createInitialWindow(),
  ]);
  const [timelineCellsMap, setTimelineCellsMap] = useState<
    Map<string, ScheduleItem[]>
  >(() => new Map());

  const servicePagesRef = useRef(servicePagesMap);
  const dateWindowsRef = useRef(dateWindows);
  const timelineCellsRef = useRef(timelineCellsMap);

  const inFlightServicePagesRef = useRef<Set<number>>(new Set());
  const inFlightWindowsRef = useRef<Set<string>>(new Set());
  const inFlightCellsRef = useRef<Set<string>>(new Set());
  const epochRef = useRef(0);

  const [reloadKey, setReloadKey] = useState(0);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMoreHorizontal, setIsLoadingMoreHorizontal] = useState(false);
  const [isLoadingMoreVertical, setIsLoadingMoreVertical] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const commitServicePages = useCallback(
    (nextPages: Map<number, ServiceItem[]>) => {
      servicePagesRef.current = nextPages;
      setServicePagesMap(nextPages);
    },
    [],
  );

  const commitDateWindows = useCallback((nextWindows: DateWindow[]) => {
    dateWindowsRef.current = nextWindows;
    setDateWindows(nextWindows);
  }, []);

  const commitTimelineCells = useCallback(
    (
      updater:
        | Map<string, ScheduleItem[]>
        | ((prev: Map<string, ScheduleItem[]>) => Map<string, ScheduleItem[]>),
      pages: Map<number, ServiceItem[]> = servicePagesRef.current,
      windows: DateWindow[] = dateWindowsRef.current,
    ) => {
      const base =
        typeof updater === 'function' ? updater(timelineCellsRef.current) : updater;
      const pruned = pruneTimelineCells(
        base,
        new Set(pages.keys()),
        new Set(windows.map((w) => w.key)),
      );
      timelineCellsRef.current = pruned;
      setTimelineCellsMap(pruned);
      return pruned;
    },
    [],
  );

  const fetchAndCommitCells = useCallback(
    async (
      targets: CellFetchTarget[],
      requestEpoch: number,
      options: { skipExisting?: boolean; onBeforeCommit?: () => void } = {},
    ): Promise<boolean> => {
      const { skipExisting = true, onBeforeCommit } = options;
      const validTargets = targets.filter(({ page, services, win }) => {
        if (services.length === 0) return false;
        const cellKey = getCellKey(page, win.key);
        if (inFlightCellsRef.current.has(cellKey)) return false;
        if (skipExisting && timelineCellsRef.current.has(cellKey)) return false;
        return true;
      });

      if (validTargets.length === 0) {
        if (epochRef.current !== requestEpoch) return false;
        onBeforeCommit?.();
        commitTimelineCells((prev) => prev);
        return true;
      }

      for (const { page, win } of validTargets) {
        inFlightCellsRef.current.add(getCellKey(page, win.key));
      }

      try {
        const entries = await Promise.all(
          validTargets.map(async ({ page, services, win }) => {
            const items = await fetchTimelineForServices(
              services,
              win.fromDate,
              win.toDate,
            );
            return [getCellKey(page, win.key), items] as const;
          }),
        );

        if (epochRef.current !== requestEpoch) return false;

        onBeforeCommit?.();
        commitTimelineCells((prev) => {
          const next = new Map(prev);
          for (const [cellKey, items] of entries) {
            next.set(cellKey, items);
          }
          return next;
        });
        return true;
      } finally {
        for (const { page, win } of validTargets) {
          inFlightCellsRef.current.delete(getCellKey(page, win.key));
        }
      }
    },
    [commitTimelineCells],
  );

  // Khởi tạo dữ liệu ban đầu (trang service 1 + cửa sổ 10 ngày đầu tiên)
  useEffect(() => {
    let active = true;
    const requestEpoch = epochRef.current + 1;
    epochRef.current = requestEpoch;

    inFlightServicePagesRef.current.clear();
    inFlightWindowsRef.current.clear();
    inFlightCellsRef.current.clear();

    const initialWin = createInitialWindow();

    const loadInitial = async () => {
      if (filterServiceId !== undefined) {
        const [detail, timelineRes] = await Promise.all([
          servicesApi.getServiceDetail(filterServiceId),
          schedulesApi.getSchedulesTimeline({
            serviceIds: [filterServiceId],
            fromDate: initialWin.fromDate,
            toDate: initialWin.toDate,
          }),
        ]);

        const singleService: ServiceItem = {
          id: detail.id,
          providerId: detail.providerId,
          providerName: detail.provider?.name,
          name: detail.name,
          description: detail.description,
          price: detail.price,
          createdAt: detail.createdAt,
        };

        return {
          items: [singleService],
          total: 1,
          totalPages: 1,
          schedules: timelineRes.data,
        };
      }

      const serviceRes = await servicesApi.getServices({
        page: 1,
        limit: GANTT_SERVICE_PAGE_SIZE,
      });
      const schedules = await fetchTimelineForServices(
        serviceRes.data,
        initialWin.fromDate,
        initialWin.toDate,
      );

      return {
        items: serviceRes.data,
        total: serviceRes.meta.total,
        totalPages: Math.max(1, serviceRes.meta.totalPages),
        schedules,
      };
    };

    loadInitial()
      .then((result) => {
        if (!active || epochRef.current !== requestEpoch) return;

        const nextPages = new Map<number, ServiceItem[]>([[1, result.items]]);
        const nextWindows = [initialWin];
        const nextCells = new Map<string, ScheduleItem[]>([
          [getCellKey(1, initialWin.key), result.schedules],
        ]);

        setTotalServices(result.total);
        setTotalServicePages(result.totalPages);
        commitServicePages(nextPages);
        commitDateWindows(nextWindows);
        commitTimelineCells(nextCells, nextPages, nextWindows);
        setError(null);
      })
      .catch((err) => {
        if (!active || epochRef.current !== requestEpoch) return;
        setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active || epochRef.current !== requestEpoch) return;
        setIsInitialLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    commitDateWindows,
    commitServicePages,
    commitTimelineCells,
    filterServiceId,
    reloadKey,
  ]);

  const loadServicePage = useCallback(
    async (page: number, centerPage: number) => {
      if (filterServiceId !== undefined) return;
      if (inFlightServicePagesRef.current.has(page)) return;

      const requestEpoch = epochRef.current;
      inFlightServicePagesRef.current.add(page);
      setIsLoadingMoreVertical(true);

      try {
        const res = await servicesApi.getServices({
          page,
          limit: GANTT_SERVICE_PAGE_SIZE,
        });
        if (epochRef.current !== requestEpoch) return;

        setTotalServices(res.meta.total);
        setTotalServicePages(Math.max(1, res.meta.totalPages));

        const nextPages = evictFurthestServicePage(
          servicePagesRef.current,
          page,
          res.data,
          centerPage,
        );
        commitServicePages(nextPages);
        commitTimelineCells((prev) => prev, nextPages);

        const targets = dateWindowsRef.current.map((win) => ({
          page,
          services: res.data,
          win,
        }));
        await fetchAndCommitCells(targets, requestEpoch);
      } catch (err) {
        if (epochRef.current === requestEpoch) {
          setError(extractErrorMessage(err));
        }
      } finally {
        inFlightServicePagesRef.current.delete(page);
        if (epochRef.current === requestEpoch) {
          setIsLoadingMoreVertical(false);
        }
      }
    },
    [
      commitServicePages,
      commitTimelineCells,
      fetchAndCommitCells,
      filterServiceId,
    ],
  );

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
        if (
          !servicePagesRef.current.has(p) &&
          !inFlightServicePagesRef.current.has(p)
        ) {
          void loadServicePage(p, centerPage);
        }
      }
    },
    [filterServiceId, loadServicePage, totalServicePages, totalServices],
  );

  const shiftWindow = useCallback(
    async (
      direction: 'older' | 'newer',
    ): Promise<{ shifted: boolean; evicted: boolean }> => {
      const currentWindows = dateWindowsRef.current;
      const nextWin = buildAdjacentWindow(currentWindows, direction);
      if (
        !nextWin ||
        inFlightWindowsRef.current.has(nextWin.key) ||
        currentWindows.some((w) => w.key === nextWin.key)
      ) {
        return { shifted: false, evicted: false };
      }

      const requestEpoch = epochRef.current;
      inFlightWindowsRef.current.add(nextWin.key);
      setIsLoadingMoreHorizontal(true);

      let evicted = false;
      try {
        const targets: CellFetchTarget[] = Array.from(
          servicePagesRef.current.entries(),
        ).map(([page, services]) => ({ page, services, win: nextWin }));

        const committed = await fetchAndCommitCells(targets, requestEpoch, {
          skipExisting: false,
          onBeforeCommit: () => {
            const updated =
              direction === 'older'
                ? [nextWin, ...dateWindowsRef.current]
                : [...dateWindowsRef.current, nextWin];
            if (updated.length > MAX_DATE_WINDOWS) {
              evicted = true;
              if (direction === 'older') {
                updated.pop();
              } else {
                updated.shift();
              }
            }
            commitDateWindows(updated);
          },
        });

        if (!committed) return { shifted: false, evicted: false };

        // Bù nếu có trang dịch vụ mới được nạp song song trong lúc tải ngang
        const missingTargets: CellFetchTarget[] = Array.from(
          servicePagesRef.current.entries(),
        ).map(([page, services]) => ({ page, services, win: nextWin }));
        void fetchAndCommitCells(missingTargets, requestEpoch);

        return { shifted: true, evicted };
      } catch (err) {
        if (epochRef.current === requestEpoch) {
          setError(extractErrorMessage(err));
        }
        return { shifted: false, evicted: false };
      } finally {
        inFlightWindowsRef.current.delete(nextWin.key);
        if (epochRef.current === requestEpoch) {
          setIsLoadingMoreHorizontal(false);
        }
      }
    },
    [commitDateWindows, fetchAndCommitCells],
  );

  const loadOlderWindow = useCallback(async () => {
    const { shifted } = await shiftWindow('older');
    return { prependedDays: shifted ? GANTT_WINDOW_DAYS : 0 };
  }, [shiftWindow]);

  const loadNewerWindow = useCallback(async () => {
    const { shifted, evicted } = await shiftWindow('newer');
    return { evictedLeftDays: shifted && evicted ? GANTT_WINDOW_DAYS : 0 };
  }, [shiftWindow]);

  const refreshCurrentView = useCallback(async () => {
    const requestEpoch = epochRef.current;
    const targets: CellFetchTarget[] = [];
    for (const [page, services] of servicePagesRef.current.entries()) {
      for (const win of dateWindowsRef.current) {
        targets.push({ page, services, win });
      }
    }
    if (targets.length === 0) return;

    try {
      await fetchAndCommitCells(targets, requestEpoch, { skipExisting: false });
    } catch (err) {
      if (epochRef.current === requestEpoch) {
        setError(extractErrorMessage(err));
      }
    }
  }, [fetchAndCommitCells]);

  const resetToToday = useCallback(() => {
    setIsInitialLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  const setFilterServiceId = useCallback(
    (nextServiceId?: number) => {
      setIsInitialLoading(true);
      setFilterServiceIdState(nextServiceId);
      setSearchParams(
        nextServiceId !== undefined ? { serviceId: String(nextServiceId) } : {},
      );
    },
    [setSearchParams],
  );

  const dates = useMemo(() => {
    if (dateWindows.length === 0) return [];
    return generateDateRange(
      dateWindows[0].fromDate,
      dateWindows[dateWindows.length - 1].toDate,
    );
  }, [dateWindows]);

  const { schedulesByServiceId, cachedScheduleCount } = useMemo(() => {
    const deduped = new Map<number, ScheduleItem>();
    for (const items of timelineCellsMap.values()) {
      for (const schedule of items) {
        deduped.set(schedule.id, schedule);
      }
    }

    const grouped = new Map<number, ScheduleItem[]>();
    for (const schedule of deduped.values()) {
      const list = grouped.get(schedule.serviceId);
      if (list) {
        list.push(schedule);
      } else {
        grouped.set(schedule.serviceId, [schedule]);
      }
    }

    return {
      schedulesByServiceId: grouped,
      cachedScheduleCount: deduped.size,
    };
  }, [timelineCellsMap]);

  return {
    dates,
    dateWindows,
    totalServices,
    servicePagesMap,
    schedulesByServiceId,
    cachedScheduleCount,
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
