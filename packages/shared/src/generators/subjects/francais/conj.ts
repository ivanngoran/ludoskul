import { lazy, type Band, type Item } from '../bank.js';

/**
 * CONJ — conjugaison générée par règles (1er et 2e groupes) et tables (verbes irréguliers).
 * Personnes : 0 je, 1 tu, 2 il/elle, 3 nous, 4 vous, 5 ils/elles.
 */
export type Tense = 'present' | 'futur' | 'imparfait' | 'passeCompose' | 'conditionnel' | 'passeSimple' | 'plusQueParfait';

export const TENSE_LABEL: Record<Tense, string> = {
    present: 'Présent',
    futur: 'Futur',
    imparfait: 'Imparfait',
    passeCompose: 'Passé composé',
    conditionnel: 'Conditionnel présent',
    passeSimple: 'Passé simple',
    plusQueParfait: 'Plus-que-parfait',
};

const TENSE_AT: Record<Tense, string> = {
    present: 'au présent',
    futur: 'au futur',
    imparfait: 'à l’imparfait',
    passeCompose: 'au passé composé',
    conditionnel: 'au conditionnel présent',
    passeSimple: 'au passé simple',
    plusQueParfait: 'au plus-que-parfait',
};

type Six = readonly [string, string, string, string, string, string];

interface Verb {
    inf: string;
    group: 1 | 2 | 3;
    aux: 'avoir' | 'etre';
    present: Six;
    /** Radical de l’imparfait (avant -ais, -ions…). Pour -ger/-cer, géré à part. */
    impStem: string;
    /** Radical du futur et du conditionnel (avant -ai, -ais…). */
    futStem: string;
    pp: string;
    /** Passé simple 3e personne : [il, ils]. */
    ps3: readonly [string, string];
    /** Verbe en -ger / -cer (modification orthographique devant a/o). */
    soft?: 'ger' | 'cer';
}

const PRES1 = ['e', 'es', 'e', 'ons', 'ez', 'ent'] as const;
const IMP = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'] as const;
const FUT = ['ai', 'as', 'a', 'ons', 'ez', 'ont'] as const;

function six(f: (p: number) => string): Six {
    return [f(0), f(1), f(2), f(3), f(4), f(5)];
}

/** Verbe régulier du 1er groupe (y compris -ger / -cer). */
function first(inf: string, aux: 'avoir' | 'etre' = 'avoir'): Verb {
    const stem = inf.slice(0, -2);
    const soft = inf.endsWith('ger') ? 'ger' : inf.endsWith('cer') ? 'cer' : undefined;
    /** Radical devant a/o : mange- / commenç-. */
    const hard = soft === 'ger' ? `${stem}e` : soft === 'cer' ? `${stem.slice(0, -1)}ç` : stem;
    const v: Verb = {
        inf,
        group: 1,
        aux,
        present: six((p) => (p === 3 ? `${hard}ons` : `${stem}${PRES1[p]}`)),
        impStem: stem,
        futStem: inf,
        pp: `${stem}é`,
        ps3: [`${hard}a`, `${stem}èrent`],
    };
    if (soft) v.soft = soft;
    return v;
}

/** Verbe régulier du 2e groupe (finir). */
function second(inf: string): Verb {
    const stem = inf.slice(0, -2);
    return {
        inf,
        group: 2,
        aux: 'avoir',
        present: [`${stem}is`, `${stem}is`, `${stem}it`, `${stem}issons`, `${stem}issez`, `${stem}issent`],
        impStem: `${stem}iss`,
        futStem: inf,
        pp: `${stem}i`,
        ps3: [`${stem}it`, `${stem}irent`],
    };
}

function third(
    inf: string,
    present: Six,
    impStem: string,
    futStem: string,
    pp: string,
    ps3: readonly [string, string],
    aux: 'avoir' | 'etre' = 'avoir',
): Verb {
    return { inf, group: 3, aux, present, impStem, futStem, pp, ps3 };
}

export const VERBS: Record<string, Verb> = {};
function add(v: Verb): Verb {
    VERBS[v.inf] = v;
    return v;
}

