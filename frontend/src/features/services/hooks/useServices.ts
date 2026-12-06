import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { servicesApi } from '@/features/services/api/services.api';
import type { ServiceItem } from '@/features/services/types/services.types';
import { extractErrorMessage } from '@/lib/axios';
import type { PaginationMeta } from '@/types/api';

const DEFAULT_PAGE_SIZE = 9;

export function useServices() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawProviderId = Number(searchParams.get('providerId'));
  const providerId =
    !Number.isNaN(rawProviderId) && rawProviderId > 0
      ? rawProviderId
      : undefined;

  const [services, setServices] = useState<ServiceItem[]>([]);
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

  const setProviderId = useCallback(
    (nextProviderId?: number) => {
      setIsLoading(true);
      setPageState(1);
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (nextProviderId) {
            updated.set('providerId', String(nextProviderId));
          } else {
            updated.delete('providerId');
          }
          return updated;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const refetch = useCallback(() => {
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    servicesApi
      .getServices({
        page,
        limit: DEFAULT_PAGE_SIZE,
        search: debouncedSearch || undefined,
        providerId,
      })
      .then((response) => {
        if (!active) return;
        setServices(response.data);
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
  }, [page, debouncedSearch, providerId, reloadKey]);

  return {
    services,
    meta,
    isLoading,
    error,
    page,
    setPage,
    search,
    setSearch,
    providerId,
    setProviderId,
    refetch,
  };
}
