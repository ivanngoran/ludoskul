import { lazy, rows, type Band, type Item } from '../bank.js';

/** EN_BASICS — nombres, couleurs, jours, mois, saisons, salutations, famille, ordinaux. */

const NUMBERS: Record<number, string> = {
    0: 'zero',
    1: 'one',
    2: 'two',
    3: 'three',
    4: 'four',
    5: 'five',
    6: 'six',
    7: 'seven',
    8: 'eight',
    9: 'nine',
    10: 'ten',
    11: 'eleven',
    12: 'twelve',
    13: 'thirteen',
    14: 'fourteen',
    15: 'fifteen',
    16: 'sixteen',
    17: 'seventeen',
    18: 'eighteen',
    19: 'nineteen',
    20: 'twenty',
    30: 'thirty',
    40: 'forty',
    50: 'fifty',
    60: 'sixty',
    70: 'seventy',
    80: 'eighty',
    90: 'ninety',
    100: 'one hundred',
};

function numberWord(n: number): string {
    const direct = NUMBERS[n];
    if (direct !== undefined) return direct;
    const tens = Math.floor(n / 10) * 10;
    return `${NUMBERS[tens] ?? ''}-${NUMBERS[n % 10] ?? ''}`;
}

/** Fautes fréquentes, gardées comme distracteurs. */
const MISSPELLED: Record<number, readonly string[]> = {
    40: ['fourty', 'forthy'],
    12: ['twelf', 'twelfe'],
    8: ['eigth', 'heigt'],
    13: ['threeteen', 'thirdteen'],
    15: ['fiveteen', 'fivteen'],
    20: ['twoty', 'twenteen'],
    50: ['fivety', 'fivty'],
    90: ['ninty', 'nignty'],
};

function numberItems(): Item[] {
    const out: Item[] = [];
    const plan: readonly (readonly [number, Band])[] = [
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [n, 1] as const),
        ...[0, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((n) => [n, 2] as const),
        ...[30, 40, 50, 60, 70, 80, 90, 100, 21, 35].map((n) => [n, 3] as const),
        ...[42, 57, 64, 73, 88, 99, 46, 91, 38, 15, 40, 13].map((n) => [n, 4] as const),
    ];
    for (const [n, band] of plan) {
        const word = numberWord(n);
        const near = [n + 1, n - 1, n + 2, n - 2, n + 10, n - 10].filter((x) => x >= 0 && x <= 100 && x !== n).slice(0, 4);
        const wrongWords = band === 4 && MISSPELLED[n] ? [...(MISSPELLED[n] ?? []), numberWord(near[0] ?? n + 1)] : near.map(numberWord);
        out.push({
            band,
            family: 'nombre',
            prompt: band === 4 && MISSPELLED[n] ? `Comment s’écrit correctement ${n} en anglais ?` : `Comment dit-on ${n} en anglais ?`,
            answer: word,
            distractors: wrongWords,
            explanation: band === 4 && MISSPELLED[n] ? `On écrit « ${word} ». Attention à l’orthographe !` : `${n} se dit « ${word} ».`,
        });
        if (band <= 3) {
            out.push({
                band,
                family: 'nombre',
                prompt: `Quel nombre veut dire « ${word} » ?`,
                answer: String(n),
                distractors: near.map(String),
                explanation: `« ${word} » veut dire ${n}.`,
            });
        }
    }
    return out;
}

/** Couleurs : [anglais, français, emoji?] */
const COLORS: readonly (readonly [string, string, string?])[] = [
    ['red', 'rouge', '🔴'],
    ['blue', 'bleu', '🔵'],
    ['green', 'vert', '🟢'],
    ['yellow', 'jaune', '🟡'],
    ['purple', 'violet', '🟣'],
    ['black', 'noir', '⚫'],
    ['white', 'blanc', '⚪'],
    ['brown', 'marron', '🟤'],
    ['pink', 'rose'],
    ['grey', 'gris'],
];

