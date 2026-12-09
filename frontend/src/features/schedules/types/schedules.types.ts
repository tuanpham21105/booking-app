export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED';

export interface ScheduleBookingItem {
  id: number;
  customerId: number | null;
  customerName: string | null;
  customerEmail: string;
  quantity: number;
  unitPriceSnapshot: number;
  totalPrice: number;
  status: BookingStatus;
  sideNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleItem {
  id: number;
  serviceId: number;
  serviceName?: string;
  date: string;
  startTime: string;
  duration: number;
  totalSlots: number;
  bookedSlots: number;
  availableSlots: number;
  bookings: ScheduleBookingItem[];
  createdAt?: string;
  updatedAt?: string;
}

export type ScheduleDetail = ScheduleItem;

export interface SchedulesQueryParams {
  page?: number;
  limit?: number;
  serviceId?: number;
  date?: string;
  fromDate?: string;
  toDate?: string;
}

export interface SchedulesTimelineQueryParams {
  serviceIds: number[];
  fromDate: string;
  toDate: string;
}

export interface ScheduleTimelineResponse {
  data: ScheduleItem[];
}

export interface CreateScheduleRequest {
  serviceId: number;
  date: string;
  startTime: string;
  duration: number;
  totalSlots: number;
}

export interface UpdateScheduleRequest {
  startTime?: string;
  duration?: number;
  totalSlots?: number;
}

export interface SuccessMessageResponse {
  success: boolean;
  message: string;
}
