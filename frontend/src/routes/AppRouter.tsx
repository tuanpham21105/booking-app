import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthLayout } from '@/components/shared/AuthLayout';
import { MainLayout } from '@/components/shared/MainLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ProfilePage } from '@/features/auth/pages/ProfilePage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import {
  ForbiddenPage,
  NotFoundPage,
  PlaceholderPage,
} from '@/routes/PlaceholderPage';
import { AuthGuard, PublicOnlyRoute, RoleGuard } from '@/routes/guards';

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/services" replace />} />

      {/* Public-only routes (Guest) */}
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      {/* Main Layout */}
      <Route element={<MainLayout />}>
        {/* Public pages */}
        <Route
          path="/services"
          element={
            <PlaceholderPage
              title="Danh mục Dịch vụ"
              description="Khám phá và tìm kiếm các dịch vụ đặt lịch."
            />
          }
        />
        <Route
          path="/schedules"
          element={
            <PlaceholderPage
              title="Lịch dịch vụ & Chỗ trống"
              description="Tra cứu lịch hẹn và khung giờ còn trống."
            />
          }
        />
        <Route path="/403" element={<ForbiddenPage />} />

        {/* Authenticated pages (All roles) */}
        <Route element={<AuthGuard />}>
          <Route path="/profile" element={<ProfilePage />} />

          {/* Customer / Staff / Admin */}
          <Route
            element={<RoleGuard allowedRoles={['ADMIN', 'STAFF', 'CUSTOMER']} />}
          >
            <Route
              path="/bookings"
              element={
                <PlaceholderPage
                  title="Quản lý Đặt lịch"
                  description="Theo dõi và xử lý các lượt đặt chỗ."
                />
              }
            />
          </Route>

          {/* Staff / Admin */}
          <Route element={<RoleGuard allowedRoles={['ADMIN', 'STAFF']} />}>
            <Route
              path="/providers"
              element={
                <PlaceholderPage
                  title="Quản lý Nhà cung cấp"
                  description="Danh sách và thông tin các nhà cung cấp dịch vụ."
                />
              }
            />
            <Route
              path="/reports"
              element={
                <PlaceholderPage
                  title="Báo cáo & Thống kê"
                  description="Tổng hợp doanh thu và số liệu đặt lịch."
                />
              }
            />
          </Route>

          {/* Admin only */}
          <Route element={<RoleGuard allowedRoles={['ADMIN']} />}>
            <Route
              path="/users"
              element={
                <PlaceholderPage
                  title="Quản lý Người dùng"
                  description="Quản trị tài khoản Nhân viên và Khách hàng."
                />
              }
            />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
