import type { ReactNode } from 'react';

export interface SvgFrameProps {
    viewBox: string;
    label: string;
    /** Hauteur max affichée en px (prompt ≤ 220 px mobile, 04). */
    maxHeight?: number;
    decorative?: boolean;
    children: ReactNode;
    className?: string;
}

/** Cadre SVG commun : `role=img` + `aria-label` + `<title>` en français (18-§1). */
export function SvgFrame({ viewBox, label, maxHeight = 200, decorative = false, children, className }: SvgFrameProps) {
    return (
        <svg
            viewBox={viewBox}
            role={decorative ? undefined : 'img'}
            aria-label={decorative ? undefined : label}
            aria-hidden={decorative ? true : undefined}
            className={className ?? 'mx-auto block h-auto w-full'}
            style={{ maxHeight }}
            preserveAspectRatio="xMidYMid meet"
        >
            {decorative ? null : <title>{label}</title>}
            {children}
        </svg>
    );
}
