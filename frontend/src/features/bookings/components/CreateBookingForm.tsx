import { useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { bookingsApi } from '@/features/bookings/api/bookings.api';
import { formatVND } from '@/features/bookings/utils/booking.utils';
import type { ScheduleItem } from '@/features/schedules/types/schedules.types';
import {
  formatDateVN,
  formatDurationLabel,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { extractErrorMessage } from '@/lib/axios';

interface CreateBookingFormProps {
  schedule: ScheduleItem;
  unitPrice?: number;
  onCancel: () => void;
  onSuccess: () => void;
}

export function CreateBookingForm({
  schedule,
  unitPrice,
  onCancel,
  onSuccess,
}: CreateBookingFormProps) {
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const estimatedTotal =
    typeof unitPrice === 'number' ? unitPrice * quantity : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setErrorMessage('Số lượng chỗ phải là số nguyên lớn hơn 0.');
      return;
    }

    if (quantity > schedule.availableSlots) {
      setErrorMessage(
        `Chỉ còn ${schedule.availableSlots} chỗ trống cho khung giờ này.`,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await bookingsApi.createBooking({
        scheduleId: schedule.id,
        quantity,
      });
      toast.success('Đặt lịch thành công! Yêu cầu đang chờ nhân viên duyệt.');
      onSuccess();
    } catch (err) {
      const msg = extractErrorMessage(err);
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Đặt lịch hẹn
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

      <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
        <div className="font-semibold">
          {schedule.serviceName ?? `Dịch vụ #${schedule.serviceId}`}
        </div>
        <div className="text-xs text-muted-foreground">
          {formatTimeShort(schedule.startTime)} · {formatDateVN(schedule.date)}{' '}
          ({formatDurationLabel(schedule.duration)})
        </div>
        <div className="flex justify-between pt-1 text-xs">
          <span className="text-muted-foreground">Số chỗ còn trống:</span>
          <span className="font-semibold text-primary">
            {schedule.availableSlots} / {schedule.totalSlots} chỗ
          </span>
        </div>
        {typeof unitPrice === 'number' && (
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Đơn giá:</span>
            <span className="font-medium">{formatVND(unitPrice)} / chỗ</span>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="booking-quantity"
          className="text-sm font-medium leading-none"
        >
          Số lượng chỗ cần đặt
        </label>
        <Input
          id="booking-quantity"
          type="number"
          min={1}
          max={schedule.availableSlots}
          step={1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          disabled={isSubmitting}
          required
        />
      </div>

      {estimatedTotal !== null && (
        <div className="flex items-center justify-between rounded-lg border border-dashed p-3 text-sm">
          <span className="text-muted-foreground">Tổng tiền tạm tính:</span>
          <span className="text-base font-bold text-primary">
            {formatVND(estimatedTotal)}
          </span>
        </div>
      )}

      {errorMessage && (
        <p className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
          {errorMessage}
        </p>
      )}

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
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <CalendarCheck className="mr-2 h-4 w-4" />
          )}
          Xác nhận đặt lịch
        </Button>
      </div>
    </form>
  );
}
