import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { errorMessage: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { errorMessage: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UniTel ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (!this.state.errorMessage) return this.props.children;

    let displayMessage = this.state.errorMessage;
    try {
      const parsed = JSON.parse(this.state.errorMessage) as { error?: string; path?: string };
      if (parsed.error) {
        displayMessage = parsed.path
          ? `${parsed.error} (path: ${parsed.path})`
          : parsed.error;
      }
    } catch {
      // Non-JSON error message; display as-is
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] p-4">
        <div className="w-full max-w-md rounded-[16px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center shadow-xs">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/60 text-[#BE123C] dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[18px] font-bold text-[#0F172A] dark:text-slate-100">
            Something went wrong
          </h1>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            {displayMessage}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
          >
            Reload UniTel
          </button>
        </div>
      </div>
    );
  }
}
