import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { bookingsApi } from '@/features/bookings/api/bookings.api';
import type {
  BookingListItem,
  BookingStatus,
} from '@/features/bookings/types/bookings.types';
import { extractErrorMessage } from '@/lib/axios';
import type { PaginationMeta } from '@/types/api';

export type BookingStatusFilter = BookingStatus | 'ALL';

export function useBookings() {
  const { user } = useAuth();
  const isStaffOrAdmin = user?.role === 'STAFF' || user?.role === 'ADMIN';
  const [searchParams, setSearchParams] = useSearchParams();

  const initialServiceIdParam = Number(searchParams.get('serviceId'));
  const initialServiceId =
    !Number.isNaN(initialServiceIdParam) && initialServiceIdParam > 0
      ? initialServiceIdParam
      : undefined;

  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [page, setPageState] = useState(1);
  const [status, setStatusState] = useState<BookingStatusFilter>('ALL');
  const [serviceId, setServiceIdState] = useState<number | undefined>(
    initialServiceId,
  );
  const [date, setDateState] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  const setPage = useCallback((next: number | ((prev: number) => number)) => {
    setIsLoading(true);
    setPageState(next);
  }, []);

  const setStatus = useCallback((next: BookingStatusFilter) => {
    setIsLoading(true);
    setStatusState(next);
    setPageState(1);
  }, []);

  const setServiceId = useCallback(
    (next: number | undefined) => {
      setIsLoading(true);
      setServiceIdState(next);
      setPageState(1);
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next) {
            updated.set('serviceId', String(next));
          } else {
            updated.delete('serviceId');
          }
          return updated;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setDate = useCallback((next: string) => {
    setIsLoading(true);
    setDateState(next);
    setPageState(1);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const statusParam = status === 'ALL' ? undefined : status;

    const request = isStaffOrAdmin
      ? bookingsApi.getAllBookings({
          page,
          limit: 10,
          status: statusParam,
          serviceId,
          date: date || undefined,
        })
      : bookingsApi.getMyBookings({
          page,
          limit: 10,
          status: statusParam,
        });

    request
      .then((res) => {
        if (!active) return;
        setBookings(res.data);
        setMeta(res.meta);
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
  }, [user, isStaffOrAdmin, page, status, serviceId, date, reloadKey]);

  return {
    isStaffOrAdmin,
    bookings,
    meta,
    isLoading,
    error,
    page,
    setPage,
    status,
    setStatus,
    serviceId,
    setServiceId,
    date,
    setDate,
    refetch,
  };
}
