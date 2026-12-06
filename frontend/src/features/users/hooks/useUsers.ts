import { useCallback, useEffect, useState } from 'react';
import type { UserRole } from '@/features/auth/types/auth.types';
import { usersApi } from '@/features/users/api/users.api';
import type { UserItem } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';
import type { PaginationMeta } from '@/types/api';

export type UserRoleFilter = 'ALL' | 'STAFF' | 'CUSTOMER';

const DEFAULT_PAGE_SIZE = 10;

export function useUsers() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPageState] = useState(1);
  const [search, setSearchState] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRoleState] = useState<UserRoleFilter>('ALL');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        const next = search.trim();
        if (prev !== next) {
          setIsLoading(true);
        }
        return next;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const setPage = useCallback((nextPage: number) => {
    setIsLoading(true);
    setPageState(nextPage);
  }, []);

  const setSearch = useCallback((value: string) => {
    setSearchState(value);
    setPageState(1);
  }, []);

  const setRole = useCallback((value: UserRoleFilter) => {
    setIsLoading(true);
    setRoleState(value);
    setPageState(1);
  }, []);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    usersApi
      .getUsers({
        page,
        limit: DEFAULT_PAGE_SIZE,
        search: debouncedSearch || undefined,
        role: role === 'ALL' ? undefined : (role as UserRole),
      })
      .then((response) => {
        if (!active) return;
        setUsers(response.data);
        setMeta(response.meta);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, debouncedSearch, role, reloadKey]);

  return {
    users,
    meta,
    isLoading,
    error,
    page,
    setPage,
    search,
    setSearch,
    role,
    setRole,
    refetch,
  };
}
