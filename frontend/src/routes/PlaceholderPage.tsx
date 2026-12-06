import { Link } from 'react-router-dom';
import { Construction, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Construction className="h-5 w-5 text-muted-foreground" />
          <CardTitle>{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Trang này sẽ được triển khai ở các giai đoạn tiếp theo.
      </CardContent>
    </Card>
  );
}

export function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-md py-12">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <CardTitle>403 — Không có quyền truy cập</CardTitle>
          <CardDescription>
            Tài khoản hiện tại không có quyền xem trang này.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Button variant="outline" onClick={() => window.history.back()}>
            Quay lại
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle>404 — Không tìm thấy trang</CardTitle>
          <CardDescription>
            Đường dẫn bạn truy cập không tồn tại.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link to="/services">
            <Button variant="outline">Về trang Dịch vụ</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
