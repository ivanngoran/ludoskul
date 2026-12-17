import { useId } from 'react';
import { STROKE, clockLabel, coinLabel, colLetter, frNumber, niceStep, symmetryFigureLabel } from './helpers.js';
import { Shape2DPath } from './shapes.js';
import { SvgFrame } from './Svg.js';

/** Horloge analogique (TIME) : aiguilles épaisses, 12 chiffres, heure courte foncée, minutes longue orange. */
export function ClockFace({ h, m }: { h: number; m: number }) {
    const hourAngle = ((h % 12) + m / 60) * 30;
    const minuteAngle = m * 6;
    return (
        <SvgFrame viewBox="0 0 200 200" label={clockLabel(h, m)} maxHeight={210}>
            <circle cx="100" cy="100" r="92" fill="#ffffff" stroke={STROKE} strokeWidth="8" />
            {Array.from({ length: 60 }, (_, i) => {
                const a = (i * 6 * Math.PI) / 180;
                const major = i % 5 === 0;
                const r1 = major ? 76 : 82;
                return (
                    <line
                        key={i}
                        x1={100 + r1 * Math.sin(a)}
                        y1={100 - r1 * Math.cos(a)}
                        x2={100 + 86 * Math.sin(a)}
                        y2={100 - 86 * Math.cos(a)}
                        stroke={STROKE}
                        strokeWidth={major ? 4 : 1.5}
                    />
                );
            })}
            {Array.from({ length: 12 }, (_, i) => {
                const n = i + 1;
                const a = (n * 30 * Math.PI) / 180;
                const bold = n % 3 === 0;
                return (
                    <text key={n} x={100 + 62 * Math.sin(a)} y={100 - 62 * Math.cos(a) + 8} textAnchor="middle" fontSize={bold ? 24 : 18} fontWeight={bold ? 900 : 700} fill={STROKE}>
                        {n}
                    </text>
                );
            })}
            <line x1="100" y1="100" x2="100" y2="52" stroke="#1f2937" strokeWidth="9" strokeLinecap="round" transform={`rotate(${hourAngle} 100 100)`} />
            <line x1="100" y1="100" x2="100" y2="26" stroke="#ea580c" strokeWidth="6" strokeLinecap="round" transform={`rotate(${minuteAngle} 100 100)`} />
            <circle cx="100" cy="100" r="8" fill={STROKE} />
        </SvgFrame>
    );
}

/** Fraction illustrée : camembert ou barre, `filled` parts coloriées sur `parts`. */
export function FractionView({ parts, filled, style }: { parts: number; filled: number; style: 'pie' | 'bar' }) {
    const n = Math.max(1, Math.min(24, Math.round(parts)));
    const k = Math.max(0, Math.min(n, Math.round(filled)));
    const label = `${style === 'pie' ? 'Disque' : 'Barre'} partagé${style === 'pie' ? '' : 'e'} en ${n} part${n > 1 ? 's' : ''} égale${n > 1 ? 's' : ''}, ${k} coloriée${k > 1 ? 's' : ''}`;
    const on = '#f97316';
    const off = '#ffffff';
    if (style === 'bar') {
        const w = 220 / n;
        return (
            <SvgFrame viewBox="0 0 240 70" label={label} maxHeight={110}>
                {Array.from({ length: n }, (_, i) => (
                    <rect key={i} x={10 + i * w} y="10" width={w} height="50" fill={i < k ? on : off} stroke={STROKE} strokeWidth="4" />
                ))}
            </SvgFrame>
        );
    }
    if (n === 1) {
        return (
            <SvgFrame viewBox="0 0 120 120" label={label} maxHeight={190}>
                <circle cx="60" cy="60" r="52" fill={k ? on : off} stroke={STROKE} strokeWidth="4" />
            </SvgFrame>
        );
    }
    return (
        <SvgFrame viewBox="0 0 120 120" label={label} maxHeight={190}>
            {Array.from({ length: n }, (_, i) => {
                const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n;
                const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / n;
                const r = 52;
                const large = a1 - a0 > Math.PI ? 1 : 0;
                const d = `M60 60 L${60 + r * Math.cos(a0)} ${60 + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${60 + r * Math.cos(a1)} ${60 + r * Math.sin(a1)} Z`;
                return <path key={i} d={d} fill={i < k ? on : off} stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />;
            })}
        </SvgFrame>
    );
}

