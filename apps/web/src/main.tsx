import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.js';
import { isApiError } from './lib/api/client.js';
import { applyPrefs, usePrefs } from './stores/prefsStore.js';
import './lib/inputMode.js';
import { initInstallListeners } from './pwa/install.js';
import './styles/globals.css';

applyPrefs(usePrefs.getState());
usePrefs.subscribe((p) => applyPrefs(p));
initInstallListeners();

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: (count, error) => {
                if (isApiError(error) && (error.isNetwork || (error.status >= 400 && error.status < 500))) return false;
                return count < 1;
            },
        },
    },
});

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </QueryClientProvider>
    </React.StrictMode>,
);
