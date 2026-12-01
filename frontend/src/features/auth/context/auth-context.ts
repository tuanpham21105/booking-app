import { createContext } from 'react';
import type {
  AuthUser,
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '@/features/auth/types/auth.types';

export interface AuthContextValue {
  user: UserProfile | AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<AuthUser>;
  register: (payload: RegisterRequest) => Promise<AuthUser>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
