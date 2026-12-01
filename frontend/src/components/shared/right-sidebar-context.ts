import { createContext, useContext, type ReactNode } from 'react';

export interface RightSidebarOptions {
  title: string;
  content: ReactNode;
  footer?: ReactNode;
}

export interface RightSidebarContextValue {
  isOpen: boolean;
  openSidebar: (options: RightSidebarOptions) => void;
  closeSidebar: () => void;
}

export const RightSidebarContext =
  createContext<RightSidebarContextValue | null>(null);

export function useRightSidebar(): RightSidebarContextValue {
  const context = useContext(RightSidebarContext);
  if (!context) {
    throw new Error(
      'useRightSidebar phải được sử dụng bên trong MainLayout.',
    );
  }
  return context;
}
