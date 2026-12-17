import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { router } from '@/app/router';
import '@/styles/index.css';
import { SplashTransition } from './components/SplashTransition';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <SplashTransition>
      <RouterProvider router={router} />
      </SplashTransition>
    </AppProviders>
  </StrictMode>,
);
