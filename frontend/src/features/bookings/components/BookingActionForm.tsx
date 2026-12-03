import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Loader2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { bookingsApi } from '@/features/bookings/api/bookings.api';
import type { BookingDetail } from '@/features/bookings/types/bookings.types';
import { formatVND } from '@/features/bookings/utils/booking.utils';
import { extractErrorMessage } from '@/lib/axios';

export type BookingActionMode = 'confirm' | 'reject' | 'cancel';

interface BookingActionFormProps {
  mode: BookingActionMode;
  booking: BookingDetail;
  canManage: boolean;
  onCancel: () => void;
  onSuccess: (updated: BookingDetail) => void;
}

const ACTION_CONFIG: Record<
  BookingActionMode,
  {
    titlePrefix: string;
    titleClass: string;
    inputId: string;
    label: string;
    required: boolean;
    requiredError?: string;
    placeholder: string;
    submitLabel: string;
    submitVariant: 'default' | 'destructive';
    Icon: typeof CheckCircle2;
  }
> = {
  confirm: {
    titlePrefix: 'Xác nhận duyệt booking',
    titleClass: 'text-muted-foreground',
    inputId: 'confirm-note',
    label: 'Ghi chú thêm (tùy chọn)',
    required: false,
    placeholder: 'Ví dụ: Đã kiểm tra chuyển khoản cọc...',
    submitLabel: 'Xác nhận duyệt',
    submitVariant: 'default',
    Icon: CheckCircle2,
  },
  reject: {
    titlePrefix: 'Từ chối booking',
    titleClass: 'text-destructive',
    inputId: 'reject-reason',
    label: 'Lý do từ chối',
    required: true,
    requiredError: 'Vui lòng nhập lý do từ chối.',
    placeholder: 'Nhập lý do từ chối...',
    submitLabel: 'Xác nhận từ chối',
    submitVariant: 'destructive',
    Icon: XCircle,
  },
  cancel: {
    titlePrefix: 'Hủy booking',
    titleClass: 'text-destructive',
    inputId: 'cancel-reason',
    label: 'Lý do hủy',
    required: true,
    requiredError: 'Vui lòng nhập lý do hủy.',
    placeholder: 'Nhập lý do hủy booking...',
    submitLabel: 'Xác nhận hủy',
    submitVariant: 'destructive',
    Icon: Ban,
  },
};

export function BookingActionForm({
  mode,
  booking,
  canManage,
  onCancel,
  onSuccess,
}: BookingActionFormProps) {
  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const config = ACTION_CONFIG[mode];
  const { Icon } = config;
  const isCustomerConfirmedCancel =
    mode === 'cancel' && !canManage && booking.status === 'CONFIRMED';
  const estimatedFee = isCustomerConfirmedCancel ? booking.totalPrice * 0.1 : 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();

    if (config.required && !trimmed) {
      toast.error(config.requiredError);
      return;
    }

    setIsSubmitting(true);
    try {
      let updated: BookingDetail;
      if (mode === 'confirm') {
        updated = await bookingsApi.confirmBooking(booking.id, {
          sideNote: trimmed || undefined,
        });
        toast.success(`Đã duyệt booking #${booking.id}.`);
      } else if (mode === 'reject') {
        updated = await bookingsApi.rejectBooking(booking.id, {
          reason: trimmed,
        });
        toast.success(`Đã từ chối booking #${booking.id} và hoàn chỗ trống.`);
      } else {
        updated = await bookingsApi.cancelBooking(booking.id, {
          reason: trimmed,
        });
        const feeText =
          updated.cancellationFee > 0
            ? ` Phí hủy: ${formatVND(updated.cancellationFee)}.`
            : '';
        toast.success(`Đã hủy booking #${booking.id}.${feeText}`);
      }

      onSuccess(updated);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span
          className={`text-xs font-bold tracking-wide uppercase ${config.titleClass}`}
        >
          {config.titlePrefix} (#{booking.id})
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          <ArrowLeft className="mr-1 h-3.5 w-3.5" />
          Quay lại
        </Button>
      </div>

      {mode === 'reject' && (
        <p className="text-xs text-muted-foreground">
          Booking sẽ chuyển sang trạng thái Từ chối và hoàn trả{' '}
          {booking.quantity} chỗ trống cho lịch hẹn.
        </p>
      )}

      {mode === 'cancel' && (
        <div
          className={
            isCustomerConfirmedCancel
              ? 'flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
              : 'rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground'
          }
        >
          {isCustomerConfirmedCancel && (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          )}
          <div>
            {isCustomerConfirmedCancel ? (
              <>
                <strong>Chính sách hủy:</strong> Booking đã xác nhận. Khi tự
                hủy, hệ thống áp dụng phí hủy{' '}
                <strong>10% tổng giá trị</strong>:{' '}
                <strong className="underline">{formatVND(estimatedFee)}</strong>
                .
              </>
            ) : canManage ? (
              <>
                <strong>Nhân viên hủy:</strong> Miễn phí hủy cho khách hàng (
                <strong>0 ₫</strong>).
              </>
            ) : (
              <>
                <strong>Chính sách hủy:</strong> Booking đang chờ duyệt, miễn
                phí hủy (<strong>0 ₫</strong>).
              </>
            )}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor={config.inputId} className="text-sm font-medium">
          {config.label}{' '}
          {config.required && <span className="text-destructive">*</span>}
        </label>
        {mode === 'confirm' ? (
          <Input
            id={config.inputId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={config.placeholder}
            disabled={isSubmitting}
          />
        ) : (
          <Textarea
            id={config.inputId}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={config.placeholder}
            disabled={isSubmitting}
            required
          />
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Hủy
        </Button>
        <Button
          type="submit"
          variant={config.submitVariant}
          className="flex-1"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Icon className="mr-2 h-4 w-4" />
          )}
          {config.submitLabel}
        </Button>
      </div>
    </form>
  );
}
