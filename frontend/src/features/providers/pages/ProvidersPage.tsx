import { useState } from 'react';
import { Building2, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { providersApi } from '@/features/providers/api/providers.api';
import { ProviderDetailSidebar } from '@/features/providers/components/ProviderDetailSidebar';
import { ProviderForm } from '@/features/providers/components/ProviderForm';
import { useProviders } from '@/features/providers/hooks/useProviders';
import type {
  ProviderDetail,
  ProviderItem,
} from '@/features/providers/types/providers.types';
import { extractErrorMessage } from '@/lib/axios';

function formatDate(dateString?: string): string {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function ProvidersPage() {
  const {
    providers,
    meta,
    isLoading,
    error,
    page,
    setPage,
    search,
    setSearch,
    refetch,
  } = useProviders();

  const { openSidebar, closeSidebar } = useRightSidebar();
  const [deletingProvider, setDeletingProvider] = useState<
    ProviderItem | ProviderDetail | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenCreateSidebar = () => {
    openSidebar({
      title: 'Thêm nhà cung cấp mới',
      content: (
        <ProviderForm
          onCancel={closeSidebar}
          onSuccess={() => {
            closeSidebar();
            refetch();
          }}
        />
      ),
    });
  };

  const handleOpenDetailSidebar = (provider: ProviderItem) => {
    openSidebar({
      title: `Chi tiết nhà cung cấp #${provider.id}`,
      content: (
        <ProviderDetailSidebar
          key={provider.id}
          initialProvider={provider}
          onUpdated={refetch}
          onRequestDelete={(target) => setDeletingProvider(target)}
        />
      ),
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingProvider) return;

    setIsDeleting(true);
    try {
      await providersApi.deleteProvider(deletingProvider.id);
      toast.success(`Đã xóa nhà cung cấp ${deletingProvider.name}.`);
      setDeletingProvider(null);
      closeSidebar();
      if (providers.length === 1 && page > 1) {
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
    <div id="page-providers" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Quản lý nhà cung cấp
          </h1>
          <p className="text-sm text-muted-foreground">
            Danh sách đối tác cung cấp dịch vụ trong hệ thống (Staff / Admin).
          </p>
        </div>

        <Button onClick={handleOpenCreateSidebar}>
          <Plus className="mr-1.5 h-4 w-4" />
          Thêm nhà cung cấp
        </Button>
      </div>

      {/* Thanh tìm kiếm */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm theo tên nhà cung cấp..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Bảng dữ liệu */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">ID</TableHead>
              <TableHead>Tên nhà cung cấp</TableHead>
              <TableHead>Mô tả</TableHead>
              <TableHead className="w-40">Ngày tạo</TableHead>
              <TableHead className="w-28 text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <Skeleton className="h-4 w-8" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-44" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-64" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Skeleton className="ml-auto h-8 w-24" />
                  </TableCell>
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center">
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
            ) : providers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Building2 className="h-8 w-8 opacity-50" />
                    <p className="text-sm">Không tìm thấy nhà cung cấp nào.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              providers.map((provider) => (
                <TableRow
                  key={provider.id}
                  className="cursor-pointer"
                  onClick={() => handleOpenDetailSidebar(provider)}
                >
                  <TableCell className="font-medium text-muted-foreground">
                    #{provider.id}
                  </TableCell>
                  <TableCell className="font-medium">{provider.name}</TableCell>
                  <TableCell className="max-w-md truncate text-muted-foreground">
                    {provider.description || '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(provider.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDetailSidebar(provider);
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
            Trang {meta.page} / {totalPages} (Tổng {meta.total} nhà cung cấp)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isLoading || page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Trước
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isLoading || page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Sau
            </Button>
          </div>
        </div>
      )}

      {/* ConfirmModal xóa nhà cung cấp (BR-04 Cascade Warning) */}
      <ConfirmModal
        open={Boolean(deletingProvider)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeletingProvider(null);
          }
        }}
        title="Xác nhận xóa nhà cung cấp"
        description={
          deletingProvider
            ? `Bạn chuẩn bị xóa nhà cung cấp "${deletingProvider.name}". Xóa nhà cung cấp này sẽ đồng thời xóa toàn bộ các dịch vụ liên kết, các lịch hẹn và các booking phát sinh từ các dịch vụ đó. Hành động này không thể hoàn tác!`
            : ''
        }
        confirmText="Xác nhận xóa"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
