import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Une erreur est survenue.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr =
        typeof document !== 'undefined' && document.documentElement.lang === 'ar';
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="flex min-h-screen items-center justify-center bg-[#F8F6F2] p-6 text-[#120D0A]"
        >
          <div className="w-full max-w-md rounded-[20px] border border-[rgba(18,13,10,0.10)] bg-white p-6 text-center soft-shadow">
            <h1 className="font-display text-2xl font-semibold">
              {isAr ? 'منزل العطور والتجميل' : 'Maison Parfums & Beauté'}
            </h1>
            <p className="mt-2 text-sm text-[#6B615A]">
              {isAr
                ? 'حدث خطأ غير متوقع. يرجى إعادة تحميل الصفحة.'
                : 'Une erreur inattendue est survenue. Veuillez recharger la page.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#C9A44C] px-5 py-2.5 text-sm font-semibold text-[#120D0A] hover:bg-[#B8923A] transition-colors"
            >
              {isAr ? 'إعادة التحميل' : 'Recharger'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
