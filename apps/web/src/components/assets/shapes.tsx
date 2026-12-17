import { PALETTE, SHAPE_2D_IDS, SHAPE_3D_IDS, STROKE, shape2dLabel } from './helpers.js';
import { SvgFrame } from './Svg.js';

function regular(n: number, r = 48, cx = 60, cy = 60): string {
    // Sommet en haut pour n impair, côté plat en bas pour n pair.
    const offset = n % 2 === 1 ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / n;
    return Array.from({ length: n }, (_, i) => {
        const a = offset + (i * 2 * Math.PI) / n;
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
}

function fillFor(id: string): string {
    const i = Math.max(0, SHAPE_2D_IDS.indexOf(id as (typeof SHAPE_2D_IDS)[number]));
    return PALETTE[i % PALETTE.length] ?? '#fde68a';
}

/** Tracé d'une forme plane dans un repère 0-120 (sans cadre). Repli lisible pour un id inconnu. */
export function Shape2DPath({ id, fill }: { id: string; fill?: string }) {
    const f = fill ?? fillFor(id);
    const common = { fill: f, stroke: STROKE, strokeWidth: 6, strokeLinejoin: 'round' as const };
    switch (id) {
        case 'cercle':
            return <circle cx="60" cy="60" r="46" {...common} />;
        case 'ellipse':
            return <ellipse cx="60" cy="60" rx="52" ry="32" {...common} />;
        case 'carre':
            return <rect x="16" y="16" width="88" height="88" rx="2" {...common} />;
        case 'rectangle':
            return <rect x="8" y="32" width="104" height="56" rx="2" {...common} />;
        case 'triangle':
            return <polygon points="60,12 110,100 10,100" {...common} />;
        case 'losange':
            return <polygon points="60,8 104,60 60,112 16,60" {...common} />;
        case 'trapeze':
            return <polygon points="36,30 84,30 112,92 8,92" {...common} />;
        case 'parallelogramme':
            return <polygon points="36,30 112,30 84,92 8,92" {...common} />;
        case 'pentagone':
            return <polygon points={regular(5)} {...common} />;
        case 'hexagone':
            return <polygon points={regular(6)} {...common} />;
        case 'octogone':
            return <polygon points={regular(8)} {...common} />;
        case 'decagone':
            return <polygon points={regular(10)} {...common} />;
        default:
            return (
                <g>
                    <path d="M60 10 C96 14 112 40 104 70 C96 100 64 114 36 102 C10 90 8 56 22 34 C30 20 44 10 60 10Z" {...common} fill="#e5e7eb" strokeDasharray="10 6" />
                    <text x="60" y="74" textAnchor="middle" fontSize="40" fontWeight="900" fill={STROKE}>
                        ?
                    </text>
                </g>
            );
    }
}

export function Shape2D({ id, rotation = 0, decorative = false, maxHeight }: { id: string; rotation?: number; decorative?: boolean; maxHeight?: number }) {
    return (
        <SvgFrame viewBox="0 0 120 120" label={shape2dLabel(id)} decorative={decorative} maxHeight={maxHeight}>
            <g transform={rotation ? `rotate(${rotation} 60 60)` : undefined}>
                <Shape2DPath id={id} />
            </g>
        </SvgFrame>
    );
}

const TOP = '#bfdbfe';
const LEFT = '#60a5fa';
const RIGHT = '#2563eb';
const S = { stroke: STROKE, strokeWidth: 4, strokeLinejoin: 'round' as const };
const HIDDEN = { stroke: STROKE, strokeWidth: 2.5, strokeDasharray: '6 5', fill: 'none' };

/** Tracé d'un solide en perspective (repère 0-120). Repli générique pour un id inconnu. */
export function Shape3DPath({ id }: { id: string }) {
    switch (id) {
        case 'cube':
            return (
                <g>
                    <polygon points="60,14 100,36 60,58 20,36" fill={TOP} {...S} />
                    <polygon points="20,36 60,58 60,104 20,82" fill={LEFT} {...S} />
                    <polygon points="60,58 100,36 100,82 60,104" fill={RIGHT} {...S} />
                </g>
            );
        case 'pave':
            return (
                <g>
                    <polygon points="44,26 108,44 76,62 12,44" fill={TOP} {...S} />
                    <polygon points="12,44 76,62 76,98 12,80" fill={LEFT} {...S} />
                    <polygon points="76,62 108,44 108,80 76,98" fill={RIGHT} {...S} />
                </g>
            );
        case 'sphere':
            return (
                <g>
                    <circle cx="60" cy="60" r="46" fill={LEFT} {...S} />
                    <path d="M14 60 Q60 80 106 60" fill="none" stroke={STROKE} strokeWidth="3" />
                    <path d="M14 60 Q60 40 106 60" {...HIDDEN} />
                    <ellipse cx="44" cy="40" rx="12" ry="8" fill="#ffffff" opacity="0.6" />
                </g>
            );
        case 'cylindre':
            return (
                <g>
                    <path d="M24 26 L24 94 A36 12 0 0 0 96 94 L96 26 Z" fill={LEFT} {...S} />
                    <path d="M24 94 A36 12 0 0 1 96 94" {...HIDDEN} />
                    <ellipse cx="60" cy="26" rx="36" ry="12" fill={TOP} {...S} />
                </g>
            );
        case 'cone':
            return (
                <g>
                    <path d="M60 12 L22 94 A38 12 0 0 0 98 94 Z" fill={LEFT} {...S} />
                    <path d="M22 94 A38 12 0 0 1 98 94" {...HIDDEN} />
                </g>
            );
        case 'pyramide':
            return (
                <g>
                    <polygon points="60,12 14,86 64,104" fill={LEFT} {...S} />
                    <polygon points="60,12 64,104 106,80" fill={RIGHT} {...S} />
                    <path d="M14 86 L56 66 L106 80 M56 66 L60 12" {...HIDDEN} />
                </g>
            );
        case 'prisme':
            return (
                <g>
                    <polygon points="38,58 82,36 104,78 60,100" fill={RIGHT} {...S} />
                    <polygon points="16,100 60,100 38,58" fill={LEFT} {...S} />
                    <path d="M16 100 L60 78 L104 78 M60 78 L82 36" {...HIDDEN} />
                </g>
            );
        default:
            return (
                <g>
                    <polygon points="60,14 100,36 60,58 20,36" fill="#e5e7eb" {...S} strokeDasharray="8 5" />
                    <polygon points="20,36 60,58 60,104 20,82" fill="#d1d5db" {...S} strokeDasharray="8 5" />
                    <polygon points="60,58 100,36 100,82 60,104" fill="#9ca3af" {...S} strokeDasharray="8 5" />
                    <text x="60" y="46" textAnchor="middle" fontSize="24" fontWeight="900" fill={STROKE}>
                        ?
                    </text>
                </g>
            );
    }
}

export function Shape3D({ id, decorative = false, maxHeight }: { id: string; decorative?: boolean; maxHeight?: number }) {
    const known = (SHAPE_3D_IDS as readonly string[]).includes(id);
    return (
        <SvgFrame viewBox="0 0 120 120" label={known ? 'Solide en perspective à reconnaître' : 'Solide à reconnaître'} decorative={decorative} maxHeight={maxHeight}>
            <Shape3DPath id={id} />
        </SvgFrame>
    );
}
