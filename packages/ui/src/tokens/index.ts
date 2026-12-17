/** Couleurs de familles (04 « Arc-en-ciel »). Accents uniquement, jamais seule source d'information. */
export const colors = {
    calcul: '#ec6f1a',
    nombres: '#8b5cf6',
    mesures: '#22c55e',
    geometrie: '#3b82f6',
    logique: '#ec4899',
    ink: '#1f2937',
    paper: '#fffdf7',
    success: '#16a34a',
    danger: '#dc2626',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { md: 16, lg: 24 } as const;

/**
 * Thèmes au choix (Paramètres). `contraste` = thème accessibilité de 04 (fond noir, texte blanc, jaune).
 * Chaque thème est vérifié WCAG AA par test (texte ≥ 4.5:1, composants ≥ 3:1).
 */
export const themes = ['clair', 'sombre', 'jungle', 'espace', 'contraste'] as const;
export type ThemeName = (typeof themes)[number];

export interface ThemePalette {
    label: string;
    emoji: string;
    dark: boolean;
    bg: string;
    surface: string;
    surface2: string;
    ink: string;
    inkSoft: string;
    border: string;
    primary: string;
    primaryInk: string;
    accent: string;
    accentInk: string;
    success: string;
    successInk: string;
    danger: string;
    dangerInk: string;
    warning: string;
    focus: string;
    /** Fond décoratif (dégradés CSS uniquement, aucune image externe). */
    backdrop: string;
}

export const THEMES: Record<ThemeName, ThemePalette> = {
    clair: {
        label: 'Clair',
        emoji: '☀️',
        dark: false,
        bg: '#fff8ec',
        surface: '#ffffff',
        surface2: '#fff1da',
        ink: '#1f2937',
        inkSoft: '#4b5563',
        border: '#8a7a63',
        primary: '#c2410c',
        primaryInk: '#ffffff',
        accent: '#6d28d9',
        accentInk: '#ffffff',
        success: '#15803d',
        successInk: '#ffffff',
        danger: '#b91c1c',
        dangerInk: '#ffffff',
        warning: '#b45309',
        focus: '#1d4ed8',
        backdrop:
            'radial-gradient(circle at 10% 0%, #ffe4b5 0, transparent 40%), radial-gradient(circle at 90% 10%, #e0f2fe 0, transparent 35%)',
    },
    sombre: {
        label: 'Sombre',
        emoji: '🌙',
        dark: true,
        bg: '#18181b',
        surface: '#27272a',
        surface2: '#3f3f46',
        ink: '#f4f4f5',
        inkSoft: '#d4d4d8',
        border: '#a1a1aa',
        primary: '#fb923c',
        primaryInk: '#1c1917',
        accent: '#c4b5fd',
        accentInk: '#1e1b4b',
        success: '#4ade80',
        successInk: '#052e16',
        danger: '#f87171',
        dangerInk: '#450a0a',
        warning: '#fbbf24',
        focus: '#93c5fd',
        backdrop: 'radial-gradient(circle at 15% 0%, #3f3f46 0, transparent 45%)',
    },
    jungle: {
        label: 'Jungle',
        emoji: '🌴',
        dark: false,
        bg: '#ecfdf3',
        surface: '#ffffff',
        surface2: '#d1fae5',
        ink: '#14361f',
        inkSoft: '#2f5d3f',
        border: '#4d7c5f',
        primary: '#15803d',
        primaryInk: '#ffffff',
        accent: '#92400e',
        accentInk: '#ffffff',
        success: '#166534',
        successInk: '#ffffff',
        danger: '#b91c1c',
        dangerInk: '#ffffff',
        warning: '#92400e',
        focus: '#7c2d12',
        backdrop:
            'radial-gradient(ellipse at 0% 100%, #bbf7d0 0, transparent 45%), radial-gradient(ellipse at 100% 0%, #fef08a 0, transparent 35%)',
    },
    espace: {
        label: 'Espace',
        emoji: '🚀',
        dark: true,
        bg: '#0f0a2e',
        surface: '#1e1b4b',
        surface2: '#312e81',
        ink: '#eef2ff',
        inkSoft: '#c7d2fe',
        border: '#818cf8',
        primary: '#fbbf24',
        primaryInk: '#1e1b4b',
        accent: '#f0abfc',
        accentInk: '#1e1b4b',
        success: '#4ade80',
        successInk: '#052e16',
        danger: '#fca5a5',
        dangerInk: '#450a0a',
        warning: '#fde047',
        focus: '#67e8f9',
        backdrop:
            'radial-gradient(1px 1px at 20% 30%, #ffffff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 70% 20%, #ffffff 50%, transparent 51%), radial-gradient(1px 1px at 40% 80%, #c7d2fe 50%, transparent 51%), radial-gradient(1.5px 1.5px at 85% 65%, #ffffff 50%, transparent 51%), radial-gradient(circle at 50% -20%, #4c1d95 0, transparent 55%)',
    },
    contraste: {
        label: 'Contraste élevé',
        emoji: '🔳',
        dark: true,
        bg: '#000000',
        surface: '#000000',
        surface2: '#1a1a1a',
        ink: '#ffffff',
        inkSoft: '#ffffff',
        border: '#ffffff',
        primary: '#ffeb00',
        primaryInk: '#000000',
        accent: '#00ffff',
        accentInk: '#000000',
        success: '#00ff66',
        successInk: '#000000',
        danger: '#ff6b6b',
        dangerInk: '#000000',
        warning: '#ffeb00',
        focus: '#ffffff',
        backdrop: 'none',
    },
};

export function isThemeName(value: unknown): value is ThemeName {
    return typeof value === 'string' && (themes as readonly string[]).includes(value);
}

/** Variables CSS d'un thème (consommées par la config Tailwind de l'app). */
export function themeCssVars(name: ThemeName): Record<string, string> {
    const t = THEMES[name];
    return {
        '--c-bg': t.bg,
        '--c-surface': t.surface,
        '--c-surface-2': t.surface2,
        '--c-ink': t.ink,
        '--c-ink-soft': t.inkSoft,
        '--c-border': t.border,
        '--c-primary': t.primary,
        '--c-primary-ink': t.primaryInk,
        '--c-accent': t.accent,
        '--c-accent-ink': t.accentInk,
        '--c-success': t.success,
        '--c-success-ink': t.successInk,
        '--c-danger': t.danger,
        '--c-danger-ink': t.dangerInk,
        '--c-warning': t.warning,
        '--c-focus': t.focus,
        '--c-backdrop': t.backdrop,
    };
}

function channel(c: number): number {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Luminance relative WCAG d'une couleur `#rrggbb`. */
export function luminance(hex: string): number {
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m || !m[1]) throw new Error(`Couleur invalide : ${hex}`);
    const n = parseInt(m[1], 16);
    return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Ratio de contraste WCAG entre deux couleurs `#rrggbb`. */
export function contrastRatio(a: string, b: string): number {
    const la = luminance(a);
    const lb = luminance(b);
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
}
