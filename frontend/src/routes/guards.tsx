import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingOverlay } from '@/components/shared/LoadingOverlay';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  getDefaultRouteByRole,
  type UserRole,
} from '@/features/auth/types/auth.types';

/**
 * Yêu cầu người dùng đã đăng nhập; nếu chưa sẽ chuyển hướng về /login kèm đường dẫn trước đó.
 */
export function AuthGuard() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingOverlay message="Đang kiểm tra phiên đăng nhập..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

/**
 * Kiểm tra vai trò người dùng; nếu không thuộc danh sách allowedRoles sẽ chuyển về /403.
 */
export function RoleGuard({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingOverlay message="Đang kiểm tra quyền truy cập..." />;
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
}

/**
 * Chỉ cho phép người dùng chưa đăng nhập (Login/Register); đã đăng nhập sẽ chuyển về trang mặc định theo vai trò.
 */
export function PublicOnlyRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingOverlay message="Đang kiểm tra phiên đăng nhập..." />;
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  return <Outlet />;
}
