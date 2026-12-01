import { useState } from 'react';
import { Plus, Search, Users as UsersIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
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
import type { UserRole } from '@/features/auth/types/auth.types';
import { usersApi } from '@/features/users/api/users.api';
import { CreateUserForm } from '@/features/users/components/CreateUserForm';
import { UserDetailSidebar } from '@/features/users/components/UserDetailSidebar';
import {
  useUsers,
  type UserRoleFilter,
} from '@/features/users/hooks/useUsers';
import type { UserItem } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

const ROLE_BADGE_MAP: Record<
  UserRole,
  { label: string; variant: 'default' | 'secondary' | 'outline' }
> = {
  ADMIN: { label: 'ADMIN', variant: 'default' },
  STAFF: { label: 'STAFF', variant: 'secondary' },
  CUSTOMER: { label: 'CUSTOMER', variant: 'outline' },
};

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function UsersPage() {
  const {
    users,
    meta,
    isLoading,
    error,
    page,
    setPage,
    search,
    setSearch,
    role,
    setRole,
    refetch,
  } = useUsers();

  const { openSidebar, closeSidebar } = useRightSidebar();
  const [deletingUser, setDeletingUser] = useState<UserItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenCreateSidebar = () => {
    openSidebar({
      title: 'Thêm người dùng mới',
      content: (
        <CreateUserForm
          onCancel={closeSidebar}
          onSuccess={() => {
            closeSidebar();
            refetch();
          }}
        />
      ),
    });
  };

  const handleOpenDetailSidebar = (user: UserItem) => {
    openSidebar({
      title: `Chi tiết người dùng #${user.id}`,
      content: (
        <UserDetailSidebar
          key={user.id}
          initialUser={user}
          onUpdated={refetch}
          onRequestDelete={(targetUser) => setDeletingUser(targetUser)}
        />
      ),
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser || deletingUser.role === 'ADMIN') {
      return;
    }

    setIsDeleting(true);
    try {
      await usersApi.deleteUser(deletingUser.id);
      toast.success(`Đã xóa tài khoản ${deletingUser.fullName}.`);
      setDeletingUser(null);
      closeSidebar();
      if (users.length === 1 && page > 1) {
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
    <div id="page-users" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Quản lý người dùng
          </h1>
          <p className="text-sm text-muted-foreground">
            Phân quyền Admin: Xem danh sách phân trang, thêm mới, sửa, reset mật
            khẩu và xóa tài khoản.
          </p>
        </div>

        <Button onClick={handleOpenCreateSidebar}>
          <Plus className="mr-1.5 h-4 w-4" />
          Thêm người dùng mới
        </Button>
      </div>

      {/* Bộ lọc tìm kiếm & vai trò */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm theo họ tên hoặc email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>

        <Select
          value={role}
          onValueChange={(value) => {
            if (value === 'ALL' || value === 'STAFF' || value === 'CUSTOMER') {
              setRole(value as UserRoleFilter);
            }
          }}
        >
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue placeholder="Lọc theo vai trò" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả vai trò</SelectItem>
            <SelectItem value="CUSTOMER">Customer (Khách hàng)</SelectItem>
            <SelectItem value="STAFF">Staff (Nhân viên)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Bảng dữ liệu */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">ID</TableHead>
              <TableHead>Họ và tên</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="w-32">Vai trò</TableHead>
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
                    <Skeleton className="h-4 w-36" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-44" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-20 rounded-full" />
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
                <TableCell colSpan={6} className="py-10 text-center">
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
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <UsersIcon className="h-8 w-8 opacity-50" />
                    <p className="text-sm">Không tìm thấy tài khoản nào.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => {
                const roleBadge = ROLE_BADGE_MAP[user.role];
                const isAdmin = user.role === 'ADMIN';

                return (
                  <TableRow
                    key={user.id}
                    className="cursor-pointer"
                    onClick={() => handleOpenDetailSidebar(user)}
                  >
                    <TableCell className="font-medium text-muted-foreground">
                      #{user.id}
                    </TableCell>
                    <TableCell className="font-medium">
                      <span>{user.fullName}</span>
                      {isAdmin && (
                        <Badge
                          variant="outline"
                          className="ml-2 text-[10px] font-semibold"
                        >
                          DUY NHẤT
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant={roleBadge.variant}>
                        {roleBadge.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDetailSidebar(user);
                        }}
                      >
                        Xem chi tiết
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Phân trang */}
      {!error && meta.total > 0 && (
        <div className="flex flex-col items-center justify-between gap-2 text-sm text-muted-foreground sm:flex-row">
          <span>
            Trang {meta.page} / {totalPages} (Tổng {meta.total} tài khoản)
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

      <ConfirmModal
        open={Boolean(deletingUser)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingUser(null);
        }}
        title="Xác nhận xóa tài khoản"
        description="Tài khoản này có thể có các lượt đặt lịch (bookings) liên quan. Hệ thống sẽ xóa toàn bộ các booking của tài khoản trước khi xóa người dùng này. Bạn có chắc chắn muốn tiếp tục?"
        confirmText="Xác nhận xóa"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
