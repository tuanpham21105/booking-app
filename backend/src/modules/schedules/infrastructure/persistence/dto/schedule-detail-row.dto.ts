import { Booking } from '../../../../bookings/domain/entities/booking.entity';
import { BookingStatus } from '../../../../bookings/domain/enums/booking-status.enum';
import { Provider } from '../../../../providers/domain/entities/provider.entity';
import { Service } from '../../../../services/domain/entities/service.entity';
import { User } from '../../../../users/domain/entities/user.entity';
import { UserRole } from '../../../../users/domain/enums/user-role.enum';
import { ScheduleDetailDto } from '../../../domain/dto';

/**
 * Kiểu dữ liệu JSON của Service trả về từ row_to_json(srv).
 */
export interface ScheduleServiceJsonDto {
  id: number;
  provider_id: number;
  name: string;
  description: string | null;
  price: string | number;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface ScheduleProviderJsonDto {
  id: number;
  name: string;
  description: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

/**
 * Kiểu dữ liệu JSON của mỗi Booking trả về từ json_agg(b).
 */
export interface ScheduleBookingJsonDto {
  id: number;
  customer_id: number | null;
  schedule_id: number | null;
  quantity: number;
  unit_price_snapshot: string | number;
  customer_email_snapshot?: string;
  service_name_snapshot?: string;
  provider_name_snapshot?: string;
  schedule_date_snapshot?: string;
  cancellation_fee_ratio?: string | number;
  status: BookingStatus;
  side_note: string | null;
  processed_by_id: number | null;
  confirmed_at: Date | string | null;
  cancelled_at: Date | string | null;
  rejected_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
  customer_name: string | null;
  customer_email: string | null;
}

/**
 * DTO đại diện cho 1 dòng kết quả trả về từ truy vấn raw SQL findById của Schedule,
 * kèm hàm chuyển đổi sang Domain DTO.
 */
export class ScheduleDetailRowDto {
  id: number;
  service_id: number;
  date: Date | string;
  start_time: string;
  duration: number;
  total_slots: number;
  created_at: Date | string;
  updated_at: Date | string;
  services: ScheduleServiceJsonDto | null;
  provider?: ScheduleProviderJsonDto | null;
  bookings: ScheduleBookingJsonDto[] | null;
  booked_slots: string | number;

  static toDomain(row: ScheduleDetailRowDto): ScheduleDetailDto {
    const provider = row.provider
      ? new Provider(
          row.provider.name,
          row.provider.description,
          row.provider.id,
          ScheduleDetailRowDto.toDate(row.provider.created_at),
          ScheduleDetailRowDto.toDate(row.provider.updated_at),
        )
      : undefined;

    const service = row.services
      ? new Service(
          row.services.provider_id,
          row.services.name,
          Number(row.services.price),
          row.services.description,
          row.services.id,
          ScheduleDetailRowDto.toDate(row.services.created_at),
          ScheduleDetailRowDto.toDate(row.services.updated_at),
          provider,
        )
      : undefined;

    const bookings = (row.bookings ?? []).map((b) => {
      const customer =
        b.customer_id !== null &&
        (b.customer_name !== null || b.customer_email !== null)
          ? new User(
              b.customer_name ?? '',
              b.customer_email ?? '',
              '',
              UserRole.CUSTOMER,
              b.customer_id,
            )
          : undefined;

      return new Booking(
        b.customer_id,
        b.schedule_id,
        Number(b.quantity),
        Number(b.unit_price_snapshot),
        b.status,
        b.side_note,
        b.processed_by_id,
        b.confirmed_at ? ScheduleDetailRowDto.toDate(b.confirmed_at) : null,
        b.cancelled_at ? ScheduleDetailRowDto.toDate(b.cancelled_at) : null,
        b.rejected_at ? ScheduleDetailRowDto.toDate(b.rejected_at) : null,
        b.id,
        ScheduleDetailRowDto.toDate(b.created_at),
        ScheduleDetailRowDto.toDate(b.updated_at),
        customer,
        undefined,
        undefined,
        b.customer_email_snapshot ?? b.customer_email ?? '',
        b.service_name_snapshot ?? '',
        b.provider_name_snapshot ?? '',
        b.schedule_date_snapshot ?? '',
        Number(b.cancellation_fee_ratio ?? 0),
      );
    });

    return new ScheduleDetailDto(
      row.service_id,
      ScheduleDetailRowDto.toDateOnlyString(row.date),
      row.start_time,
      Number(row.duration),
      Number(row.total_slots),
      Number(row.booked_slots ?? 0),
      row.id,
      ScheduleDetailRowDto.toDate(row.created_at),
      ScheduleDetailRowDto.toDate(row.updated_at),
      service,
      bookings,
    );
  }

  private static toDate(value: Date | string): Date {
    return value instanceof Date ? value : new Date(value);
  }

  private static toDateOnlyString(value: Date | string): string {
    if (value instanceof Date) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    return value;
  }
}
