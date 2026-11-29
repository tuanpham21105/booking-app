import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { BookingStatus } from '../../domain/enums/booking-status.enum';

export class BookingQueryDto {
  @ApiPropertyOptional({ description: 'Trang hiện tại (mặc định: 1)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Số lượng bản ghi mỗi trang (mặc định: 10)', example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái booking',
    enum: BookingStatus,
    example: BookingStatus.PENDING,
  })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ description: 'Lọc theo ID dịch vụ', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  serviceId?: number;

  @ApiPropertyOptional({ description: 'Lọc theo ID khách hàng', example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  customerId?: number;

  @ApiPropertyOptional({
    description: 'Lọc theo ngày diễn ra lịch hẹn (YYYY-MM-DD)',
    example: '2026-11-25',
  })
  @IsOptional()
  @IsDateString({}, { message: 'date phải có định dạng YYYY-MM-DD' })
  date?: string;
}
