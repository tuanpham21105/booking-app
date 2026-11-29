export interface BookingStatusDetail {
  count: number;
  percentage: number;
}

export interface ReportStatusSummary {
  totalBookings: number;
  byStatus: {
    PENDING: BookingStatusDetail;
    CONFIRMED: BookingStatusDetail;
    CANCELLED: BookingStatusDetail;
    REJECTED: BookingStatusDetail;
  };
}

export interface ReportStatusFilterDto {
  startDate?: string | null;
  endDate?: string | null;
  serviceId?: number | null;
}

export interface ReportStatusResult {
  filters: ReportStatusFilterDto;
  summary: ReportStatusSummary;
}