function colorItems(): Item[] {
    const out: Item[] = [];
    COLORS.forEach(([en, fr, emoji], i) => {
        const others = COLORS.filter(([e]) => e !== en);
        const pick = (k: number): (readonly [string, string, string?])[] => [...others.slice(k % others.length), ...others.slice(0, k % others.length)].slice(0, 4);
        if (emoji) {
            out.push({
                band: 1,
                family: 'couleur',
                prompt: 'Comment dit-on cette couleur en anglais ?',
                answer: en,
                distractors: pick(i).map(([e]) => e),
                emoji,
                explanation: `« ${en} » veut dire ${fr}.`,
            });
        }
        out.push({
            band: 1,
            family: 'couleur',
            prompt: `Que veut dire la couleur « ${en} » ?`,
            answer: fr,
            distractors: pick(i + 1).map(([, f]) => f),
            explanation: `« ${en} » veut dire ${fr}.`,
        });
        out.push({
            band: 2,
            family: 'couleur',
            prompt: `Comment dit-on « ${fr} » en anglais ?`,
            answer: en,
            distractors: pick(i + 2).map(([e]) => e),
            explanation: `${fr.charAt(0).toUpperCase()}${fr.slice(1)} se dit « ${en} ».`,
        });
    });
    return out;
}

const DAYS = [
    ['Monday', 'lundi'],
    ['Tuesday', 'mardi'],
    ['Wednesday', 'mercredi'],
    ['Thursday', 'jeudi'],
    ['Friday', 'vendredi'],
    ['Saturday', 'samedi'],
    ['Sunday', 'dimanche'],
] as const;

const MONTHS = [
    ['January', 'janvier'],
    ['February', 'février'],
    ['March', 'mars'],
    ['April', 'avril'],
    ['May', 'mai'],
    ['June', 'juin'],
    ['July', 'juillet'],
    ['August', 'août'],
    ['September', 'septembre'],
    ['October', 'octobre'],
    ['November', 'novembre'],
    ['December', 'décembre'],
] as const;

function cycleItems(list: readonly (readonly [string, string])[], band: Band, family: string, what: string): Item[] {
    const out: Item[] = [];
    list.forEach(([en, fr], i) => {
        const n = list.length;
        const at = (k: number): string => list[(i + k + n) % n]?.[0] ?? '';
        const next = at(1);
        out.push({
            band,
            family,
            prompt: `Comment dit-on « ${fr} » en anglais ?`,
            answer: en,
            distractors: [at(1), at(-1), at(2)],
            explanation: `${fr.charAt(0).toUpperCase()}${fr.slice(1)} se dit « ${en} ». En anglais, les ${what} prennent une majuscule.`,
        });
        out.push({
            band: band === 4 ? 4 : ((band + 1) as Band),
            family,
            prompt: `Quel ${what === 'jours' ? 'jour' : 'mois'} vient juste après ${en} ?`,
            answer: next,
            distractors: [at(2), at(-1), at(3)],
            explanation: `Après ${en} vient ${next}.`,
        });
        out.push({
            band: band === 4 ? 4 : ((band + 1) as Band),
            family,
            prompt: `Que veut dire « ${en} » ?`,
            answer: fr,
            distractors: [list[(i + 1) % n]?.[1] ?? '', list[(i + n - 1) % n]?.[1] ?? '', list[(i + 3) % n]?.[1] ?? ''],
            explanation: `« ${en} » veut dire ${fr}.`,
        });
    });
    return out;
}

/** Orthographe des jours : la majuscule et les lettres muettes. */
function daySpelling(): Item[] {
    const wrong: Record<string, readonly string[]> = {
        Monday: ['Mondey', 'Munday', 'Mundey'],
        Tuesday: ['Teusday', 'Tusday', 'Tuseday'],
        Wednesday: ['Wensday', 'Wendsday', 'Wednsday'],
        Thursday: ['Thirsday', 'Tursday', 'Thursdey'],
        Friday: ['Fryday', 'Fridey', 'Frieday'],
        Saturday: ['Saterday', 'Satturday', 'Saturdey'],
        Sunday: ['Sonday', 'Sundey', 'Sunnday'],
    };
    return DAYS.map(([en, fr]) => ({
        band: 4 as Band,
        family: 'orthographe',
        prompt: `Comment s’écrit correctement « ${fr} » en anglais ?`,
        answer: en,
        distractors: wrong[en] ?? [],
        explanation: `On écrit « ${en} », avec une majuscule.`,
    }));
}

