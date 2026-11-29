/**
 * Thống kê doanh thu và số lượng booking thô theo từng tháng trong năm (UC-12, BR-03).
 * - confirmedRevenue: Tính theo năm và tháng của ngày tạo booking (created_at).
 * - cancellationFeeRevenue: Tính theo năm và tháng của ngày phát sinh thao tác hủy (cancelled_at).
 */
export interface MonthlyRevenueRawItem {
  month: number;
  totalBookings: number;
  confirmedBookingsCount: number;
  customerCancelledBookingsCount: number;
  confirmedRevenue: number;
  cancellationFeeRevenue: number;
}