// Auxiliaires et aller (traités comme du « 3e groupe » pour la table).
const ETRE = add(third('être', ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], 'ét', 'ser', 'été', ['fut', 'furent']));
const AVOIR = add(third('avoir', ['ai', 'as', 'a', 'avons', 'avez', 'ont'], 'av', 'aur', 'eu', ['eut', 'eurent']));
add(third('aller', ['vais', 'vas', 'va', 'allons', 'allez', 'vont'], 'all', 'ir', 'allé', ['alla', 'allèrent'], 'etre'));
add(third('faire', ['fais', 'fais', 'fait', 'faisons', 'faites', 'font'], 'fais', 'fer', 'fait', ['fit', 'firent']));
add(third('dire', ['dis', 'dis', 'dit', 'disons', 'dites', 'disent'], 'dis', 'dir', 'dit', ['dit', 'dirent']));
add(third('venir', ['viens', 'viens', 'vient', 'venons', 'venez', 'viennent'], 'ven', 'viendr', 'venu', ['vint', 'vinrent'], 'etre'));
add(third('pouvoir', ['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent'], 'pouv', 'pourr', 'pu', ['put', 'purent']));
add(third('vouloir', ['veux', 'veux', 'veut', 'voulons', 'voulez', 'veulent'], 'voul', 'voudr', 'voulu', ['voulut', 'voulurent']));
add(third('prendre', ['prends', 'prends', 'prend', 'prenons', 'prenez', 'prennent'], 'pren', 'prendr', 'pris', ['prit', 'prirent']));
add(third('partir', ['pars', 'pars', 'part', 'partons', 'partez', 'partent'], 'part', 'partir', 'parti', ['partit', 'partirent'], 'etre'));
add(third('sortir', ['sors', 'sors', 'sort', 'sortons', 'sortez', 'sortent'], 'sort', 'sortir', 'sorti', ['sortit', 'sortirent'], 'etre'));
add(third('dormir', ['dors', 'dors', 'dort', 'dormons', 'dormez', 'dorment'], 'dorm', 'dormir', 'dormi', ['dormit', 'dormirent']));
add(third('voir', ['vois', 'vois', 'voit', 'voyons', 'voyez', 'voient'], 'voy', 'verr', 'vu', ['vit', 'virent']));
add(third('savoir', ['sais', 'sais', 'sait', 'savons', 'savez', 'savent'], 'sav', 'saur', 'su', ['sut', 'surent']));
add(third('mettre', ['mets', 'mets', 'met', 'mettons', 'mettez', 'mettent'], 'mett', 'mettr', 'mis', ['mit', 'mirent']));
add(third('lire', ['lis', 'lis', 'lit', 'lisons', 'lisez', 'lisent'], 'lis', 'lir', 'lu', ['lut', 'lurent']));
add(third('écrire', ['écris', 'écris', 'écrit', 'écrivons', 'écrivez', 'écrivent'], 'écriv', 'écrir', 'écrit', ['écrivit', 'écrivirent']));
add(third('boire', ['bois', 'bois', 'boit', 'buvons', 'buvez', 'boivent'], 'buv', 'boir', 'bu', ['but', 'burent']));
add(third('devoir', ['dois', 'dois', 'doit', 'devons', 'devez', 'doivent'], 'dev', 'devr', 'dû', ['dut', 'durent']));
add(third('courir', ['cours', 'cours', 'court', 'courons', 'courez', 'courent'], 'cour', 'courr', 'couru', ['courut', 'coururent']));
add(third('croire', ['crois', 'crois', 'croit', 'croyons', 'croyez', 'croient'], 'croy', 'croir', 'cru', ['crut', 'crurent']));

const FIRST_SIMPLE = [
    'parler', 'chanter', 'jouer', 'danser', 'regarder', 'aimer', 'habiter', 'écouter', 'marcher', 'porter',
    'dessiner', 'travailler', 'donner', 'trouver', 'laver', 'ramasser', 'préparer', 'fermer', 'chercher', 'sauter',
];
const FIRST_SOFT = ['manger', 'nager', 'ranger', 'partager', 'voyager', 'commencer', 'lancer', 'avancer', 'placer'];
const FIRST_ETRE = ['arriver', 'tomber', 'rester', 'entrer'];
const SECOND = ['finir', 'choisir', 'grandir', 'remplir', 'réussir', 'rougir', 'obéir', 'applaudir', 'réfléchir', 'bâtir', 'ralentir', 'nourrir'];

