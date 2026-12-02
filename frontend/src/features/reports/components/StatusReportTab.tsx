import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { BookingStatus } from '@/features/bookings/types/bookings.types';
import type { ReportStatusResponse } from '@/features/reports/types/reports.types';
import type { ServiceItem } from '@/features/services/types/services.types';

interface StatusReportTabProps {
  services: ServiceItem[];
  startDate: string;
  onStartDateChange: (value: string) => void;
  endDate: string;
  onEndDateChange: (value: string) => void;
  serviceId: number | undefined;
  onServiceIdChange: (value: number | undefined) => void;
  report: ReportStatusResponse | null;
  isLoading: boolean;
  error: string | null;
  onApplyFilters: () => void;
  onResetFilters: () => void;
}

const STATUS_META: Array<{
  key: BookingStatus;
  label: string;
  barClass: string;
  dotClass: string;
}> = [
  {
    key: 'CONFIRMED',
    label: 'Đã xác nhận (CONFIRMED)',
    barClass: 'bg-emerald-600 text-white',
    dotClass: 'bg-emerald-600',
  },
  {
    key: 'PENDING',
    label: 'Chờ xử lý (PENDING)',
    barClass: 'bg-amber-400 text-amber-950',
    dotClass: 'bg-amber-400',
  },
  {
    key: 'CANCELLED',
    label: 'Đã hủy (CANCELLED)',
    barClass: 'bg-slate-400 text-white',
    dotClass: 'bg-slate-400',
  },
  {
    key: 'REJECTED',
    label: 'Từ chối (REJECTED)',
    barClass: 'bg-rose-600 text-white',
    dotClass: 'bg-rose-600',
  },
];

export function StatusReportTab({
  services,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  serviceId,
  onServiceIdChange,
  report,
  isLoading,
  error,
  onApplyFilters,
  onResetFilters,
}: StatusReportTabProps) {
  const totalBookings = report?.summary.totalBookings ?? 0;

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-4">
          <div className="space-y-1">
            <label
              htmlFor="report-start-date"
              className="text-xs font-medium text-muted-foreground"
            >
              Từ ngày
            </label>
            <Input
              id="report-start-date"
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="w-40"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-end-date"
              className="text-xs font-medium text-muted-foreground"
            >
              Đến ngày
            </label>
            <Input
              id="report-end-date"
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="w-40"
            />
          </div>

          <div className="space-y-1">
            <span className="block text-xs font-medium text-muted-foreground">
              Dịch vụ
            </span>
            <Select
              value={serviceId ? String(serviceId) : 'ALL'}
              onValueChange={(value) => {
                if (!value || value === 'ALL') {
                  onServiceIdChange(undefined);
                } else {
                  onServiceIdChange(Number(value));
                }
              }}
            >
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Tất cả dịch vụ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả dịch vụ</SelectItem>
                {services.map((service) => (
                  <SelectItem key={service.id} value={String(service.id)}>
                    {service.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={onApplyFilters}>
              Xem thống kê
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onResetFilters}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Đặt lại
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-28 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-28 w-full rounded-lg" />
        </div>
      ) : (
        <>
          {/* 5 KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Tổng số Booking
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalBookings}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Trong khoảng thời gian chọn
                </p>
              </CardContent>
            </Card>

            {STATUS_META.map((item) => {
              const stat = report?.summary.byStatus[item.key];
              return (
                <Card key={item.key}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      {item.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stat?.count ?? 0}</div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Tỷ lệ:{' '}
                      <span className="font-semibold text-foreground">
                        {(stat?.percentage ?? 0).toFixed(2)}%
                      </span>
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Visual Distribution Bar */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide">
                Biểu đồ tỷ lệ trạng thái booking
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {totalBookings === 0 ? (
                <div className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
                  Chưa có dữ liệu booking trong khoảng thời gian hoặc dịch vụ đã
                  chọn.
                </div>
              ) : (
                <>
                  <div className="flex h-7 w-full overflow-hidden rounded-md border bg-muted">
                    {STATUS_META.map((item) => {
                      const pct =
                        report?.summary.byStatus[item.key]?.percentage ?? 0;
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={item.key}
                          style={{ width: `${pct}%` }}
                          title={`${item.label}: ${pct.toFixed(2)}%`}
                          className={`flex items-center justify-center px-1 text-[11px] font-medium transition-all ${item.barClass}`}
                        >
                          {pct >= 8 ? `${item.key} ${pct.toFixed(1)}%` : ''}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    {STATUS_META.map((item) => {
                      const stat = report?.summary.byStatus[item.key];
                      return (
                        <div key={item.key} className="flex items-center gap-1.5">
                          <span
                            className={`inline-block h-2.5 w-2.5 rounded-full ${item.dotClass}`}
                          />
                          <span>
                            {item.key}: {stat?.count ?? 0} (
                            {(stat?.percentage ?? 0).toFixed(2)}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
