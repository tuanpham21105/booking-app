import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Can } from '@nestjs/authorization';
import { RolePolicy } from '../../../../common';
import { UserRole } from '../../../users';
import { ReportsService } from '../../application/services/reports.service';
import {
  ReportMonthlyRevenueQueryDto,
  ReportMonthlyRevenueResponseDto,
  ReportStatusQueryDto,
  ReportStatusResponseDto,
} from '../dto';

@ApiBearerAuth()
@ApiTags('Reports')
@Controller('reports')
@Can(RolePolicy, 'hasRole', () => [[UserRole.STAFF, UserRole.ADMIN]])
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  /**
   * Báo cáo thống kê booking theo trạng thái (UC-12).
   * Quyền hạn: Staff, Admin.
   */
  @Get('bookings-by-status')
  @ApiOperation({
    summary: 'Báo cáo thống kê booking theo trạng thái (UC-12)',
    description:
      'Nhân viên xem tổng hợp số lượng và tỷ lệ % các booking theo từng trạng thái (PENDING, CONFIRMED, CANCELLED, REJECTED), hỗ trợ lọc theo khoảng ngày tạo và dịch vụ.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Báo cáo tổng hợp số lượng và tỷ lệ % phân bổ theo trạng thái',
    type: ReportStatusResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Khoảng thời gian không hợp lệ (startDate > endDate)',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập hoặc token không hợp lệ',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Không có quyền truy cập (yêu cầu quyền Staff hoặc Admin)',
  })
  async getBookingsByStatus(
    @Query() query: ReportStatusQueryDto,
  ): Promise<ReportStatusResponseDto> {
    return await this.reportsService.getBookingsStatusReport(query);
  }

  /**
   * Báo cáo doanh thu và booking theo tháng (UC-12, BR-03).
   * Quyền hạn: Staff, Admin.
   */
  @Get('monthly-revenue')
  @ApiOperation({
    summary: 'Báo cáo doanh thu và booking theo tháng (UC-12, BR-03)',
    description:
      'Nhân viên xem báo cáo số lượng booking và tổng doanh thu thực tế theo từng tháng trong năm đã chọn.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Bảng thống kê chi tiết 12 tháng về số lượng booking và doanh thu thực tế',
    type: ReportMonthlyRevenueResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Tham số year không hợp lệ hoặc thiếu',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa đăng nhập hoặc token không hợp lệ',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Không có quyền truy cập (yêu cầu quyền Staff hoặc Admin)',
  })
  async getMonthlyRevenue(
    @Query() query: ReportMonthlyRevenueQueryDto,
  ): Promise<ReportMonthlyRevenueResponseDto> {
    return await this.reportsService.getMonthlyRevenueReport(query.year);
  }
}
