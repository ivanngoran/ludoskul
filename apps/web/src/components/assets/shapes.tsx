import { PALETTE, SHAPE_2D_IDS, SHAPE_3D_IDS, STROKE, SYMMETRY_EXTRA_IDS, shape2dLabel } from './helpers.js';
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
    const all: readonly string[] = [...SHAPE_2D_IDS, ...SYMMETRY_EXTRA_IDS];
    const i = Math.max(0, all.indexOf(id));
    return PALETTE[i % PALETTE.length] ?? '#fde68a';
}

/** Étoile régulière à n branches (symétrique : n axes), pointe en haut. */
function star(n: number, outer = 54, inner = 22, cx = 60, cy = 63): string {
    return Array.from({ length: 2 * n }, (_, i) => {
        const r = i % 2 === 0 ? outer : inner;
        const a = -Math.PI / 2 + (i * Math.PI) / n;
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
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
        // Figures de symétrie (SYM) : tracées symétriques par rapport à x = 60 quand la figure l'est.
        case 'triangle_isocele':
            return <polygon points="60,8 94,108 26,108" {...common} />;
        case 'triangle_equilateral':
            // Côté 100 : hauteur 86,6, centre de gravité en (60 ; 66).
            return <polygon points="60,8.3 110,94.9 10,94.9" {...common} />;
        case 'triangle_quelconque':
            // 3 côtés différents (≈ 100, 110 et 91), aucun angle droit : aucun axe.
            return <polygon points="10,104 110,96 34,16" {...common} />;
        case 'coeur':
            return <path d="M60 106 C20 78 6 52 18 32 C30 12 54 16 60 36 C66 16 90 12 102 32 C114 52 100 78 60 106 Z" {...common} />;
        case 'fleche':
            return <polygon points="60,8 106,54 76,54 76,112 44,112 44,54 14,54" {...common} />;
        case 'maison':
            return (
                <g>
                    <polygon points="60,10 108,52 94,52 94,110 26,110 26,52 12,52" {...common} />
                    <rect x="50" y="80" width="20" height="30" fill="#ffffff" stroke={STROKE} strokeWidth="4" />
                    <rect x="34" y="62" width="14" height="14" fill="#ffffff" stroke={STROKE} strokeWidth="3" />
                    <rect x="72" y="62" width="14" height="14" fill="#ffffff" stroke={STROKE} strokeWidth="3" />
                </g>
            );
        case 'croix':
            return <polygon points="44,10 76,10 76,44 110,44 110,76 76,76 76,110 44,110 44,76 10,76 10,44 44,44" {...common} />;
        case 'etoile':
            return <polygon points={star(5)} {...common} />;
        default:
            return (
                <g data-fallback="true">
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
const MID = '#3b82f6';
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
        case 'pyramide_tri':
            // Pyramide à base triangulaire : 2 faces visibles, arête arrière de la base cachée.
            return (
                <g>
                    <polygon points="58,10 14,86 64,106" fill={LEFT} {...S} />
                    <polygon points="58,10 64,106 106,80" fill={RIGHT} {...S} />
                    <path d="M14 86 L106 80" {...HIDDEN} />
                </g>
            );
        case 'prisme_hex':
            // Prisme droit à base hexagonale : dessus hexagonal, 3 faces latérales visibles.
            return (
                <g>
                    <polygon points="20,28 40,40 40,106 20,94" fill={LEFT} {...S} />
                    <polygon points="40,40 80,40 80,106 40,106" fill={MID} {...S} />
                    <polygon points="80,40 100,28 100,94 80,106" fill={RIGHT} {...S} />
                    <path d="M20 94 L40 82 L80 82 L100 94 M40 16 L40 82 M80 16 L80 82" {...HIDDEN} />
                    <polygon points="20,28 40,16 80,16 100,28 80,40 40,40" fill={TOP} {...S} />
                </g>
            );
        default:
            return (
                <g data-fallback="true">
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
