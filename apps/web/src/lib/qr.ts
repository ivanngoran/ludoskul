/**
 * Encodeur QR Code minimal (ISO/IEC 18004), mode octet, correction M, versions 1 à 10.
 * Sans dépendance : sert uniquement au code famille (lien court, ≤ 213 octets).
 * Algorithme d'après l'implémentation de référence de Project Nayuki (MIT).
 */

const ECC_PER_BLOCK_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const FORMAT_BITS_M = 0;
const MAX_VERSION = 10;

export interface QrMatrix {
    version: number;
    mask: number;
    size: number;
    /** modules[y][x] = true si sombre. */
    modules: boolean[][];
}

function getBit(x: number, i: number): boolean {
    return ((x >>> i) & 1) !== 0;
}

function gfMul(x: number, y: number): number {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11d);
        z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
}

function rsDivisor(degree: number): number[] {
    const result = new Array<number>(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
        for (let j = 0; j < result.length; j++) {
            result[j] = gfMul(result[j] as number, root);
            if (j + 1 < result.length) result[j] = (result[j] as number) ^ (result[j + 1] as number);
        }
        root = gfMul(root, 0x02);
    }
    return result;
}

export function rsRemainder(data: readonly number[], divisor: readonly number[]): number[] {
    const result = divisor.map(() => 0);
    for (const b of data) {
        const factor = b ^ (result.shift() as number);
        result.push(0);
        divisor.forEach((coef, i) => {
            result[i] = (result[i] as number) ^ gfMul(coef, factor);
        });
    }
    return result;
}

export function rawDataModules(ver: number): number {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const numAlign = Math.floor(ver / 7) + 2;
        result -= (25 * numAlign - 10) * numAlign - 55;
        if (ver >= 7) result -= 36;
    }
    return result;
}

export function dataCodewords(ver: number): number {
    return Math.floor(rawDataModules(ver) / 8) - (ECC_PER_BLOCK_M[ver] as number) * (BLOCKS_M[ver] as number);
}

export function alignmentPositions(ver: number): number[] {
    if (ver === 1) return [];
    const size = ver * 4 + 17;
    const numAlign = Math.floor(ver / 7) + 2;
    const step = Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
}

