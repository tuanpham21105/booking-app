import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ProviderItem } from '@/features/providers/types/providers.types';
import { servicesApi } from '@/features/services/api/services.api';
import { ServiceForm } from '@/features/services/components/ServiceForm';
import type {
  ServiceDetail,
  ServiceItem,
} from '@/features/services/types/services.types';
import { extractErrorMessage } from '@/lib/axios';

type SidebarMode = 'detail' | 'edit';

interface ServiceDetailSidebarProps {
  initialService: ServiceItem;
  canManage: boolean;
  providers: ProviderItem[];
  onUpdated: () => void;
  onRequestDelete: (service: ServiceItem | ServiceDetail) => void;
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
  providers,
  onUpdated,
  onRequestDelete,
}: ServiceDetailSidebarProps) {
  const navigate = useNavigate();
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
  const [mode, setMode] = useState<SidebarMode>('detail');

  useEffect(() => {
    let active = true;

    servicesApi
      .getServiceDetail(initialService.id)
      .then((detail) => {
        if (!active) return;
        setService(detail);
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

  if (mode === 'edit' && canManage) {
    return (
      <ServiceForm
        key={service.id}
        service={service}
        providers={providers}
        onCancel={() => setMode('detail')}
        onSuccess={(updated) => {
          setService(updated);
          setMode('detail');
          onUpdated();
        }}
      />
    );
  }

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
          <span className="inline-flex items-center gap-1 text-right font-medium">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            {service.provider?.name ?? `#${service.providerId}`}
          </span>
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

      {/* Điều hướng xem lịch hẹn */}
      <div className="space-y-2 rounded-lg border p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
          <CalendarDays className="h-3.5 w-3.5" />
          <span>Lịch hẹn &amp; Chỗ trống</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Xem các khung giờ còn trống của dịch vụ để đặt lịch.
        </p>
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
                onClick={() => setMode('edit')}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Chỉnh sửa thông tin
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={() => onRequestDelete(service)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa dịch vụ (Xóa dây chuyền)
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo:</strong> Xóa dịch vụ này sẽ tự động xóa toàn bộ
              các lịch hẹn và các booking liên quan đến dịch vụ này.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
