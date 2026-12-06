import { Booking } from '../../../bookings/domain/entities/booking.entity';
import { Service } from '../../../services/domain/entities/service.entity';
import { Schedule } from '../entities/schedule.entity';

/**
 * Domain DTO mở rộng Schedule Entity với trường tổng số chỗ đã đặt (bookedSlots).
 */
export class ScheduleDetailDto extends Schedule {
  bookedSlots: number;

  constructor(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    totalSlots: number,
    bookedSlots: number = 0,
    id?: number,
    createdAt?: Date,
    updatedAt?: Date,
    service?: Service,
    bookings?: Booking[],
  ) {
    super(
      serviceId,
      date,
      startTime,
      duration,
      totalSlots,
      id,
      createdAt,
      updatedAt,
      service,
      bookings,
    );
    this.bookedSlots = bookedSlots;
  }
}
