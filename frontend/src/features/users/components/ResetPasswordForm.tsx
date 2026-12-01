import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usersApi } from '@/features/users/api/users.api';
import type { UserItem } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

interface ResetPasswordFormProps {
  user: UserItem;
  onSuccess: () => void;
  onCancel: () => void;
}

export function ResetPasswordForm({
  user,
  onSuccess,
  onCancel,
}: ResetPasswordFormProps) {
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (user.role === 'ADMIN') return;

    if (newPassword.length < 6) {
      toast.error('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }

    setSubmitting(true);
    try {
      await usersApi.resetPassword(user.id, { newPassword });
      toast.success(`Đã đặt lại mật khẩu cho ${user.fullName}.`);
      onSuccess();
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          Đặt lại mật khẩu (#{user.id})
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={submitting}
        >
          <ArrowLeft className="mr-1 h-3.5 w-3.5" />
          Quay lại
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Cấp mật khẩu mới cho tài khoản{' '}
        <strong className="text-foreground">{user.fullName}</strong> (
        {user.email}).
      </p>

      <div className="space-y-1.5">
        <label htmlFor="reset-new-password" className="text-sm font-medium">
          Mật khẩu mới
        </label>
        <Input
          id="reset-new-password"
          type="password"
          required
          minLength={6}
          placeholder="Tối thiểu 6 ký tự"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={submitting}
        >
          Hủy
        </Button>
        <Button type="submit" className="flex-1" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Xác nhận đặt lại
        </Button>
      </div>
    </form>
  );
}
