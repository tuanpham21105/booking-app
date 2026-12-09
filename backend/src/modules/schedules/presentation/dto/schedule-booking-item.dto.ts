import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Booking } from '../../../bookings/domain/entities/booking.entity';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';

/**
 * Đối tượng biểu diễn thông tin booking nằm trong lịch hẹn (sử dụng trong ScheduleDetailDto và SchedulePaginationResponseDto - BR-06).
 */
export class ScheduleBookingItemDto {
  @ApiProperty({ description: 'ID booking', example: 101 })
  id: number;

  @ApiPropertyOptional({
    description: 'ID khách hàng đặt lịch (null nếu tài khoản đã bị xóa)',
    example: 2,
    nullable: true,
  })
  customerId: number | null;

  @ApiPropertyOptional({
    description: 'Họ và tên khách hàng (null nếu tài khoản đã bị xóa)',
    example: 'Nguyễn Văn A',
    nullable: true,
  })
  customerName: string | null;

  @ApiProperty({
    description: 'Địa chỉ email khách hàng',
    example: 'customer1@gmail.com',
  })
  customerEmail: string;

  @ApiProperty({ description: 'Số lượng chỗ đã đặt trong booking', example: 2 })
  quantity: number;

  @ApiProperty({
    description: 'Đơn giá dịch vụ snapshot tại thời điểm đặt lịch',
    example: 150000,
  })
  unitPriceSnapshot: number;

  @ApiProperty({
    description: 'Tổng giá trị của booking (unitPriceSnapshot * quantity)',
    example: 300000,
  })
  totalPrice: number;

  @ApiProperty({
    description: 'Trạng thái booking',
    enum: BookingStatus,
    example: BookingStatus.CONFIRMED,
  })
  status: BookingStatus;

  @ApiPropertyOptional({
    description: 'Ghi chú kèm theo booking',
    example: 'Khách hàng ghi chú lấy sân số 2',
    nullable: true,
  })
  sideNote?: string | null;

  @ApiProperty({
    description: 'Thời điểm tạo booking (ISO-8601)',
    example: '2026-11-24T09:05:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Thời điểm cập nhật booking gần nhất (ISO-8601)',
    example: '2026-11-24T09:15:00.000Z',
  })
  updatedAt: Date;

  static fromEntity(booking: Booking): ScheduleBookingItemDto {
    const dto = new ScheduleBookingItemDto();
    dto.id = booking.id!;
    dto.customerId = booking.customerId ?? null;
    dto.customerName = booking.customer?.fullName ?? null;
    dto.customerEmail = booking.customer?.email ?? booking.customerEmailSnapshot;
    dto.quantity = booking.quantity;
    dto.unitPriceSnapshot = Number(booking.unitPriceSnapshot);
    dto.totalPrice = booking.totalPrice;
    dto.status = booking.status;
    dto.sideNote = booking.sideNote ?? null;
    dto.createdAt = booking.createdAt!;
    dto.updatedAt = booking.updatedAt!;
    return dto;
  }
}
