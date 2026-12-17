import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
    id: number;
    text: string;
    tone: ToastTone;
}

interface ToastState {
    toasts: Toast[];
    push: (text: string, tone?: ToastTone) => void;
    dismiss: (id: number) => void;
}

let nextId = 1;

export const useToasts = create<ToastState>((set, get) => ({
    toasts: [],
    push: (text, tone = 'info') => {
        const id = nextId++;
        set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
        setTimeout(() => get().dismiss(id), tone === 'error' ? 6000 : 4000);
    },
    dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(text: string, tone: ToastTone = 'info'): void {
    useToasts.getState().push(text, tone);
}
