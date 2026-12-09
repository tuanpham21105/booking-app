import type { BookingStatus } from '@/features/schedules/types/schedules.types';

export type { BookingStatus };

export type CancelledByRole = 'CUSTOMER' | 'STAFF';

export interface BookingListItem {
  id: number;
  customerId: number | null;
  customerName?: string | null;
  customerEmail?: string;
  serviceName?: string;
  date?: string;
  startTime?: string | null;
  quantity: number;
  totalPrice: number;
  status: BookingStatus;
  createdAt: string;
}

export interface BookingScheduleSummary {
  serviceId: number | null;
  serviceName?: string;
  providerName?: string;
  date: string;
  startTime: string | null;
  duration: number | null;
}

export interface BookingDetail {
  id: number;
  customerId: number | null;
  customerName?: string | null;
  customerEmail?: string;
  scheduleId: number | null;
  schedule: BookingScheduleSummary;
  quantity: number;
  unitPriceSnapshot: number;
  totalPrice: number;
  status: BookingStatus;
  sideNote?: string | null;
  cancellationFee: number;
  processedById?: number | null;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  rejectedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MyBookingsQueryParams {
  page?: number;
  limit?: number;
  status?: BookingStatus;
}

export interface AllBookingsQueryParams extends MyBookingsQueryParams {
  serviceId?: number;
  customerId?: number;
  date?: string;
}

export interface CreateBookingRequest {
  scheduleId: number;
  quantity: number;
}

export interface ConfirmBookingRequest {
  sideNote?: string;
}

export interface RejectBookingRequest {
  reason: string;
}

export interface CancelBookingRequest {
  reason: string;
}
