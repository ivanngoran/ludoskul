import { describe, expect, it } from 'vitest';
import { SUBJECT_EXTRA_CODES, type GeneratedQuestion } from '../../types/index.js';
import { generateQuestions, helpFor } from '../index.js';
import { BANDS, type Item } from './bank.js';
import { SUBJECT_BANKS, SUBJECT_GENERATORS, SUBJECT_HELP } from './index.js';

const SEEDS = 100;
const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();
const EMOJI = /\p{Extended_Pictographic}/u;

/** La réponse apparaît-elle telle quelle (mot entier) dans l’énoncé ? */
export function containsAnswer(prompt: string, answer: string): boolean {
    if (EMOJI.test(answer)) return prompt.includes(answer);
    const esc = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'iu').test(prompt);
}

function checkQuestion(q: GeneratedQuestion): void {
    expect(q.options).toHaveLength(4);
    expect(new Set(q.options.map(norm)).size).toBe(4);
    expect(q.options).toContain(q.answer);
    expect(q.prompt.trim().length).toBeGreaterThan(0);
    expect(q.prompt.length).toBeLessThanOrEqual(140);
    for (const o of q.options) expect(o.trim().length).toBeGreaterThan(0);
    expect(containsAnswer(q.prompt, q.answer), `réponse dans l’énoncé : ${q.prompt} → ${q.answer}`).toBe(false);
    if (q.explanation) expect(q.explanation.length).toBeLessThanOrEqual(160);
    if (q.optionsKind === 'emoji') for (const o of q.options) expect(EMOJI.test(o)).toBe(true);
}

describe('matières ajoutées : registre complet', () => {
    it('18 codes ont un générateur, une banque et une aide', () => {
        for (const code of SUBJECT_EXTRA_CODES) {
            expect(typeof SUBJECT_GENERATORS[code], code).toBe('function');
            expect(typeof SUBJECT_BANKS[code], code).toBe('function');
            const help = SUBJECT_HELP[code];
            expect(help, code).toBeTruthy();
            expect(helpFor(code)).toEqual(help);
            if (!help) continue;
            expect(help.rule.length).toBeGreaterThan(10);
            expect(help.rule.length).toBeLessThanOrEqual(280);
            expect(help.examples.length).toBeGreaterThanOrEqual(1);
            expect(help.examples.length).toBeLessThanOrEqual(4);
            if (help.tip) expect(help.tip.length).toBeLessThanOrEqual(140);
        }
    });
});

describe.each([...SUBJECT_EXTRA_CODES])('%s', (code) => {
    const load = SUBJECT_BANKS[code];
    const items: readonly Item[] = load ? load() : [];

    it('banque : items valides, ≥ 40 questions distinctes par tranche', () => {
        expect(items.length).toBeGreaterThan(0);
        for (const band of BANDS) {
            const keys = new Set(items.filter((i) => i.band === band).map((i) => `${i.prompt}|${i.answer}|${i.emoji ?? ''}`));
            expect(keys.size, `tranche ${band}`).toBeGreaterThanOrEqual(40);
        }
        for (const it of items) {
            const ctx = `${it.prompt} → ${it.answer}`;
            expect(it.answer.trim(), ctx).not.toBe('');
            expect(it.prompt.length, ctx).toBeLessThanOrEqual(140);
            if (it.explanation) expect(it.explanation.length, ctx).toBeLessThanOrEqual(160);
            const d = it.distractors.map(norm).filter((x) => x !== '');
            expect(d.includes(norm(it.answer)), `distracteur = réponse : ${ctx}`).toBe(false);
            expect(new Set(d).size, `distracteurs insuffisants : ${ctx}`).toBeGreaterThanOrEqual(3);
            expect(containsAnswer(it.prompt, it.answer), `réponse dans l’énoncé : ${ctx}`).toBe(false);
            if (it.optionsKind === 'emoji') for (const x of [it.answer, ...it.distractors]) expect(EMOJI.test(x), ctx).toBe(true);
        }
    }, 60_000);

    it('un même énoncé n’a qu’une seule bonne réponse dans la banque', () => {
        // Si deux items partagent énoncé + illustration, la réponse de l’un ne doit jamais être distracteur de l’autre.
        const byKey = new Map<string, Item[]>();
        for (const it of items) {
            if (it.relative) continue;
            const k = `${it.prompt}|${it.emoji ?? ''}`;
            byKey.set(k, [...(byKey.get(k) ?? []), it]);
        }
        for (const group of byKey.values()) {
            if (group.length < 2) continue;
            const answers = new Set(group.map((g) => norm(g.answer)));
            const ok = group.every((g) => g.distractors.every((d) => !answers.has(norm(d))));
            // Énoncés génériques (« Quel mot n’est pas de la même famille ? ») : les réponses diffèrent par item,
            // mais leurs distracteurs ne doivent pas être la réponse d’un item frère.
            expect(ok, `ambiguïté : ${group[0]?.prompt}`).toBe(true);
        }
    }, 60_000);

    it(`niveaux 1-15 × ${SEEDS} seeds : 3 QCM valides et déterministes`, () => {
        for (let level = 1; level <= 15; level++) {
            for (let s = 0; s < SEEDS; s++) {
                const seed = `t-${code}-${level}-${s}`;
                const a = generateQuestions(code, level, seed);
                const b = generateQuestions(code, level, seed);
                expect(JSON.stringify(a)).toBe(JSON.stringify(b));
                expect(a).toHaveLength(3);
                expect(new Set(a.map((q) => `${q.prompt}|${q.answer}|${JSON.stringify(q.asset)}`)).size).toBe(3);
                expect(new Set(a.map((q) => q.hash)).size).toBe(3);
                a.forEach((q, i) => {
                    expect(q.index).toBe(i);
                    checkQuestion(q);
                });
            }
        }
    }, 60_000);
});
