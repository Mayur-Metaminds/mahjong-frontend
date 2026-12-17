import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ErrorBoundaryProps {
  level?: 'global' | 'screen' | 'widget';
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Something went wrong.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.level ?? 'screen'}]`, error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const level = this.props.level ?? 'screen';

    return (
      <div
        className={`glass-card card-gradient flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-center ${
          level === 'global' ? 'min-h-screen' : 'min-h-[240px]'
        }`}
      >
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="typo-h3">
          {level === 'global'
            ? 'Application Error'
            : level === 'widget'
              ? 'Widget failed to load'
              : 'Unable to load this screen'}
        </h2>
        <p className="typo-body mt-1 max-w-md">{this.state.message}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" size="sm" onClick={this.handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </Button>
          {level === 'global' && (
            <Button size="sm" onClick={() => window.location.reload()}>
              Reload Page
            </Button>
          )}
        </div>
      </div>
    );
  }
}
