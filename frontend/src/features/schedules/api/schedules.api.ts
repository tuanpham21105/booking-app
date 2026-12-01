import { apiClient } from '@/lib/axios';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateScheduleRequest,
  ScheduleDetail,
  ScheduleItem,
  SchedulesQueryParams,
  SuccessMessageResponse,
  UpdateScheduleRequest,
} from '@/features/schedules/types/schedules.types';

export const schedulesApi = {
  async getSchedules(
    params: SchedulesQueryParams,
  ): Promise<PaginatedResponse<ScheduleItem>> {
    const response = await apiClient.get<PaginatedResponse<ScheduleItem>>(
      '/schedules',
      { params },
    );
    return response.data;
  },

  async getScheduleDetail(id: number): Promise<ScheduleDetail> {
    const response = await apiClient.get<ScheduleDetail>(`/schedules/${id}`);
    return response.data;
  },

  async createSchedule(payload: CreateScheduleRequest): Promise<ScheduleDetail> {
    const response = await apiClient.post<ScheduleDetail>('/schedules', payload);
    return response.data;
  },

  async updateSchedule(
    id: number,
    payload: UpdateScheduleRequest,
  ): Promise<ScheduleDetail> {
    const response = await apiClient.patch<ScheduleDetail>(
      `/schedules/${id}`,
      payload,
    );
    return response.data;
  },

  async deleteSchedule(id: number): Promise<SuccessMessageResponse> {
    const response = await apiClient.delete<SuccessMessageResponse>(
      `/schedules/${id}`,
    );
    return response.data;
  },
};
