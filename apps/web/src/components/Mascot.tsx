export type MascotMood = 'happy' | 'cheer' | 'think' | 'oops' | 'wave' | 'sleep';

export interface MascotProps {
    mood?: MascotMood;
    size?: number;
    /** Texte accessible ; absent = décoratif (aria-hidden). */
    label?: string;
    className?: string;
}

const INK = '#134e4a';

function Eye({ cx, mood }: { cx: number; mood: MascotMood }) {
    if (mood === 'cheer' || mood === 'sleep') {
        // Yeux plissés de joie (ou endormis).
        const d = mood === 'cheer' ? `M${cx - 16} 104 Q${cx} 86 ${cx + 16} 104` : `M${cx - 16} 100 Q${cx} 112 ${cx + 16} 100`;
        return (
            <g>
                <circle cx={cx} cy={100} r={29} fill="#ffffff" stroke={INK} strokeWidth={4} />
                <path d={d} fill="none" stroke="#1f2937" strokeWidth={6} strokeLinecap="round" />
            </g>
        );
    }
    const look = mood === 'think' ? { dx: 7, dy: -8 } : mood === 'oops' ? { dx: 0, dy: 4 } : { dx: 2, dy: 2 };
    return (
        <g>
            <circle cx={cx} cy={100} r={29} fill="#ffffff" stroke={INK} strokeWidth={4} />
            <circle cx={cx + look.dx} cy={100 + look.dy} r={13} fill="#1f2937" />
            <circle cx={cx + look.dx + 4} cy={100 + look.dy - 5} r={4.5} fill="#ffffff" />
        </g>
    );
}

/**
 * Ludo, la mascotte originale de Ludoskul : un petit hibou sarcelle avec une pousse de feuille sur la tête
 * (« le savoir qui pousse »). Dessin 100 % SVG, aucune image externe.
 */
export function Mascot({ mood = 'happy', size = 160, label, className }: MascotProps) {
    const wingUp = mood === 'cheer';
    const waving = mood === 'wave';
    return (
        <svg
            width={size}
            height={size * 1.1}
            viewBox="0 0 200 220"
            className={className}
            role={label ? 'img' : undefined}
            aria-hidden={label ? undefined : true}
            aria-label={label}
        >
            {label ? <title>{label}</title> : null}
            <ellipse cx="100" cy="208" rx="58" ry="8" fill="#000000" opacity="0.12" />
            {/* Pousse de feuille */}
            <path d="M100 48 C100 36 100 28 100 22" stroke="#15803d" strokeWidth="5" strokeLinecap="round" fill="none" />
            <path d="M100 30 C88 14 72 16 66 22 C76 30 88 32 100 30Z" fill="#4ade80" stroke="#166534" strokeWidth="3" />
            <path d="M100 26 C110 10 126 10 132 16 C122 26 110 28 100 26Z" fill="#86efac" stroke="#166534" strokeWidth="3" />
            {/* Aigrettes */}
            <path d="M40 70 L46 34 L70 56 Z" fill="#0f766e" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M160 70 L154 34 L130 56 Z" fill="#0f766e" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            {/* Pattes */}
            <path d="M78 196 l-8 8 M78 196 l0 10 M78 196 l8 8" stroke="#ea580c" strokeWidth="5" strokeLinecap="round" />
            <path d="M122 196 l-8 8 M122 196 l0 10 M122 196 l8 8" stroke="#ea580c" strokeWidth="5" strokeLinecap="round" />
            {/* Aile gauche */}
            <path
                d={wingUp ? 'M36 120 C10 96 14 64 26 58 C40 76 48 100 50 126 Z' : 'M34 116 C16 136 20 170 40 180 C46 160 50 140 48 118 Z'}
                fill="#0d9488"
                stroke={INK}
                strokeWidth="4"
                strokeLinejoin="round"
            />
            {/* Corps */}
            <ellipse cx="100" cy="128" rx="70" ry="78" fill="#14b8a6" stroke={INK} strokeWidth="5" />
            {/* Ventre à plumes */}
            <ellipse cx="100" cy="156" rx="44" ry="44" fill="#ccfbf1" />
            <path d="M74 146 q8 8 16 0 q8 8 16 0 q8 8 16 0" fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
            <path d="M80 166 q8 8 16 0 q8 8 16 0" fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
            <path d="M88 184 q6 6 12 0 q6 6 12 0" fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
            {/* Masque autour des yeux */}
            <path d="M40 100 C40 70 70 62 100 82 C130 62 160 70 160 100 C160 128 130 132 100 118 C70 132 40 128 40 100Z" fill="#99f6e4" />
            <Eye cx={72} mood={mood} />
            <Eye cx={128} mood={mood} />
            {mood === 'oops' ? (
                <g>
                    <path d="M52 66 L84 74" stroke={INK} strokeWidth="5" strokeLinecap="round" />
                    <path d="M148 66 L116 74" stroke={INK} strokeWidth="5" strokeLinecap="round" />
                    <path d="M170 76 C166 86 166 92 170 94 C174 92 174 86 170 76Z" fill="#7dd3fc" stroke="#0369a1" strokeWidth="2" />
                </g>
            ) : null}
            {/* Joues */}
            <circle cx="56" cy="128" r="8" fill="#fb7185" opacity="0.55" />
            <circle cx="144" cy="128" r="8" fill="#fb7185" opacity="0.55" />
            {/* Bec */}
            <path d="M100 112 L112 126 L100 140 L88 126 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="3" strokeLinejoin="round" />
            {/* Aile droite (agitée pour saluer) */}
            <g className={waving ? 'anim-wiggle' : undefined} style={{ transformOrigin: '150px 120px' }}>
                <path
                    d={wingUp || waving ? 'M164 120 C190 96 186 64 174 58 C160 76 152 100 150 126 Z' : 'M166 116 C184 136 180 170 160 180 C154 160 150 140 152 118 Z'}
                    fill="#0d9488"
                    stroke={INK}
                    strokeWidth="4"
                    strokeLinejoin="round"
                />
            </g>
            {mood === 'cheer' ? (
                <g fill="#facc15" stroke="#a16207" strokeWidth="2">
                    <path d="M20 30 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" />
                    <path d="M178 24 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
                </g>
            ) : null}
            {mood === 'think' ? (
                <g>
                    <circle cx="172" cy="40" r="16" fill="#ffffff" stroke={INK} strokeWidth="3" />
                    <text x="172" y="47" textAnchor="middle" fontSize="20" fontWeight="900" fill={INK}>
                        ?
                    </text>
                </g>
            ) : null}
            {mood === 'sleep' ? (
                <text x="160" y="48" fontSize="22" fontWeight="900" fill={INK}>
                    z z
                </text>
            ) : null}
        </svg>
    );
}
