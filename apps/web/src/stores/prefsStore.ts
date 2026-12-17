import { create } from 'zustand';
import { isThemeName, themeCssVars, THEMES, type ThemeName } from '@ludoskul/ui';
import { readSlice, writeSlice } from '../lib/storage.js';

export type FontScale = 1 | 1.15 | 1.3;
export type MotionPref = 'auto' | 'on' | 'off';

export interface Prefs {
    theme: ThemeName;
    fontScale: FontScale;
    /** `on` = réduire les animations, `off` = animations complètes, `auto` = suit `prefers-reduced-motion`. */
    reducedMotion: MotionPref;
    soundOn: boolean;
    dyslexiaFont: boolean;
}

export const DEFAULT_PREFS: Prefs = { theme: 'clair', fontScale: 1, reducedMotion: 'auto', soundOn: true, dyslexiaFont: false };

function sanitize(raw: Partial<Record<keyof Prefs, unknown>> | undefined): Prefs {
    const p = { ...DEFAULT_PREFS };
    if (!raw) return p;
    if (isThemeName(raw.theme)) p.theme = raw.theme;
    if (raw.fontScale === 1 || raw.fontScale === 1.15 || raw.fontScale === 1.3) p.fontScale = raw.fontScale;
    if (raw.reducedMotion === 'auto' || raw.reducedMotion === 'on' || raw.reducedMotion === 'off') p.reducedMotion = raw.reducedMotion;
    if (typeof raw.soundOn === 'boolean') p.soundOn = raw.soundOn;
    if (typeof raw.dyslexiaFont === 'boolean') p.dyslexiaFont = raw.dyslexiaFont;
    return p;
}

interface PrefsState extends Prefs {
    set: (patch: Partial<Prefs>) => void;
}

export const usePrefs = create<PrefsState>((set, get) => ({
    ...sanitize(readSlice('prefs')),
    set: (patch) => {
        set(patch);
        const { theme, fontScale, reducedMotion, soundOn, dyslexiaFont } = get();
        writeSlice('prefs', { theme, fontScale, reducedMotion, soundOn, dyslexiaFont });
    },
}));

/** Préférence effective de réduction des animations (réglage + `prefers-reduced-motion`). */
export function motionReduced(pref: MotionPref = usePrefs.getState().reducedMotion): boolean {
    if (pref === 'on') return true;
    if (pref === 'off') return false;
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Applique thème, taille de texte et animations sur <html>. */
export function applyPrefs(p: Prefs, root: HTMLElement = document.documentElement): void {
    for (const [k, v] of Object.entries(themeCssVars(p.theme))) root.style.setProperty(k, v);
    root.dataset.theme = p.theme;
    root.dataset.dark = String(THEMES[p.theme].dark);
    root.style.fontSize = `${p.fontScale * 100}%`;
    if (p.reducedMotion === 'auto') delete root.dataset.reducedMotion;
    else root.dataset.reducedMotion = p.reducedMotion === 'on' ? 'true' : 'false';
    root.dataset.dyslexia = String(p.dyslexiaFont);
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', THEMES[p.theme].primary);
}
