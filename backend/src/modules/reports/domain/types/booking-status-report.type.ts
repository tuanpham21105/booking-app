import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';

/**
 * Bộ lọc cho báo cáo thống kê trạng thái booking.
 * Lọc theo thời điểm tạo booking (created_at) và ID dịch vụ.
 */
export interface BookingStatusFilter {
  startDate?: string;
  endDate?: string;
  serviceId?: number;
}

/**
 * Thống kê số lượng theo từng trạng thái booking trích xuất từ CSDL.
 */
export interface BookingStatusStatItem {
  status: BookingStatus;
  count: number;
}
