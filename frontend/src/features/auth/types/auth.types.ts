export type UserRole = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

/**
 * Trả về đường dẫn mặc định sau khi đăng nhập tương ứng với vai trò.
 */
export function getDefaultRouteByRole(role?: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/users';
    case 'STAFF':
      return '/schedules';
    case 'CUSTOMER':
    default:
      return '/services';
  }
}
