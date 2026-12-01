import { useCallback, useEffect, useState } from 'react';
import { providersApi } from '@/features/providers/api/providers.api';
import type { ProviderItem } from '@/features/providers/types/providers.types';
import { extractErrorMessage } from '@/lib/axios';
import type { PaginationMeta } from '@/types/api';

const DEFAULT_PAGE_SIZE = 10;

export function useProviders() {
  const [providers, setProviders] = useState<ProviderItem[]>([]);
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

  const refetch = useCallback(() => {
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    providersApi
      .getProviders({
        page,
        limit: DEFAULT_PAGE_SIZE,
        search: debouncedSearch || undefined,
      })
      .then((response) => {
        if (!active) return;
        setProviders(response.data);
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
  }, [page, debouncedSearch, reloadKey]);

  return {
    providers,
    meta,
    isLoading,
    error,
    page,
    setPage,
    search,
    setSearch,
    refetch,
  };
}
