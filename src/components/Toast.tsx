import { Check, AlertCircle } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  headerState?: { visible: boolean; condensed: boolean };
}

export function ToastContainer({ toasts, headerState }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  const topOffsetClass =
    headerState && !headerState.visible
      ? 'top-3'
      : headerState?.condensed
        ? 'top-14'
        : 'top-16';

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 ${topOffsetClass} z-[60] flex flex-col items-center gap-2 px-4 pt-2 transition-[top] duration-200`}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-sm font-medium text-[#F8F6F2] shadow-lg animate-sheet-up ${
            toast.type === 'error'
              ? 'bg-[#B42318]'
              : 'bg-[#120D0A] border border-[#C9A44C]/45'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4 shrink-0 text-[#C9A44C]" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
