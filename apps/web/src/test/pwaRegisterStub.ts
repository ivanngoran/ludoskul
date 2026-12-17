import { useState } from 'react';
import type { RegisterSWOptions } from 'vite-plugin-pwa/types';

/** Remplace `virtual:pwa-register/react` dans Vitest (module virtuel fourni par le plugin au build). */
export const pwaStub = {
    needRefresh: false,
    options: undefined as RegisterSWOptions | undefined,
    updateServiceWorker: ((): Promise<void> => Promise.resolve()) as (reloadPage?: boolean) => Promise<void>,
};

export function useRegisterSW(options?: RegisterSWOptions) {
    pwaStub.options = options;
    const needRefresh = useState(pwaStub.needRefresh);
    const offlineReady = useState(false);
    return { needRefresh, offlineReady, updateServiceWorker: pwaStub.updateServiceWorker };
}
