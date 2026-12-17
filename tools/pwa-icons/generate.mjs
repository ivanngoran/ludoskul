/**
 * Génère les icônes PWA (PNG) à partir de la mascotte `apps/web/public/favicon.svg`.
 * Usage (une fois, hors dépendances du projet) :
 *   cd tools/pwa-icons && npm i --no-save @resvg/resvg-js@2 && node generate.mjs
 * Les PNG produits sont versionnés dans apps/web/public/icons/.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '../../apps/web/public');
const BG = '#fff8ec';
const mascot = readFileSync(resolve(web, 'favicon.svg'), 'utf8')
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/<title>.*?<\/title>/, '');

/** `ratio` : part du carré occupée par la mascotte (maskable : zone sûre ≤ 80 %). */
function icon(size, ratio, background) {
    const inner = size * ratio;
    const off = (size - inner) / 2;
    const bg = background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg}<svg x="${off}" y="${off}" width="${inner}" height="${inner}" viewBox="0 0 64 64">${mascot}</svg></svg>`;
}

const out = resolve(web, 'icons');
mkdirSync(out, { recursive: true });
const targets = [
    ['icon-192.png', 192, 0.84, BG],
    ['icon-512.png', 512, 0.84, BG],
    ['icon-maskable-512.png', 512, 0.62, BG],
    ['icon-maskable-192.png', 192, 0.62, BG],
    ['apple-touch-icon-180.png', 180, 0.78, BG],
    ['favicon-32.png', 32, 0.96, null],
];
for (const [name, size, ratio, bg] of targets) {
    const png = new Resvg(icon(size, ratio, bg), { fitTo: { mode: 'width', value: size } }).render().asPng();
    writeFileSync(resolve(out, name), png);
    console.log(name, png.length, 'octets');
}
