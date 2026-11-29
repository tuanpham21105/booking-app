import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class ReportMonthlyRevenueQueryDto {
  @ApiProperty({
    example: 2026,
    description: 'Năm cần xem báo cáo doanh thu (định dạng YYYY)',
  })
  @Type(() => Number)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(1000, { message: 'year phải từ năm 1000 trở lên' })
  @Max(9999, { message: 'year không được vượt quá năm 9999' })
  year: number;
}
