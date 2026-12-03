import { useCallback, useEffect, useState } from 'react';
import { reportsApi } from '@/features/reports/api/reports.api';
import type {
  BookingStatusReportQuery,
  ReportMonthlyRevenueResponse,
  ReportStatusResponse,
} from '@/features/reports/types/reports.types';
import { extractErrorMessage } from '@/lib/axios';

export function useReports() {
  const currentYear = new Date().getFullYear();

  // Tab 1: Status breakdown state
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [serviceId, setServiceId] = useState<number | undefined>(undefined);
  const [statusReport, setStatusReport] = useState<ReportStatusResponse | null>(
    null,
  );
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Tab 2: Monthly revenue state
  const [year, setYearState] = useState(currentYear);
  const [monthlyReport, setMonthlyReport] =
    useState<ReportMonthlyRevenueResponse | null>(null);
  const [isLoadingMonthly, setIsLoadingMonthly] = useState(true);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);

  const setYear = useCallback((nextYear: number) => {
    setIsLoadingMonthly(true);
    setMonthlyError(null);
    setYearState(nextYear);
  }, []);

  const fetchStatusReport = useCallback(
    async (overrides?: BookingStatusReportQuery) => {
      const nextStartDate =
        overrides && 'startDate' in overrides ? overrides.startDate : startDate;
      const nextEndDate =
        overrides && 'endDate' in overrides ? overrides.endDate : endDate;
      const nextServiceId =
        overrides && 'serviceId' in overrides ? overrides.serviceId : serviceId;

      if (nextStartDate && nextEndDate && nextStartDate > nextEndDate) {
        setStatusError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
        return;
      }

      setIsLoadingStatus(true);
      setStatusError(null);
      try {
        const params: BookingStatusReportQuery = {};
        if (nextStartDate) params.startDate = nextStartDate;
        if (nextEndDate) params.endDate = nextEndDate;
        if (nextServiceId) params.serviceId = nextServiceId;

        const data = await reportsApi.getBookingsByStatus(params);
        setStatusReport(data);
      } catch (err) {
        setStatusError(extractErrorMessage(err));
      } finally {
        setIsLoadingStatus(false);
      }
    },
    [startDate, endDate, serviceId],
  );

  const resetStatusFilters = useCallback(() => {
    setStartDate('');
    setEndDate('');
    setServiceId(undefined);
    void fetchStatusReport({
      startDate: undefined,
      endDate: undefined,
      serviceId: undefined,
    });
  }, [fetchStatusReport]);

  const fetchMonthlyReport = useCallback(
    async (targetYear: number = year) => {
      setIsLoadingMonthly(true);
      setMonthlyError(null);
      try {
        const data = await reportsApi.getMonthlyRevenue(targetYear);
        setMonthlyReport(data);
      } catch (err) {
        setMonthlyError(extractErrorMessage(err));
      } finally {
        setIsLoadingMonthly(false);
      }
    },
    [year],
  );

  useEffect(() => {
    let active = true;
    reportsApi
      .getBookingsByStatus({})
      .then((data) => {
        if (active) {
          setStatusReport(data);
        }
      })
      .catch((err) => {
        if (active) {
          setStatusError(extractErrorMessage(err));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingStatus(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    reportsApi
      .getMonthlyRevenue(year)
      .then((data) => {
        if (active) {
          setMonthlyReport(data);
        }
      })
      .catch((err) => {
        if (active) {
          setMonthlyError(extractErrorMessage(err));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingMonthly(false);
        }
      });
    return () => {
      active = false;
    };
  }, [year]);

  return {
    // Tab 1
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    serviceId,
    setServiceId,
    statusReport,
    isLoadingStatus,
    statusError,
    fetchStatusReport,
    resetStatusFilters,
    // Tab 2
    year,
    setYear,
    monthlyReport,
    isLoadingMonthly,
    monthlyError,
    fetchMonthlyReport,
  };
}
