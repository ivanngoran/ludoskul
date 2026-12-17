export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
    primary: 'bg-primary text-primary-ink border-primary shadow-pop',
    accent: 'bg-accent text-accent-ink border-accent shadow-pop',
    secondary: 'bg-surface text-ink border-border shadow-pop',
    ghost: 'bg-transparent text-ink border-transparent',
    danger: 'bg-danger text-danger-ink border-danger shadow-pop',
};

const SIZES: Record<ButtonSize, string> = {
    sm: 'min-h-[48px] px-4 text-base rounded-2xl',
    md: 'min-h-[56px] px-5 text-lg rounded-2xl',
    lg: 'min-h-[64px] min-w-[160px] px-6 text-xl rounded-3xl',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', block = false): string {
    return [
        'inline-flex items-center justify-center gap-2 border-2 font-extrabold select-none',
        'transition-transform duration-150 motion-safe:hover:scale-[1.02] active:scale-[0.98] active:translate-y-[2px]',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100',
        'touch-manipulation cursor-pointer',
        VARIANTS[variant],
        SIZES[size],
        block ? 'w-full' : '',
    ]
        .filter(Boolean)
        .join(' ');
}

export function timerColor(progress: number, variant: 'strict' | 'indicative'): string {
    if (variant === 'indicative') return '#64748b';
    if (progress > 0.5) return '#16a34a';
    if (progress > 0.25) return '#f59e0b';
    return '#dc2626';
}