const GREET_1 = rows(1, 'salutation', [
    ['Comment dit-on « bonjour » en anglais ?', 'hello', 'goodbye|thank you|sorry', 'On dit aussi « hi », plus familier.', '👋'],
    ['Comment dit-on « au revoir » en anglais ?', 'goodbye', 'hello|please|yes', 'On dit aussi « bye ».', '👋'],
    ['Comment dit-on « merci » en anglais ?', 'thank you', 'please|sorry|hello', 'On peut répondre « you’re welcome ».'],
    ['Comment dit-on « s’il te plaît » en anglais ?', 'please', 'thank you|sorry|goodbye', '« Please » rend une demande polie.'],
    ['Comment dit-on « pardon » ou « désolé » en anglais ?', 'sorry', 'please|hello|thank you', '« Sorry » sert à s’excuser.'],
    ['Comment dit-on « oui » en anglais ?', 'yes', 'no|hello|please', 'Yes = oui, no = non.'],
    ['Comment dit-on « non » en anglais ?', 'no', 'yes|hello|sorry', 'Yes = oui, no = non.'],
    ['Comment dit-on « bonne nuit » en anglais ?', 'good night', 'good morning|good afternoon|hello', 'On le dit avant d’aller se coucher.', '🌙'],
    ['Comment dit-on « bonjour » le matin, en anglais ?', 'good morning', 'good night|good evening|goodbye', 'Morning = matin.', '🌅'],
    ['Que veut dire « hello » ?', 'bonjour', 'au revoir|merci|pardon', '« Hello » sert à saluer.', '👋'],
    ['Que veut dire « goodbye » ?', 'au revoir', 'bonjour|merci|bonne nuit', '« Bye » est la forme courte.', '👋'],
    ['Que veut dire « thank you » ?', 'merci', 's’il te plaît|pardon|bonjour', '« Thanks » est plus familier.'],
]);

const FAMILY = rows(2, 'famille', [
    ['Comment dit-on « la mère » en anglais ?', 'mother', 'father|sister|brother', 'On dit aussi « mum » au Royaume-Uni.'],
    ['Comment dit-on « le père » en anglais ?', 'father', 'mother|brother|uncle', 'On dit aussi « dad ».'],
    ['Comment dit-on « la sœur » en anglais ?', 'sister', 'brother|mother|aunt', 'Brother = frère, sister = sœur.'],
    ['Comment dit-on « le frère » en anglais ?', 'brother', 'sister|father|uncle', 'Brother = frère, sister = sœur.'],
    ['Comment dit-on « la grand-mère » en anglais ?', 'grandmother', 'grandfather|mother|aunt', 'On dit aussi « grandma ».'],
    ['Comment dit-on « le grand-père » en anglais ?', 'grandfather', 'grandmother|father|uncle', 'On dit aussi « grandpa ».'],
    ['Comment dit-on « la tante » en anglais ?', 'aunt', 'uncle|sister|mother', 'Aunt = tante, uncle = oncle.'],
    ['Comment dit-on « l’oncle » en anglais ?', 'uncle', 'aunt|brother|father', 'Aunt = tante, uncle = oncle.'],
    ['Que veut dire « daughter » ?', 'la fille (l’enfant)', 'le fils|la sœur|la mère', 'Son = fils, daughter = fille.'],
    ['Que veut dire « son » ?', 'le fils', 'la fille (l’enfant)|le frère|le père', 'Son = fils, daughter = fille.'],
    ['Que veut dire « baby » ?', 'le bébé', 'le grand-père|la tante|le voisin', 'Baby = bébé.', '👶'],
    ['Que veut dire « family » ?', 'la famille', 'la maison|l’école|la ferme', 'My family = ma famille.'],
]);

