import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck2 } from 'lucide-react';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { BookingDetailSidebar } from '@/features/bookings/components/BookingDetailSidebar';
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_VARIANT,
  formatVND,
} from '@/features/bookings/utils/booking.utils';
import {
  useBookings,
  type BookingStatusFilter,
} from '@/features/bookings/hooks/useBookings';
import type { BookingListItem } from '@/features/bookings/types/bookings.types';
import {
  formatDateVN,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { servicesApi } from '@/features/services/api/services.api';
import type { ServiceItem } from '@/features/services/types/services.types';

export function BookingsPage() {
  const {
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
  } = useBookings();

  const { openSidebar } = useRightSidebar();
  const [searchParams, setSearchParams] = useSearchParams();
  const [services, setServices] = useState<ServiceItem[]>([]);

  const handleOpenDetailById = useCallback(
    (id: number) => {
      openSidebar({
        title: `Chi tiết booking #${id}`,
        content: (
          <BookingDetailSidebar
            key={id}
            bookingId={id}
            canManage={isStaffOrAdmin}
            onUpdated={refetch}
          />
        ),
      });
    },
    [openSidebar, isStaffOrAdmin, refetch],
  );

  useEffect(() => {
    const bookingIdParam = Number(searchParams.get('bookingId'));
    if (Number.isNaN(bookingIdParam) || bookingIdParam <= 0) return;

    handleOpenDetailById(bookingIdParam);
    setSearchParams(
      (prev) => {
        const updated = new URLSearchParams(prev);
        updated.delete('bookingId');
        return updated;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams, handleOpenDetailById]);

  useEffect(() => {
    if (!isStaffOrAdmin) return;
    let active = true;

    servicesApi
      .getServices({ page: 1, limit: 100 })
      .then((res) => {
        if (active) setServices(res.data);
      })
      .catch(() => {
        // Bỏ qua lỗi phụ khi tải danh sách dịch vụ cho bộ lọc
      });

    return () => {
      active = false;
    };
  }, [isStaffOrAdmin]);

  const handleOpenDetail = (booking: BookingListItem) => {
    handleOpenDetailById(booking.id);
  };

  return (
    <div id="page-bookings" className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {isStaffOrAdmin ? 'Quản lý đặt lịch của khách' : 'Lịch sử đặt lịch'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isStaffOrAdmin
            ? 'Theo dõi, duyệt, từ chối hoặc hủy các lượt đặt lịch trong hệ thống.'
            : 'Xem lại các lượt đặt lịch của bạn và theo dõi trạng thái xử lý.'}
        </p>
      </div>

      {/* Bộ lọc */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3">
        <Select
          value={status}
          onValueChange={(value) => setStatus(value as BookingStatusFilter)}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Trạng thái" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
            <SelectItem value="PENDING">Chờ duyệt</SelectItem>
            <SelectItem value="CONFIRMED">Đã xác nhận</SelectItem>
            <SelectItem value="REJECTED">Từ chối</SelectItem>
            <SelectItem value="CANCELLED">Đã hủy</SelectItem>
          </SelectContent>
        </Select>

        {isStaffOrAdmin && (
          <>
            <Select
              value={serviceId ? String(serviceId) : 'ALL'}
              onValueChange={(value) =>
                setServiceId(value === 'ALL' ? undefined : Number(value))
              }
            >
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Tất cả dịch vụ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả dịch vụ</SelectItem>
                {services.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              className="w-44"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Lọc theo ngày"
            />
            {date && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDate('')}
              >
                Xóa ngày
              </Button>
            )}
          </>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Bảng dữ liệu */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">ID</TableHead>
              <TableHead>Dịch vụ</TableHead>
              {isStaffOrAdmin && <TableHead>Khách hàng</TableHead>}
              <TableHead>Lịch hẹn</TableHead>
              <TableHead className="text-right">Số chỗ</TableHead>
              <TableHead className="text-right">Tổng tiền</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <TableRow key={idx}>
                  <TableCell colSpan={isStaffOrAdmin ? 8 : 7}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : bookings.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={isStaffOrAdmin ? 8 : 7}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <CalendarCheck2 className="h-8 w-8 opacity-50" />
                    <p className="text-sm">Chưa có lượt đặt lịch nào.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              bookings.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">#{booking.id}</TableCell>
                  <TableCell className="font-medium">
                    {booking.serviceName}
                  </TableCell>
                  {isStaffOrAdmin && (
                    <TableCell>{booking.customerName}</TableCell>
                  )}
                  <TableCell className="text-sm text-muted-foreground">
                    {formatTimeShort(booking.startTime)} ·{' '}
                    {formatDateVN(booking.date)}
                  </TableCell>
                  <TableCell className="text-right">
                    {booking.quantity}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatVND(booking.totalPrice)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={BOOKING_STATUS_VARIANT[booking.status]}>
                      {BOOKING_STATUS_LABEL[booking.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDetail(booking)}
                    >
                      Xem chi tiết
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Phân trang */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Trang {meta.page} / {meta.totalPages} (Tổng {meta.total} lượt)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Sau
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
