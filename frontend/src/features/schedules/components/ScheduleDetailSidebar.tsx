import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  LogIn,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useConfirm } from '@/components/shared/confirm-modal-context';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { CreateBookingForm } from '@/features/bookings/components/CreateBookingForm';
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_VARIANT,
  formatVND,
} from '@/features/bookings/utils/booking.utils';
import type { ServiceItem } from '@/features/services/types/services.types';
import { ServiceDetailSidebar } from '@/features/services/components/ServiceDetailSidebar';
import { schedulesApi } from '@/features/schedules/api/schedules.api';
import { ScheduleForm } from '@/features/schedules/components/ScheduleForm';
import type {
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

interface ScheduleDetailSidebarProps {
  initialSchedule: ScheduleItem;
  canManage: boolean;
  services: ServiceItem[];
  onUpdated: () => void;
}

export function ScheduleDetailSidebar({
  initialSchedule,
  canManage,
  services,
  onUpdated,
}: ScheduleDetailSidebarProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pushSidebar, goBack, closeSidebar } = useRightSidebar();
  const { confirm } = useConfirm();
  const [schedule, setSchedule] = useState<ScheduleDetail>(initialSchedule);
  const [isLoadingDetail, setIsLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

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

  const handleOpenBook = () => {
    const matchedService = services.find((s) => s.id === schedule.serviceId);
    pushSidebar({
      title: `Đặt lịch hẹn #${schedule.id}`,
      content: (
        <CreateBookingForm
          schedule={schedule}
          unitPrice={matchedService?.price}
          onCancel={goBack}
          onSuccess={() => {
            goBack();
            onUpdated();
          }}
        />
      ),
    });
  };

  const handleOpenEdit = () => {
    pushSidebar({
      title: `Chỉnh sửa lịch hẹn #${schedule.id}`,
      content: (
        <ScheduleForm
          key={schedule.id}
          schedule={schedule}
          onCancel={goBack}
          onSuccess={(updated) => {
            setSchedule(updated);
            goBack();
            onUpdated();
          }}
        />
      ),
    });
  };

  const handleOpenService = () => {
    const matchedService = services.find((s) => s.id === schedule.serviceId);
    pushSidebar({
      title: `Chi tiết dịch vụ #${schedule.serviceId}`,
      content: (
        <ServiceDetailSidebar
          key={schedule.serviceId}
          initialService={
            matchedService ?? {
              id: schedule.serviceId,
              providerId: 0,
              name: schedule.serviceName ?? `Dịch vụ #${schedule.serviceId}`,
              price: 0,
            }
          }
          canManage={canManage}
          onUpdated={onUpdated}
        />
      ),
    });
  };

  const handleRequestDelete = () => {
    confirm({
      title: 'Xác nhận xóa lịch hẹn',
      description:
        'Lịch này có thể đang có khách hàng đặt chỗ. Việc xóa lịch sẽ hủy và cập nhật toàn bộ các booking trong lịch này. Bạn có chắc chắn muốn xóa?',
      confirmText: 'Xóa lịch',
      cancelText: 'Hủy',
      variant: 'destructive',
      onConfirm: async () => {
        try {
          await schedulesApi.deleteSchedule(schedule.id);
          toast.success(`Đã xóa lịch hẹn #${schedule.id}.`);
          closeSidebar();
          onUpdated();
        } catch (err) {
          toast.error(extractErrorMessage(err));
          throw err;
        }
      },
    });
  };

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
          <button
            type="button"
            onClick={handleOpenService}
            className="cursor-pointer text-right font-semibold text-primary hover:underline"
          >
            {schedule.serviceName ?? `#${schedule.serviceId}`}
          </button>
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

      {/* Nút đặt lịch cho Customer / Guest */}
      {user?.role === 'CUSTOMER' && schedule.availableSlots > 0 && (
        <Button
          type="button"
          className="w-full"
          onClick={handleOpenBook}
        >
          <CalendarCheck className="mr-1.5 h-4 w-4" />
          Đặt lịch ngay
        </Button>
      )}

      {!user && schedule.availableSlots > 0 && (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => navigate('/login')}
        >
          <LogIn className="mr-1.5 h-4 w-4" />
          Đăng nhập để đặt lịch
        </Button>
      )}

      {/* Phân quyền hiển thị danh sách Bookings theo BR-06 */}
      {user && (
        <div className="space-y-2.5 rounded-lg border p-3.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <Users className="h-3.5 w-3.5" />
              {canManage ? 'Danh sách đặt chỗ gần đây' : 'Đặt chỗ gần đây của bạn'}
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
                <button
                  key={booking.id}
                  type="button"
                  onClick={() => navigate(`/bookings?bookingId=${booking.id}`)}
                  className="w-full cursor-pointer space-y-1 rounded-md border bg-muted/30 p-2.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-muted/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {canManage
                        ? (booking.customerName ?? 'Khách hàng đã xóa')
                        : `Booking #${booking.id}`}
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
                </button>
              ))}
            </div>
          )}

          {canManage ? 
            (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => navigate(`/bookings?serviceId=${schedule.serviceId}`)}
              >
                Xem tất cả booking của dịch vụ này
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => navigate(`/bookings`)}
              >
                Xem tất cả booking của bạn
              </Button>
            )
          }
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
                onClick={handleOpenEdit}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Chỉnh sửa lịch hẹn
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={handleRequestDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa lịch hẹn
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo:</strong> Xóa lịch hẹn sẽ tự động hủy và cập nhật toàn bộ các booking liên quan trong khung giờ này.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
