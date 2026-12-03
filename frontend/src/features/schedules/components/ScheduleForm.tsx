import { useMemo, useState, type FormEvent } from 'react';
import axios from 'axios';
import { AlertTriangle, ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AsyncCombobox,
  type AsyncComboboxOption,
} from '@/components/shared/AsyncCombobox';
import { DateInput } from '@/components/shared/DateInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fetchServiceOptions } from '@/features/services/api/service-combobox';
import type { ServiceItem } from '@/features/services/types/services.types';
import { schedulesApi } from '@/features/schedules/api/schedules.api';
import type {
  ScheduleDetail,
  ScheduleItem,
} from '@/features/schedules/types/schedules.types';
import {
  computeScheduleEnd,
  formatDateVN,
  formatTimeShort,
  toDateKey,
} from '@/features/schedules/utils/schedule-date.utils';
import { extractErrorMessage } from '@/lib/axios';

interface ScheduleFormProps {
  schedule?: ScheduleDetail | ScheduleItem;
  defaultServiceId?: number;
  defaultServiceOption?: AsyncComboboxOption<ServiceItem> | null;
  onSuccess: (saved: ScheduleDetail) => void;
  onCancel: () => void;
}

export function ScheduleForm({
  schedule,
  defaultServiceId,
  defaultServiceOption,
  onSuccess,
  onCancel,
}: ScheduleFormProps) {
  const isEditing = Boolean(schedule);
  const [serviceId, setServiceId] = useState<string>(
    schedule
      ? String(schedule.serviceId)
      : defaultServiceId
        ? String(defaultServiceId)
        : '',
  );
  const [date, setDate] = useState(schedule?.date ?? toDateKey(new Date()));
  const [startTime, setStartTime] = useState(
    schedule ? formatTimeShort(schedule.startTime) : '08:00',
  );
  const [duration, setDuration] = useState(
    schedule !== undefined ? String(schedule.duration) : '2',
  );
  const [totalSlots, setTotalSlots] = useState(
    schedule !== undefined ? String(schedule.totalSlots) : '5',
  );
  const [submitting, setSubmitting] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);

  const endPreview = useMemo(() => {
    const parsedDuration = Number(duration);
    if (!date || !startTime || Number.isNaN(parsedDuration) || parsedDuration <= 0) {
      return null;
    }
    return computeScheduleEnd(date, startTime, parsedDuration);
  }, [date, startTime, duration]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setConflictError(null);

    const parsedServiceId = Number(serviceId);
    if (!isEditing && (!serviceId || Number.isNaN(parsedServiceId) || parsedServiceId <= 0)) {
      toast.error('Vui lòng chọn dịch vụ.');
      return;
    }

    if (!isEditing && !date) {
      toast.error('Vui lòng chọn ngày bắt đầu.');
      return;
    }

    if (!startTime) {
      toast.error('Vui lòng nhập giờ bắt đầu.');
      return;
    }

    const parsedDuration = Number(duration);
    if (Number.isNaN(parsedDuration) || parsedDuration <= 0 || !Number.isInteger(parsedDuration)) {
      toast.error('Thời lượng phải là số nguyên dương (tính theo giờ).');
      return;
    }

    const parsedTotalSlots = Number(totalSlots);
    if (Number.isNaN(parsedTotalSlots) || parsedTotalSlots <= 0 || !Number.isInteger(parsedTotalSlots)) {
      toast.error('Tổng số chỗ phải là số nguyên dương.');
      return;
    }

    if (schedule && parsedTotalSlots < schedule.bookedSlots) {
      toast.error(
        `Tổng số chỗ mới không được nhỏ hơn số chỗ đã đặt (${schedule.bookedSlots}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = schedule
        ? await schedulesApi.updateSchedule(schedule.id, {
            startTime,
            duration: parsedDuration,
            totalSlots: parsedTotalSlots,
          })
        : await schedulesApi.createSchedule({
            serviceId: parsedServiceId,
            date,
            startTime,
            duration: parsedDuration,
            totalSlots: parsedTotalSlots,
          });

      toast.success(
        isEditing ? 'Cập nhật lịch hẹn thành công.' : 'Tạo lịch hẹn mới thành công.',
      );
      onSuccess(saved);
    } catch (err) {
      const message = extractErrorMessage(err);
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setConflictError(message);
      }
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isEditing && schedule ? (
        <div className="flex items-center justify-between border-b pb-2">
          <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Chỉnh sửa lịch (#{schedule.id})
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={submitting}
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Quay lại
          </Button>
        </div>
      ) : (
        <div className="border-b pb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Thông tin lịch hẹn mới
        </div>
      )}

      {isEditing && schedule ? (
        <div className="space-y-1.5 rounded-md border bg-muted/40 p-3 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Dịch vụ:</span>
            <span className="font-semibold">
              {schedule.serviceName ?? `#${schedule.serviceId}`}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Ngày bắt đầu:</span>
            <span className="font-medium">{formatDateVN(schedule.date)}</span>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">
              Dịch vụ <span className="text-destructive">*</span>
            </label>
            <AsyncCombobox<ServiceItem>
              value={serviceId || null}
              onValueChange={(value) => setServiceId(value ?? '')}
              fetchOptions={fetchServiceOptions}
              selectedOption={defaultServiceOption}
              placeholder="Chọn dịch vụ"
              searchPlaceholder="Tìm dịch vụ..."
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="schedule-date" className="text-sm font-medium">
              Ngày bắt đầu <span className="text-destructive">*</span>
            </label>
            <DateInput
              id="schedule-date"
              value={date}
              onChange={setDate}
              disabled={submitting}
            />
          </div>
        </>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="schedule-start-time" className="text-sm font-medium">
            Giờ bắt đầu <span className="text-destructive">*</span>
          </label>
          <Input
            id="schedule-start-time"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="schedule-duration" className="text-sm font-medium">
            Thời lượng (giờ) <span className="text-destructive">*</span>
          </label>
          <Input
            id="schedule-duration"
            type="number"
            min={1}
            step={1}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            disabled={submitting}
          />
        </div>
      </div>

      {endPreview && (
        <p className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          Kết thúc dự kiến:{' '}
          <span className="font-semibold text-foreground">
            {endPreview.endTimeStr} ngày {formatDateVN(endPreview.endDateStr)}
          </span>
          {endPreview.daySpan > 0 && (
            <span className="ml-1 font-medium text-primary">
              (+{endPreview.daySpan} ngày)
            </span>
          )}
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="schedule-slots" className="text-sm font-medium">
          Tổng số chỗ tối đa <span className="text-destructive">*</span>
        </label>
        <Input
          id="schedule-slots"
          type="number"
          min={schedule ? Math.max(1, schedule.bookedSlots) : 1}
          step={1}
          value={totalSlots}
          onChange={(e) => setTotalSlots(e.target.value)}
          disabled={submitting}
        />
        {schedule && schedule.bookedSlots > 0 && (
          <p className="text-xs text-muted-foreground">
            Hiện đã có {schedule.bookedSlots} chỗ được đặt.
          </p>
        )}
      </div>

      {conflictError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Xung đột thời gian (BR-05)</p>
            <p>{conflictError}</p>
          </div>
        </div>
      )}

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={submitting}
        >
          Hủy
        </Button>
        <Button type="submit" className="flex-1" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isEditing ? 'Lưu thay đổi' : 'Tạo lịch'}
        </Button>
      </div>
    </form>
  );
}
