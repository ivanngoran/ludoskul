import { describe, expect, it } from 'vitest';
import { alignmentPositions, dataCodewords, encodeQr, formatBits, maskBit, qrPath, rawDataModules, rsRemainder } from './qr.js';

/** Relecture indépendante : zones fonctionnelles, démasquage, lecture en zigzag. */
function readCodewords(q: ReturnType<typeof encodeQr>): number[] {
    const s = q.size;
    const fn = Array.from({ length: s }, () => new Array<boolean>(s).fill(false));
    const mark = (x: number, y: number) => {
        if (x >= 0 && y >= 0 && x < s && y < s) (fn[y] as boolean[])[x] = true;
    };
    for (let i = 0; i < s; i++) {
        mark(6, i);
        mark(i, 6);
    }
    for (const [cx, cy] of [
        [3, 3],
        [s - 4, 3],
        [3, s - 4],
    ] as const) {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) mark(cx + dx, cy + dy);
    }
    for (let i = 0; i < 9; i++) {
        mark(8, i);
        mark(i, 8);
    }
    for (let i = 0; i < 8; i++) {
        mark(8, s - 1 - i);
        mark(s - 1 - i, 8);
    }
    const pos = alignmentPositions(q.version);
    pos.forEach((a, i) =>
        pos.forEach((b, j) => {
            if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(a + dx, b + dy);
        }),
    );
    if (q.version >= 7) {
        for (let i = 0; i < 18; i++) {
            mark(s - 11 + (i % 3), Math.floor(i / 3));
            mark(Math.floor(i / 3), s - 11 + (i % 3));
        }
    }
    const bits: number[] = [];
    for (let right = s - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let v = 0; v < s; v++) {
            for (let j = 0; j < 2; j++) {
                const x = right - j;
                const y = ((right + 1) & 2) === 0 ? s - 1 - v : v;
                if ((fn[y] as boolean[])[x]) continue;
                const dark = ((q.modules[y] as boolean[])[x] as boolean) !== maskBit(q.mask, x, y);
                bits.push(dark ? 1 : 0);
            }
        }
    }
    const out: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    return out;
}

describe('QR code famille', () => {
    it('capacités ISO (correction M)', () => {
        expect(rawDataModules(1)).toBe(208);
        expect(dataCodewords(1)).toBe(16);
        expect(dataCodewords(5)).toBe(86);
        expect(dataCodewords(10)).toBe(216);
        expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    });

    it('bits de format conformes (M, masque 0 = 101010000010010)', () => {
        expect(formatBits(0).toString(2).padStart(15, '0')).toBe('101010000010010');
    });

    it.each(['HELLO', 'https://ludoskul.app/family/join?token=' + 'x'.repeat(43), 'Ludo é 🦉', 'z'.repeat(150)])(
        'encode puis relit « %s » (Reed-Solomon valide)',
        (text) => {
            const q = encodeQr(text);
            const bytes = new TextEncoder().encode(text);
            const raw = readCodewords(q);
            const ECC: Record<number, [number, number]> = { 1: [10, 1], 2: [16, 1], 3: [26, 1], 4: [18, 2], 5: [24, 2], 6: [16, 4], 7: [18, 4], 8: [22, 4], 9: [22, 5], 10: [26, 5] };
            const [eccLen, nb] = ECC[q.version] as [number, number];
            const total = Math.floor(rawDataModules(q.version) / 8);
            const shortLen = Math.floor(total / nb);
            const nShort = nb - (total % nb);
            const dLens = Array.from({ length: nb }, (_, i) => shortLen - eccLen + (i < nShort ? 0 : 1));
            const blocks: number[][] = dLens.map(() => []);
            let k = 0;
            for (let i = 0; i < Math.max(...dLens); i++) dLens.forEach((len, j) => i < len && (blocks[j] as number[]).push(raw[k++] as number));
            const eccs: number[][] = dLens.map(() => []);
            for (let i = 0; i < eccLen; i++) for (let j = 0; j < nb; j++) (eccs[j] as number[]).push(raw[k++] as number);
            const gen = (() => {
                // Générateur RS indépendant de l'implémentation : racines α^0..α^(n-1).
                const mul = (a: number, b: number) => {
                    let r = 0;
                    while (b) {
                        if (b & 1) r ^= a;
                        a <<= 1;
                        if (a & 0x100) a ^= 0x11d;
                        b >>= 1;
                    }
                    return r;
                };
                let g = [1];
                let alpha = 1;
                for (let i = 0; i < eccLen; i++) {
                    const ng = new Array<number>(g.length + 1).fill(0);
                    g.forEach((c, j) => {
                        ng[j] = (ng[j] as number) ^ c;
                        ng[j + 1] = (ng[j + 1] as number) ^ mul(c, alpha);
                    });
                    g = ng;
                    alpha = mul(alpha, 2);
                }
                return g.slice(1);
            })();
            blocks.forEach((b, j) => expect(rsRemainder(b, gen)).toEqual(eccs[j]));
            const data = blocks.flat();
            const bits = data.map((b) => b.toString(2).padStart(8, '0')).join('');
            expect(bits.slice(0, 4)).toBe('0100');
            const lenBits = q.version < 10 ? 8 : 16;
            const n = parseInt(bits.slice(4, 4 + lenBits), 2);
            expect(n).toBe(bytes.length);
            const decoded = Array.from({ length: n }, (_, i) => parseInt(bits.slice(4 + lenBits + 8 * i, 12 + lenBits + 8 * i), 2));
            expect(new TextDecoder().decode(new Uint8Array(decoded))).toBe(text);
        },
    );

    it('motifs de repérage aux 3 coins et chemin SVG', () => {
        const q = encodeQr('ABC');
        const row0 = (q.modules[0] as boolean[]).slice(0, 7);
        expect(row0.every(Boolean)).toBe(true);
        expect((q.modules[q.size - 8] as boolean[])[8]).toBe(true);
        expect(qrPath(q)).toMatch(/^M4 4h1v1h-1z/);
    });

    it('texte trop long : erreur explicite', () => {
        expect(() => encodeQr('y'.repeat(400))).toThrow(/trop long/);
    });
});
