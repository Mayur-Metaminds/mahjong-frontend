import { useEffect, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { store } from './store';
import { useAppSelector } from './hooks';
import { applyThemeToDom } from '@/lib/theme/themeSlice';
import { ErrorBoundary } from '@/components';
import { ConfirmationProvider } from '@/components/feedback/ConfirmationProvider';

function ThemeSync({ children }: { children: ReactNode }) {
  const mode = useAppSelector((state) => state.theme.mode);

  useEffect(() => {
    applyThemeToDom(mode);
    if (mode !== 'system') return;

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeToDom('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [mode]);

  return <>{children}</>;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary level="global">
      <Provider store={store}>
        <ThemeSync>
          <ConfirmationProvider>{children}</ConfirmationProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-default)',
                boxShadow: 'var(--shadow-md)',
              },
            }}
          />
        </ThemeSync>
      </Provider>
    </ErrorBoundary>
  );
}
