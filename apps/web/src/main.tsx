import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.js';
import { isApiError } from './lib/api/client.js';
import { applyPrefs, usePrefs } from './stores/prefsStore.js';
import './lib/inputMode.js';
import './styles/globals.css';

applyPrefs(usePrefs.getState());
usePrefs.subscribe((p) => applyPrefs(p));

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
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <App />
            </BrowserRouter>
        </QueryClientProvider>
    </React.StrictMode>,
);
