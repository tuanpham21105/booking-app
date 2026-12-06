import { ApiProperty } from '@nestjs/swagger';

export class BookingStatusItemDto {
  @ApiProperty({ example: 80, description: 'Số lượng booking ở trạng thái này' })
  count: number;

  @ApiProperty({
    example: 66.67,
    description: 'Tỷ lệ % phân bổ của trạng thái (làm tròn 2 chữ số thập phân)',
  })
  percentage: number;
}

export class BookingByStatusDto {
  @ApiProperty({ type: BookingStatusItemDto })
  PENDING: BookingStatusItemDto;

  @ApiProperty({ type: BookingStatusItemDto })
  CONFIRMED: BookingStatusItemDto;

  @ApiProperty({ type: BookingStatusItemDto })
  CANCELLED: BookingStatusItemDto;

  @ApiProperty({ type: BookingStatusItemDto })
  REJECTED: BookingStatusItemDto;
}

export class ReportStatusFilterResponseDto {
  @ApiProperty({
    example: '2026-11-01',
    nullable: true,
    description: 'Ngày bắt đầu lọc',
  })
  startDate: string | null;

  @ApiProperty({
    example: '2026-11-30',
    nullable: true,
    description: 'Ngày kết thúc lọc',
  })
  endDate: string | null;

  @ApiProperty({
    example: null,
    nullable: true,
    description: 'ID dịch vụ lọc',
  })
  serviceId: number | null;
}

export class ReportStatusSummaryResponseDto {
  @ApiProperty({
    example: 120,
    description: 'Tổng số lượng booking trong khoảng thời gian và dịch vụ đã chọn',
  })
  totalBookings: number;

  @ApiProperty({ type: BookingByStatusDto })
  byStatus: BookingByStatusDto;
}

export class ReportStatusResponseDto {
  @ApiProperty({ type: ReportStatusFilterResponseDto })
  filters: ReportStatusFilterResponseDto;

  @ApiProperty({ type: ReportStatusSummaryResponseDto })
  summary: ReportStatusSummaryResponseDto;
}