/** Suite de symboles (SUITE) : la case « ? » est encadrée en pointillés. */
export function PatternRow({ items }: { items: string[] }) {
    const cell = 56;
    const width = Math.max(1, items.length) * cell + 8;
    const label = `Suite : ${items.map((it) => (it === '?' ? 'case à trouver' : it)).join(', ')}`;
    return (
        <SvgFrame viewBox={`0 0 ${width} 72`} label={label} maxHeight={110}>
            {items.map((it, i) => {
                const x = 4 + i * cell;
                const missing = it === '?';
                return (
                    <g key={i}>
                        <rect
                            x={x + 3}
                            y="8"
                            width={cell - 6}
                            height="56"
                            rx="12"
                            fill={missing ? '#fef3c7' : '#ffffff'}
                            stroke={missing ? '#b45309' : '#9ca3af'}
                            strokeWidth={missing ? 4 : 2}
                            strokeDasharray={missing ? '7 5' : undefined}
                        />
                        <text x={x + cell / 2} y="47" textAnchor="middle" fontSize={missing ? 30 : it.length > 2 ? 18 : 28} fontWeight="900" fill={missing ? '#92400e' : STROKE}>
                            {it}
                        </text>
                    </g>
                );
            })}
        </SvgFrame>
    );
}

/** Quadrillage repéré (REP/AREA) : colonnes A.., lignes 1.. ; cases ≥ 48 px à l'écran. */
export function GridBoard({
    cols,
    rows,
    marks,
    filled = [],
}: {
    cols: number;
    rows: number;
    marks: Array<{ col: number; row: number; label: string }>;
    filled?: Array<{ col: number; row: number }>;
}) {
    // Repère (x ; y) du générateur : colonnes 1..cols (1 = A, à gauche), lignes 1..rows (1 = EN BAS).
    const c = Math.max(1, Math.min(16, cols));
    const r = Math.max(1, Math.min(16, rows));
    const s = 40;
    const w = (c + 1) * s;
    const h = (r + 1) * s;
    /** Coin haut-gauche de la case (col, row), indices 1-based. */
    const x = (col: number) => s + (col - 1) * s;
    const y = (row: number) => (r - row) * s;
    const inside = (p: { col: number; row: number }) => p.col >= 1 && p.col <= c && p.row >= 1 && p.row <= r;
    const isFilled = (col: number, row: number) => filled.some((f) => f.col === col && f.row === row);
    const shown = marks.filter(inside);
    const markText = shown.map((mk) => `${mk.label} en ${colLetter(mk.col - 1)}${mk.row}`).join(', ');
    const label = `Quadrillage de ${c} colonnes (A à ${colLetter(c - 1)}, de gauche à droite) et ${r} lignes (1 à ${r}, de bas en haut)${filled.length ? `, ${filled.length} case${filled.length > 1 ? 's' : ''} coloriée${filled.length > 1 ? 's' : ''}` : ''}${markText ? ` ; ${markText}` : ''}`;
    return (
        <SvgFrame viewBox={`0 0 ${w} ${h}`} label={label} maxHeight={c > 10 || r > 10 ? 300 : 230}>
            {Array.from({ length: r }, (_, j) =>
                Array.from({ length: c }, (_, i) => (
                    <rect key={`${i}-${j}`} x={x(i + 1)} y={y(j + 1)} width={s} height={s} fill={isFilled(i + 1, j + 1) ? '#86efac' : '#ffffff'} stroke="#64748b" strokeWidth="2" />
                )),
            )}
            {Array.from({ length: c }, (_, i) => (
                <text key={`c${i}`} x={x(i + 1) + s / 2} y={r * s + s - 12} textAnchor="middle" fontSize="18" fontWeight="800" fill={STROKE}>
                    {colLetter(i)}
                </text>
            ))}
            {Array.from({ length: r }, (_, j) => (
                <text key={`r${j}`} x={s / 2} y={y(j + 1) + s / 2 + 6} textAnchor="middle" fontSize="18" fontWeight="800" fill={STROKE}>
                    {j + 1}
                </text>
            ))}
            {shown.map((mk, k) => (
                <text key={`m${k}`} x={x(mk.col) + s / 2} y={y(mk.row) + s / 2 + 9} textAnchor="middle" fontSize={mk.label.length > 2 ? 14 : 24} fontWeight="900" fill={STROKE}>
                    {mk.label}
                </text>
            ))}
        </SvgFrame>
    );
}

