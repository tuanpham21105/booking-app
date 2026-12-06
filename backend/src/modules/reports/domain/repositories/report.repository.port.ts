import {
  BookingStatusFilter,
  BookingStatusStatItem,
  MonthlyRevenueRawItem,
} from '../types';

/**
 * Port trừu tượng định nghĩa các hành vi truy vấn số liệu thống kê & báo cáo.
 * Tầng Application chỉ phụ thuộc vào Port này, tuân thủ nguyên tắc Dependency Inversion (DIP).
 */
export abstract class ReportRepository {
  /**
   * Thống kê số lượng booking theo từng trạng thái dựa trên bộ lọc ngày tạo booking và dịch vụ (UC-12).
   */
  abstract getBookingsCountByStatus(
    filter: BookingStatusFilter,
  ): Promise<BookingStatusStatItem[]>;

  /**
   * Thống kê số lượng booking và doanh thu theo 12 tháng của năm đã chọn (UC-12, BR-03).
   * Doanh thu xác nhận tính theo created_at, phí hủy tính theo tháng phát sinh thao tác hủy cancelled_at.
   */
  abstract getMonthlyRevenue(year: number): Promise<MonthlyRevenueRawItem[]>;
}
