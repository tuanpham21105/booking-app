import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import { RightSidebar } from '@/components/shared/RightSidebar';
import {
  RightSidebarContext,
  type RightSidebarOptions,
} from '@/components/shared/right-sidebar-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { UserRole } from '@/features/auth/types/auth.types';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
}

const NAV_ITEMS_BY_ROLE: Record<UserRole | 'GUEST', NavItem[]> = {
  ADMIN: [
    { to: '/users', label: 'Người dùng' },
    { to: '/services', label: 'Dịch vụ' },
    { to: '/schedules', label: 'Lịch dịch vụ' },
    { to: '/providers', label: 'Nhà cung cấp' },
    { to: '/bookings', label: 'Đặt lịch của khách' },
    { to: '/reports', label: 'Báo cáo & Thống kê' },
  ],
  STAFF: [
    { to: '/services', label: 'Dịch vụ' },
    { to: '/schedules', label: 'Lịch dịch vụ' },
    { to: '/providers', label: 'Nhà cung cấp' },
    { to: '/bookings', label: 'Đặt lịch của khách' },
    { to: '/reports', label: 'Báo cáo & Thống kê' },
  ],
  CUSTOMER: [
    { to: '/services', label: 'Dịch vụ' },
    { to: '/schedules', label: 'Lịch dịch vụ' },
    { to: '/bookings', label: 'Lịch sử đặt lịch' },
  ],
  GUEST: [
    { to: '/services', label: 'Dịch vụ' },
    { to: '/schedules', label: 'Lịch dịch vụ' },
  ],
};

export function MainLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarState, setSidebarState] = useState<{
    isOpen: boolean;
    openedPath: string;
    title: string;
    content: ReactNode;
    footer?: ReactNode;
  }>({
    isOpen: false,
    openedPath: '',
    title: '',
    content: null,
    footer: undefined,
  });

  const isSidebarOpen =
    sidebarState.isOpen && sidebarState.openedPath === location.pathname;

  const openSidebar = useCallback(
    (options: RightSidebarOptions) => {
      setSidebarState({
        isOpen: true,
        openedPath: location.pathname,
        title: options.title,
        content: options.content,
        footer: options.footer,
      });
    },
    [location.pathname],
  );

  const closeSidebar = useCallback(() => {
    setSidebarState((prev) => ({
      ...prev,
      isOpen: false,
    }));
  }, []);

  const sidebarContextValue = useMemo(
    () => ({
      isOpen: isSidebarOpen,
      openSidebar,
      closeSidebar,
    }),
    [isSidebarOpen, openSidebar, closeSidebar],
  );

  const navItems = NAV_ITEMS_BY_ROLE[user?.role ?? 'GUEST'];

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    toast.success('Đã đăng xuất.');
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-6">
            <Link
              to="/services"
              className="flex items-center gap-2 font-bold tracking-tight text-foreground"
            >
              <CalendarDays className="h-5 w-5" />
              <span>BOOKING APP</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors text-center',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-2 text-right">
                  <div className="text-xs leading-tight">
                    <div className="font-semibold text-foreground">
                      {user.fullName}
                    </div>
                    <div className="text-muted-foreground">{user.email}</div>
                  </div>
                  <Badge variant="secondary">{user.role}</Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/profile')}
                >
                  <UserIcon className="mr-1.5 h-3.5 w-3.5" />
                  Hồ sơ
                </Button>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  Đăng xuất
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/login')}
                >
                  Đăng nhập
                </Button>
                <Button size="sm" onClick={() => navigate('/register')}>
                  Đăng ký
                </Button>
              </>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Mở menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t bg-background px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-md px-3 py-2 text-sm font-medium',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-3 border-t pt-3">
              {isAuthenticated && user ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{user.fullName}</span>
                    <Badge variant="secondary">{user.role}</Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate('/profile');
                      }}
                    >
                      Hồ sơ
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1"
                      onClick={handleLogout}
                    >
                      Đăng xuất
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/login');
                    }}
                  >
                    Đăng nhập
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/register');
                    }}
                  >
                    Đăng ký
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <RightSidebarContext.Provider value={sidebarContextValue}>
          <Outlet />
        </RightSidebarContext.Provider>
      </main>

      <RightSidebar
        open={isSidebarOpen}
        title={sidebarState.title}
        content={sidebarState.content}
        footer={sidebarState.footer}
        onClose={closeSidebar}
      />
    </div>
  );
}
