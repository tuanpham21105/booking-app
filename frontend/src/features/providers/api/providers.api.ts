import { apiClient } from '@/lib/axios';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateProviderRequest,
  ProviderDetail,
  ProviderItem,
  ProvidersQueryParams,
  SuccessMessageResponse,
  UpdateProviderRequest,
} from '@/features/providers/types/providers.types';

export const providersApi = {
  async getProviders(
    params: ProvidersQueryParams,
  ): Promise<PaginatedResponse<ProviderItem>> {
    const response = await apiClient.get<PaginatedResponse<ProviderItem>>(
      '/providers',
      { params },
    );
    return response.data;
  },

  async getProviderDetail(id: number): Promise<ProviderDetail> {
    const response = await apiClient.get<ProviderDetail>(`/providers/${id}`);
    return response.data;
  },

  async createProvider(
    payload: CreateProviderRequest,
  ): Promise<ProviderDetail> {
    const response = await apiClient.post<ProviderDetail>(
      '/providers',
      payload,
    );
    return response.data;
  },

  async updateProvider(
    id: number,
    payload: UpdateProviderRequest,
  ): Promise<ProviderDetail> {
    const response = await apiClient.patch<ProviderDetail>(
      `/providers/${id}`,
      payload,
    );
    return response.data;
  },

  async deleteProvider(id: number): Promise<SuccessMessageResponse> {
    const response = await apiClient.delete<SuccessMessageResponse>(
      `/providers/${id}`,
    );
    return response.data;
  },
};
