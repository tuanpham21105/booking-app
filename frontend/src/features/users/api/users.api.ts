import { apiClient } from '@/lib/axios';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateUserRequest,
  ResetPasswordRequest,
  SuccessMessageResponse,
  UpdateUserRequest,
  UserItem,
  UsersQueryParams,
} from '@/features/users/types/users.types';

export const usersApi = {
  async getUsers(
    params: UsersQueryParams,
  ): Promise<PaginatedResponse<UserItem>> {
    const response = await apiClient.get<PaginatedResponse<UserItem>>(
      '/users',
      { params },
    );
    return response.data;
  },

  async getUserById(id: number): Promise<UserItem> {
    const response = await apiClient.get<UserItem>(`/users/${id}`);
    return response.data;
  },

  async createUser(payload: CreateUserRequest): Promise<UserItem> {
    const response = await apiClient.post<UserItem>('/users', payload);
    return response.data;
  },

  async updateUser(id: number, payload: UpdateUserRequest): Promise<UserItem> {
    const response = await apiClient.patch<UserItem>(`/users/${id}`, payload);
    return response.data;
  },

  async resetPassword(
    id: number,
    payload: ResetPasswordRequest,
  ): Promise<SuccessMessageResponse> {
    const response = await apiClient.patch<SuccessMessageResponse>(
      `/users/${id}/reset-password`,
      payload,
    );
    return response.data;
  },

  async deleteUser(id: number): Promise<SuccessMessageResponse> {
    const response = await apiClient.delete<SuccessMessageResponse>(
      `/users/${id}`,
    );
    return response.data;
  },
};
