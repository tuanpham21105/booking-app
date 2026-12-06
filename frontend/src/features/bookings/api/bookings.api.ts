import { apiClient } from '@/lib/axios';
import type { PaginatedResponse } from '@/types/api';
import type {
  AllBookingsQueryParams,
  BookingDetail,
  BookingListItem,
  CancelBookingRequest,
  ConfirmBookingRequest,
  CreateBookingRequest,
  MyBookingsQueryParams,
  RejectBookingRequest,
} from '@/features/bookings/types/bookings.types';

export const bookingsApi = {
  async getMyBookings(
    params: MyBookingsQueryParams,
  ): Promise<PaginatedResponse<BookingListItem>> {
    const { data } = await apiClient.get<PaginatedResponse<BookingListItem>>(
      '/bookings/my-bookings',
      { params },
    );
    return data;
  },

  async getAllBookings(
    params: AllBookingsQueryParams,
  ): Promise<PaginatedResponse<BookingListItem>> {
    const { data } = await apiClient.get<PaginatedResponse<BookingListItem>>(
      '/bookings',
      { params },
    );
    return data;
  },

  async getBookingDetail(id: number): Promise<BookingDetail> {
    const { data } = await apiClient.get<BookingDetail>(`/bookings/${id}`);
    return data;
  },

  async createBooking(payload: CreateBookingRequest): Promise<BookingDetail> {
    const { data } = await apiClient.post<BookingDetail>('/bookings', payload);
    return data;
  },

  async confirmBooking(
    id: number,
    payload: ConfirmBookingRequest = {},
  ): Promise<BookingDetail> {
    const { data } = await apiClient.patch<BookingDetail>(
      `/bookings/${id}/confirm`,
      payload,
    );
    return data;
  },

  async rejectBooking(
    id: number,
    payload: RejectBookingRequest,
  ): Promise<BookingDetail> {
    const { data } = await apiClient.patch<BookingDetail>(
      `/bookings/${id}/reject`,
      payload,
    );
    return data;
  },

  async cancelBooking(
    id: number,
    payload: CancelBookingRequest,
  ): Promise<BookingDetail> {
    const { data } = await apiClient.patch<BookingDetail>(
      `/bookings/${id}/cancel`,
      payload,
    );
    return data;
  },
};
