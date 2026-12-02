import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatVND } from '@/features/bookings/utils/booking.utils';
import type { ReportMonthlyRevenueResponse } from '@/features/reports/types/reports.types';

interface MonthlyRevenueTabProps {
  year: number;
  onYearChange: (year: number) => void;
  report: ReportMonthlyRevenueResponse | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function MonthlyRevenueTab({
  year,
  onYearChange,
  report,
  isLoading,
  error,
  onRefresh,
}: MonthlyRevenueTabProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const yearOptions = [
    currentYear + 1,
    currentYear,
    currentYear - 1,
    currentYear - 2,
  ];

  const totalYearRevenue = report?.totalYearRevenue ?? 0;
  const totalYearBookings = report?.totalYearBookings ?? 0;
  const avgBookingsPerMonth = Math.round(totalYearBookings / 12);
  const months = report?.months ?? [];

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-4">
          <div className="space-y-1">
            <span className="block text-xs font-medium text-muted-foreground">
              Năm báo cáo
            </span>
            <Select
              value={String(year)}
              onValueChange={(value) => {
                if (value) {
                  onYearChange(Number(value));
                }
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Chọn năm" />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    Năm {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button type="button" size="sm" onClick={onRefresh}>
            Xem doanh thu
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-28 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </div>
          <Skeleton className="h-80 w-full rounded-lg" />
        </div>
      ) : (
        <>
          {/* 2 KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
                  Tổng doanh thu năm {year}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {formatVND(totalYearRevenue)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Bao gồm tiền duyệt + tiền phạt hủy
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
                  Tổng số booking năm
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {totalYearBookings} booking
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Trung bình ~{avgBookingsPerMonth} booking / tháng
                </p>
              </CardContent>
            </Card>
          </div>

          {/* 12-month detail table */}
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-36">Tháng</TableHead>
                    <TableHead className="text-center">Tổng Booking</TableHead>
                    <TableHead className="text-center">
                      Booking CONFIRMED
                    </TableHead>
                    <TableHead className="text-center">
                      Khách Hủy (Có Phí 10%)
                    </TableHead>
                    <TableHead className="text-right">
                      Doanh thu CONFIRMED
                    </TableHead>
                    <TableHead className="text-right">
                      Thu Phạt Hủy (10%)
                    </TableHead>
                    <TableHead className="text-right">
                      Tổng Doanh Thu Thực Tế
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {months.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Chưa có dữ liệu doanh thu cho năm {year}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    months.map((item) => {
                      const isCurrentMonth =
                        year === currentYear && item.month === currentMonth;
                      return (
                        <TableRow
                          key={item.month}
                          className={isCurrentMonth ? 'bg-muted/40' : undefined}
                        >
                          <TableCell className="font-medium">
                            Tháng {String(item.month).padStart(2, '0')}
                            {isCurrentMonth && (
                              <span className="ml-1.5 text-xs text-primary">
                                (Hiện tại)
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.totalBookings}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.confirmedBookingsCount}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.customerCancelledBookingsCount}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatVND(item.confirmedRevenue)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatVND(item.cancellationFeeRevenue)}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatVND(item.totalRevenue)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Formula note (BR-03, UC-12) */}
          <div className="flex items-start gap-2.5 rounded-md border bg-muted/40 p-3.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Công thức tính doanh thu (Theo BR-03, UC-12):
              </p>
              <p>
                <code className="rounded bg-muted px-1 py-0.5 text-foreground">
                  Tổng doanh thu thực tế = Doanh thu từ Booking CONFIRMED + Phí
                  phạt hủy (10%) từ các Booking bị Khách hàng hủy sau khi đã
                  duyệt
                </code>
                .
              </p>
              <p>
                Booking do Nhân viên hủy vì lý do kỹ thuật/vận hành sẽ được hoàn
                100% (không tính phí phạt).
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
