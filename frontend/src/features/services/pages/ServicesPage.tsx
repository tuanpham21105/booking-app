import { useEffect, useState } from 'react';
import { Building2, Eye, Package, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { providersApi } from '@/features/providers/api/providers.api';
import type { ProviderItem } from '@/features/providers/types/providers.types';
import { servicesApi } from '@/features/services/api/services.api';
import { ServiceDetailSidebar } from '@/features/services/components/ServiceDetailSidebar';
import { ServiceForm } from '@/features/services/components/ServiceForm';
import { useServices } from '@/features/services/hooks/useServices';
import type {
  ServiceDetail,
  ServiceItem,
} from '@/features/services/types/services.types';
import { extractErrorMessage } from '@/lib/axios';

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
}

export function ServicesPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'STAFF' || user?.role === 'ADMIN';

  const {
    services,
    meta,
    isLoading,
    error,
    page,
    setPage,
    search,
    setSearch,
    providerId,
    setProviderId,
    refetch,
  } = useServices();

  const { openSidebar, closeSidebar } = useRightSidebar();
  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [deletingService, setDeletingService] = useState<
    ServiceItem | ServiceDetail | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!canManage) {
      return;
    }

    let active = true;
    providersApi
      .getProviders({ page: 1, limit: 100 })
      .then((res) => {
        if (active) setProviders(res.data);
      })
      .catch(() => {
        // Bỏ qua lỗi tải danh sách provider cho dropdown bộ lọc
      });

    return () => {
      active = false;
    };
  }, [canManage]);

  const visibleProviders = canManage ? providers : [];

  const handleOpenCreateSidebar = () => {
    openSidebar({
      title: 'Thêm dịch vụ mới',
      content: (
        <ServiceForm
          providers={visibleProviders}
          onCancel={closeSidebar}
          onSuccess={() => {
            closeSidebar();
            refetch();
          }}
        />
      ),
    });
  };

  const handleOpenDetailSidebar = (service: ServiceItem) => {
    openSidebar({
      title: `Chi tiết dịch vụ #${service.id}`,
      content: (
        <ServiceDetailSidebar
          key={service.id}
          initialService={service}
          canManage={canManage}
          providers={visibleProviders}
          onUpdated={refetch}
          onRequestDelete={(target) => setDeletingService(target)}
        />
      ),
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingService) return;

    setIsDeleting(true);
    try {
      await servicesApi.deleteService(deletingService.id);
      toast.success(`Đã xóa dịch vụ ${deletingService.name}.`);
      setDeletingService(null);
      closeSidebar();
      if (services.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        refetch();
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const totalPages = Math.max(meta.totalPages, 1);

  return (
    <div id="page-services" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Danh mục dịch vụ
          </h1>
          <p className="text-sm text-muted-foreground">
            Khám phá và tìm kiếm các dịch vụ đặt lịch hiện có trong hệ thống.
          </p>
        </div>

        {canManage && (
          <Button onClick={handleOpenCreateSidebar}>
            <Plus className="mr-1.5 h-4 w-4" />
            Thêm dịch vụ
          </Button>
        )}
      </div>

      {/* Thanh tìm kiếm & bộ lọc */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm theo tên dịch vụ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>

        {canManage && (
          <Select
            value={providerId !== undefined ? String(providerId) : 'ALL'}
            onValueChange={(value) => {
              if (value === 'ALL' || value === null) {
                setProviderId(undefined);
              } else {
                const parsed = Number(value);
                setProviderId(Number.isNaN(parsed) ? undefined : parsed);
              }
            }}
          >
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Tất cả nhà cung cấp" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả nhà cung cấp</SelectItem>
              {visibleProviders.map((provider) => (
                <SelectItem key={provider.id} value={String(provider.id)}>
                  {provider.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Danh sách dịch vụ */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index}>
              <CardHeader>
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </CardContent>
              <CardFooter className="justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-8 w-28" />
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border bg-card p-8 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={refetch}
          >
            Thử lại
          </Button>
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-lg border bg-card p-10 text-center text-muted-foreground">
          <Package className="mx-auto mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm">Không tìm thấy dịch vụ nào phù hợp.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <Card key={service.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="line-clamp-1 text-base">
                    {service.name}
                  </CardTitle>
                  <Badge variant="secondary" className="shrink-0 font-semibold">
                    {formatVND(service.price)}
                  </Badge>
                </div>
                <CardDescription className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {service.providerName ?? `Nhà cung cấp #${service.providerId}`}
                  </span>
                </CardDescription>
              </CardHeader>

              <CardContent>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {service.description || 'Chưa có mô tả cho dịch vụ này.'}
                </p>
              </CardContent>

              <CardFooter className="justify-end border-t pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenDetailSidebar(service)}
                >
                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                  Xem chi tiết
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Phân trang */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Tổng cộng <strong className="text-foreground">{meta.total}</strong>{' '}
          dịch vụ — Trang <strong className="text-foreground">{page}</strong> /{' '}
          {totalPages}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage(page - 1)}
          >
            Trước
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isLoading}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </div>
      </div>

      {/* Modal xác nhận xóa dịch vụ (BR-04) */}
      <ConfirmModal
        open={Boolean(deletingService)}
        onOpenChange={(open) => {
          if (!open) setDeletingService(null);
        }}
        title="Xác nhận xóa dịch vụ"
        description={`Xóa dịch vụ "${deletingService?.name ?? ''}" sẽ tự động xóa toàn bộ các lịch hẹn và các booking liên quan đến dịch vụ này. Bạn có muốn tiếp tục?`}
        confirmText="Xóa dịch vụ"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
