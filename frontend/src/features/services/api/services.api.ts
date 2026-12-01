import { apiClient } from '@/lib/axios';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateServiceRequest,
  ServiceDetail,
  ServiceItem,
  ServicesQueryParams,
  SuccessMessageResponse,
  UpdateServiceRequest,
} from '@/features/services/types/services.types';

export const servicesApi = {
  async getServices(
    params: ServicesQueryParams,
  ): Promise<PaginatedResponse<ServiceItem>> {
    const response = await apiClient.get<PaginatedResponse<ServiceItem>>(
      '/services',
      { params },
    );
    return response.data;
  },

  async getServiceDetail(id: number): Promise<ServiceDetail> {
    const response = await apiClient.get<ServiceDetail>(`/services/${id}`);
    return response.data;
  },

  async createService(payload: CreateServiceRequest): Promise<ServiceDetail> {
    const response = await apiClient.post<ServiceDetail>('/services', payload);
    return response.data;
  },

  async updateService(
    id: number,
    payload: UpdateServiceRequest,
  ): Promise<ServiceDetail> {
    const response = await apiClient.patch<ServiceDetail>(
      `/services/${id}`,
      payload,
    );
    return response.data;
  },

  async deleteService(id: number): Promise<SuccessMessageResponse> {
    const response = await apiClient.delete<SuccessMessageResponse>(
      `/services/${id}`,
    );
    return response.data;
  },
};
