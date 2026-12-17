import { describe, expect, it } from 'vitest';
import type { SubjectExtraCode } from '../../types/index.js';
import type { Item } from './bank.js';
import { EN_CONFUSABLE } from './anglais/words.js';
import { SUBJECT_BANKS, SUBJECT_GENERATORS, SUBJECT_HELP } from './index.js';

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
        expectAnswer('CONJ', 'Présent : je/j’ ___ (être)', 'suis');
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
            'En 1994, l’élection de Nelson Mandela à la présidence. C’était à quel siècle ?',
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

/** Mots en -s ou -x au singulier. */
const SINGULAR_S = new Set(['fois', 'mois', 'pays', 'souris', 'corps', 'bras', 'repas', 'jus', 'temps', 'cours', 'prix', 'choix', 'voix', 'noix', 'croix', 'nez', 'dos', 'os', 'riz', 'is', 'was', 'has', 'plus', 'puis', 'kilomètres-heure']);

describe('non-régression : relecture pédagogique', () => {
    const texts = (item: Item): string[] => [item.prompt, item.answer, item.explanation ?? '', ...item.distractors];

    it.each(ALL_CODES)('%s : pas de « 1 » suivi d’un pluriel, ni d’espaces fautives', (code) => {
        for (const item of bank(code)) {
            for (const t of texts(item)) {
                for (const m of t.matchAll(/(?<![\d,.])(?<!\d )\b1 ([a-zàâçéèêëîïôûù’-]+)/giu)) {
                    const w = (m[1] ?? '').toLowerCase();
                    expect(/[sx]$/.test(w) && !SINGULAR_S.has(w), `« 1 ${w} » : ${t}`).toBe(false);
                }
                expect(/ {2}/.test(t), t).toBe(false);
                expect(/ ,/.test(t), t).toBe(false);
            }
        }
    });

    it('CONJ et ALPHA : pas de notation phonétique [j] pour le son « je »', () => {
        for (const code of ['CONJ', 'ALPHA'] as const) {
            for (const item of bank(code)) for (const t of texts(item)) expect(t.includes('[j]'), t).toBe(false);
        }
    });

    it('HOMO : « ça » dans une phrase sans ambiguïté avec « sa »', () => {
        expectAnswer('HOMO', 'Complète : Ne touche pas, ___ brûle !', 'ça');
    });

    it('ACCORD : « madame » au pluriel', () => {
        expectAnswer('ACCORD', 'Quel est le pluriel de « madame » ?', 'mesdames');
    });

    it('GRAM, ANIMAL, PLANT : explications justes et accordées', () => {
        for (const item of bank('GRAM')) {
            if (/c’est le sujet\.$/.test(item.explanation ?? '')) expect(item.explanation).toMatch(/fait l’action ou c’est de lui qu’on parle/);
        }
        for (const item of bank('ANIMAL')) expect(item.explanation ?? '', item.prompt).not.toMatch(/^La .* : il mange/);
        for (const item of bank('PLANT')) expect(item.explanation ?? '', item.prompt).not.toMatch(/on mange feuille|c’est des/);
    });

    it('HIST : questions de siècle et cinématographe', () => {
        expectAnswer('HIST', 'Quels frères ont inventé le cinématographe en 1895 ?', 'les frères Lumière');
        const kheops = bank('HIST').find((i) => i.family === 'chronologie' && i.answer.includes('Khéops'));
        expect(kheops?.explanation).toContain('date d’environ 2560 av. J.-C.');
        for (const item of bank('HIST')) {
            expect(item.prompt.includes('en quel siècle'), item.prompt).toBe(false);
            expect(item.explanation ?? '', item.prompt).not.toMatch(/date de vers|\.\.$/);
        }
    });

    it('CAPITAL, WORLD, CIVIC : formulations précisées', () => {
        expectAnswer('CAPITAL', 'Quelle est la capitale de la République du Congo ?', 'Brazzaville');
        expectAnswer('CAPITAL', 'Quelle est la capitale de l’île Maurice ?', 'Port-Louis');
        expectAnswer('CAPITAL', 'Quelle est la capitale du Paraguay ?', 'Asunción');
        expectAnswer('CIVIC', 'Quel parc ivoirien, inscrit au patrimoine mondial, abrite des chimpanzés et des hippopotames pygmées ?', 'le parc national de Taï');
        expectAnswer('CIVIC', 'Quelles sont les deux chambres du Parlement ivoirien ?', 'l’Assemblée nationale et le Sénat');
        expectAnswer('CIVIC', 'En quelle année la Constitution actuelle de la Côte d’Ivoire a-t-elle été adoptée ?', '2016');
        const help = SUBJECT_HELP.CAPITAL;
        expect(help?.rule).not.toMatch(/gouvernement/);
        for (const item of bank('WORLD')) expect(item.prompt, item.prompt).not.toMatch(/siège le gouvernement/);
    });

    it('anglais : pas de paire confondable en distracteur, heures sans emoji trompeur', () => {
        const words = bank('EN_WORDS');
        for (const [a, b] of EN_CONFUSABLE) {
            for (const item of words) {
                if (item.answer === a) expect(item.distractors, item.prompt).not.toContain(b);
                if (item.answer === b) expect(item.distractors, item.prompt).not.toContain(a);
            }
        }
        for (const item of bank('EN_BASICS')) {
            if (/quarter/.test(item.prompt)) expect(item.emoji, item.prompt).toBeUndefined();
            const n = /^Comment s’écrit correctement (\d+)/.exec(item.prompt)?.[1];
            // « correctement » seulement quand les leurres sont des fautes d’orthographe.
            if (n) expect(['13', '15', '40'], item.prompt).toContain(n);
            expect(item.distractors, item.prompt).not.toContain('tree');
        }
        expectAnswer('EN_BASICS', 'Comment dit-on 42 en anglais ?', 'forty-two');
        expectAnswer('EN_BASICS', 'Comment dit-on « aujourd’hui » en anglais ?', 'today');
        expect(find('EN_BASICS', 'Comment dit-on « aujourd’hui » en anglais ?').band).toBe(2);
        expectAnswer('EN_PHRASE', 'Complète : I have a new bike. ___ colour is red.', 'Its');
    });
});
