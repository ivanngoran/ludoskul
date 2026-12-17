import { describe, expect, it } from 'vitest';
import type { SubjectExtraCode } from '../../types/index.js';
import type { Item } from './bank.js';
import { SUBJECT_BANKS, SUBJECT_GENERATORS } from './index.js';

function bank(code: SubjectExtraCode): readonly Item[] {
    const load = SUBJECT_BANKS[code];
    if (!load) throw new Error(`Banque absente : ${code}`);
    return load();
}

/** Première entrée d’une banque dont l’énoncé est exactement `prompt`. */
function find(code: SubjectExtraCode, prompt: string): Item {
    const found = bank(code).filter((i) => i.prompt === prompt);
    expect(found.length, `énoncé introuvable : ${prompt}`).toBeGreaterThan(0);
    const [first] = found;
    if (!first) throw new Error(prompt);
    return first;
}

function expectAnswer(code: SubjectExtraCode, prompt: string, answer: string): Item {
    const item = find(code, prompt);
    expect(item.answer).toBe(answer);
    expect(item.distractors).not.toContain(answer);
    return item;
}

const ALL_CODES = Object.keys(SUBJECT_BANKS) as SubjectExtraCode[];

describe('contenus ciblés', () => {
    it('CAPITAL : capitales actuelles, pièges classiques évités', () => {
        expectAnswer('CAPITAL', 'Quelle est la capitale de la Côte d’Ivoire ?', 'Yamoussoukro');
        expectAnswer('CAPITAL', 'Yamoussoukro est la capitale de quel pays ?', 'la Côte d’Ivoire');
        expectAnswer('CAPITAL', 'Quelle est la capitale du Sénégal ?', 'Dakar');
        expectAnswer('CAPITAL', 'Quelle est la capitale du Canada ?', 'Ottawa');
        expectAnswer('CAPITAL', 'Quelle est la capitale de l’Australie ?', 'Canberra');
        // Abidjan est la capitale économique : jamais proposée comme réponse ni comme leurre.
        for (const item of bank('CAPITAL')) {
            expect(item.answer).not.toBe('Abidjan');
            expect(item.distractors).not.toContain('Abidjan');
        }
    });

    it('CONJ : formes de référence', () => {
        expectAnswer('CONJ', 'Présent : nous ___ (chanter)', 'chantons');
        expectAnswer('CONJ', 'Futur : nous ___ (chanter)', 'chanterons');
        expectAnswer('CONJ', 'Imparfait : nous ___ (chanter)', 'chantions');
        expectAnswer('CONJ', 'Passé composé : nous ___ (chanter)', 'avons chanté');
        expectAnswer('CONJ', 'Présent : nous ___ (être)', 'sommes');
        expectAnswer('CONJ', 'Présent : je ___ (être)', 'suis');
    });

    it('HOMO : « ils sont » contre « son »', () => {
        const sont = expectAnswer('HOMO', 'Complète : Ils ___ au parc.', 'sont');
        expect(sont.distractors).toContain('son');
        const son = expectAnswer('HOMO', 'Complète : Elle cherche ___ chat.', 'son');
        expect(son.distractors).toContain('sont');
        expectAnswer('HOMO', 'Complète : Léo ___ un chien.', 'a');
    });

    it('SPACE, WORLD, PLANT, CIVIC : faits de référence', () => {
        expectAnswer('SPACE', 'Quelle est la plus grosse planète du système solaire ?', 'Jupiter');
        expectAnswer('WORLD', 'Quel fleuve traverse Le Caire ?', 'le Nil');
        expectAnswer('PLANT', 'Quel pays est le premier producteur mondial de cacao ?', 'la Côte d’Ivoire');
        expectAnswer('CIVIC', 'En France, quel numéro appeler pour les pompiers ?', '18');
        expectAnswer('CIVIC', 'En France, quel numéro appeler pour le SAMU, en cas d’urgence médicale ?', '15');
    });

    it('HIST : figures africaines et siècles', () => {
        expectAnswer('HIST', 'Qui a fondé l’empire du Mali au XIIIe siècle ?', 'Soundiata Keïta');
        expectAnswer(
            'HIST',
            'Qui a lutté contre l’apartheid avant de devenir président de l’Afrique du Sud ?',
            'Nelson Mandela',
        );
        expectAnswer(
            'HIST',
            'En 1994, l’élection de Nelson Mandela à la présidence. C’était en quel siècle ?',
            'au XXe siècle',
        );
    });

    it('anglais : jours et vocabulaire avec emoji', () => {
        expectAnswer('EN_BASICS', 'Comment dit-on « lundi » en anglais ?', 'Monday');
        expectAnswer('EN_BASICS', 'Que veut dire « Monday » ?', 'lundi');
        const withEmoji = bank('EN_WORDS').filter((i) => i.optionsKind === 'emoji');
        expect(withEmoji.length).toBeGreaterThan(0);
    });
});

describe('règles transverses', () => {
    // Indicateurs régionaux (U+1F1E6–U+1F1FF) : ce sont eux qui forment les drapeaux emoji.
    const FLAG = /[\u{1F1E6}-\u{1F1FF}]/u;

    it.each(ALL_CODES)('%s : aucun drapeau emoji', (code) => {
        for (const item of bank(code)) {
            const texts = [item.prompt, item.answer, item.emoji ?? '', ...item.distractors];
            for (const t of texts) expect(FLAG.test(t), `${code} : ${item.prompt}`).toBe(false);
        }
    });

    it.each(ALL_CODES)('%s : apostrophe typographique dans les textes français', (code) => {
        if (code.startsWith('EN_')) return;
        for (const item of bank(code)) {
            expect(item.prompt.includes("'"), item.prompt).toBe(false);
            expect((item.explanation ?? '').includes("'"), item.prompt).toBe(false);
        }
    });

    it('les niveaux élevés puisent dans des tranches plus avancées', () => {
        const gen = SUBJECT_GENERATORS.CAPITAL;
        if (!gen) throw new Error('CAPITAL');
        const easy = new Set(bank('CAPITAL').filter((i) => i.band === 1).map((i) => i.prompt));
        let advanced = 0;
        for (let seed = 0; seed < 50; seed++) {
            for (const q of gen(15, `seed-${seed}`)) if (!easy.has(q.prompt)) advanced++;
        }
        expect(advanced).toBeGreaterThan(100);
    });
});
