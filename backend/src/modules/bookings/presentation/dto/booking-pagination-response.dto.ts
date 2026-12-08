import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus } from '../../domain/enums/booking-status.enum';

export class BookingListItemDto {
  @ApiProperty({ description: 'ID booking', example: 101 })
  id: number;

  @ApiProperty({ description: 'ID khách hàng', example: 2 })
  customerId: number | null;

  @ApiPropertyOptional({ description: 'Tên khách hàng', example: 'Nguyễn Văn A' })
  customerName?: string;

  @ApiPropertyOptional({ description: 'Tên dịch vụ', example: 'Thuê sân cầu lông VIP' })
  serviceName?: string;

  @ApiPropertyOptional({ description: 'Ngày diễn ra lịch hẹn', example: '2026-11-25' })
  date?: string;

  @ApiPropertyOptional({ description: 'Thời gian bắt đầu', example: '08:00:00' })
  startTime?: string;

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
        customerId: b.customerId,
        customerName: b.customer?.fullName,
        serviceName: b.schedule?.service?.name,
        date: b.schedule?.date,
        startTime: b.schedule?.startTime,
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
