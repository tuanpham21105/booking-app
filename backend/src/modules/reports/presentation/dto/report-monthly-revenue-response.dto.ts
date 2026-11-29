import { ApiProperty } from '@nestjs/swagger';

export class MonthlyRevenueItemDto {
  @ApiProperty({ example: 1, description: 'Tháng trong năm (1 - 12)' })
  month: number;

  @ApiProperty({
    example: 70,
    description: 'Tổng số lượng booking được tạo trong tháng',
  })
  totalBookings: number;

  @ApiProperty({
    example: 60,
    description: 'Số lượng booking có trạng thái CONFIRMED được tạo trong tháng',
  })
  confirmedBookingsCount: number;

  @ApiProperty({
    example: 5,
    description:
      'Số lượng booking bị khách hàng hủy sau khi đã xác nhận phát sinh trong tháng',
  })
  customerCancelledBookingsCount: number;

  @ApiProperty({
    example: 12000000.0,
    description: 'Tổng doanh thu từ các booking CONFIRMED',
  })
  confirmedRevenue: number;

  @ApiProperty({
    example: 100000.0,
    description: 'Tổng phí phạt hủy (10%) thu được phát sinh trong tháng',
  })
  cancellationFeeRevenue: number;

  @ApiProperty({
    example: 12100000.0,
    description:
      'Tổng doanh thu thực tế của tháng (confirmedRevenue + cancellationFeeRevenue)',
  })
  totalRevenue: number;
}

export class ReportMonthlyRevenueResponseDto {
  @ApiProperty({ example: 2026, description: 'Năm thống kê doanh thu' })
  year: number;

  @ApiProperty({
    example: 145200000.0,
    description: 'Tổng doanh thu thực tế của cả năm',
  })
  totalYearRevenue: number;

  @ApiProperty({
    example: 850,
    description: 'Tổng số lượng booking được tạo trong cả năm',
  })
  totalYearBookings: number;

  @ApiProperty({
    type: [MonthlyRevenueItemDto],
    description: 'Bảng thống kê chi tiết 12 tháng về số lượng booking và doanh thu',
  })
  months: MonthlyRevenueItemDto[];
}
