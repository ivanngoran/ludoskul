import { lazy, type Band, type Item } from '../bank.js';
import { definite, NOUNS } from './words.js';

/** GRAM — nature des mots (en contexte et isolés), genre, déterminant, puis fonctions (collège). */

type Nat = 'N' | 'V' | 'A' | 'D' | 'P' | 'ADV' | 'PREP' | 'C';

const LABEL: Record<Nat, string> = {
    N: 'nom',
    V: 'verbe',
    A: 'adjectif',
    D: 'déterminant',
    P: 'pronom',
    ADV: 'adverbe',
    PREP: 'préposition',
    C: 'conjonction',
};

const NAT_BAND: Record<Nat, Band> = { N: 1, V: 1, A: 2, D: 2, P: 3, ADV: 3, PREP: 3, C: 4 };

/** Étiquettes proposées selon la tranche (les plus simples d’abord). */
function labelsFor(band: Band): string[] {
    const base = ['nom', 'verbe', 'adjectif', 'déterminant'];
    if (band >= 2) base.push('pronom');
    if (band >= 3) base.push('adverbe', 'préposition');
    if (band >= 4) base.push('conjonction');
    return base;
}

/**
 * Phrases annotées : « mot|NAT » séparés par des espaces ; « mot|- » = jamais interrogé (mots ambigus : du, au, de…).
 * Un mot présent deux fois dans la phrase n’est jamais interrogé.
 */
const SENTENCES: readonly string[] = [
    'Le|D chat|N dort|V .|-',
    'Awa|N mange|V une|D mangue|N .|-',
    'Le|D petit|A chien|N court|V vite|ADV .|-',
    'Les|D enfants|N chantent|V .|-',
    'Mon|D frère|N lit|V un|D livre|N .|-',
    'La|D grande|A girafe|N mange|V des|D feuilles|N .|-',
    'Il|P nage|V dans|PREP la|D rivière|N .|-',
    'Nous|P jouons|V au|- ballon|N .|-',
    'Koffi|N dessine|V un|D joli|A bateau|N .|-',
    'Le|D soleil|N brille|V .|-',
    'Elle|P porte|V une|D robe|N bleue|A .|-',
    'Les|D oiseaux|N volent|V très|ADV vite|ADV .|-',
    'Ma|D sœur|N chante|V souvent|ADV .|-',
    'Le|D bébé|N dort|V et|C la|D maman|N lit|V .|-',
    'Il|P pleut|V mais|C nous|P sortons|V .|-',
    'Tu|P veux|V du|- jus|N ou|C de|- l’|D eau|N ?|-',
    'Ce|D gâteau|N est|V délicieux|A .|-',
    'Sous|PREP la|D table|N ,|- le|D chat|N dort|V .|-',
    'Nous|P partirons|V demain|ADV avec|PREP nos|D cousins|N .|-',
    'Les|D élèves|N écoutent|V la|D maîtresse|N .|-',
    'Mon|D vieux|A vélo|N est|V rouge|A .|-',
    'Je|P bois|V un|D verre|N de|- lait|N frais|A .|-',
    'Le|D maître|N parle|V doucement|ADV .|-',
    'Les|D fleurs|N poussent|V dans|PREP le|D jardin|N .|-',
    'Vous|P mangez|V trop|ADV vite|ADV .|-',
    'Elle|P range|V ses|D jouets|N dans|PREP une|D boîte|N .|-',
    'Le|D chat|N noir|A saute|V sur|PREP le|D mur|N .|-',
    'Ils|P regardent|V les|D étoiles|N ce|D soir|N .|-',
    'Quelques|D enfants|N jouent|V dehors|ADV .|-',
    'Chaque|D matin|N ,|- Awa|N court|V .|-',
    'La|D tortue|N avance|V lentement|ADV .|-',
    'Le|D petit|A singe|N grimpe|V vite|ADV .|-',
    'Il|P a|V un|D chien|N et|C deux|D chats|N .|-',
    'Le|D vent|N souffle|V fort|ADV cette|D nuit|N .|-',
    'Tu|P es|V courageux|A .|-',
    'Le|D lait|N est|V chaud|A .|-',
    'Nous|P avons|V une|D belle|A maison|N .|-',
    'Le|D lion|N dort|V car|C il|P est|V fatigué|- .|-',
    'Je|P cherche|V mon|D cahier|N sous|PREP le|D lit|N .|-',
    'Elle|P joue|V avec|PREP son|D chat|N .|-',
    'Les|D poissons|N nagent|V dans|PREP l’|D eau|N claire|A .|-',
    'Papa|N cuisine|V et|C maman|N lit|V .|-',
    'Le|D marché|N ouvre|V tôt|ADV .|-',
    'Tu|P chantes|V bien|ADV ,|- donc|C tu|P es|V heureux|A .|-',
];

