import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { usersApi } from '@/features/users/api/users.api';
import type {
  ManageableUserRole,
  UserItem,
} from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

interface EditUserFormProps {
  user: UserItem;
  onSuccess: (updatedUser: UserItem) => void;
  onCancel: () => void;
}

export function EditUserForm({ user, onSuccess, onCancel }: EditUserFormProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<ManageableUserRole>(
    user.role === 'STAFF' ? 'STAFF' : 'CUSTOMER',
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (user.role === 'ADMIN') return;

    if (!fullName.trim() || !email.trim()) {
      toast.error('Vui lòng nhập đầy đủ họ tên và email.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await usersApi.updateUser(user.id, {
        fullName: fullName.trim(),
        email: email.trim(),
        role,
      });
      toast.success('Cập nhật thông tin tài khoản thành công.');
      onSuccess(updated);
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
          Chỉnh sửa tài khoản (#{user.id})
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

      <div className="space-y-1.5">
        <label htmlFor="edit-full-name" className="text-sm font-medium">
          Họ và tên
        </label>
        <Input
          id="edit-full-name"
          required
          maxLength={100}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="edit-email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="edit-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">Vai trò</label>
        <Select
          value={role}
          onValueChange={(value) => {
            if (value === 'STAFF' || value === 'CUSTOMER') {
              setRole(value);
            }
          }}
          disabled={submitting}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Chọn vai trò" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="CUSTOMER">Customer (Khách hàng)</SelectItem>
            <SelectItem value="STAFF">Staff (Nhân viên)</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Không cho phép nâng quyền lên ADMIN (BR-01).
        </p>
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
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
}
