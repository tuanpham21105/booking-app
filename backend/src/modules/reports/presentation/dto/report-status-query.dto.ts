import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Matches, Min } from 'class-validator';

export class ReportStatusQueryDto {
  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'Ngày bắt đầu thống kê (định dạng YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'startDate phải là định dạng ngày hợp lệ' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'startDate phải có định dạng YYYY-MM-DD',
  })
  startDate?: string;

  @ApiPropertyOptional({
    example: '2026-11-30',
    description: 'Ngày kết thúc thống kê (định dạng YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'endDate phải là định dạng ngày hợp lệ' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'endDate phải có định dạng YYYY-MM-DD',
  })
  endDate?: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Lọc theo ID của một dịch vụ cụ thể',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'serviceId phải là số nguyên' })
  @Min(1, { message: 'serviceId phải lớn hơn hoặc bằng 1' })
  serviceId?: number;
}
