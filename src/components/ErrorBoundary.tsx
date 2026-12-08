import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading SIK Safaris. Please reload the page and try again.';
      const raw = this.state.errorMessage || '';
      try {
        const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
        if (parsed && parsed.error) {
          console.error('[ErrorBoundary Technical Details]', parsed);
          if (/permission|insufficient/i.test(parsed.error)) {
            friendly =
              'You do not have permission to access this data right now. Please sign in with an authorized account or reload the page.';
          } else if (/quota|resource-exhausted/i.test(parsed.error)) {
            friendly = 'Our service is temporarily busy. Please wait a moment and reload the page.';
          } else {
            friendly = 'We could not sync your data right now. Please reload the page and try again.';
          }
        }
      } catch {
        if (/firebase|firestore|auth\/|firestore\/|api[_ -]?key|configuration|permission|quota|offline/i.test(raw)) {
          console.error('[ErrorBoundary Technical Error]', raw);
          friendly =
            'We are having trouble connecting to our services right now. Please check your connection and reload the page.';
        } else if (raw) {
          friendly = raw;
        }
      }

      return (
        <div className="min-h-screen bg-[#F5F7F4] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DCE3D9] rounded-2xl p-6 shadow-sm space-y-4 text-center">
            <h1 className="text-lg font-bold text-[#181D17]">SIK Safaris Encountered an Issue</h1>
            <p className="text-sm text-[#4C5849] break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-lg bg-[#2B302A] text-white text-sm font-semibold hover:bg-[#1E221D] cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
