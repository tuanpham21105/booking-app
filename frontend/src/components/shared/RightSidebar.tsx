import { useEffect, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface RightSidebarProps {
  open: boolean;
  entryKey?: string;
  title: string;
  content: ReactNode;
  footer?: ReactNode;
  onBack: () => void;
  onClose: () => void;
}

export function RightSidebar({
  open,
  entryKey,
  title,
  content,
  footer,
  onBack,
  onClose,
}: RightSidebarProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-50 bg-black/40 transition-opacity duration-200',
          open
            ? 'visible opacity-100'
            : 'pointer-events-none invisible opacity-0',
        )}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Chi tiết'}
        className={cn(
          'fixed top-0 right-0 z-50 flex h-screen w-[460px] max-w-[90vw] flex-col border-l bg-background shadow-xl transition-transform duration-200 ease-out',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex items-center justify-between border-b bg-muted/40 px-5 py-4">
          <h2 className="text-sm font-bold tracking-wide uppercase">
            {title}
          </h2>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div key={entryKey} className="flex-1 overflow-y-auto p-5">
          {content}
        </div>

        <div className="flex items-center justify-end gap-2 border-t bg-muted/40 px-5 py-3.5">
          {footer ?? (
            <Button type="button" variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Quay lại
            </Button>
          )}
        </div>
      </aside>
    </>
  );
}
