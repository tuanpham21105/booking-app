import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CalendarDays,
  Pencil,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useConfirm } from '@/components/shared/confirm-modal-context';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ProviderDetailSidebar } from '@/features/providers/components/ProviderDetailSidebar';
import {
  computeScheduleEnd,
  formatDateVN,
  formatDurationLabel,
  formatTimeShort,
} from '@/features/schedules/utils/schedule-date.utils';
import { servicesApi } from '@/features/services/api/services.api';
import { ServiceForm } from '@/features/services/components/ServiceForm';
import type {
  ServiceDetail,
  ServiceItem,
} from '@/features/services/types/services.types';
import { extractErrorMessage } from '@/lib/axios';

interface ServiceDetailSidebarProps {
  initialService: ServiceItem;
  canManage: boolean;
  onUpdated?: () => void;
  onDeleted?: () => void;
}

function formatDate(dateString?: string): string {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
}

export function ServiceDetailSidebar({
  initialService,
  canManage,
  onUpdated,
  onDeleted,
}: ServiceDetailSidebarProps) {
  const navigate = useNavigate();
  const { pushSidebar, goBack, closeSidebar } = useRightSidebar();
  const { confirm } = useConfirm();
  const [service, setService] = useState<ServiceDetail>({
    id: initialService.id,
    providerId: initialService.providerId,
    name: initialService.name,
    description: initialService.description,
    price: initialService.price,
    createdAt: initialService.createdAt,
    provider: initialService.providerName
      ? { id: initialService.providerId, name: initialService.providerName }
      : undefined,
    upcomingSchedules: [],
  });
  const [isLoadingDetail, setIsLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    servicesApi
      .getServiceDetail(initialService.id)
      .then((detail) => {
        if (!active) return;
        setService((prev) => ({
          ...detail,
          provider:
            detail.provider ??
            (detail.providerId === prev.providerId ? prev.provider : undefined),
        }));
        setDetailError(null);
      })
      .catch((err) => {
        if (!active) return;
        setDetailError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setIsLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [initialService.id]);

  const handleOpenProvider = () => {
    pushSidebar({
      title: `Chi tiết nhà cung cấp #${service.providerId}`,
      content: (
        <ProviderDetailSidebar
          key={service.providerId}
          initialProvider={{
            id: service.providerId,
            name:
              service.provider?.name ?? `Nhà cung cấp #${service.providerId}`,
            servicesCount: 0,
          }}
          onUpdated={onUpdated}
        />
      ),
    });
  };

  const handleOpenEdit = () => {
    pushSidebar({
      title: `Chỉnh sửa dịch vụ #${service.id}`,
      content: (
        <ServiceForm
          key={service.id}
          service={service}
          onCancel={goBack}
          onSuccess={(updated) => {
            setService((prev) => ({
              ...updated,
              provider:
                updated.provider ??
                (updated.providerId === prev.providerId
                  ? prev.provider
                  : undefined),
              upcomingSchedules:
                updated.upcomingSchedules ?? prev.upcomingSchedules,
            }));
            goBack();
            onUpdated?.();
          }}
        />
      ),
    });
  };

  const handleRequestDelete = () => {
    confirm({
      title: 'Xác nhận xóa dịch vụ',
      description: `Xóa dịch vụ "${service.name}" sẽ tự động xóa toàn bộ các lịch hẹn và cập nhật các booking liên quan đến dịch vụ này. Bạn có muốn tiếp tục?`,
      confirmText: 'Xóa dịch vụ',
      variant: 'destructive',
      onConfirm: async () => {
        try {
          await servicesApi.deleteService(service.id);
          toast.success(`Đã xóa dịch vụ ${service.name}.`);
          closeSidebar();
          (onDeleted ?? onUpdated)?.();
        } catch (err) {
          toast.error(extractErrorMessage(err));
          throw err;
        }
      },
    });
  };

  const upcomingSchedules = service.upcomingSchedules ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Thông tin dịch vụ (#{service.id})
        </span>
        <Badge variant="secondary">{formatVND(service.price)}</Badge>
      </div>

      {isLoadingDetail ? (
        <div className="space-y-2.5">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : detailError ? (
        <p className="text-xs text-destructive">{detailError}</p>
      ) : null}

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Tên dịch vụ:</span>
          <span className="text-right font-semibold">{service.name}</span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Nhà cung cấp:</span>
          <button
            type="button"
            onClick={handleOpenProvider}
            className="inline-flex cursor-pointer items-center gap-1 text-right font-medium text-primary hover:underline"
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            {service.provider?.name ? (
              service.provider.name
            ) : isLoadingDetail ? (
              <Skeleton className="inline-block h-4 w-28" />
            ) : (
              `Nhà cung cấp #${service.providerId}`
            )}
          </button>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Đơn giá:</span>
          <span className="text-right font-semibold text-primary">
            {formatVND(service.price)}
          </span>
        </div>
        <div className="space-y-1 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Mô tả:</span>
          <p className="text-sm text-foreground">
            {service.description || 'Chưa có mô tả.'}
          </p>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Ngày tạo:</span>
          <span className="text-right">{formatDate(service.createdAt)}</span>
        </div>
        <div className="flex justify-between gap-4 pb-1">
          <span className="text-muted-foreground">Cập nhật lần cuối:</span>
          <span className="text-right">{formatDate(service.updatedAt)}</span>
        </div>
      </div>

      {/* Danh sách lịch hẹn sắp tới & điều hướng xem lịch */}
      <div className="space-y-2.5 rounded-lg border p-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Lịch hẹn &amp; Chỗ trống</span>
          </span>
          <Badge variant="outline">{upcomingSchedules.length}</Badge>
        </div>

        {isLoadingDetail ? (
          <div className="space-y-2 pt-1">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : detailError && upcomingSchedules.length === 0 ? (
          <p className="text-xs text-destructive">{detailError}</p>
        ) : upcomingSchedules.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Dịch vụ này hiện chưa có lịch hẹn sắp tới.
          </p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {upcomingSchedules.map((schedule) => {
              const endInfo = computeScheduleEnd(
                schedule.date,
                schedule.startTime,
                schedule.duration,
              );
              const timeRangeLabel =
                endInfo.daySpan > 0
                  ? `${formatTimeShort(schedule.startTime)} ${formatDateVN(schedule.date)} – ${endInfo.endTimeStr} ${formatDateVN(endInfo.endDateStr)}`
                  : `${formatDateVN(schedule.date)} · ${formatTimeShort(schedule.startTime)} – ${endInfo.endTimeStr}`;

              return (
                <div
                  key={schedule.id}
                  className="space-y-1.5 rounded-md border bg-muted/30 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {timeRangeLabel}
                    </span>
                    <Badge
                      variant={
                        schedule.availableSlots > 0 ? 'secondary' : 'destructive'
                      }
                    >
                      {schedule.availableSlots > 0
                        ? `Còn ${schedule.availableSlots} chỗ`
                        : 'Hết chỗ'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                      {formatDurationLabel(schedule.duration)}
                    </span>
                    <span>
                      Đã đặt {schedule.bookedSlots}/{schedule.totalSlots} chỗ
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={() => navigate(`/schedules?serviceId=${service.id}`)}
        >
          <CalendarDays className="mr-1.5 h-4 w-4" />
          Xem lịch dịch vụ
        </Button>
      </div>

      {/* Thao tác quản trị (Staff / Admin) */}
      {canManage && (
        <>
          <div className="space-y-2.5 rounded-lg border p-3.5">
            <div className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Thao tác quản trị
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={handleOpenEdit}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Chỉnh sửa thông tin
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={handleRequestDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa dịch vụ (Xóa dây chuyền)
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo:</strong> Xóa dịch vụ này sẽ tự động xóa toàn
              bộ các lịch hẹn và cập nhật các booking liên quan đến dịch vụ này.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
