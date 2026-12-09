import { useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, Lock, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useConfirm } from '@/components/shared/confirm-modal-context';
import { useRightSidebar } from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usersApi } from '@/features/users/api/users.api';
import { EditUserForm } from '@/features/users/components/EditUserForm';
import { ResetPasswordForm } from '@/features/users/components/ResetPasswordForm';
import type { UserItem } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

interface UserDetailSidebarProps {
  initialUser: UserItem;
  onUpdated: () => void;
  onDeleted?: () => void;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function UserDetailSidebar({
  initialUser,
  onUpdated,
  onDeleted,
}: UserDetailSidebarProps) {
  const { pushSidebar, goBack, closeSidebar } = useRightSidebar();
  const { confirm } = useConfirm();
  const [user, setUser] = useState<UserItem>(initialUser);

  useEffect(() => {
    let active = true;

    usersApi
      .getUserById(initialUser.id)
      .then((detail) => {
        if (!active) return;
        setUser(detail);
      })
      .catch(() => {
        // Giữ nguyên initialUser nếu không tải lại được chi tiết
      });

    return () => {
      active = false;
    };
  }, [initialUser.id]);

  const isAdmin = user.role === 'ADMIN';

  const handleOpenEdit = () => {
    pushSidebar({
      title: `Chỉnh sửa người dùng #${user.id}`,
      content: (
        <EditUserForm
          key={user.id}
          user={user}
          onCancel={goBack}
          onSuccess={(updatedUser) => {
            setUser(updatedUser);
            goBack();
            onUpdated();
          }}
        />
      ),
    });
  };

  const handleOpenResetPassword = () => {
    pushSidebar({
      title: `Đặt lại mật khẩu #${user.id}`,
      content: (
        <ResetPasswordForm
          key={user.id}
          user={user}
          onCancel={goBack}
          onSuccess={goBack}
        />
      ),
    });
  };

  const handleRequestDelete = () => {
    if (isAdmin) return;
    confirm({
      title: 'Xác nhận xóa tài khoản',
      description:
        'Tài khoản này có thể có các lượt đặt lịch (bookings) liên quan. Hệ thống sẽ cập nhật toàn bộ các booking của tài khoản trước khi xóa người dùng này. Bạn có chắc chắn muốn tiếp tục?',
      confirmText: 'Xác nhận xóa',
      variant: 'destructive',
      onConfirm: async () => {
        try {
          await usersApi.deleteUser(user.id);
          toast.success(`Đã xóa tài khoản ${user.fullName}.`);
          closeSidebar();
          (onDeleted ?? onUpdated)();
        } catch (err) {
          toast.error(extractErrorMessage(err));
          throw err;
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Thông tin tài khoản (#{user.id})
        </span>
        <Badge
          variant={
            isAdmin
              ? 'default'
              : user.role === 'STAFF'
                ? 'secondary'
                : 'outline'
          }
        >
          {user.role}
        </Badge>
      </div>

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Họ và tên:</span>
          <span className="text-right font-semibold">{user.fullName}</span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Email:</span>
          <span className="text-right">{user.email}</span>
        </div>
        <div className="flex justify-between gap-4 border-b border-dashed pb-2">
          <span className="text-muted-foreground">Vai trò:</span>
          <span className="text-right">{user.role}</span>
        </div>
        <div className="flex justify-between gap-4 pb-1">
          <span className="text-muted-foreground">Ngày tạo:</span>
          <span className="text-right">{formatDate(user.createdAt)}</span>
        </div>
      </div>

      {isAdmin ? (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Tài khoản Admin Tối Cao:</strong> Theo quy tắc tài khoản
            Admin là duy nhất, không thể chỉnh sửa vai trò, không thể nâng
            quyền và tuyệt đối cấm xóa. Toàn bộ thao tác quản trị đối với tài
            khoản này đã bị ẩn.
          </span>
        </div>
      ) : (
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
                Chỉnh sửa thông tin &amp; Vai trò
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={handleOpenResetPassword}
              >
                <KeyRound className="mr-2 h-4 w-4" />
                Đặt lại mật khẩu (Reset)
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={handleRequestDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa tài khoản (Ảnh hưởng Booking liên kết)
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo:</strong> Khi xóa tài khoản này, toàn bộ các bản
              ghi booking liên kết của tài khoản đó sẽ bị ảnh hưởng theo.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
