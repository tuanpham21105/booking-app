import { useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { schedulesApi } from '@/features/schedules/api/schedules.api';
import { ScheduleDetailSidebar } from '@/features/schedules/components/ScheduleDetailSidebar';
import { ScheduleForm } from '@/features/schedules/components/ScheduleForm';
import { ScheduleGanttChart } from '@/features/schedules/components/ScheduleGanttChart';
import { useSchedulesGantt } from '@/features/schedules/hooks/useSchedulesGantt';
import type { ScheduleItem } from '@/features/schedules/types/schedules.types';
import { formatDateVN } from '@/features/schedules/utils/schedule-date.utils';
import { extractErrorMessage } from '@/lib/axios';

export function SchedulesPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'STAFF' || user?.role === 'ADMIN';

  const {
    dates,
    totalServices,
    servicePagesMap,
    schedulesByServiceId,
    cachedScheduleCount,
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
  } = useSchedulesGantt();

  const { openSidebar, closeSidebar } = useRightSidebar();
  const [deletingSchedule, setDeletingSchedule] = useState<ScheduleItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenCreateSidebar = () => {
    openSidebar({
      title: 'Tạo lịch hẹn mới',
      content: (
        <ScheduleForm
          services={serviceOptions}
          defaultServiceId={filterServiceId}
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
          services={serviceOptions}
          onUpdated={() => {
            void refreshCurrentView();
          }}
          onRequestDelete={(target) => setDeletingSchedule(target)}
        />
      ),
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingSchedule) return;

    setIsDeleting(true);
    try {
      await schedulesApi.deleteSchedule(deletingSchedule.id);
      toast.success(`Đã xóa lịch hẹn #${deletingSchedule.id}.`);
      setDeletingSchedule(null);
      closeSidebar();
      await refreshCurrentView();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const rangeText =
    dates.length > 0
      ? `${formatDateVN(dates[0])} – ${formatDateVN(dates[dates.length - 1])}`
      : '—';

  return (
    <div id="page-schedules" className="space-y-4">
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
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Dịch vụ:
          </span>
          <Select
            value={filterServiceId ? String(filterServiceId) : 'ALL'}
            onValueChange={(value) => {
              if (!value || value === 'ALL') {
                setFilterServiceId(undefined);
              } else {
                setFilterServiceId(Number(value));
              }
            }}
          >
            <SelectTrigger className="w-60">
              <SelectValue placeholder="Tất cả dịch vụ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả dịch vụ</SelectItem>
              {serviceOptions.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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

      <ConfirmModal
        open={Boolean(deletingSchedule)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingSchedule(null);
        }}
        title="Xác nhận xóa lịch hẹn"
        description="Lịch này có thể đang có khách hàng đặt chỗ. Việc xóa lịch sẽ hủy và xóa toàn bộ các booking trong lịch này. Bạn có chắc chắn muốn xóa?"
        confirmText="Xóa lịch"
        cancelText="Hủy"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
