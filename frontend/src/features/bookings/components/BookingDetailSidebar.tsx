import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Loader2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { bookingsApi } from '@/features/bookings/api/bookings.api';
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_VARIANT,
  formatVND,
} from '@/features/bookings/utils/booking.utils';
import type { BookingDetail } from '@/features/bookings/types/bookings.types';
import {
  formatDateVN,
  formatDurationLabel,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { usersApi } from '@/features/users/api/users.api';
import type { UserItem } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

type SidebarMode = 'detail' | 'confirm' | 'reject' | 'cancel';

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

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [processedByUser, setProcessedByUser] = useState<UserItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<SidebarMode>('detail');

  const [sideNote, setSideNote] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const resetActionForm = () => {
    setMode('detail');
    setSideNote('');
    setReason('');
  };

  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking) return;

    setIsSubmitting(true);
    try {
      const updated = await bookingsApi.confirmBooking(booking.id, {
        sideNote: sideNote.trim() || undefined,
      });
      setBooking(updated);
      resetActionForm();
      toast.success(`Đã duyệt booking #${booking.id}.`);
      onUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking) return;
    if (!reason.trim()) {
      toast.error('Vui lòng nhập lý do từ chối.');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await bookingsApi.rejectBooking(booking.id, {
        reason: reason.trim(),
      });
      setBooking(updated);
      resetActionForm();
      toast.success(`Đã từ chối booking #${booking.id} và hoàn chỗ trống.`);
      onUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking) return;
    if (!reason.trim()) {
      toast.error('Vui lòng nhập lý do hủy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await bookingsApi.cancelBooking(booking.id, {
        reason: reason.trim(),
      });
      setBooking(updated);
      resetActionForm();
      const feeText =
        updated.cancellationFee > 0
          ? ` Phí hủy: ${formatVND(updated.cancellationFee)}.`
          : '';
      toast.success(`Đã hủy booking #${booking.id}.${feeText}`);
      onUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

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

  if (mode === 'confirm') {
    return (
      <form onSubmit={handleConfirm} className="space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Xác nhận duyệt booking (#{booking.id})
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetActionForm}
            disabled={isSubmitting}
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Quay lại
          </Button>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="confirm-note" className="text-sm font-medium">
            Ghi chú thêm (tùy chọn)
          </label>
          <Input
            id="confirm-note"
            value={sideNote}
            onChange={(e) => setSideNote(e.target.value)}
            placeholder="Ví dụ: Đã kiểm tra chuyển khoản cọc..."
            disabled={isSubmitting}
          />
        </div>
        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={resetActionForm}
            disabled={isSubmitting}
          >
            Hủy
          </Button>
          <Button type="submit" className="flex-1" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-2 h-4 w-4" />
            )}
            Xác nhận duyệt
          </Button>
        </div>
      </form>
    );
  }

  if (mode === 'reject') {
    return (
      <form onSubmit={handleReject} className="space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-bold tracking-wide text-destructive uppercase">
            Từ chối booking (#{booking.id})
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetActionForm}
            disabled={isSubmitting}
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Quay lại
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Booking sẽ chuyển sang trạng thái Từ chối và hoàn trả{' '}
          {booking.quantity} chỗ trống cho lịch hẹn.
        </p>
        <div className="space-y-1.5">
          <label htmlFor="reject-reason" className="text-sm font-medium">
            Lý do từ chối <span className="text-destructive">*</span>
          </label>
          <Textarea
            id="reject-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập lý do từ chối..."
            disabled={isSubmitting}
            required
          />
        </div>
        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={resetActionForm}
            disabled={isSubmitting}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="destructive"
            className="flex-1"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="mr-2 h-4 w-4" />
            )}
            Xác nhận từ chối
          </Button>
        </div>
      </form>
    );
  }

  if (mode === 'cancel') {
    const isCustomerConfirmed = !canManage && booking.status === 'CONFIRMED';
    const estimatedFee = isCustomerConfirmed ? booking.totalPrice * 0.1 : 0;

    return (
      <form onSubmit={handleCancel} className="space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-bold tracking-wide text-destructive uppercase">
            Hủy booking (#{booking.id})
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetActionForm}
            disabled={isSubmitting}
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Quay lại
          </Button>
        </div>

        <div
          className={
            isCustomerConfirmed
              ? 'flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
              : 'rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground'
          }
        >
          {isCustomerConfirmed && (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          )}
          <div>
            {isCustomerConfirmed ? (
              <>
                <strong>Chính sách hủy (BR-03):</strong> Booking đã xác nhận.
                Khi tự hủy, hệ thống áp dụng phí hủy{' '}
                <strong>10% tổng giá trị</strong>:{' '}
                <strong className="underline">{formatVND(estimatedFee)}</strong>
                .
              </>
            ) : canManage ? (
              <>
                <strong>Nhân viên hủy (BR-03):</strong> Miễn phí hủy cho khách
                hàng (<strong>0 ₫</strong>).
              </>
            ) : (
              <>
                <strong>Chính sách hủy (BR-03):</strong> Booking đang chờ duyệt,
                miễn phí hủy (<strong>0 ₫</strong>).
              </>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cancel-reason" className="text-sm font-medium">
            Lý do hủy <span className="text-destructive">*</span>
          </label>
          <Textarea
            id="cancel-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập lý do hủy booking..."
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={resetActionForm}
            disabled={isSubmitting}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="destructive"
            className="flex-1"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Ban className="mr-2 h-4 w-4" />
            )}
            Xác nhận hủy
          </Button>
        </div>
      </form>
    );
  }

  const canConfirmOrReject = canManage && booking.status === 'PENDING';
  const canCancel =
    booking.status === 'PENDING' || booking.status === 'CONFIRMED';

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
          <span className="text-right font-semibold">
            {booking.schedule.serviceName}
          </span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Nhà cung cấp:</span>
          <span className="text-right">{booking.schedule.providerName}</span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Thời gian:</span>
          <span className="text-right font-medium">
            {formatTimeShort(booking.schedule.startTime)} ·{' '}
            {formatDateVN(booking.schedule.date)} (
            {formatDurationLabel(booking.schedule.duration)})
          </span>
        </div>

        {canManage && (
          <div className="flex justify-between gap-4 border-b border-dashed pb-2">
            <span className="shrink-0 text-muted-foreground">Khách hàng:</span>
            <span className="text-right">
              <span className="block font-medium">{booking.customerName}</span>
              <span className="text-xs text-muted-foreground">
                {booking.customerEmail}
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
                  onClick={() => setMode('confirm')}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Duyệt booking
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-destructive hover:text-destructive"
                  onClick={() => setMode('reject')}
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
                onClick={() => setMode('cancel')}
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
