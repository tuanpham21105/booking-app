import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Package,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { providersApi } from '@/features/providers/api/providers.api';
import { ProviderForm } from '@/features/providers/components/ProviderForm';
import type {
  ProviderDetail,
  ProviderItem,
} from '@/features/providers/types/providers.types';
import { ServiceDetailSidebar } from '@/features/services/components/ServiceDetailSidebar';
import { extractErrorMessage } from '@/lib/axios';

interface ProviderDetailSidebarProps {
  initialProvider: ProviderItem;
  onUpdated?: () => void;
  onRequestDelete?: (provider: ProviderItem | ProviderDetail) => void;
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

export function ProviderDetailSidebar({
  initialProvider,
  onUpdated,
  onRequestDelete,
}: ProviderDetailSidebarProps) {
  const { user } = useAuth();
  const canManage = user?.role === 'STAFF' || user?.role === 'ADMIN';
  const { pushSidebar, goBack } = useRightSidebar();

  const [provider, setProvider] = useState<ProviderDetail>({
    ...initialProvider,
    services: [],
  });
  const [isLoadingDetail, setIsLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    providersApi
      .getProviderDetail(initialProvider.id)
      .then((detail) => {
        if (!active) return;
        setProvider(detail);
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
  }, [initialProvider.id]);

  const handleOpenEdit = () => {
    pushSidebar({
      title: `Chỉnh sửa nhà cung cấp #${provider.id}`,
      content: (
        <ProviderForm
          key={provider.id}
          provider={provider}
          onCancel={goBack}
          onSuccess={(updated) => {
            setProvider(updated);
            goBack();
            onUpdated?.();
          }}
        />
      ),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Thông tin nhà cung cấp (#{provider.id})
        </span>
        <Badge variant="secondary">
          {provider.services.length} dịch vụ
        </Badge>
      </div>

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="shrink-0 text-muted-foreground">Tên nhà cung cấp:</span>
          <span className="text-right font-semibold">{provider.name}</span>
        </div>
        <div className="space-y-1 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Mô tả:</span>
          <p className="text-sm text-foreground">
            {provider.description || 'Chưa có mô tả.'}
          </p>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Ngày tạo:</span>
          <span className="text-right">{formatDate(provider.createdAt)}</span>
        </div>
        <div className="flex justify-between gap-4 pb-1">
          <span className="text-muted-foreground">Cập nhật lần cuối:</span>
          <span className="text-right">{formatDate(provider.updatedAt)}</span>
        </div>
      </div>

      {/* Danh sách dịch vụ trực thuộc */}
      <div className="space-y-2 rounded-lg border p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
          <Package className="h-3.5 w-3.5" />
          <span>Dịch vụ trực thuộc</span>
        </div>

        {isLoadingDetail ? (
          <div className="space-y-2 pt-1">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : detailError ? (
          <p className="text-xs text-destructive">{detailError}</p>
        ) : provider.services.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nhà cung cấp này chưa có dịch vụ nào.
          </p>
        ) : (
          <ul className="divide-y text-sm">
            {provider.services.map((service) => (
              <li key={service.id} className="py-1 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() =>
                    pushSidebar({
                      title: `Chi tiết dịch vụ #${service.id}`,
                      content: (
                        <ServiceDetailSidebar
                          key={service.id}
                          initialService={{
                            ...service,
                            providerId: provider.id,
                            providerName: provider.name,
                          }}
                          canManage={canManage}
                          onUpdated={onUpdated}
                        />
                      ),
                    })
                  }
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-muted/60"
                >
                  <span className="font-medium text-primary hover:underline">
                    {service.name}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted-foreground">
                    {formatVND(service.price)}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Thao tác quản trị */}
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
              {onRequestDelete && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="justify-start"
                  onClick={() => onRequestDelete(provider)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Xóa nhà cung cấp (Xóa dây chuyền)
                </Button>
              )}
            </div>
          </div>

          {onRequestDelete && (
            <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Cảnh báo:</strong> Xóa nhà cung cấp này sẽ đồng thời xóa
                toàn bộ các dịch vụ liên kết, các lịch hẹn và các booking phát
                sinh từ các dịch vụ đó.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