/** Rectangle coté (PERIM/AREA), proportions respectées dans les limites de lisibilité. */
export function RectView({ w, h, unit }: { w: number; h: number; unit: string }) {
    const maxW = 160;
    const maxH = 90;
    const k = Math.min(maxW / Math.max(w, 0.1), maxH / Math.max(h, 0.1));
    const rw = Math.max(36, w * k);
    const rh = Math.max(28, h * k);
    const x = (220 - rw) / 2;
    const y = 30;
    const square = w === h;
    return (
        <SvgFrame viewBox={`0 0 220 ${rh + 50}`} label={`${square ? 'Carré' : 'Rectangle'} de ${frNumber(w)} ${unit} sur ${frNumber(h)} ${unit}`} maxHeight={190}>
            <rect x={x} y={y} width={rw} height={rh} fill="#bfdbfe" stroke={STROKE} strokeWidth="4" />
            <text x={110} y={y - 8} textAnchor="middle" fontSize="18" fontWeight="800" fill={STROKE}>
                {frNumber(w)} {unit}
            </text>
            <text x={x + rw + 8} y={y + rh / 2 + 6} fontSize="18" fontWeight="800" fill={STROKE}>
                {frNumber(h)} {unit}
            </text>
        </SvgFrame>
    );
}

/** Triangle coté (PERIM) : construit à partir des 3 longueurs si possible, sinon schéma générique. */
export function TriangleView({ a, b, c, unit }: { a: number; b: number; c: number; unit: string }) {
    let A = { x: 0, y: 0 };
    let B = { x: c, y: 0 };
    let C = { x: c / 2, y: -c * 0.7 };
    const x = (b * b + c * c - a * a) / (2 * c || 1);
    const y2 = b * b - x * x;
    if (c > 0 && y2 > 0) C = { x, y: -Math.sqrt(y2) };
    const xs = [A.x, B.x, C.x];
    const ys = [A.y, B.y, C.y];
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const spanX = Math.max(...xs) - minX || 1;
    const spanY = Math.max(...ys) - minY || 1;
    const k = Math.min(150 / spanX, 100 / spanY);
    const tf = (p: { x: number; y: number }) => ({ x: 35 + (p.x - minX) * k, y: 25 + (p.y - minY) * k });
    A = tf(A);
    B = tf(B);
    C = tf(C);
    const cx = (A.x + B.x + C.x) / 3;
    const cy = (A.y + B.y + C.y) / 3;
    const mid = (p: { x: number; y: number }, q: { x: number; y: number }) => {
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2;
        const dx = mx - cx;
        const dy = my - cy;
        const len = Math.hypot(dx, dy) || 1;
        return { x: mx + (dx / len) * 22, y: my + (dy / len) * 22 + 6 };
    };
    const la = mid(B, C);
    const lb = mid(A, C);
    const lc = mid(A, B);
    return (
        <SvgFrame viewBox={`0 0 220 ${25 + spanY * k + 45}`} label={`Triangle de côtés ${frNumber(a)}, ${frNumber(b)} et ${frNumber(c)} ${unit}`} maxHeight={190}>
            <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`} fill="#fbcfe8" stroke={STROKE} strokeWidth="4" strokeLinejoin="round" />
            <text x={la.x} y={la.y} textAnchor="middle" fontSize="16" fontWeight="800" fill={STROKE}>
                {frNumber(a)} {unit}
            </text>
            <text x={lb.x} y={lb.y} textAnchor="middle" fontSize="16" fontWeight="800" fill={STROKE}>
                {frNumber(b)} {unit}
            </text>
            <text x={lc.x} y={lc.y} textAnchor="middle" fontSize="16" fontWeight="800" fill={STROKE}>
                {frNumber(c)} {unit}
            </text>
        </SvgFrame>
    );
}

/** Empilement de cubes isométrique (VOL) : hauteurs [rangée][colonne], dessin de l'arrière vers l'avant. */
export function CubesStack({ heights }: { heights: number[][] }) {
    const a = 17.3;
    const b = 10;
    const hgt = 20;
    const cubes: Array<{ c: number; r: number; z: number }> = [];
    heights.forEach((row, r) => row.forEach((n, c) => {
        for (let z = 0; z < Math.max(0, Math.min(10, Math.round(n))); z++) cubes.push({ c, r, z });
    }));
    cubes.sort((p, q) => p.c + p.r - (q.c + q.r) || p.z - q.z);
    const pts = cubes.map(({ c, r, z }) => ({ x: (c - r) * a, y: (c + r) * b - z * hgt }));
    const minX = Math.min(0, ...pts.map((p) => p.x)) - a - 4;
    const maxX = Math.max(0, ...pts.map((p) => p.x)) + a + 4;
    const minY = Math.min(0, ...pts.map((p) => p.y)) - 4;
    const maxY = Math.max(0, ...pts.map((p) => p.y)) + 2 * b + hgt + 4;
    const poly = (p: Array<[number, number]>) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    return (
        <SvgFrame viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} label="Empilement de cubes vu en perspective" maxHeight={210}>
            {pts.map((p, i) => (
                <g key={i} stroke={STROKE} strokeWidth="1.6" strokeLinejoin="round">
                    <polygon points={poly([[p.x, p.y], [p.x + a, p.y + b], [p.x, p.y + 2 * b], [p.x - a, p.y + b]])} fill="#fde68a" />
                    <polygon points={poly([[p.x - a, p.y + b], [p.x, p.y + 2 * b], [p.x, p.y + 2 * b + hgt], [p.x - a, p.y + b + hgt]])} fill="#f59e0b" />
                    <polygon points={poly([[p.x, p.y + 2 * b], [p.x + a, p.y + b], [p.x + a, p.y + b + hgt], [p.x, p.y + 2 * b + hgt]])} fill="#b45309" />
                </g>
            ))}
        </SvgFrame>
    );
}

/** Angle (ANGLE) : deux demi-droites et un arc ; petit carré si l'angle est droit. */
export function AngleView({ degrees }: { degrees: number }) {
    const d = Math.max(1, Math.min(179, degrees));
    const rad = (d * Math.PI) / 180;
    const vx = 100;
    const vy = 105;
    const L = 85;
    const ex = vx + L * Math.cos(rad);
    const ey = vy - L * Math.sin(rad);
    const r = 30;
    const arc = `M${vx + r} ${vy} A${r} ${r} 0 0 0 ${vx + r * Math.cos(rad)} ${vy - r * Math.sin(rad)}`;
    return (
        <SvgFrame viewBox="0 0 200 120" label="Angle formé par deux demi-droites" maxHeight={180}>
            <line x1={vx} y1={vy} x2={vx + L} y2={vy} stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
            <line x1={vx} y1={vy} x2={ex} y2={ey} stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
            {d === 90 ? (
                <path d={`M${vx + 16} ${vy} L${vx + 16} ${vy - 16} L${vx} ${vy - 16}`} fill="none" stroke="#dc2626" strokeWidth="3" />
            ) : (
                <path d={arc} fill="none" stroke="#dc2626" strokeWidth="3" />
            )}
            <circle cx={vx} cy={vy} r="5" fill={STROKE} />
        </SvgFrame>
    );
}

/** Pièces et billets en euros (MONEY), valeurs en centimes. */
export function CoinsView({ values }: { values: number[] }) {
    const items = values.slice(0, 16);
    const W = 320;
    let x = 8;
    let y = 8;
    let rowH = 0;
    const placed = items.map((v) => {
        const bill = v >= 500;
        const w = bill ? 92 : 2 * (v >= 200 ? 25 : v >= 50 ? 23 : v >= 10 ? 21 : 19);
        const h = bill ? 50 : w;
        if (x + w > W - 8) {
            x = 8;
            y += rowH + 8;
            rowH = 0;
        }
        const pos = { v, bill, x, y, w, h };
        x += w + 8;
        rowH = Math.max(rowH, h);
        return pos;
    });
    const total = y + rowH + 8;
    const billColor: Record<number, string> = { 500: '#d1d5db', 1000: '#fca5a5', 2000: '#93c5fd', 5000: '#fdba74', 10000: '#86efac', 20000: '#fde047', 50000: '#d8b4fe' };
    const label = `Pièces et billets : ${items.map(coinLabel).join(', ')}`;
    return (
        <SvgFrame viewBox={`0 0 ${W} ${total}`} label={label} maxHeight={220}>
            {placed.map((p, i) => {
                if (p.bill) {
                    return (
                        <g key={i}>
                            <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="6" fill={billColor[p.v] ?? '#e5e7eb'} stroke={STROKE} strokeWidth="3" />
                            <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 7} textAnchor="middle" fontSize="20" fontWeight="900" fill={STROKE}>
                                {coinLabel(p.v)}
                            </text>
                        </g>
                    );
                }
                const r = p.w / 2;
                const cx = p.x + r;
                const cy = p.y + r;
                const copper = p.v <= 5;
                const gold = p.v >= 10 && p.v <= 50;
                const outer = copper ? '#d4895a' : gold ? '#e8c34a' : p.v === 100 ? '#e8c34a' : '#cbd5e1';
                const inner = p.v === 100 ? '#cbd5e1' : p.v === 200 ? '#e8c34a' : outer;
                return (
                    <g key={i}>
                        <circle cx={cx} cy={cy} r={r} fill={outer} stroke={STROKE} strokeWidth="2.5" />
                        <circle cx={cx} cy={cy} r={r * 0.68} fill={inner} stroke={STROKE} strokeWidth="1" opacity="0.95" />
                        <text x={cx} y={cy + 5} textAnchor="middle" fontSize={r > 20 ? 14 : 12} fontWeight="900" fill={STROKE}>
                            {coinLabel(p.v)}
                        </text>
                    </g>
                );
            })}
        </SvgFrame>
    );
}

/** Figure à examiner pour la symétrie (SYM) : forme plane ou lettre majuscule, axe en pointillés optionnel. */
export function SymmetryView({ figure, showAxis }: { figure: string; showAxis?: 'vertical' | 'horizontal' | null }) {
    const isLetter = /^[A-Z0-9]$/.test(figure);
    const axisText = showAxis === 'vertical' ? ', avec un axe vertical en pointillés' : showAxis === 'horizontal' ? ', avec un axe horizontal en pointillés' : '';
    const label = `${symmetryFigureLabel(figure)}${axisText}`;
    return (
        <SvgFrame viewBox="0 0 120 120" label={label} maxHeight={190}>
            {isLetter ? (
                <text x="60" y="96" textAnchor="middle" fontSize="96" fontWeight="900" fill="#7c3aed" fontFamily="Arial, Helvetica, sans-serif">
                    {figure}
                </text>
            ) : (
                <g transform="translate(6 6) scale(0.9)">
                    <Shape2DPath id={figure} />
                </g>
            )}
            {showAxis === 'vertical' ? <line x1="60" y1="2" x2="60" y2="118" stroke="#dc2626" strokeWidth="3" strokeDasharray="8 6" /> : null}
            {showAxis === 'horizontal' ? <line x1="2" y1="60" x2="118" y2="60" stroke="#dc2626" strokeWidth="3" strokeDasharray="8 6" /> : null}
        </SvgFrame>
    );
}

/** Grand emoji illustratif (vocabulaire, sciences). */
export function EmojiView({ value }: { value: string }) {
    return (
        <SvgFrame viewBox="0 0 120 120" label={`Illustration : ${value}`} maxHeight={170}>
            <text x="60" y="92" textAnchor="middle" fontSize="84">
                {value}
            </text>
        </SvgFrame>
    );
}

/** Droite graduée (CMP/DECI) : graduations régulières, points marqués sans leur valeur. */
export function NumberLine({ min, max, marks }: { min: number; max: number; marks: number[] }) {
    const uid = useId();
    const lo = Math.min(min, max);
    const hi = Math.max(min, max) === lo ? lo + 1 : Math.max(min, max);
    const step = niceStep(hi - lo);
    const x0 = 24;
    const x1 = 316;
    const pos = (v: number) => x0 + ((v - lo) / (hi - lo)) * (x1 - x0);
    const ticks: number[] = [];
    const first = Math.ceil(lo / step - 1e-9) * step;
    for (let v = first; v <= hi + 1e-9 && ticks.length < 40; v += step) ticks.push(Math.round(v * 1000) / 1000);
    const labelEvery = ticks.length > 11 ? 2 : 1;
    return (
        <SvgFrame viewBox="0 0 340 90" label={`Droite graduée de ${frNumber(lo)} à ${frNumber(hi)} avec ${marks.length} point${marks.length > 1 ? 's' : ''} marqué${marks.length > 1 ? 's' : ''}`} maxHeight={130}>
            <defs>
                <marker id={`${uid}-arrow`} markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto">
                    <path d="M0 0 L10 5 L0 10 Z" fill={STROKE} />
                </marker>
            </defs>
            <line x1={x0 - 10} y1="48" x2={x1 + 14} y2="48" stroke={STROKE} strokeWidth="3" markerEnd={`url(#${uid}-arrow)`} />
            {ticks.map((t, i) => (
                <g key={t}>
                    <line x1={pos(t)} y1="38" x2={pos(t)} y2="58" stroke={STROKE} strokeWidth={i % labelEvery === 0 ? 3 : 1.5} />
                    {i % labelEvery === 0 ? (
                        <text x={pos(t)} y="80" textAnchor="middle" fontSize="14" fontWeight="700" fill={STROKE}>
                            {frNumber(t)}
                        </text>
                    ) : null}
                </g>
            ))}
            {marks.map((mk, i) => (
                <g key={`m${i}`}>
                    <circle cx={pos(Math.max(lo, Math.min(hi, mk)))} cy="48" r="8" fill="#dc2626" stroke="#ffffff" strokeWidth="2" />
                    {marks.length > 1 ? (
                        <text x={pos(Math.max(lo, Math.min(hi, mk)))} y="26" textAnchor="middle" fontSize="15" fontWeight="900" fill="#b91c1c">
                            {String.fromCharCode(65 + i)}
                        </text>
                    ) : null}
                </g>
            ))}
        </SvgFrame>
    );
}
