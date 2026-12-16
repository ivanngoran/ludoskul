import { useMemo } from 'react';
import { encodeQr, qrPath } from '../lib/qr.js';

/** QR code SVG (noir sur blanc quel que soit le thème, pour rester lisible par les appareils photo). */
export function QrCode({ text, label, size = 220 }: { text: string; label: string; size?: number }) {
    const q = useMemo(() => {
        try {
            return encodeQr(text);
        } catch {
            return null;
        }
    }, [text]);
    if (!q) return null;
    const dim = q.size + 8;
    return (
        <svg role="img" aria-label={label} viewBox={`0 0 ${dim} ${dim}`} width={size} height={size} shapeRendering="crispEdges" className="rounded-xl">
            <title>{label}</title>
            <rect width={dim} height={dim} fill="#ffffff" />
            <path d={qrPath(q)} fill="#000000" />
        </svg>
    );
}
