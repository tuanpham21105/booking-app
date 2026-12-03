import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Loader2,
  Package,
  Pencil,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useConfirm } from '@/components/shared/confirm-modal-context';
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
import { servicesApi } from '@/features/services/api/services.api';
import { ServiceDetailSidebar } from '@/features/services/components/ServiceDetailSidebar';
import type { ServiceItem } from '@/features/services/types/services.types';
import { extractErrorMessage } from '@/lib/axios';

const SERVICES_PAGE_LIMIT = 5;

interface ProviderDetailSidebarProps {
  initialProvider: ProviderItem;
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

export function ProviderDetailSidebar({
  initialProvider,
  onUpdated,
  onDeleted,
}: ProviderDetailSidebarProps) {
  const { user } = useAuth();
  const canManage = user?.role === 'STAFF' || user?.role === 'ADMIN';
  const { pushSidebar, goBack, closeSidebar } = useRightSidebar();
  const { confirm } = useConfirm();

  const [provider, setProvider] = useState<ProviderDetail>({
    ...initialProvider,
    services: [],
  });
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [servicesPage, setServicesPage] = useState<number>(1);
  const [servicesTotalPages, setServicesTotalPages] = useState(1);
  const [servicesTotal, setServicesTotal] = useState(
    initialProvider.servicesCount,
  );
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [isLoadingMoreServices, setIsLoadingMoreServices] = useState(false);
  const [servicesError, setServicesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    providersApi
      .getProviderDetail(initialProvider.id)
      .then((detail) => {
        if (!active) return;
        setProvider(detail);
      })
      .catch(() => {
        // Giữ nguyên initialProvider nếu không tải được chi tiết
      });

    servicesApi
      .getServices({
        providerId: initialProvider.id,
        page: 1,
        limit: SERVICES_PAGE_LIMIT,
      })
      .then((res) => {
        if (!active) return;
        setServices(res.data);
        setServicesPage(res.meta.page);
        setServicesTotalPages(res.meta.totalPages);
        setServicesTotal(res.meta.total);
        setServicesError(null);
      })
      .catch((err) => {
        if (!active) return;
        setServicesError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setIsLoadingServices(false);
      });

    return () => {
      active = false;
    };
  }, [initialProvider.id]);

  const handleLoadMoreServices = async () => {
    if (isLoadingMoreServices || servicesPage >= servicesTotalPages) return;

    const nextPage = Number(servicesPage) + 1;
    setIsLoadingMoreServices(true);
    try {
      const res = await servicesApi.getServices({
        providerId: initialProvider.id,
        page: nextPage,
        limit: SERVICES_PAGE_LIMIT,
      });
      setServices((prev) => [...prev, ...res.data]);
      setServicesPage(res.meta.page);
      setServicesTotalPages(res.meta.totalPages);
      setServicesTotal(res.meta.total);
      setServicesError(null);
    } catch (err) {
      setServicesError(extractErrorMessage(err));
    } finally {
      setIsLoadingMoreServices(false);
    }
  };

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

  const handleRequestDelete = () => {
    confirm({
      title: 'Xác nhận xóa nhà cung cấp',
      description: `Bạn chuẩn bị xóa nhà cung cấp "${provider.name}". Xóa nhà cung cấp này sẽ đồng thời xóa toàn bộ các dịch vụ liên kết, các lịch hẹn và các booking phát sinh từ các dịch vụ đó. Hành động này không thể hoàn tác!`,
      confirmText: 'Xác nhận xóa',
      variant: 'destructive',
      onConfirm: async () => {
        try {
          await providersApi.deleteProvider(provider.id);
          toast.success(`Đã xóa nhà cung cấp ${provider.name}.`);
          closeSidebar();
          (onDeleted ?? onUpdated)?.();
        } catch (err) {
          toast.error(extractErrorMessage(err));
          throw err;
        }
      },
    });
  };

  const hasMoreServices = servicesPage < servicesTotalPages;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Thông tin nhà cung cấp (#{provider.id})
        </span>
        <Badge variant="secondary">{servicesTotal} dịch vụ</Badge>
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

      {/* Danh sách dịch vụ trực thuộc (phân trang 5 item/lần) */}
      <div className="space-y-2.5 rounded-lg border p-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
            <Package className="h-3.5 w-3.5" />
            <span>Dịch vụ trực thuộc</span>
          </span>
          <Badge variant="outline">{servicesTotal}</Badge>
        </div>

        {isLoadingServices ? (
          <div className="space-y-2 pt-1">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : servicesError && services.length === 0 ? (
          <p className="text-xs text-destructive">{servicesError}</p>
        ) : services.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nhà cung cấp này chưa có dịch vụ nào.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
              {services.map((service) => (
                <button
                  key={service.id}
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
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border bg-muted/30 p-2.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-muted/60"
                >
                  <span className="min-w-0 truncate font-semibold text-primary hover:underline">
                    {service.name}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground">
                    {formatVND(service.price)}
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                </button>
              ))}
            </div>

            {servicesError && (
              <p className="text-xs text-destructive">{servicesError}</p>
            )}

            {hasMoreServices && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleLoadMoreServices}
                disabled={isLoadingMoreServices}
              >
                {isLoadingMoreServices && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                Xem thêm ({services.length}/{servicesTotal})
              </Button>
            )}
          </div>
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
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={handleRequestDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa nhà cung cấp (Xóa dây chuyền)
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo:</strong> Xóa nhà cung cấp này sẽ đồng thời xóa
              toàn bộ các dịch vụ liên kết, các lịch hẹn và các booking phát
              sinh từ các dịch vụ đó.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
