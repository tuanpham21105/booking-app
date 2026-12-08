import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck2 } from 'lucide-react';
import { AsyncCombobox } from '@/components/shared/AsyncCombobox';
import { DateInput } from '@/components/shared/DateInput';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { fetchServiceOptions } from '@/features/services/api/service-combobox';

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

  const handleOpenDetail = (booking: BookingListItem) => {
    handleOpenDetailById(booking.id);
  };

  const totalPages = Math.max(meta.totalPages, 1);

  return (
    <div id="page-bookings" className="space-y-6">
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={status}
          onValueChange={(value) => setStatus(value as BookingStatusFilter)}
        >
          <SelectTrigger className="w-full sm:w-52">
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
            <div className="w-full sm:w-52">
              <AsyncCombobox
                value={serviceId ? String(serviceId) : 'ALL'}
                onValueChange={(value) =>
                  setServiceId(!value || value === 'ALL' ? undefined : Number(value))
                }
                fetchOptions={fetchServiceOptions}
                staticOptions={[{ value: 'ALL', label: 'Tất cả dịch vụ' }]}
                placeholder="Tất cả dịch vụ"
                searchPlaceholder="Tìm dịch vụ..."
              />
            </div>

            <DateInput
              className="w-full sm:w-44"
              value={date}
              onChange={setDate}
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
              <TableHead className="w-28 text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <Skeleton className="h-4 w-8" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-36" />
                  </TableCell>
                  {isStaffOrAdmin && (
                    <TableCell>
                      <Skeleton className="h-4 w-32" />
                    </TableCell>
                  )}
                  <TableCell>
                    <Skeleton className="h-4 w-28" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Skeleton className="ml-auto h-4 w-8" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Skeleton className="ml-auto h-4 w-20" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-24 rounded-full" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Skeleton className="ml-auto h-8 w-24" />
                  </TableCell>
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell
                  colSpan={isStaffOrAdmin ? 8 : 7}
                  className="py-10 text-center"
                >
                  <p className="text-sm text-destructive">{error}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={refetch}
                  >
                    Thử lại
                  </Button>
                </TableCell>
              </TableRow>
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
                <TableRow
                  key={booking.id}
                  className="cursor-pointer"
                  onClick={() => handleOpenDetail(booking)}
                >
                  <TableCell className="font-medium text-muted-foreground">
                    #{booking.id}
                  </TableCell>
                  <TableCell className="font-medium">
                    {booking.serviceName || 'Dịch vụ đã xóa'}
                  </TableCell>
                  {isStaffOrAdmin && (
                    <TableCell>
                      {booking.customerId != null && booking.customerName ? (
                        booking.customerName
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          <span className="block italic">Khách hàng đã xóa</span>
                          {booking.customerEmail && (
                            <span>{booking.customerEmail}</span>
                          )}
                        </span>
                      )}
                    </TableCell>
                  )}
                  <TableCell className="text-sm text-muted-foreground">
                    {booking.startTime ? (
                      <>
                        {formatTimeShort(booking.startTime)} ·{' '}
                        {booking.date ? formatDateVN(booking.date) : '—'}
                      </>
                    ) : (
                      <>
                        {booking.date ? formatDateVN(booking.date) : '—'}{' '}
                        <span className="italic">(Lịch đã xóa)</span>
                      </>
                    )}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDetail(booking);
                      }}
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
      {!error && meta.total > 0 && (
        <div className="flex flex-col items-center justify-between gap-2 text-sm text-muted-foreground sm:flex-row">
          <span>
            Trang {meta.page} / {totalPages} (Tổng {meta.total} lượt đặt lịch)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || page >= totalPages}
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
