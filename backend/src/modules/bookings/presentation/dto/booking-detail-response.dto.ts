import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus } from '../../domain/enums';

export class BookingScheduleDetailDto {
  @ApiPropertyOptional({
    description: 'ID dịch vụ (null nếu lịch/dịch vụ đã bị xóa)',
    example: 1,
    nullable: true,
  })
  serviceId: number | null;

  @ApiPropertyOptional({ description: 'Tên dịch vụ', example: 'Thuê sân cầu lông VIP' })
  serviceName?: string;

  @ApiPropertyOptional({ description: 'Tên nhà cung cấp', example: 'Trung Tâm Thể Thao Pegasus' })
  providerName?: string;

  @ApiProperty({ description: 'Ngày diễn ra lịch hẹn', example: '2026-11-25' })
  date: string;

  @ApiPropertyOptional({
    description: 'Thời gian bắt đầu khung giờ (null nếu lịch đã bị xóa)',
    example: '08:00:00',
    nullable: true,
  })
  startTime: string | null;

  @ApiPropertyOptional({
    description: 'Thời lượng diễn ra (giờ, null nếu lịch đã bị xóa)',
    example: 2,
    nullable: true,
  })
  duration: number | null;
}

export class BookingDetailResponseDto {
  @ApiProperty({ description: 'ID booking', example: 101 })
  id: number;

  @ApiPropertyOptional({
    description: 'ID khách hàng (null nếu tài khoản đã bị xóa)',
    example: 2,
    nullable: true,
  })
  customerId: number | null;

  @ApiPropertyOptional({
    description: 'Họ và tên khách hàng (null nếu tài khoản đã bị xóa)',
    example: 'Nguyễn Văn A',
    nullable: true,
  })
  customerName?: string | null;

  @ApiPropertyOptional({ description: 'Email khách hàng', example: 'customer1@gmail.com' })
  customerEmail?: string;

  @ApiPropertyOptional({
    description: 'ID lịch hẹn (null nếu lịch/dịch vụ/nhà cung cấp đã bị xóa)',
    example: 1,
    nullable: true,
  })
  scheduleId: number | null;

  @ApiProperty({ description: 'Thông tin lịch hẹn', type: BookingScheduleDetailDto })
  schedule: BookingScheduleDetailDto;

  @ApiProperty({ description: 'Số lượng chỗ đã đặt', example: 2 })
  quantity: number;

  @ApiProperty({ description: 'Đơn giá dịch vụ snapshot tại thời điểm đặt', example: 150000.0 })
  unitPriceSnapshot: number;

  @ApiProperty({ description: 'Tổng giá trị booking = quantity * unitPriceSnapshot', example: 300000.0 })
  totalPrice: number;

  @ApiProperty({
    description: 'Trạng thái booking',
    enum: BookingStatus,
    example: BookingStatus.CONFIRMED,
  })
  status: BookingStatus;

  @ApiPropertyOptional({ description: 'Ghi chú cho booking', example: 'Khách hàng ghi chú lấy sân số 2' })
  sideNote?: string | null;

  @ApiProperty({
    description: 'Phí hủy tính theo chính sách BR-03 (10% nếu Khách hủy khi CONFIRMED, 0 nếu PENDING hoặc Staff hủy)',
    example: 0.0,
  })
  cancellationFee: number;

  @ApiPropertyOptional({
    description:
      'ID người cuối cùng thực hiện thao tác xử lý booking (confirm, reject, cancel)',
    example: null,
  })
  processedById?: number | null;

  @ApiPropertyOptional({ description: 'Thời điểm nhân viên xác nhận duyệt booking' })
  confirmedAt?: Date | null;

  @ApiPropertyOptional({ description: 'Thời điểm booking bị hủy' })
  cancelledAt?: Date | null;

  @ApiPropertyOptional({ description: 'Thời điểm nhân viên từ chối booking' })
  rejectedAt?: Date | null;

  @ApiProperty({ description: 'Thời điểm tạo booking' })
  createdAt: Date;

  @ApiProperty({ description: 'Thời điểm cập nhật gần nhất' })
  updatedAt: Date;

  static fromEntity(booking: Booking): BookingDetailResponseDto {
    const dto = new BookingDetailResponseDto();
    dto.id = booking.id!;
    dto.customerId = booking.customerId ?? null;
    dto.customerName = booking.customer?.fullName ?? null;
    dto.customerEmail = booking.customer?.email ?? booking.customerEmailSnapshot;
    dto.scheduleId = booking.scheduleId ?? null;
    dto.schedule = {
      serviceId: booking.schedule?.serviceId ?? null,
      serviceName: booking.schedule?.service?.name ?? booking.serviceNameSnapshot,
      providerName:
        booking.schedule?.service?.provider?.name ?? booking.providerNameSnapshot,
      date: booking.schedule?.date ?? booking.scheduleDateSnapshot,
      startTime: booking.schedule?.startTime ?? null,
      duration: booking.schedule?.duration ?? null,
    };
    dto.quantity = booking.quantity;
    dto.unitPriceSnapshot = Number(booking.unitPriceSnapshot);
    dto.totalPrice = booking.totalPrice;
    dto.status = booking.status;
    dto.sideNote = booking.sideNote;
    dto.cancellationFee = booking.cancellationFee;
    dto.processedById = booking.processedById;
    dto.confirmedAt = booking.confirmedAt;
    dto.cancelledAt = booking.cancelledAt;
    dto.rejectedAt = booking.rejectedAt;
    dto.createdAt = booking.createdAt!;
    dto.updatedAt = booking.updatedAt!;
    return dto;
  }
}
