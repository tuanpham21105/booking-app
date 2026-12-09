import { useEffect, useState } from 'react';
import { Ban, Building2, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { bookingsApi } from '@/features/bookings/api/bookings.api';
import {
  BookingActionForm,
  type BookingActionMode,
} from '@/features/bookings/components/BookingActionForm';
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_VARIANT,
  formatVND,
} from '@/features/bookings/utils/booking.utils';
import type { BookingDetail } from '@/features/bookings/types/bookings.types';
import { ProviderDetailSidebar } from '@/features/providers/components/ProviderDetailSidebar';
import {
  formatDateVN,
  formatDurationLabel,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { servicesApi } from '@/features/services/api/services.api';
import { ServiceDetailSidebar } from '@/features/services/components/ServiceDetailSidebar';
import { usersApi } from '@/features/users/api/users.api';
import type { UserItem } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

interface BookingDetailSidebarProps {
  bookingId: number;
  canManage: boolean;
  onUpdated: () => void;
}

function formatDateTimeVN(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function BookingDetailSidebar({
  bookingId,
  canManage,
  onUpdated,
}: BookingDetailSidebarProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { pushSidebar, goBack } = useRightSidebar();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [processedByUser, setProcessedByUser] = useState<UserItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingProvider, setIsLoadingProvider] = useState(false);

  useEffect(() => {
    let active = true;

    bookingsApi
      .getBookingDetail(bookingId)
      .then((detail) => {
        if (!active) return;
        setBooking(detail);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  const processedById = booking?.processedById;

  useEffect(() => {
    if (!isAdmin || processedById == null) {
      return;
    }

    let active = true;

    usersApi
      .getUserById(processedById)
      .then((processor) => {
        if (!active) return;
        setProcessedByUser(processor);
      })
      .catch(() => {
        if (!active) return;
        setProcessedByUser(null);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, processedById]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
        {error ?? 'Không tìm thấy thông tin booking.'}
      </div>
    );
  }

  const isCustomerDeleted = booking.customerId == null;
  const isScheduleDeleted = booking.scheduleId == null;
  const serviceId = booking.schedule.serviceId;
  const hasServiceLink = !isScheduleDeleted && serviceId != null && serviceId > 0;

  const handleOpenService = () => {
    if (!hasServiceLink) return;
    pushSidebar({
      title: `Chi tiết dịch vụ #${serviceId}`,
      content: (
        <ServiceDetailSidebar
          key={serviceId}
          initialService={{
            id: serviceId,
            providerId: 0,
            providerName: booking.schedule.providerName ?? '',
            name: booking.schedule.serviceName ?? '',
            price: booking.unitPriceSnapshot,
          }}
          canManage={canManage}
          onUpdated={onUpdated}
        />
      ),
    });
  };

  const handleOpenProvider = async () => {
    if (!hasServiceLink || isLoadingProvider) return;
    setIsLoadingProvider(true);
    try {
      const serviceDetail = await servicesApi.getServiceDetail(serviceId);
      pushSidebar({
        title: `Chi tiết nhà cung cấp #${serviceDetail.providerId}`,
        content: (
          <ProviderDetailSidebar
            key={serviceDetail.providerId}
            initialProvider={{
              id: serviceDetail.providerId,
              name:
                serviceDetail.provider?.name ??
                booking.schedule.providerName ??
                '',
              servicesCount: 0,
            }}
            onUpdated={onUpdated}
          />
        ),
      });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsLoadingProvider(false);
    }
  };

  const handleOpenAction = (actionMode: BookingActionMode, title: string) => {
    if (!booking) return;
    pushSidebar({
      title,
      content: (
        <BookingActionForm
          key={`${booking.id}-${actionMode}`}
          mode={actionMode}
          booking={booking}
          canManage={canManage}
          onCancel={goBack}
          onSuccess={(updated) => {
            setBooking(updated);
            goBack();
            onUpdated();
          }}
        />
      ),
    });
  };

  const canConfirmOrReject =
    !isScheduleDeleted && canManage && booking.status === 'PENDING';
  const canCancel =
    !isScheduleDeleted &&
    (user?.role === 'CUSTOMER'
      ? booking.status === 'CONFIRMED' || booking.status === 'PENDING'
      : booking.status === 'CONFIRMED');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Booking #{booking.id}
        </span>
        <Badge variant={BOOKING_STATUS_VARIANT[booking.status]}>
          {BOOKING_STATUS_LABEL[booking.status]}
        </Badge>
      </div>

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Dịch vụ:</span>
          {hasServiceLink ? (
            <button
              type="button"
              onClick={handleOpenService}
              className="cursor-pointer text-right font-semibold text-primary hover:underline"
            >
              {booking.schedule.serviceName}
            </button>
          ) : (
            <span className="text-right">
              <span className="font-semibold">
                {booking.schedule.serviceName || 'Dịch vụ đã xóa'}
              </span>
              <span className="ml-1.5 text-xs text-muted-foreground italic">
                (Đã xóa)
              </span>
            </span>
          )}
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Nhà cung cấp:</span>
          {hasServiceLink ? (
            <button
              type="button"
              onClick={() => void handleOpenProvider()}
              disabled={isLoadingProvider}
              className="inline-flex cursor-pointer items-center gap-1 text-right font-medium text-primary hover:underline disabled:opacity-60"
            >
              {isLoadingProvider ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <Building2 className="h-3.5 w-3.5 shrink-0" />
              )}
              {booking.schedule.providerName}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-right font-medium text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              {booking.schedule.providerName || 'Nhà cung cấp đã xóa'}
            </span>
          )}
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Thời gian:</span>
          {!isScheduleDeleted &&
          booking.schedule.startTime &&
          booking.schedule.duration != null ? (
            <span className="text-right font-medium">
              {formatTimeShort(booking.schedule.startTime)} ·{' '}
              {formatDateVN(booking.schedule.date)} (
              {formatDurationLabel(booking.schedule.duration)})
            </span>
          ) : (
            <span className="text-right font-medium">
              {booking.schedule.date ? formatDateVN(booking.schedule.date) : '—'}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground italic">
                (Lịch đã xóa)
              </span>
            </span>
          )}
        </div>

        {canManage && (
          <div className="flex justify-between gap-4 border-b border-dashed pb-2">
            <span className="shrink-0 text-muted-foreground">Khách hàng:</span>
            <span className="text-right">
              {!isCustomerDeleted && booking.customerName ? (
                <span className="block font-medium">{booking.customerName}</span>
              ) : (
                <span className="block font-medium italic text-muted-foreground">
                  Khách hàng đã xóa
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {booking.customerEmail || '—'}
              </span>
            </span>
          </div>
        )}

        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Số lượng:</span>
          <span className="font-medium">{booking.quantity} chỗ</span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Đơn giá:</span>
          <span>{formatVND(booking.unitPriceSnapshot)}</span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Tổng tiền:</span>
          <span className="font-bold text-primary">
            {formatVND(booking.totalPrice)}
          </span>
        </div>

        {booking.status === 'CANCELLED' && (
          <div className="flex justify-between gap-4 border-b border-dashed pb-2">
            <span className="shrink-0 text-muted-foreground">Phí hủy:</span>
            <span className="font-semibold text-destructive">
              {formatVND(booking.cancellationFee)}
            </span>
          </div>
        )}

        {booking.sideNote && (
          <div className="space-y-1 border-b border-dashed pb-2">
            <span className="text-muted-foreground">Ghi chú / Lý do:</span>
            <p className="rounded bg-muted/40 p-2 text-xs">
              {booking.sideNote}
            </p>
          </div>
        )}

        <div className="space-y-1 text-xs text-muted-foreground">
          <div className="flex justify-between">
            <span>Ngày đặt:</span>
            <span>{formatDateTimeVN(booking.createdAt)}</span>
          </div>
          {booking.confirmedAt && (
            <div className="flex justify-between">
              <span>Đã duyệt lúc:</span>
              <span>{formatDateTimeVN(booking.confirmedAt)}</span>
            </div>
          )}
          {booking.rejectedAt && (
            <div className="flex justify-between">
              <span>Từ chối lúc:</span>
              <span>{formatDateTimeVN(booking.rejectedAt)}</span>
            </div>
          )}
          {booking.cancelledAt && (
            <div className="flex justify-between">
              <span>Đã hủy lúc:</span>
              <span>{formatDateTimeVN(booking.cancelledAt)}</span>
            </div>
          )}
          {isAdmin && booking.processedById != null && (
            <div className="flex justify-between gap-4 border-t border-dashed pt-2">
              <span className="shrink-0">Người thao tác cuối:</span>
              <span className="text-right">
                {processedByUser && processedByUser.id === booking.processedById ? (
                  <>
                    <span className="block font-medium text-foreground">
                      {processedByUser.fullName}
                    </span>
                    <span>{processedByUser.email}</span>
                  </>
                ) : (
                  <span className="font-medium text-foreground">
                    #{booking.processedById}
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {(canConfirmOrReject || canCancel) && (
        <div className="space-y-2.5 rounded-lg border p-3.5">
          <div className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Thao tác xử lý
          </div>
          <div className="flex flex-col gap-2">
            {canConfirmOrReject && (
              <>
                <Button
                  type="button"
                  size="sm"
                  className="justify-start"
                  onClick={() =>
                    handleOpenAction('confirm', `Duyệt booking #${booking.id}`)
                  }
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Duyệt booking
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-destructive hover:text-destructive"
                  onClick={() =>
                    handleOpenAction('reject', `Từ chối booking #${booking.id}`)
                  }
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Từ chối booking
                </Button>
              </>
            )}

            {canCancel && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={() =>
                  handleOpenAction('cancel', `Hủy booking #${booking.id}`)
                }
              >
                <Ban className="mr-2 h-4 w-4" />
                Hủy booking
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
