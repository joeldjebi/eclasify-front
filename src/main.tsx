import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dropzone/styles.css';
import '@mantine/charts/styles.css';
import './styles.css';

import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthProvider } from '@/auth/AuthContext';
import { I18nSync } from '@/i18n/I18nSync';
import { TranslatedModalsProvider } from '@/i18n/TranslatedModalsProvider';
import { router } from '@/router';
import { cssVariablesResolver, theme } from '@/theme';
import { reloadOnceOnChunkError } from '@/utils/lazyRoute';

// Préchargement de fichier raté (ancien onglet après un déploiement) : un seul rechargement
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnceOnChunkError()) event.preventDefault();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light">
      <Notifications position="top-right" />
      <QueryClientProvider client={queryClient}>
        <TranslatedModalsProvider>
          <AuthProvider>
            <I18nSync />
            <RouterProvider router={router} />
          </AuthProvider>
        </TranslatedModalsProvider>
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
);