interface Tok {
    w: string;
    nat: Nat | null;
}

function parse(s: string): Tok[] {
    return s.split(' ').map((t) => {
        const [w, n] = t.split('|') as [string, string];
        return { w, nat: n === '-' ? null : (n as Nat) };
    });
}

function render(toks: readonly Tok[]): string {
    let out = '';
    for (const t of toks) {
        if (out === '' || /[’]$/.test(out)) out += t.w;
        else if (/^[.,!?]$/.test(t.w)) out += t.w === '.' || t.w === ',' ? t.w : ` ${t.w}`;
        else out += ` ${t.w}`;
    }
    return out;
}

function sentenceItems(): Item[] {
    const out: Item[] = [];
    for (const s of SENTENCES) {
        const toks = parse(s);
        const text = render(toks);
        const counts = new Map<string, number>();
        for (const t of toks) counts.set(t.w.toLowerCase(), (counts.get(t.w.toLowerCase()) ?? 0) + 1);
        for (const t of toks) {
            if (!t.nat || (counts.get(t.w.toLowerCase()) ?? 0) > 1) continue;
            const band = NAT_BAND[t.nat];
            const answer = LABEL[t.nat];
            out.push({
                band,
                family: 'nature-phrase',
                prompt: `Dans « ${text} », quelle est la nature de « ${t.w} » ?`,
                answer,
                distractors: labelsFor(band).filter((l) => l !== answer),
                explanation: `Ici, « ${t.w} » est ${t.nat === 'PREP' || t.nat === 'C' ? 'une' : 'un'} ${answer}.`,
            });
        }
    }
    return out;
}

/** Mots isolés de nature non ambiguë (pas de nom qui soit aussi un verbe conjugué, etc.). */
const WORDS: Record<Nat, readonly string[]> = {
    N: ['chat', 'maison', 'école', 'cahier', 'soleil', 'arbre', 'voiture', 'oiseau', 'fenêtre', 'crayon', 'jardin', 'mangue', 'village', 'montagne', 'rivière', 'ballon', 'chaise', 'poisson', 'girafe', 'nuage', 'étoile'],
    V: ['chanter', 'courir', 'dormir', 'finir', 'prendre', 'sauter', 'lire', 'écrire', 'nager', 'grandir', 'jouer', 'regarder', 'choisir', 'partir', 'venir', 'dessiner', 'danser'],
    A: ['joli', 'mignon', 'délicieux', 'immense', 'fragile', 'léger', 'courageux', 'rapide', 'heureux'],
    ADV: ['vite', 'souvent', 'toujours', 'jamais', 'hier', 'ici', 'lentement', 'doucement', 'beaucoup', 'très', 'trop', 'bientôt', 'parfois', 'aujourd’hui'],
    D: ['mon', 'ces', 'une', 'quelques', 'chaque', 'notre', 'cette', 'ton', 'sa', 'leurs'],
    P: ['il', 'nous', 'elle', 'vous', 'ils', 'je', 'tu'],
    PREP: ['dans', 'sur', 'sous', 'avec', 'pour', 'sans', 'chez', 'vers', 'entre'],
    // Pas « or » : seul, ce mot est aussi un nom (le métal).
    C: ['mais', 'ou', 'et', 'donc', 'ni', 'car'],
};

/** Natures dont on prend les distracteurs (jamais une nature qui pourrait convenir). */
const DISTRACTOR_NATS: Record<Nat, readonly Nat[]> = {
    N: ['V', 'ADV'],
    V: ['N', 'A', 'ADV'],
    A: ['N', 'V', 'ADV'],
    ADV: ['N', 'V', 'A'],
    D: ['N', 'V', 'ADV'],
    P: ['N', 'V', 'A'],
    PREP: ['N', 'V', 'A'],
    C: ['N', 'V', 'A'],
};

const LIST_BAND: Record<Nat, Band> = { N: 1, V: 1, A: 2, ADV: 3, D: 2, P: 3, PREP: 3, C: 4 };