const SEASONS = rows(2, 'saison', [
    ['Comment dit-on « le printemps » en anglais ?', 'spring', 'summer|autumn|winter', 'Spring, summer, autumn, winter.', '🌸'],
    ['Comment dit-on « l’été » en anglais ?', 'summer', 'spring|autumn|winter', 'Spring, summer, autumn, winter.', '☀️'],
    ['Comment dit-on « l’automne » en anglais ?', 'autumn', 'spring|summer|winter', 'Les Américains disent aussi « fall ».', '🍂'],
    ['Comment dit-on « l’hiver » en anglais ?', 'winter', 'spring|summer|autumn', 'Spring, summer, autumn, winter.', '❄️'],
]);

const ORDINALS = rows(3, 'ordinal', [
    ['Comment dit-on « premier » en anglais ?', 'first', 'second|third|one', 'First s’abrège en 1st.', '🥇'],
    ['Comment dit-on « deuxième » en anglais ?', 'second', 'first|third|two', 'Second s’abrège en 2nd.', '🥈'],
    ['Comment dit-on « troisième » en anglais ?', 'third', 'three|second|fourth', 'Third s’abrège en 3rd.', '🥉'],
    ['Comment dit-on « quatrième » en anglais ?', 'fourth', 'four|third|fifth', 'Fourth s’abrège en 4th.'],
    ['Comment dit-on « cinquième » en anglais ?', 'fifth', 'five|fiveth|fourth', 'Attention : fifth, et non « fiveth ».'],
    ['Comment dit-on « dixième » en anglais ?', 'tenth', 'ten|tens|tenst', 'Tenth s’abrège en 10th.'],
    ['Comment abrège-t-on « first » ?', '1st', '1nd|1rd|1th', '1st, 2nd, 3rd, puis 4th, 5th…'],
    ['Comment abrège-t-on « second » ?', '2nd', '2st|2rd|2th', '1st, 2nd, 3rd, puis 4th, 5th…'],
    ['Comment abrège-t-on « third » ?', '3rd', '3st|3nd|3th', '1st, 2nd, 3rd, puis 4th, 5th…'],
    ['Comment abrège-t-on « fourth » ?', '4th', '4st|4nd|4rd', 'À partir de 4, on ajoute « th ».'],
]);

const TIME_4 = rows(4, 'heure', [
    ['Que veut dire « half past seven » ?', '7 h 30', '7 h 15|6 h 30|7 h 45', 'Half past = et demie.', '🕢'],
    ['Que veut dire « quarter past three » ?', '3 h 15', '3 h 45|2 h 15|3 h 30', 'Quarter past = et quart.'],
    ['Que veut dire « quarter to five » ?', '4 h 45', '5 h 15|5 h 45|4 h 15', 'Quarter to = moins le quart : 5 h moins le quart.'],
    ['Que veut dire « ten o’clock » ?', '10 h pile', '10 h 30|2 h 10|10 h 10', 'O’clock = heure pile.', '🕙'],
]);

const TIME_WORDS = rows(2, 'temps', [
    ['Comment dit-on « une semaine » en anglais ?', 'a week', 'a month|a year|a day', 'A day, a week, a month, a year.'],
    ['Comment dit-on « un mois » en anglais ?', 'a month', 'a week|a year|a moon', 'A day, a week, a month, a year.'],
    ['Comment dit-on « aujourd’hui » en anglais ?', 'today', 'tomorrow|yesterday|tonight', 'Yesterday, today, tomorrow : hier, aujourd’hui, demain.'],
    ['Comment dit-on « demain » en anglais ?', 'tomorrow', 'today|yesterday|morning', 'Yesterday, today, tomorrow : hier, aujourd’hui, demain.'],
    ['Comment dit-on « hier » en anglais ?', 'yesterday', 'today|tomorrow|evening', 'Yesterday, today, tomorrow : hier, aujourd’hui, demain.'],
]);

export const enBasicsItems = lazy((): Item[] => [
    ...numberItems(),
    ...colorItems(),
    ...cycleItems(DAYS, 2, 'jour', 'jours'),
    ...cycleItems(MONTHS, 3, 'mois', 'mois'),
    ...daySpelling(),
    ...GREET_1,
    ...FAMILY,
    ...SEASONS,
    ...ORDINALS,
    ...TIME_4,
    ...TIME_WORDS,
]);