for (const inf of FIRST_SIMPLE) add(first(inf));
for (const inf of FIRST_SOFT) add(first(inf));
for (const inf of FIRST_ETRE) add(first(inf, 'etre'));
for (const inf of SECOND) add(second(inf));

function imparfait(v: Verb): Six {
    return six((p) => {
        const ending = IMP[p] as string;
        if (v.soft && ending.startsWith('a')) {
            const stem = v.impStem;
            return v.soft === 'ger' ? `${stem}e${ending}` : `${stem.slice(0, -1)}ç${ending}`;
        }
        return `${v.impStem}${ending}`;
    });
}

/** Participe passé accordé avec le sujet (auxiliaire être) : il, elle, ils, elles. */
function ppAgreed(v: Verb, pronoun: string): string {
    if (v.aux !== 'etre') return v.pp;
    if (pronoun === 'elle') return `${v.pp}e`;
    if (pronoun === 'ils') return `${v.pp}s`;
    if (pronoun === 'elles') return `${v.pp}es`;
    return v.pp;
}

const PRONOUNS: readonly (readonly string[])[] = [['je'], ['tu'], ['il', 'elle'], ['nous'], ['vous'], ['ils', 'elles']];

/** Forme conjuguée (sans pronom). `pronoun` sert à l’accord du participe avec être. */
export function conjugate(inf: string, tense: Tense, person: number, pronoun = PRONOUNS[person]?.[0] ?? 'il'): string {
    const v = VERBS[inf];
    if (!v) throw new Error(`Verbe inconnu : ${inf}`);
    switch (tense) {
        case 'present':
            return v.present[person] as string;
        case 'imparfait':
            return imparfait(v)[person] as string;
        case 'futur':
            return `${v.futStem}${FUT[person]}`;
        case 'conditionnel':
            return `${v.futStem}${IMP[person]}`;
        case 'passeSimple':
            if (person === 2) return v.ps3[0];
            if (person === 5) return v.ps3[1];
            throw new Error('Passé simple : 3e personne uniquement');
        case 'passeCompose': {
            const aux = v.aux === 'etre' ? ETRE : AVOIR;
            return `${aux.present[person]} ${ppAgreed(v, pronoun)}`;
        }
        case 'plusQueParfait': {
            const aux = v.aux === 'etre' ? ETRE : AVOIR;
            return `${imparfait(aux)[person]} ${ppAgreed(v, pronoun)}`;
        }
    }
}

function startsWithVowelSound(word: string): boolean {
    return /^[aeiouyéèêâîôûœh]/i.test(word);
}

/** « je » s’élide devant voyelle ou h muet (seul verbe en h de la liste : habiter). */
export function subject(pronoun: string, form: string): string {
    return pronoun === 'je' && startsWithVowelSound(form) ? 'j’' : `${pronoun} `;
}

/** Sujet affiché dans l’énoncé : « je/j’ » pour ne pas révéler si la réponse commence par une voyelle. */
function promptSubject(pronoun: string): string {
    return pronoun === 'je' ? 'je/j’ ' : `${pronoun} `;
}

const SIMPLE_TENSES: readonly Tense[] = ['present', 'futur', 'imparfait', 'conditionnel'];

