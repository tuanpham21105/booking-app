import type { UserRole } from '@/features/auth/types/auth.types';

export type ManageableUserRole = 'STAFF' | 'CUSTOMER';

export interface UserItem {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export interface UsersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
}

export interface CreateUserRequest {
  fullName: string;
  email: string;
  password: string;
  role: ManageableUserRole;
}

export interface UpdateUserRequest {
  fullName?: string;
  email?: string;
  role?: ManageableUserRole;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface SuccessMessageResponse {
  message: string;
}
