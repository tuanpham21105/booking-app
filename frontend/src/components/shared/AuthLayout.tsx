import { Link, Outlet } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-8">
      <div className="mb-6 text-center">
        <Link
          to="/services"
          className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-foreground"
        >
          <CalendarDays className="h-6 w-6" />
          <span>BOOKING APP</span>
        </Link>
      </div>

      <div className="w-full max-w-md">
        <Outlet />
      </div>

      <div className="mt-6 text-center text-xs text-muted-foreground">
        <Link to="/services" className="hover:text-foreground hover:underline">
          ← Quay lại xem danh sách dịch vụ
        </Link>
      </div>
    </div>
  );
}
