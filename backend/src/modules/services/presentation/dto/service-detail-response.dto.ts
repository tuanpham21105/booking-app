import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Schedule } from '../../../schedules';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';
import { UserRole } from '../../../users/domain/enums/user-role.enum';

export class ServiceProviderSummaryDto {
  @ApiProperty({ description: 'ID nhà cung cấp', example: 1 })
  id: number;

  @ApiProperty({
    description: 'Tên nhà cung cấp',
    example: 'Trung Tâm Thể Thao Pegasus',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Mô tả nhà cung cấp',
    example: 'Cung cấp hệ thống sân cầu lông và tennis chuẩn quốc tế.',
  })
  description?: string | null;
}

export class ServiceScheduleDto {
  constructor (id: number, date: string, startTime: string, duration: number, totalSlots: number, bookedSlots: number, availableSlots: number) {
    this.id = id
    this.date = date
    this.startTime = startTime
    this.duration =duration
    this.totalSlots =totalSlots
    this.bookedSlots =bookedSlots
    this.availableSlots =availableSlots
  }
  
  @ApiProperty({ description: 'ID lịch hẹn', example: 1 })
  id: number;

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
}

export class ServiceDetailResponseDto {
  @ApiProperty({ description: 'ID dịch vụ', example: 1 })
  id: number;

  @ApiProperty({ description: 'ID nhà cung cấp sở hữu', example: 1 })
  providerId: number;

  @ApiProperty({ description: 'Tên dịch vụ', example: 'Thuê sân cầu lông VIP' })
  name: string;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết nội dung dịch vụ',
    example: 'Sân trải thảm đạt tiêu chuẩn thi đấu quốc tế.',
  })
  description?: string | null;

  @ApiProperty({ description: 'Đơn giá niêm yết (VNĐ)', example: 150000 })
  price: number;

  @ApiPropertyOptional({
    description: 'Thời điểm tạo bản ghi',
    example: '2026-11-24T08:30:00.000Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Thời điểm cập nhật gần nhất',
    example: '2026-11-24T08:30:00.000Z',
  })
  updatedAt?: Date;

  @ApiPropertyOptional({
    description: 'Thông tin nhà cung cấp sở hữu',
    type: ServiceProviderSummaryDto,
  })
  provider?: ServiceProviderSummaryDto;

  @ApiProperty({
    description:
      'Danh sách các lịch hẹn còn trống sắp diễn ra (Giai đoạn 5 triển khai chi tiết)',
    type: ServiceScheduleDto
  })
  upcomingSchedules: ServiceScheduleDto[] | undefined;

  static toServiceSchedules(schedules: Schedule[] | null) : ServiceScheduleDto[] | undefined {
    if (!schedules)
      return undefined;

    return schedules.map((s) => {
      const bookedSlots = s.bookings
        ? s.bookings
            .filter(
              (b) =>
                b.status === BookingStatus.PENDING ||
                b.status === BookingStatus.CONFIRMED,
            )
            .reduce((sum, b) => sum + b.quantity, 0)
        : 0;

      return {
        id: s.id!,
        date: s.date,
        startTime: s.startTime,
        duration: s.duration,
        totalSlots: s.totalSlots,
        bookedSlots,
        availableSlots: Math.max(0, s.totalSlots - bookedSlots),
      };
    })
  }
}
