import { apiClient } from '@/lib/axios';
import type {
  BookingStatusReportQuery,
  ReportMonthlyRevenueResponse,
  ReportStatusResponse,
} from '@/features/reports/types/reports.types';

export const reportsApi = {
  async getBookingsByStatus(
    params: BookingStatusReportQuery,
  ): Promise<ReportStatusResponse> {
    const { data } = await apiClient.get<ReportStatusResponse>(
      '/reports/bookings-by-status',
      { params },
    );
    return data;
  },

  async getMonthlyRevenue(
    year: number,
  ): Promise<ReportMonthlyRevenueResponse> {
    const { data } = await apiClient.get<ReportMonthlyRevenueResponse>(
      '/reports/monthly-revenue',
      { params: { year } },
    );
    return data;
  },
};
