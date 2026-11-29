export interface MonthlyRevenueItem {
  month: number;
  totalBookings: number;
  confirmedBookingsCount: number;
  customerCancelledBookingsCount: number;
  confirmedRevenue: number;
  cancellationFeeRevenue: number;
  totalRevenue: number;
}

export interface ReportMonthlyRevenueResult {
  year: number;
  totalYearRevenue: number;
  totalYearBookings: number;
  months: MonthlyRevenueItem[];
}
