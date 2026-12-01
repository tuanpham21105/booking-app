import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { UserRole } from '@/features/auth/types/auth.types';
import type { ServiceItem } from '@/features/services/types/services.types';
import { GANTT_SERVICE_PAGE_SIZE } from '@/features/schedules/hooks/useSchedulesGantt';
import type { ScheduleItem } from '@/features/schedules/types/schedules.types';
import {
  calcBarPosition,
  formatDayHeader,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { cn } from '@/lib/utils';

const SERVICE_COL_WIDTH = 220;
const DAY_WIDTH = 140;
const ROW_HEIGHT = 64;
const OVERSCAN_ROWS = 3;
const HORIZONTAL_THRESHOLD_PX = 80;

const BAR_COLORS = {
  gray: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300',
  blue: 'border-blue-500/40 bg-blue-500/15 text-blue-700 dark:text-blue-300',
  green:
    'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  yellow:
    'border-amber-500/50 bg-amber-400/20 text-amber-800 dark:text-amber-300',
  red: 'border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300',
} as const;

function getScheduleBarColorClass(
  schedule: ScheduleItem,
  userRole?: UserRole,
): string {
  if (userRole === 'ADMIN' || userRole === 'STAFF') {
    if (schedule.availableSlots <= 0) return BAR_COLORS.green;
    if (schedule.bookedSlots > 0) return BAR_COLORS.blue;
    return BAR_COLORS.gray;
  }

  if (userRole === 'CUSTOMER') {
    const bookings = schedule.bookings ?? [];
    if (
      bookings.length === 0 ||
      bookings.every((b) => b.status === 'CANCELLED')
    ) {
      return BAR_COLORS.gray;
    }
    if (bookings.some((b) => b.status === 'PENDING')) {
      return BAR_COLORS.yellow;
    }
    if (bookings.some((b) => b.status === 'REJECTED')) {
      return BAR_COLORS.red;
    }
    return BAR_COLORS.green;
  }

  // Guest
  return schedule.availableSlots > 0 ? BAR_COLORS.blue : BAR_COLORS.gray;
}

function getLegendItems(
  userRole?: UserRole,
): Array<{ label: string; dotClass: string }> {
  if (userRole === 'ADMIN' || userRole === 'STAFF') {
    return [
      { label: 'Còn nguyên chỗ', dotClass: 'bg-slate-400' },
      { label: 'Đã có người đặt', dotClass: 'bg-blue-500' },
      { label: 'Hết chỗ', dotClass: 'bg-emerald-500' },
    ];
  }
  if (userRole === 'CUSTOMER') {
    return [
      { label: 'Chưa đặt / Đã hủy', dotClass: 'bg-slate-400' },
      { label: 'Đang chờ duyệt (Pending)', dotClass: 'bg-amber-400' },
      { label: 'Bị từ chối (Rejected)', dotClass: 'bg-red-500' },
      { label: 'Đã xác nhận (Confirmed)', dotClass: 'bg-emerald-500' },
    ];
  }
  return [
    { label: 'Còn chỗ', dotClass: 'bg-blue-500' },
    { label: 'Hết chỗ', dotClass: 'bg-slate-400' },
  ];
}

interface ScheduleGanttChartProps {
  userRole?: UserRole;
  dates: string[];
  totalServices: number;
  servicePagesMap: Map<number, ServiceItem[]>;
  schedulesByServiceId: Map<number, ScheduleItem[]>;
  isInitialLoading: boolean;
  isLoadingMoreHorizontal: boolean;
  isLoadingMoreVertical: boolean;
  onEnsureServicePages: (startRow: number, endRow: number) => void;
  onLoadOlderDays: () => Promise<{ prependedDays: number }>;
  onLoadNewerDays: () => Promise<{ evictedLeftDays: number }>;
  onSelectSchedule: (schedule: ScheduleItem) => void;
}

export function ScheduleGanttChart({
  userRole,
  dates,
  totalServices,
  servicePagesMap,
  schedulesByServiceId,
  isInitialLoading,
  isLoadingMoreHorizontal,
  isLoadingMoreVertical,
  onEnsureServicePages,
  onLoadOlderDays,
  onLoadNewerDays,
  onSelectSchedule,
}: ScheduleGanttChartProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastScrollLeftRef = useRef(0);
  const adjustingScrollRef = useRef(false);

  const [viewportHeight, setViewportHeight] = useState(480);
  const [scrollTop, setScrollTop] = useState(0);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateSize = () => {
      setViewportHeight(el.clientHeight || 480);
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || adjustingScrollRef.current) return;

    // 1. Tính vùng dòng hiển thị theo trục dọc
    const currentScrollTop = el.scrollTop;
    setScrollTop(currentScrollTop);

    const startRow = Math.max(0, Math.floor(currentScrollTop / ROW_HEIGHT));
    const endRow = Math.min(
      Math.max(0, totalServices - 1),
      Math.ceil((currentScrollTop + el.clientHeight) / ROW_HEIGHT),
    );
    if (totalServices > 0) {
      onEnsureServicePages(startRow, endRow);
    }

    // 2. Phát hiện cuộn ngang chạm ngưỡng trái / phải
    const currentScrollLeft = el.scrollLeft;
    const prevScrollLeft = lastScrollLeftRef.current;
    lastScrollLeftRef.current = currentScrollLeft;

    if (isLoadingMoreHorizontal) return;

    if (
      currentScrollLeft < prevScrollLeft &&
      currentScrollLeft <= HORIZONTAL_THRESHOLD_PX
    ) {
      void onLoadOlderDays().then(({ prependedDays }) => {
        if (prependedDays > 0 && scrollRef.current) {
          adjustingScrollRef.current = true;
          const addedWidth = prependedDays * DAY_WIDTH;
          scrollRef.current.scrollLeft += addedWidth;
          lastScrollLeftRef.current = scrollRef.current.scrollLeft;
          requestAnimationFrame(() => {
            adjustingScrollRef.current = false;
          });
        }
      });
    } else if (
      currentScrollLeft > prevScrollLeft &&
      currentScrollLeft + el.clientWidth >=
        el.scrollWidth - HORIZONTAL_THRESHOLD_PX
    ) {
      void onLoadNewerDays().then(({ evictedLeftDays }) => {
        if (evictedLeftDays > 0 && scrollRef.current) {
          adjustingScrollRef.current = true;
          const removedWidth = evictedLeftDays * DAY_WIDTH;
          scrollRef.current.scrollLeft = Math.max(
            0,
            scrollRef.current.scrollLeft - removedWidth,
          );
          lastScrollLeftRef.current = scrollRef.current.scrollLeft;
          requestAnimationFrame(() => {
            adjustingScrollRef.current = false;
          });
        }
      });
    }
  }, [
    isLoadingMoreHorizontal,
    onEnsureServicePages,
    onLoadNewerDays,
    onLoadOlderDays,
    totalServices,
  ]);

  if (isInitialLoading) {
    return (
      <div className="space-y-3 rounded-lg border bg-card p-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (totalServices === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed bg-card text-sm text-muted-foreground">
        Chưa có dịch vụ nào để hiển thị lịch hẹn.
      </div>
    );
  }

  const timelineWidth = dates.length * DAY_WIDTH;
  const totalWidth = SERVICE_COL_WIDTH + timelineWidth;
  const totalBodyHeight = totalServices * ROW_HEIGHT;

  const visibleStart = Math.max(
    0,
    Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN_ROWS,
  );
  const visibleEnd = Math.min(
    totalServices - 1,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN_ROWS,
  );

  const visibleRowIndices: number[] = [];
  for (let i = visibleStart; i <= visibleEnd; i += 1) {
    visibleRowIndices.push(i);
  }

  const windowStartKey = dates[0] ?? '';
  const legendItems = getLegendItems(userRole);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-muted-foreground">
        {legendItems.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-full', item.dotClass)} />
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      <div className="relative overflow-hidden rounded-lg border bg-card">
      {(isLoadingMoreHorizontal || isLoadingMoreVertical) && (
        <div className="pointer-events-none absolute top-2 right-3 z-30 inline-flex items-center gap-1.5 rounded-full border bg-background/95 px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-sm">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span>Đang tải thêm...</span>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-[calc(100vh-250px)] min-h-[420px] w-full overflow-auto"
      >
        <div style={{ width: totalWidth }}>
          {/* Sticky Header */}
          <div className="sticky top-0 z-20 flex border-b bg-muted/95 backdrop-blur-sm">
            <div
              style={{ width: SERVICE_COL_WIDTH }}
              className="sticky left-0 z-30 flex shrink-0 items-center border-r bg-muted px-3 py-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              Dịch vụ ({totalServices})
            </div>

            <div className="flex">
              {dates.map((dateKey) => {
                const { weekday, dayMonth, isToday } = formatDayHeader(dateKey);
                return (
                  <div
                    key={dateKey}
                    style={{ width: DAY_WIDTH }}
                    className={cn(
                      'shrink-0 border-r px-2 py-2 text-center last:border-r-0',
                      isToday && 'bg-primary/10',
                    )}
                  >
                    <div
                      className={cn(
                        'text-[11px] font-medium text-muted-foreground',
                        isToday && 'font-bold text-primary',
                      )}
                    >
                      {weekday}
                    </div>
                    <div
                      className={cn(
                        'text-xs font-semibold',
                        isToday && 'text-primary',
                      )}
                    >
                      {dayMonth}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Virtualized Body */}
          <div className="relative" style={{ height: totalBodyHeight }}>
            {visibleRowIndices.map((rowIndex) => {
              const page = Math.floor(rowIndex / GANTT_SERVICE_PAGE_SIZE) + 1;
              const indexInPage = rowIndex % GANTT_SERVICE_PAGE_SIZE;
              const service = servicePagesMap.get(page)?.[indexInPage];
              const rowSchedules = service
                ? (schedulesByServiceId.get(service.id) ?? [])
                : [];

              return (
                <div
                  key={rowIndex}
                  style={{
                    top: rowIndex * ROW_HEIGHT,
                    height: ROW_HEIGHT,
                    width: totalWidth,
                  }}
                  className="absolute left-0 flex border-b transition-colors hover:bg-muted/20"
                >
                  {/* Sticky Service Column */}
                  <div
                    style={{ width: SERVICE_COL_WIDTH }}
                    className="sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r bg-card px-3"
                  >
                    {service ? (
                      <>
                        <span
                          className="truncate text-sm font-medium"
                          title={service.name}
                        >
                          {service.name}
                        </span>
                        {service.providerName && (
                          <span className="truncate text-xs text-muted-foreground">
                            {service.providerName}
                          </span>
                        )}
                      </>
                    ) : (
                      <Skeleton className="h-5 w-36" />
                    )}
                  </div>

                  {/* Timeline Grid & Bars */}
                  <div
                    className="relative flex"
                    style={{ width: timelineWidth }}
                  >
                    {dates.map((dateKey) => {
                      const { isToday } = formatDayHeader(dateKey);
                      return (
                        <div
                          key={dateKey}
                          style={{ width: DAY_WIDTH }}
                          className={cn(
                            'h-full shrink-0 border-r last:border-r-0',
                            isToday && 'bg-primary/[0.03]',
                          )}
                        />
                      );
                    })}

                    {service &&
                      rowSchedules.map((schedule) => {
                        const pos = calcBarPosition(
                          schedule,
                          windowStartKey,
                          dates.length,
                          DAY_WIDTH,
                        );
                        if (!pos) return null;

                        const isFull = schedule.availableSlots <= 0;
                        const colorClass = getScheduleBarColorClass(
                          schedule,
                          userRole,
                        );

                        return (
                          <button
                            key={schedule.id}
                            type="button"
                            onClick={() => onSelectSchedule(schedule)}
                            style={{
                              left: pos.left + 2,
                              width: Math.max(24, pos.width - 4),
                            }}
                            title={`${formatTimeShort(schedule.startTime)} (${schedule.duration}h) - Còn ${schedule.availableSlots}/${schedule.totalSlots} chỗ`}
                            className={cn(
                              'absolute top-2 bottom-2 flex flex-col justify-center overflow-hidden rounded-md border px-2 text-left text-xs shadow-xs transition hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-primary/50',
                              colorClass,
                              pos.clippedLeft && 'rounded-l-none border-l-2',
                              pos.clippedRight && 'rounded-r-none border-r-2',
                            )}
                          >
                            <div className="truncate font-semibold leading-tight">
                              {formatTimeShort(schedule.startTime)} ·{' '}
                              {schedule.duration}h
                            </div>
                            <div className="truncate text-[11px] opacity-85">
                              {isFull
                                ? 'Hết chỗ'
                                : `Còn ${schedule.availableSlots}/${schedule.totalSlots}`}
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
