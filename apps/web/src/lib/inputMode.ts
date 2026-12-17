import type { InputMode } from '@ludoskul/shared/catalog';

/** Dernier type de pointeur utilisé (envoyé en `inputMode` à la création de session, 08-§3). */
let last: InputMode = 'mouse';

export function trackPointer(e: { pointerType?: string }): void {
    if (!e.pointerType) return;
    last = e.pointerType === 'mouse' ? 'mouse' : 'touch';
}

export function lastInputMode(): InputMode {
    return last;
}

if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', (e) => trackPointer(e), { capture: true, passive: true });
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) last = 'touch';
}