function listItems(): Item[] {
    const out: Item[] = [];
    for (const nat of Object.keys(WORDS) as Nat[]) {
        const pool = DISTRACTOR_NATS[nat].flatMap((k) => WORDS[k]);
        const label = LABEL[nat];
        const article = nat === 'A' || nat === 'ADV' ? 'un' : nat === 'PREP' || nat === 'C' ? 'une' : 'un';
        WORDS[nat].forEach((w, i) => {
            // Distracteurs variés mais fixes par item (le générateur en mélange 3).
            const d = pool.filter((_, j) => (j + i) % 3 === 0);
            out.push({
                band: LIST_BAND[nat],
                family: 'nature-liste',
                prompt: `Quel mot est ${article} ${label} ?`,
                answer: w,
                distractors: d.length >= 3 ? d : pool,
                explanation: `« ${w} » est ${article} ${label}.`,
            });
        });
    }
    return out;
}

function determinerItems(): Item[] {
    const out: Item[] = [];
    for (const noun of NOUNS) {
        if (noun.lvl !== 1) continue;
        const answer = definite(noun);
        const h = noun.s.startsWith('h');
        let explanation = answer === 'l’' ? `Devant une voyelle ou un h muet, le/la devient l’ : l’${noun.s}.` : `« ${noun.s} » est ${noun.g === 'm' ? 'masculin' : 'féminin'} : ${answer} ${noun.s}.`;
        if (noun.hAsp) explanation = `Le h de « ${noun.s} » est aspiré : on ne fait pas l’élision → ${answer} ${noun.s}.`;
        out.push({
            band: h ? 3 : 1,
            family: 'determinant',
            prompt: `Quel article convient : ___ ${noun.s} ?`,
            answer,
            distractors: ['le', 'la', 'l’', 'les'].filter((x) => x !== answer),
            explanation,
        });
    }
    return out;
}

function genderItems(): Item[] {
    const out: Item[] = [];
    // « livre » et « orange » existent aussi à l’autre genre (une livre, le orange) : exclus.
    const simple = NOUNS.filter((k) => k.lvl === 1 && !k.hAsp && k.s !== 'livre' && k.s !== 'orange');
    const masc = simple.filter((k) => k.g === 'm').map((k) => k.s);
    const fem = simple.filter((k) => k.g === 'f').map((k) => k.s);
    fem.forEach((f, i) => {
        out.push({
            band: 2,
            family: 'genre',
            prompt: 'Quel nom est féminin ?',
            answer: f,
            distractors: masc.filter((_, j) => (j + i) % 4 === 0),
            explanation: `On dit « une ${f} » : ce nom est féminin.`,
        });
    });
    masc.forEach((m, i) => {
        out.push({
            band: 2,
            family: 'genre',
            prompt: 'Quel nom est masculin ?',
            answer: m,
            distractors: fem.filter((_, j) => (j + i) % 4 === 0),
            explanation: `On dit « un ${m} » : ce nom est masculin.`,
        });
    });
    return out;
}

const FUNC = {
    S: 'sujet',
    COD: 'COD',
    COI: 'COI',
    CCL: 'complément circonstanciel de lieu',
    CCT: 'complément circonstanciel de temps',
    ATT: 'attribut du sujet',
    EPI: 'épithète',
    CDN: 'complément du nom',
} as const;
type Func = keyof typeof FUNC;

const FUNC_WHY: Record<Func, (g: string) => string> = {
    S: (g) => `« ${g} » fait l’action ou c’est de lui qu’on parle : c’est le sujet.`,
    COD: (g) => `« ${g} » répond à « quoi ? » ou « qui ? » juste après le verbe : c’est le COD.`,
    COI: (g) => `« ${g} » répond à « à qui ? » ou « à quoi ? » : c’est le COI.`,
    CCL: (g) => `« ${g} » dit où : on peut le déplacer ou le supprimer → CC de lieu.`,
    CCT: (g) => `« ${g} » dit quand : on peut le déplacer ou le supprimer → CC de temps.`,
    ATT: (g) => `« ${g} » est relié au sujet par un verbe d’état (être, sembler…) : attribut du sujet.`,
    EPI: (g) => `« ${g} » est un adjectif placé juste à côté du nom : il est épithète.`,
    CDN: (g) => `« ${g} » précise le nom qui est devant : c’est un complément du nom.`,
};

