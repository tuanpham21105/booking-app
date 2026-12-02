import type { BookingStatus } from '@/features/bookings/types/bookings.types';

export interface BookingStatusReportQuery {
  startDate?: string;
  endDate?: string;
  serviceId?: number;
}

export interface StatusStatItem {
  count: number;
  percentage: number;
}

export interface ReportStatusResponse {
  filters: {
    startDate: string | null;
    endDate: string | null;
    serviceId: number | null;
  };
  summary: {
    totalBookings: number;
    byStatus: Record<BookingStatus, StatusStatItem>;
  };
}

export interface MonthlyRevenueItem {
  month: number;
  totalBookings: number;
  confirmedBookingsCount: number;
  customerCancelledBookingsCount: number;
  confirmedRevenue: number;
  cancellationFeeRevenue: number;
  totalRevenue: number;
}

export interface ReportMonthlyRevenueResponse {
  year: number;
  totalYearRevenue: number;
  totalYearBookings: number;
  months: MonthlyRevenueItem[];
}