export function formatBits(mask: number): number {
    const data = (FORMAT_BITS_M << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
}

/** Applique le masque n à la case (x, y). */
export function maskBit(mask: number, x: number, y: number): boolean {
    switch (mask) {
        case 0:
            return (x + y) % 2 === 0;
        case 1:
            return y % 2 === 0;
        case 2:
            return x % 3 === 0;
        case 3:
            return (x + y) % 3 === 0;
        case 4:
            return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5:
            return ((x * y) % 2) + ((x * y) % 3) === 0;
        case 6:
            return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
        default:
            return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
}

function encodeData(bytes: Uint8Array, ver: number): number[] {
    const bits: number[] = [];
    const push = (val: number, len: number) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    push(0b0100, 4);
    push(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach((b) => push(b, 8));
    const capacity = dataCodewords(ver) * 8;
    push(0, Math.min(4, capacity - bits.length));
    push(0, (8 - (bits.length % 8)) % 8);
    for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8);
    const out: number[] = [];
    for (let i = 0; i < bits.length; i += 8) {
        let v = 0;
        for (let j = 0; j < 8; j++) v = (v << 1) | (bits[i + j] as number);
        out.push(v);
    }
    return out;
}

function addEccAndInterleave(data: number[], ver: number): number[] {
    const numBlocks = BLOCKS_M[ver] as number;
    const eccLen = ECC_PER_BLOCK_M[ver] as number;
    const raw = Math.floor(rawDataModules(ver) / 8);
    const numShort = numBlocks - (raw % numBlocks);
    const shortLen = Math.floor(raw / numBlocks);
    const div = rsDivisor(eccLen);
    const blocks: number[][] = [];
    for (let i = 0, k = 0; i < numBlocks; i++) {
        const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
        k += dat.length;
        const ecc = rsRemainder(dat, div);
        if (i < numShort) dat.push(0);
        blocks.push(dat.concat(ecc));
    }
    const result: number[] = [];
    for (let i = 0; i < (blocks[0] as number[]).length; i++) {
        blocks.forEach((block, j) => {
            if (i !== shortLen - eccLen || j >= numShort) result.push(block[i] as number);
        });
    }
    return result;
}

class Builder {
    readonly size: number;
    readonly modules: boolean[][];
    readonly fn: boolean[][];
    readonly ver: number;

    constructor(ver: number) {
        this.ver = ver;
        this.size = ver * 4 + 17;
        this.modules = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
        this.fn = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
        this.drawFunctionPatterns();
    }

    private set(x: number, y: number, dark: boolean): void {
        (this.modules[y] as boolean[])[x] = dark;
        (this.fn[y] as boolean[])[x] = true;
    }

    private drawFunctionPatterns(): void {
        const s = this.size;
        for (let i = 0; i < s; i++) {
            this.set(6, i, i % 2 === 0);
            this.set(i, 6, i % 2 === 0);
        }
        for (const [cx, cy] of [
            [3, 3],
            [s - 4, 3],
            [3, s - 4],
        ] as const) {
            for (let dy = -4; dy <= 4; dy++) {
                for (let dx = -4; dx <= 4; dx++) {
                    const dist = Math.max(Math.abs(dx), Math.abs(dy));
                    const x = cx + dx;
                    const y = cy + dy;
                    if (x >= 0 && x < s && y >= 0 && y < s) this.set(x, y, dist !== 2 && dist !== 4);
                }
            }
        }
        const pos = alignmentPositions(this.ver);
        const n = pos.length;
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
                for (let dy = -2; dy <= 2; dy++) {
                    for (let dx = -2; dx <= 2; dx++) this.set((pos[i] as number) + dx, (pos[j] as number) + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
                }
            }
        }
        this.drawFormat(0);
        if (this.ver >= 7) {
            let rem = this.ver;
            for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
            const bits = (this.ver << 12) | rem;
            for (let i = 0; i < 18; i++) {
                const bit = getBit(bits, i);
                const a = s - 11 + (i % 3);
                const b = Math.floor(i / 3);
                this.set(a, b, bit);
                this.set(b, a, bit);
            }
        }
    }

    drawFormat(mask: number): void {
        const bits = formatBits(mask);
        const s = this.size;
        for (let i = 0; i <= 5; i++) this.set(8, i, getBit(bits, i));
        this.set(8, 7, getBit(bits, 6));
        this.set(8, 8, getBit(bits, 7));
        this.set(7, 8, getBit(bits, 8));
        for (let i = 9; i < 15; i++) this.set(14 - i, 8, getBit(bits, i));
        for (let i = 0; i < 8; i++) this.set(s - 1 - i, 8, getBit(bits, i));
        for (let i = 8; i < 15; i++) this.set(8, s - 15 + i, getBit(bits, i));
        this.set(8, s - 8, true);
    }

    drawCodewords(data: number[]): void {
        const s = this.size;
        let i = 0;
        for (let right = s - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            for (let vert = 0; vert < s; vert++) {
                for (let j = 0; j < 2; j++) {
                    const x = right - j;
                    const upward = ((right + 1) & 2) === 0;
                    const y = upward ? s - 1 - vert : vert;
                    if (!(this.fn[y] as boolean[])[x] && i < data.length * 8) {
                        (this.modules[y] as boolean[])[x] = getBit(data[i >>> 3] as number, 7 - (i & 7));
                        i++;
                    }
                }
            }
        }
    }

    applyMask(mask: number): void {
        for (let y = 0; y < this.size; y++) {
            for (let x = 0; x < this.size; x++) {
                if (!(this.fn[y] as boolean[])[x] && maskBit(mask, x, y)) (this.modules[y] as boolean[])[x] = !(this.modules[y] as boolean[])[x];
            }
        }
    }

    /** Pénalité simplifiée (règles 1, 2 et 4 de la norme) pour choisir un masque lisible. */
    penalty(): number {
        const s = this.size;
        const m = this.modules;
        let score = 0;
        const runs = (get: (i: number, j: number) => boolean) => {
            for (let i = 0; i < s; i++) {
                let run = 1;
                for (let j = 1; j <= s; j++) {
                    if (j < s && get(i, j) === get(i, j - 1)) run++;
                    else {
                        if (run >= 5) score += run - 2;
                        run = 1;
                    }
                }
            }
        };
        runs((i, j) => (m[i] as boolean[])[j] as boolean);
        runs((i, j) => (m[j] as boolean[])[i] as boolean);
        let dark = 0;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const c = (m[y] as boolean[])[x];
                if (c) dark++;
                if (x < s - 1 && y < s - 1 && c === (m[y] as boolean[])[x + 1] && c === (m[y + 1] as boolean[])[x] && c === (m[y + 1] as boolean[])[x + 1]) score += 3;
            }
        }
        const total = s * s;
        score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
        return score;
    }
}

/** Encode un texte (UTF-8) en QR Code, version minimale, masque au choix (sinon le meilleur). */
export function encodeQr(text: string, forceMask?: number): QrMatrix {
    const bytes = new TextEncoder().encode(text);
    let ver = 1;
    while (ver <= MAX_VERSION && dataCodewords(ver) < bytes.length + (ver < 10 ? 2 : 3)) ver++;
    if (ver > MAX_VERSION) throw new Error('Texte trop long pour le QR code');
    const codewords = addEccAndInterleave(encodeData(bytes, ver), ver);
    let best: { mask: number; modules: boolean[][]; score: number } | null = null;
    for (let mask = 0; mask < 8; mask++) {
        if (forceMask !== undefined && mask !== forceMask) continue;
        const b = new Builder(ver);
        b.drawCodewords(codewords);
        b.applyMask(mask);
        b.drawFormat(mask);
        const score = b.penalty();
        if (!best || score < best.score) best = { mask, modules: b.modules, score };
    }
    const chosen = best as { mask: number; modules: boolean[][] };
    return { version: ver, mask: chosen.mask, size: ver * 4 + 17, modules: chosen.modules };
}

/** Chemin SVG (une unité = un module), marge de 4 modules incluse. */
export function qrPath(q: QrMatrix, quiet = 4): string {
    const parts: string[] = [];
    q.modules.forEach((row, y) => {
        row.forEach((dark, x) => {
            if (dark) parts.push(`M${x + quiet} ${y + quiet}h1v1h-1z`);
        });
    });
    return parts.join('');
}
