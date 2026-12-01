import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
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
import { useAuth } from '@/features/auth/hooks/useAuth';
import { extractErrorMessage } from '@/lib/axios';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      toast.error('Vui lòng nhập đầy đủ thông tin (mật khẩu tối thiểu 6 ký tự).');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      toast.success('Đăng ký tài khoản thành công!');
      navigate('/services', { replace: true });
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Đăng ký tài khoản Khách hàng</CardTitle>
        <CardDescription>
          Tạo tài khoản mới để đặt lịch và quản lý booking
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="register-fullname" className="text-sm font-medium">
              Họ và tên
            </label>
            <Input
              id="register-fullname"
              type="text"
              required
              maxLength={100}
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-email" className="text-sm font-medium">
              Địa chỉ Email
            </label>
            <Input
              id="register-email"
              type="email"
              required
              maxLength={255}
              autoComplete="email"
              placeholder="nguyenvana@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-password" className="text-sm font-medium">
              Mật khẩu
            </label>
            <Input
              id="register-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Tối thiểu 6 ký tự"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Mật khẩu gồm ít nhất 6 ký tự để bảo đảm an toàn.
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Đang đăng ký...' : 'Hoàn tất đăng ký'}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t pt-4 text-xs text-muted-foreground">
        <span>
          Đã có tài khoản?{' '}
          <Link
            to="/login"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Quay lại Đăng nhập
          </Link>
        </span>
      </CardFooter>
    </Card>
  );
}
