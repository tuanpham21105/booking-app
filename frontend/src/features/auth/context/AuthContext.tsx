import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  getMeApi,
  loginApi,
  registerApi,
} from '@/features/auth/api/auth.api';
import { AuthContext } from '@/features/auth/context/auth-context';
import type {
  AuthUser,
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '@/features/auth/types/auth.types';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  clearAuthTokens,
  saveAuthTokens,
} from '@/lib/axios';
import { getCookie } from '@/lib/cookies';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(getCookie(ACCESS_TOKEN_KEY) || getCookie(REFRESH_TOKEN_KEY)),
  );

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const profile = await getMeApi();
      setUser(profile);
      return profile;
    } catch {
      clearAuthTokens();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const hasToken = Boolean(
      getCookie(ACCESS_TOKEN_KEY) || getCookie(REFRESH_TOKEN_KEY),
    );
    if (!hasToken) {
      return;
    }

    let cancelled = false;
    getMeApi()
      .then((profile) => {
        if (!cancelled) {
          setUser(profile);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthTokens();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginRequest): Promise<AuthUser> => {
      const result = await loginApi(payload);
      saveAuthTokens(result.accessToken, result.refreshToken);
      setUser(result.user);
      return result.user;
    },
    [],
  );

  const register = useCallback(
    async (payload: RegisterRequest): Promise<AuthUser> => {
      const result = await registerApi(payload);
      saveAuthTokens(result.accessToken, result.refreshToken);
      setUser(result.user);
      return result.user;
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuthTokens();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
