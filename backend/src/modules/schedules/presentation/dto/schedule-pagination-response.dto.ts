import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Schedule } from '../../domain/entities/schedule.entity';
import { ScheduleDetailDto } from '../../domain/dto';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';
import { ScheduleBookingItemDto } from './schedule-booking-item.dto';
import { AuthenticatedUserPayload } from '../../../auth/application/dto/authentication-user-payload.dto';
import { UserRole } from '../../../users/domain/enums/user-role.enum';

export class ScheduleListItemDto {
  @ApiProperty({ description: 'ID lịch hẹn', example: 1 })
  id: number;

  @ApiProperty({ description: 'ID dịch vụ', example: 1 })
  serviceId: number;

  @ApiPropertyOptional({
    description: 'Tên dịch vụ',
    example: 'Thuê sân cầu lông VIP',
  })
  serviceName?: string;

  @ApiProperty({ description: 'Ngày diễn ra lịch hẹn', example: '2026-11-25' })
  date: string;

  @ApiProperty({ description: 'Thời gian bắt đầu khung giờ', example: '08:00:00' })
  startTime: string;

  @ApiProperty({ description: 'Thời lượng diễn ra (giờ)', example: 2 })
  duration: number;

  @ApiProperty({ description: 'Tổng số chỗ tối đa trong khung giờ', example: 5 })
  totalSlots: number;

  @ApiProperty({ description: 'Số chỗ đã được đặt', example: 0 })
  bookedSlots: number;

  @ApiProperty({ description: 'Số chỗ còn trống', example: 5 })
  availableSlots: number;

  @ApiProperty({
    description: 'Danh sách đặt chỗ thuộc khung giờ lịch theo phân quyền (BR-06)',
    type: [ScheduleBookingItemDto],
  })
  bookings: ScheduleBookingItemDto[];

  static fromEntity(
    s: Schedule,
    user?: AuthenticatedUserPayload,
  ): ScheduleListItemDto {
    const bookedSlots = s.bookings
      ? s.bookings
          .filter(
            (b) =>
              b.status === BookingStatus.PENDING ||
              b.status === BookingStatus.CONFIRMED,
          )
          .reduce((sum, b) => sum + b.quantity, 0)
      : 0;

    let bookings: ScheduleBookingItemDto[] = [];
    if (user?.role === UserRole.STAFF || user?.role === UserRole.ADMIN) {
      bookings = (s.bookings ?? []).map((b) =>
        ScheduleBookingItemDto.fromEntity(b),
      );
    } else if (user?.role === UserRole.CUSTOMER && user.id) {
      bookings = (s.bookings ?? [])
        .filter((b) => b.customerId === user.id)
        .map((b) => ScheduleBookingItemDto.fromEntity(b));
    }

    return {
      id: s.id!,
      serviceId: s.serviceId,
      serviceName: s.service?.name,
      date: s.date,
      startTime: s.startTime,
      duration: s.duration,
      totalSlots: s.totalSlots,
      bookedSlots,
      availableSlots: Math.max(0, s.totalSlots - bookedSlots),
      bookings,
    };
  }

  static fromTimelineDetail(
    s: ScheduleDetailDto,
    user?: AuthenticatedUserPayload,
  ): ScheduleListItemDto {
    const bookedSlots = s.bookedSlots;
    const bookings =
      user?.role === UserRole.CUSTOMER && user.id
        ? (s.bookings ?? [])
            .filter((b) => b.customerId === user.id)
            .slice(0, 1)
            .map((b) => ScheduleBookingItemDto.fromEntity(b))
        : [];

    return {
      id: s.id!,
      serviceId: s.serviceId,
      serviceName: s.service?.name,
      date: s.date,
      startTime: s.startTime,
      duration: s.duration,
      totalSlots: s.totalSlots,
      bookedSlots,
      availableSlots: Math.max(0, s.totalSlots - bookedSlots),
      bookings,
    };
  }
}

export class SchedulePaginationMetaDto {
  @ApiProperty({ description: 'Tổng số bản ghi', example: 1 })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số lượng bản ghi trên một trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang', example: 1 })
  totalPages: number;

  @ApiProperty({ description: 'Có trang tiếp theo hay không', example: false })
  hasNextPage: boolean;

  @ApiProperty({ description: 'Có trang trước đó hay không', example: false })
  hasPreviousPage: boolean;
}

export class SchedulePaginationResponseDto {
  @ApiProperty({ description: 'Danh sách lịch hẹn', type: [ScheduleListItemDto] })
  data: ScheduleListItemDto[];

  @ApiProperty({
    description: 'Thông tin phân trang',
    type: SchedulePaginationMetaDto,
  })
  meta: SchedulePaginationMetaDto;

  static from(
    schedules: Schedule[],
    total: number,
    page: number,
    limit: number,
    user?: AuthenticatedUserPayload,
  ): SchedulePaginationResponseDto {
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      data: schedules.map((s) => ScheduleListItemDto.fromEntity(s, user)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