/** [phrase, [[groupe, fonction], …]] — chaque groupe n’apparaît qu’une fois dans la phrase. */
const FUNCTIONS: readonly (readonly [string, readonly (readonly [string, Func])[]])[] = [
    ['Le matin, Awa lit un livre dans le jardin.', [['Le matin', 'CCT'], ['Awa', 'S'], ['un livre', 'COD'], ['dans le jardin', 'CCL']]],
    ['Koffi parle à sa sœur.', [['Koffi', 'S'], ['à sa sœur', 'COI']]],
    ['Le ciel est bleu.', [['Le ciel', 'S'], ['bleu', 'ATT']]],
    ['Le petit chat dort.', [['petit', 'EPI']]],
    ['La maison de ma tante est grande.', [['de ma tante', 'CDN'], ['grande', 'ATT']]],
    ['Les élèves écoutent la maîtresse.', [['Les élèves', 'S'], ['la maîtresse', 'COD']]],
    ['Demain, nous visiterons le musée.', [['Demain', 'CCT'], ['nous', 'S'], ['le musée', 'COD']]],
    ['Mon frère joue au football.', [['Mon frère', 'S'], ['au football', 'COI']]],
    ['Le soir, les enfants regardent les étoiles.', [['Le soir', 'CCT'], ['les étoiles', 'COD']]],
    ['Awa semble fatiguée.', [['fatiguée', 'ATT']]],
    ['Le chien des voisins aboie.', [['des voisins', 'CDN'], ['Le chien des voisins', 'S']]],
    ['Je pense à mes vacances.', [['à mes vacances', 'COI']]],
    ['Moussa mange une mangue mûre.', [['mûre', 'EPI'], ['Moussa', 'S']]],
    ['Dans la cour, les élèves jouent.', [['Dans la cour', 'CCL']]],
    ['Pendant la nuit, le hibou chasse.', [['Pendant la nuit', 'CCT'], ['le hibou', 'S']]],
    ['Ma sœur devient médecin.', [['médecin', 'ATT']]],
    ['Le vélo rouge de Koffi est neuf.', [['rouge', 'EPI'], ['de Koffi', 'CDN'], ['neuf', 'ATT']]],
    ['Les oiseaux construisent un nid dans l’arbre.', [['un nid', 'COD'], ['dans l’arbre', 'CCL']]],
    ['Hier, Léa a écrit à sa grand-mère.', [['Hier', 'CCT'], ['à sa grand-mère', 'COI']]],
    ['Le gâteau au chocolat est délicieux.', [['au chocolat', 'CDN'], ['délicieux', 'ATT']]],
    ['Les enfants obéissent à leurs parents.', [['à leurs parents', 'COI']]],
    ['Ce matin, papa a préparé un bon repas.', [['Ce matin', 'CCT'], ['un bon repas', 'COD'], ['bon', 'EPI']]],
    ['Sur la plage, Ama ramasse des coquillages.', [['Sur la plage', 'CCL'], ['des coquillages', 'COD'], ['Ama', 'S']]],
    ['Le professeur de musique semble content.', [['de musique', 'CDN'], ['content', 'ATT']]],
    ['En été, les jours sont longs.', [['En été', 'CCT'], ['longs', 'ATT']]],
    ['Les grands arbres donnent de l’ombre.', [['grands', 'EPI']]],
    ['Mon oncle répare la voiture dans le garage.', [['la voiture', 'COD'], ['dans le garage', 'CCL'], ['Mon oncle', 'S']]],
    ['La tortue de Léo mange une salade fraîche.', [['de Léo', 'CDN'], ['fraîche', 'EPI'], ['une salade fraîche', 'COD']]],
    ['Chaque samedi, nous rendons visite à nos grands-parents.', [['Chaque samedi', 'CCT']]],
    ['Ce film paraît amusant.', [['amusant', 'ATT']]],
];

function functionItems(): Item[] {
    const all = Object.values(FUNC) as string[];
    const out: Item[] = [];
    for (const [sentence, groups] of FUNCTIONS) {
        for (const [g, f] of groups) {
            const answer = FUNC[f];
            out.push({
                band: 4,
                family: 'fonction',
                prompt: `Dans « ${sentence} », quelle est la fonction de « ${g} » ?`,
                answer,
                distractors: all.filter((x) => x !== answer),
                explanation: FUNC_WHY[f](g),
            });
        }
    }
    return out;
}

export const gramItems = lazy((): Item[] => [...sentenceItems(), ...listItems(), ...determinerItems(), ...genderItems(), ...functionItems()]);
