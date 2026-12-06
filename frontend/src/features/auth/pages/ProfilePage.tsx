import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { UserProfile, UserRole } from '@/features/auth/types/auth.types';

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên (ADMIN)',
  STAFF: 'Nhân viên (STAFF)',
  CUSTOMER: 'Khách hàng (CUSTOMER)',
};

function formatDateTime(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('vi-VN');
}

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  if (!user) {
    return null;
  }

  const profile = user as Partial<UserProfile>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Thông tin tài khoản cá nhân
          </h1>
          <p className="text-sm text-muted-foreground">
            Xem chi tiết hồ sơ tài khoản đang đăng nhập (Chỉ xem, không chỉnh
            sửa)
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/services')}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Quay lại Dịch vụ
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <div>
            <CardTitle className="text-base">HỒ SƠ TÀI KHOẢN</CardTitle>
            <CardDescription>Thông tin định danh trên hệ thống</CardDescription>
          </div>
          <Badge>{user.role}</Badge>
        </CardHeader>

        <CardContent className="space-y-4 pt-6">
          <dl className="divide-y text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Mã định danh (User ID)</dt>
              <dd className="font-mono font-medium">#{user.id}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Họ và tên</dt>
              <dd className="font-semibold">{user.fullName}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Địa chỉ Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Vai trò trong hệ thống</dt>
              <dd>{ROLE_LABELS[user.role]}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Thời điểm tạo tài khoản</dt>
              <dd>{formatDateTime(profile.createdAt)}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Cập nhật lần cuối</dt>
              <dd>{formatDateTime(profile.updatedAt)}</dd>
            </div>
          </dl>

          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Quy định hồ sơ:</strong> Thông tin cá nhân được cố định
              bảo mật. Nếu cần thay đổi email hoặc vai trò, vui lòng liên hệ Ban
              Quản trị.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
