import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus } from '../../domain/enums/booking-status.enum';

export class BookingListItemDto {
  @ApiProperty({ description: 'ID booking', example: 101 })
  id: number;

  @ApiPropertyOptional({
    description: 'ID khách hàng (null nếu tài khoản đã bị xóa)',
    example: 2,
    nullable: true,
  })
  customerId: number | null;

  @ApiPropertyOptional({
    description: 'Tên khách hàng (null nếu tài khoản đã bị xóa)',
    example: 'Nguyễn Văn A',
    nullable: true,
  })
  customerName?: string | null;

  @ApiPropertyOptional({
    description: 'Email khách hàng (lấy từ snapshot nếu tài khoản đã bị xóa)',
    example: 'customer1@gmail.com',
  })
  customerEmail?: string;

  @ApiPropertyOptional({ description: 'Tên dịch vụ', example: 'Thuê sân cầu lông VIP' })
  serviceName?: string;

  @ApiPropertyOptional({ description: 'Ngày diễn ra lịch hẹn', example: '2026-11-25' })
  date?: string;

  @ApiPropertyOptional({
    description: 'Thời gian bắt đầu (null nếu lịch đã bị xóa)',
    example: '08:00:00',
    nullable: true,
  })
  startTime?: string | null;

  @ApiProperty({ description: 'Số lượng chỗ đặt', example: 2 })
  quantity: number;

  @ApiProperty({ description: 'Tổng giá trị booking', example: 300000.0 })
  totalPrice: number;

  @ApiProperty({
    description: 'Trạng thái booking',
    enum: BookingStatus,
    example: BookingStatus.CONFIRMED,
  })
  status: BookingStatus;

  @ApiProperty({ description: 'Thời điểm tạo booking' })
  createdAt: Date;
}

export class BookingPaginationMetaDto {
  @ApiProperty({ description: 'Tổng số bản ghi', example: 1 })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số lượng bản ghi mỗi trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang', example: 1 })
  totalPages: number;

  @ApiProperty({ description: 'Có trang tiếp theo hay không', example: false })
  hasNextPage: boolean;

  @ApiProperty({ description: 'Có trang trước đó hay không', example: false })
  hasPreviousPage: boolean;
}

export class BookingPaginationResponseDto {
  @ApiProperty({ description: 'Danh sách booking', type: [BookingListItemDto] })
  data: BookingListItemDto[];

  @ApiProperty({ description: 'Thông tin phân trang', type: BookingPaginationMetaDto })
  meta: BookingPaginationMetaDto;

  static from(
    bookings: Booking[],
    total: number,
    page: number,
    limit: number,
  ): BookingPaginationResponseDto {
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      data: bookings.map((b) => ({
        id: b.id!,
        customerId: b.customerId ?? null,
        customerName: b.customer?.fullName ?? null,
        customerEmail: b.customer?.email ?? b.customerEmailSnapshot,
        serviceName: b.schedule?.service?.name ?? b.serviceNameSnapshot,
        date: b.schedule?.date ?? b.scheduleDateSnapshot,
        startTime: b.schedule?.startTime ?? null,
        quantity: b.quantity,
        totalPrice: b.totalPrice,
        status: b.status,
        createdAt: b.createdAt!,
      })),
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
