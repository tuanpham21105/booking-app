import { useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import {
  AsyncCombobox,
  type AsyncComboboxOption,
} from '@/components/shared/AsyncCombobox';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { fetchServiceOptions } from '@/features/services/api/service-combobox';
import type { ServiceItem } from '@/features/services/types/services.types';
import { ScheduleDetailSidebar } from '@/features/schedules/components/ScheduleDetailSidebar';
import { ScheduleForm } from '@/features/schedules/components/ScheduleForm';
import { ScheduleGanttChart } from '@/features/schedules/components/ScheduleGanttChart';
import {
  GANTT_SERVICE_PAGE_SIZE,
  useSchedulesGantt,
} from '@/features/schedules/hooks/useSchedulesGantt';
import type { ScheduleItem } from '@/features/schedules/types/schedules.types';
import { formatDateVN } from '@/features/schedules/utils/schedule-date.utils';

export function SchedulesPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'STAFF' || user?.role === 'ADMIN';

  const {
    dates,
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
  } = useSchedulesGantt();

  const { openSidebar, closeSidebar } = useRightSidebar();
  const [selectedServiceOption, setSelectedServiceOption] =
    useState<AsyncComboboxOption<ServiceItem> | null>(null);

  const loadedServices = Array.from(servicePagesMap.values()).flat();

  const handleOpenCreateSidebar = () => {
    openSidebar({
      title: 'Tạo lịch hẹn mới',
      content: (
        <ScheduleForm
          defaultServiceId={filterServiceId}
          defaultServiceOption={
            filterServiceId &&
            selectedServiceOption?.value === String(filterServiceId)
              ? selectedServiceOption
              : null
          }
          onCancel={closeSidebar}
          onSuccess={() => {
            closeSidebar();
            void refreshCurrentView();
          }}
        />
      ),
    });
  };

  const handleSelectSchedule = (schedule: ScheduleItem) => {
    openSidebar({
      title: `Lịch hẹn #${schedule.id}`,
      content: (
        <ScheduleDetailSidebar
          key={schedule.id}
          initialSchedule={schedule}
          canManage={canManage}
          services={loadedServices}
          onUpdated={() => {
            void refreshCurrentView();
          }}
        />
      ),
    });
  };

  const rangeText =
    dates.length > 0
      ? `${formatDateVN(dates[0])} – ${formatDateVN(dates[dates.length - 1])}`
      : '—';

  return (
    <div id="page-schedules" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Lịch hẹn &amp; Chỗ trống
          </h1>
          <p className="text-sm text-muted-foreground">
            Cuộn ngang để xem lịch theo ngày và cuộn dọc theo danh sách dịch vụ.
          </p>
        </div>

        {canManage && (
          <Button onClick={handleOpenCreateSidebar}>
            <Plus className="mr-1.5 h-4 w-4" />
            Tạo lịch mới
          </Button>
        )}
      </div>

      {/* Bộ lọc dịch vụ & Thông tin vùng hiển thị */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:w-52">
          <AsyncCombobox<ServiceItem>
            value={filterServiceId ? String(filterServiceId) : 'ALL'}
            onValueChange={(value, option) => {
              if (!value || value === 'ALL') {
                setFilterServiceId(undefined);
                setSelectedServiceOption(null);
              } else {
                setFilterServiceId(Number(value));
                setSelectedServiceOption(option);
              }
            }}
            fetchOptions={fetchServiceOptions}
            pageSize={GANTT_SERVICE_PAGE_SIZE}
            staticOptions={[{ value: 'ALL', label: 'Tất cả dịch vụ' }]}
            placeholder="Tất cả dịch vụ"
            searchPlaceholder="Tìm dịch vụ..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-primary" />
            Khung thời gian:{' '}
            <strong className="text-foreground">{rangeText}</strong>
          </span>
          <span>•</span>
          <span>Đang lưu {cachedScheduleCount} lịch</span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <ScheduleGanttChart
        userRole={user?.role}
        dates={dates}
        totalServices={totalServices}
        servicePagesMap={servicePagesMap}
        schedulesByServiceId={schedulesByServiceId}
        isInitialLoading={isInitialLoading}
        isLoadingMoreHorizontal={isLoadingMoreHorizontal}
        isLoadingMoreVertical={isLoadingMoreVertical}
        onEnsureServicePages={ensureServicePagesForRange}
        onLoadOlderDays={loadOlderWindow}
        onLoadNewerDays={loadNewerWindow}
        onSelectSchedule={handleSelectSchedule}
      />

    </div>
  );
}
