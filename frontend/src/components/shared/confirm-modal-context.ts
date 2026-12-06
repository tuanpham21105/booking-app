import { createContext, useContext } from 'react';

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'destructive';
  onConfirm: () => Promise<void> | void;
}

export interface ConfirmModalContextValue {
  confirm: (options: ConfirmOptions) => void;
}

export const ConfirmModalContext =
  createContext<ConfirmModalContextValue | null>(null);

export function useConfirm(): ConfirmModalContextValue {
  const context = useContext(ConfirmModalContext);
  if (!context) {
    throw new Error('useConfirm phải được sử dụng bên trong MainLayout.');
  }
  return context;
}
