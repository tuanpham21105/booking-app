import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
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
import type { ManageableUserRole } from '@/features/users/types/users.types';
import { extractErrorMessage } from '@/lib/axios';

interface CreateUserFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export function CreateUserForm({ onSuccess, onCancel }: CreateUserFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<ManageableUserRole>('CUSTOMER');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      toast.error(
        'Vui lòng nhập đầy đủ họ tên, email và mật khẩu tối thiểu 6 ký tự.',
      );
      return;
    }

    setSubmitting(true);
    try {
      await usersApi.createUser({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role,
      });
      toast.success('Tạo tài khoản mới thành công.');
      onSuccess();
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="border-b pb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        Tạo mới tài khoản (/api/v1/users)
      </div>

      <div className="space-y-1.5">
        <label htmlFor="create-full-name" className="text-sm font-medium">
          Họ và tên <span className="text-destructive">*</span>
        </label>
        <Input
          id="create-full-name"
          required
          maxLength={100}
          placeholder="Nhập họ tên"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="create-email" className="text-sm font-medium">
          Địa chỉ Email <span className="text-destructive">*</span>
        </label>
        <Input
          id="create-email"
          type="email"
          required
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="create-password" className="text-sm font-medium">
          Mật khẩu khởi tạo <span className="text-destructive">*</span>
        </label>
        <Input
          id="create-password"
          type="password"
          required
          minLength={6}
          placeholder="Tối thiểu 6 ký tự"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">
          Chọn vai trò <span className="text-destructive">*</span>
        </label>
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
          Lưu ý: Không cho phép tạo thêm tài khoản vai trò ADMIN (BR-01).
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
          Xác nhận tạo tài khoản
        </Button>
      </div>
    </form>
  );
}
