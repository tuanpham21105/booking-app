import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';

export interface FindAllBookingsOptions {
  page?: number;
  limit?: number;
  status?: BookingStatus;
  serviceId?: number;
  customerId?: number;
  date?: string;
}

/**
 * Port trừu tượng định nghĩa các hành vi thao tác dữ liệu của Booking Entity.
 * Tầng Application chỉ phụ thuộc vào Port này, tuân thủ nguyên tắc Dependency Inversion (DIP).
 */
export abstract class BookingRepository {
  abstract findById(id: number): Promise<Booking | null>;
  abstract findByCustomerId(
    customerId: number,
    page?: number,
    limit?: number,
    status?: BookingStatus,
  ): Promise<[Booking[], number]>;
  abstract findAll(
    options?: FindAllBookingsOptions,
  ): Promise<[Booking[], number]>;
  abstract countBookedSlotsByScheduleId(scheduleId: number): Promise<number>;
  abstract create(booking: Partial<Booking>): Promise<Booking>;
  abstract update(id: number, data: Partial<Booking>): Promise<Booking | null>;
  abstract delete(id: number): Promise<boolean>;
  abstract updateOnForeignKeySetNull(
    processedById: number | null,
    customerId?: number,
    scheduleId?: number,
    serviceId?: number,
    providerId?: number,
  ): Promise<void>;
}