function makeItem(band: Band, inf: string, tense: Tense, person: number, pronoun: string): Item | null {
    const v = VERBS[inf];
    if (!v) return null;
    // Avec être, le genre de je/tu/nous/vous est inconnu : on reste aux 3es personnes.
    if ((tense === 'passeCompose' || tense === 'plusQueParfait') && v.aux === 'etre' && ![2, 5].includes(person)) return null;
    if (tense === 'passeSimple' && ![2, 5].includes(person)) return null;
    const answer = conjugate(inf, tense, person, pronoun);
    const cand: string[] = [];
    const persons = tense === 'passeSimple' ? [2, 5] : [0, 1, 2, 3, 4, 5];
    for (const p of persons) {
        if (p === person) continue;
        const pr = PRONOUNS[p]?.[0] ?? 'il';
        cand.push(conjugate(inf, tense, p, tense === 'passeCompose' || tense === 'plusQueParfait' ? pronoun : pr));
    }
    // Même personne, autres temps simples (pièges classiques présent/imparfait/futur/conditionnel).
    for (const t of SIMPLE_TENSES) if (t !== tense) cand.push(conjugate(inf, t, person));
    if ((tense === 'passeCompose' || tense === 'plusQueParfait') && v.aux === 'etre') {
        // Participe mal accordé.
        cand.push(pronoun === 'il' ? `${answer}e` : answer.replace(/(es|e|s)$/, ''));
    }
    const distractors = [...new Set(cand)].filter((d) => d !== answer);
    const prompt = `${TENSE_LABEL[tense]} : ${promptSubject(pronoun)}___ (${inf})`;
    const full = `${subject(pronoun, answer)}${answer}`;
    let explanation = `« ${inf} » ${TENSE_AT[tense]} : ${full}.`;
    if ((tense === 'passeCompose' || tense === 'plusQueParfait') && v.aux === 'etre') {
        explanation = `Avec l’auxiliaire être, le participe s’accorde avec le sujet : ${pronoun} ${answer}.`;
    } else if (tense === 'present' && v.group === 2 && person >= 3) {
        explanation = `Verbe du 2e groupe : on ajoute -iss- au pluriel → ${full}.`;
    } else if (v.soft && answer.match(/(eo|ea|ça|ço)/)) {
        explanation = v.soft === 'ger' ? `On garde le e après le g pour garder le son « je » : ${full}.` : `La cédille garde le son [s] devant a et o : ${full}.`;
    }
    return { band, family: tense, prompt, answer, distractors, explanation };
}

function itemsFor(band: Band, verbs: readonly string[], tenses: readonly Tense[]): Item[] {
    const out: Item[] = [];
    for (const inf of verbs) {
        for (const tense of tenses) {
            for (let p = 0; p < 6; p++) {
                for (const pr of PRONOUNS[p] ?? []) {
                    const it = makeItem(band, inf, tense, p, pr);
                    if (it) out.push(it);
                }
            }
        }
    }
    return out;
}

const BASIC_IRREG = ['être', 'avoir', 'aller'];
const MID_IRREG = ['faire', 'dire', 'venir', 'pouvoir', 'vouloir', 'prendre', 'partir', 'sortir', 'dormir'];
const HARD_IRREG = ['voir', 'savoir', 'mettre', 'lire', 'écrire', 'boire', 'devoir', 'courir', 'croire'];
const ALL_REG = [...FIRST_SIMPLE, ...FIRST_SOFT, ...FIRST_ETRE, ...SECOND];

export const conjItems = lazy((): Item[] => [
    // Tranche 1 : présent de être/avoir/aller et du 1er groupe simple.
    ...itemsFor(1, [...BASIC_IRREG, ...FIRST_SIMPLE.slice(0, 12)], ['present']),
    // Tranche 2 : présent du 2e groupe, -ger/-cer, irréguliers fréquents ; futur des verbes simples.
    ...itemsFor(2, [...SECOND, ...FIRST_SOFT, ...FIRST_SIMPLE.slice(12), ...FIRST_ETRE, ...MID_IRREG], ['present']),
    ...itemsFor(2, [...BASIC_IRREG, ...FIRST_SIMPLE], ['futur']),
    // Tranche 3 : futur de tous, imparfait, passé composé.
    ...itemsFor(3, [...FIRST_SOFT, ...FIRST_ETRE, ...SECOND, ...MID_IRREG], ['futur']),
    ...itemsFor(3, [...BASIC_IRREG, ...ALL_REG, ...MID_IRREG], ['imparfait', 'passeCompose']),
    // Tranche 4 : verbes difficiles, conditionnel, passé simple, plus-que-parfait.
    ...itemsFor(4, HARD_IRREG, ['present', 'futur', 'imparfait', 'passeCompose']),
    ...itemsFor(4, [...BASIC_IRREG, ...ALL_REG, ...MID_IRREG, ...HARD_IRREG], ['conditionnel', 'passeSimple', 'plusQueParfait']),
]);
