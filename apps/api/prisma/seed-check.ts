import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CODES, EXERCISES, PILOT_CODES, SUBJECTS } from '@ludoskul/shared';
import { catalogRows } from './catalog.js';

const dir = dirname(fileURLToPath(import.meta.url));
const exercises = JSON.parse(readFileSync(join(dir, 'seeds', 'exercises.json'), 'utf8')) as unknown[];
const badges = JSON.parse(readFileSync(join(dir, 'seeds', 'badges.json'), 'utf8')) as Array<{
    code: string;
    name: string;
    description: string;
    xpBonus: number;
    icon: string;
    requires?: string[];
}>;

function assert(condition: boolean, message: string): void {
    if (!condition) throw new Error(`seed check échoué: ${message}`);
}

// Décision M (2026-12-16) : tout le catalogue est actif (26 maths + 18 autres matières).
assert(EXERCISES.length === 44, `44 exercices attendus dans EXERCISES, vu ${EXERCISES.length}`);
assert(EXERCISES.length === ALL_CODES.length, 'EXERCISES couvre ALL_CODES');
assert(EXERCISES.every((e) => e.isActive), 'les 44 exercices sont actifs');
const orders = EXERCISES.map((e) => e.order).sort((a, b) => a - b);
assert(JSON.stringify(orders) === JSON.stringify(Array.from({ length: 44 }, (_, i) => i + 1)), 'orders 1..44 uniques');
for (const s of SUBJECTS) {
    assert(EXERCISES.some((e) => e.subject === s.code), `matière ${s.code} représentée`);
}
assert(PILOT_CODES.length === 6, '6 pilotes historiques (13-§A)');

// seeds/exercises.json = copie générée de EXERCISES (pas de double source éditée à la main).
assert(
    JSON.stringify(exercises) === JSON.stringify(catalogRows()),
    'seeds/exercises.json désynchronisé de EXERCISES : lancer `pnpm --filter @ludoskul/api db:seed:export`',
);

assert(badges.length === 39, `39 badges attendus, vu ${badges.length}`);
const codes = new Set(badges.map((b) => b.code));
assert(codes.size === 39, 'codes badges uniques');
// 07-§5 + 17-§3 : requires explicite pour les 6 badges pros.
for (const code of ['CALC_PRO', 'GEOMETER', 'NUMERATION_PRO', 'MEASURES_PRO', 'LOGICIAN', 'POLYVALENT']) {
    const b = badges.find((x) => x.code === code);
    assert(!!b, `badge ${code} présent`);
    assert(Array.isArray(b?.requires) && (b?.requires?.length ?? 0) > 0, `badge ${code} : requires explicite (07-§5)`);
}

console.warn(`seed check OK: ${EXERCISES.length} exercices actifs, ${badges.length} badges`);
