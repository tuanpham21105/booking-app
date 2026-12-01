import { useState } from 'react';
import { AlertTriangle, KeyRound, Lock, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EditUserForm } from '@/features/users/components/EditUserForm';
import { ResetPasswordForm } from '@/features/users/components/ResetPasswordForm';
import type { UserItem } from '@/features/users/types/users.types';

type SidebarMode = 'detail' | 'edit' | 'reset-password';

interface UserDetailSidebarProps {
  initialUser: UserItem;
  onUpdated: () => void;
  onRequestDelete: (user: UserItem) => void;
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
  onRequestDelete,
}: UserDetailSidebarProps) {
  const [user, setUser] = useState<UserItem>(initialUser);
  const [mode, setMode] = useState<SidebarMode>('detail');

  const isAdmin = user.role === 'ADMIN';

  if (mode === 'edit') {
    return (
      <EditUserForm
        key={user.id}
        user={user}
        onCancel={() => setMode('detail')}
        onSuccess={(updatedUser) => {
          setUser(updatedUser);
          setMode('detail');
          onUpdated();
        }}
      />
    );
  }

  if (mode === 'reset-password') {
    return (
      <ResetPasswordForm
        key={user.id}
        user={user}
        onCancel={() => setMode('detail')}
        onSuccess={() => setMode('detail')}
      />
    );
  }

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
            <strong>Tài khoản Admin Tối Cao:</strong> Theo quy tắc{' '}
            <strong>BR-01</strong>, tài khoản Admin là duy nhất, không thể chỉnh
            sửa vai trò, không thể nâng quyền và tuyệt đối cấm xóa. Toàn bộ thao
            tác quản trị đối với tài khoản này đã bị ẩn.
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
                onClick={() => setMode('edit')}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Chỉnh sửa thông tin &amp; Vai trò
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={() => setMode('reset-password')}
              >
                <KeyRound className="mr-2 h-4 w-4" />
                Đặt lại mật khẩu (Reset)
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="justify-start"
                onClick={() => onRequestDelete(user)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa tài khoản (Kèm xóa Booking liên kết)
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Cảnh báo Cascade (BR-04):</strong> Khi xóa tài khoản này,
              toàn bộ các bản ghi booking liên kết của tài khoản đó sẽ tự động
              bị xóa theo.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
