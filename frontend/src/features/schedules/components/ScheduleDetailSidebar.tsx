import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { ServiceItem } from '@/features/services/types/services.types';
import { schedulesApi } from '@/features/schedules/api/schedules.api';
import { ScheduleForm } from '@/features/schedules/components/ScheduleForm';
import type {
  BookingStatus,
  ScheduleDetail,
  ScheduleItem,
} from '@/features/schedules/types/schedules.types';
import {
  computeScheduleEnd,
  formatDateVN,
  formatDurationLabel,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { extractErrorMessage } from '@/lib/axios';

type SidebarMode = 'detail' | 'edit';

interface ScheduleDetailSidebarProps {
  initialSchedule: ScheduleItem;
  canManage: boolean;
  services: ServiceItem[];
  onUpdated: () => void;
  onRequestDelete: (schedule: ScheduleItem) => void;
}

const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: 'Chờ duyệt',
  CONFIRMED: 'Đã xác nhận',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
};

const BOOKING_STATUS_VARIANT: Record<
  BookingStatus,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  PENDING: 'secondary',
  CONFIRMED: 'default',
  CANCELLED: 'outline',
  REJECTED: 'destructive',
};

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
}

export function ScheduleDetailSidebar({
  initialSchedule,
  canManage,
  services,
  onUpdated,
  onRequestDelete,
}: ScheduleDetailSidebarProps) {
  const { user } = useAuth();
  const [schedule, setSchedule] = useState<ScheduleDetail>(initialSchedule);
  const [isLoadingDetail, setIsLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [mode, setMode] = useState<SidebarMode>('detail');

  useEffect(() => {
    let active = true;

    schedulesApi
      .getScheduleDetail(initialSchedule.id)
      .then((detail) => {
        if (!active) return;
        setSchedule(detail);
        setDetailError(null);
      })
      .catch((err) => {
        if (!active) return;
        setDetailError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setIsLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [initialSchedule.id]);

  if (mode === 'edit' && canManage) {
    return (
      <ScheduleForm
        key={schedule.id}
        schedule={schedule}
        services={services}
        onCancel={() => setMode('detail')}
        onSuccess={(updated) => {
          setSchedule(updated);
          setMode('detail');
          onUpdated();
        }}
      />
    );
  }

  const endInfo = computeScheduleEnd(
    schedule.date,
    schedule.startTime,
    schedule.duration,
  );
  const fillPercent =
    schedule.totalSlots > 0
      ? Math.min(100, Math.round((schedule.bookedSlots / schedule.totalSlots) * 100))
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Chi tiết lịch (#{schedule.id})
        </span>
        <Badge
          variant={schedule.availableSlots > 0 ? 'secondary' : 'destructive'}
        >
          {schedule.availableSlots > 0
            ? `Còn ${schedule.availableSlots} chỗ`
            : 'Hết chỗ'}
        </Badge>
      </div>

      {isLoadingDetail ? (
        <div className="space-y-2.5">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : detailError ? (
        <p className="text-xs text-destructive">{detailError}</p>
      ) : null}

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Dịch vụ:</span>
          <span className="text-right font-semibold">
            {schedule.serviceName ?? `#${schedule.serviceId}`}
          </span>
        </div>

        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Bắt đầu:</span>
          <span className="text-right font-medium">
            {formatTimeShort(schedule.startTime)} · {formatDateVN(schedule.date)}
          </span>
        </div>

        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Kết thúc:</span>
          <span className="text-right font-medium">
            {endInfo.endTimeStr} · {formatDateVN(endInfo.endDateStr)}
            {endInfo.daySpan > 0 && (
              <Badge variant="outline" className="ml-1.5 text-[10px]">
                +{endInfo.daySpan} ngày
              </Badge>
            )}
          </span>
        </div>

        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Thời lượng:</span>
          <span className="inline-flex items-center gap-1 text-right">
            <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
            {formatDurationLabel(schedule.duration)}
          </span>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Tỷ lệ lấp đầy chỗ</span>
            <span className="font-semibold">
              {schedule.bookedSlots} / {schedule.totalSlots} chỗ ({fillPercent}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Phân quyền hiển thị danh sách Bookings theo BR-06 */}
      {user && (
        <div className="space-y-2.5 rounded-lg border p-3.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <Users className="h-3.5 w-3.5" />
              {canManage ? 'Danh sách đặt chỗ' : 'Đặt chỗ của bạn'}
            </span>
            <Badge variant="outline">{schedule.bookings.length}</Badge>
          </div>

          {schedule.bookings.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {canManage
                ? 'Chưa có lượt đặt chỗ nào trong lịch này.'
                : 'Bạn chưa có đặt chỗ nào trong lịch này.'}
            </p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {schedule.bookings.map((booking) => (
                <div
                  key={booking.id}
                  className="space-y-1 rounded-md border bg-muted/30 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {canManage ? booking.customerName : `Booking #${booking.id}`}
                    </span>
                    <Badge variant={BOOKING_STATUS_VARIANT[booking.status]}>
                      {BOOKING_STATUS_LABEL[booking.status]}
                    </Badge>
                  </div>
                  {canManage && (
                    <div className="text-muted-foreground">
                      {booking.customerEmail}
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>Số lượng: {booking.quantity} chỗ</span>
                    <span className="font-medium text-foreground">
                      {formatVND(booking.totalPrice)}
                    </span>
                  </div>
                  {booking.sideNote && (
                    <p className="italic text-muted-foreground">
                      Ghi chú: {booking.sideNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Thao tác quản trị (Staff / Admin) */}
      {canManage && (
        <>
          <div className="space-y-2.5 rounded-lg border p-3.5">
            <div className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Thao tác quản trị
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={() => setMode('edit')}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Chỉnh sửa lịch hẹn
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={() => onRequestDelete(schedule)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa lịch hẹn
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo (BR-04):</strong> Xóa lịch hẹn sẽ tự động hủy và
              xóa toàn bộ các booking liên quan trong khung giờ này.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
