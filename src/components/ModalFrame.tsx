import { useEffect, useRef, type ReactNode } from 'react';

interface ModalFrameProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  variant?: 'center' | 'sheet' | 'drawer-end';
  children: ReactNode;
  maxWidthClass?: string;
  heightClass?: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openModalCount = 0;

export function ModalFrame({
  open,
  onClose,
  labelledBy,
  variant = 'center',
  children,
  maxWidthClass = 'max-w-lg',
  heightClass = '',
}: ModalFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    if (openModalCount === 0) {
      document.body.style.overflow = 'hidden';
    }
    openModalCount += 1;

    const timer = window.setTimeout(() => {
      const el = containerRef.current;
      if (!el || el.contains(document.activeElement)) return;
      const focusables = el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        el.focus();
      }
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const el = containerRef.current;
        if (!el) return;
        const focusables = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = '';
      }
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  if (variant === 'drawer-end') {
    return (
      <div className="fixed inset-0 z-50 flex justify-end">
        <div
          className="fixed inset-0 bg-[#120D0A]/55 backdrop-blur-[2px] animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
        <div
          ref={containerRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          tabIndex={-1}
          className="relative z-10 flex h-[100dvh] min-h-0 w-full max-w-md flex-col bg-white text-[#120D0A] shadow-2xl outline-none"
        >
          {children}
        </div>
      </div>
    );
  }

  if (variant === 'sheet') {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
        <div
          className="fixed inset-0 bg-[#120D0A]/60 backdrop-blur-[2px] animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
        <div
          ref={containerRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          tabIndex={-1}
          className={`relative z-10 flex max-h-[92dvh] sm:max-h-[90dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-[24px] bg-white text-[#120D0A] shadow-2xl outline-none animate-sheet-up sm:rounded-[24px] ${maxWidthClass} ${heightClass}`}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#120D0A]/60 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`relative z-10 flex max-h-[92dvh] sm:max-h-[90dvh] min-h-0 w-full flex-col overflow-hidden rounded-[24px] bg-white text-[#120D0A] shadow-2xl outline-none animate-sheet-up ${maxWidthClass} ${heightClass}`}
      >
        {children}
      </div>
    </div>
  );
}
