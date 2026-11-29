import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus, CancelledByRole } from '../../domain/enums';

export class BookingScheduleDetailDto {
  @ApiProperty({ description: 'ID dịch vụ', example: 1 })
  serviceId: number;

  @ApiPropertyOptional({ description: 'Tên dịch vụ', example: 'Thuê sân cầu lông VIP' })
  serviceName?: string;

  @ApiPropertyOptional({ description: 'Tên nhà cung cấp', example: 'Trung Tâm Thể Thao Pegasus' })
  providerName?: string;

  @ApiProperty({ description: 'Ngày diễn ra lịch hẹn', example: '2026-11-25' })
  date: string;

  @ApiProperty({ description: 'Thời gian bắt đầu khung giờ', example: '08:00:00' })
  startTime: string;

  @ApiProperty({ description: 'Thời lượng diễn ra (giờ)', example: 2 })
  duration: number;
}

export class BookingDetailResponseDto {
  @ApiProperty({ description: 'ID booking', example: 101 })
  id: number;

  @ApiProperty({ description: 'ID khách hàng', example: 2 })
  customerId: number;

  @ApiPropertyOptional({ description: 'Họ và tên khách hàng', example: 'Nguyễn Văn A' })
  customerName?: string;

  @ApiPropertyOptional({ description: 'Email khách hàng', example: 'customer1@gmail.com' })
  customerEmail?: string;

  @ApiProperty({ description: 'ID lịch hẹn', example: 1 })
  scheduleId: number;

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

  @ApiPropertyOptional({ description: 'ID người thực hiện thao tác hủy', example: null })
  cancelledById?: number | null;

  @ApiPropertyOptional({
    description: 'Vai trò người thực hiện hủy',
    enum: CancelledByRole,
    example: null,
  })
  cancelledByRole?: CancelledByRole | null;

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
    dto.customerId = booking.customerId;
    dto.customerName = booking.customer?.fullName;
    dto.customerEmail = booking.customer?.email;
    dto.scheduleId = booking.scheduleId;
    dto.schedule = {
      serviceId: booking.schedule?.serviceId ?? 0,
      serviceName: booking.schedule?.service?.name,
      providerName: booking.schedule?.service?.provider?.name,
      date: booking.schedule?.date ?? '',
      startTime: booking.schedule?.startTime ?? '',
      duration: booking.schedule?.duration ?? 0,
    };
    dto.quantity = booking.quantity;
    dto.unitPriceSnapshot = Number(booking.unitPriceSnapshot);
    dto.totalPrice = booking.totalPrice;
    dto.status = booking.status;
    dto.sideNote = booking.sideNote;
    dto.cancellationFee = booking.cancellationFee;
    dto.cancelledById = booking.cancelledById;
    dto.cancelledByRole = booking.cancelledByRole;
    dto.confirmedAt = booking.confirmedAt;
    dto.cancelledAt = booking.cancelledAt;
    dto.rejectedAt = booking.rejectedAt;
    dto.createdAt = booking.createdAt!;
    dto.updatedAt = booking.updatedAt!;
    return dto;
  }
}
