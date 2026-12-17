import { lazy, rows, type Band, type Item } from '../bank.js';
import { conjugate } from './conj.js';
import { INVARIABLE_NOUNS, NOUNS, type Gender, type Noun } from './words.js';

/** ACCORD — pluriel des noms, féminin, accord sujet-verbe, adjectif, participe passé, tout. */

/** Pluriels « fautifs » qui existent pourtant dans un autre sens : jamais en distracteur. */
const REAL_ALTERNATIVES = new Set(['travails', 'œils']);

function pluralDistractors(noun: Noun): string[] {
    const s = noun.s;
    const c = [`${s}s`, `${s}x`, `${s}es`, s];
    if (s.endsWith('al')) c.push(`${s.slice(0, -2)}aux`, `${s.slice(0, -2)}als`, `${s.slice(0, -2)}aus`);
    if (s.endsWith('ail')) c.push(`${s.slice(0, -3)}aux`, `${s.slice(0, -3)}aus`);
    if (/(eau|au|eu)$/.test(s)) c.push(`${s}s`, `${s}xs`);
    if (s.endsWith('ou')) c.push(`${s}s`, `${s}x`);
    return [...new Set(c)].filter((d) => d !== noun.p && !REAL_ALTERNATIVES.has(d));
}

function pluralItems(): Item[] {
    const out: Item[] = [];
    for (const noun of NOUNS) {
        if (noun.p === noun.s || noun.s === 'œil') continue;
        const band: Band = noun.lvl;
        const det = noun.g === 'm' ? 'un' : 'une';
        const explanation = noun.rule ? `${noun.rule} Des ${noun.p}.` : `Au pluriel, on ajoute souvent un s : des ${noun.p}.`;
        // « une madame » ne se dit pas : on demande directement le pluriel.
        const prompt = noun.s === 'madame' ? 'Quel est le pluriel de « madame » ?' : `Complète : ${det} ${noun.s}, des ___`;
        out.push({
            band,
            family: 'pluriel',
            prompt,
            answer: noun.p,
            distractors: pluralDistractors(noun),
            explanation,
        });
    }
    out.push(
        ...rows(4, 'pluriel', [
            ['Complète : un œil, des ___', 'yeux', 'œilx|yeuxs|œux', 'Pluriel irrégulier : un œil, des yeux.'],
        ]),
    );
    // Noms invariables : on demande lequel ne change pas.
    const variable = NOUNS.filter((k) => k.lvl === 1 && k.p !== k.s).map((k) => k.s);
    INVARIABLE_NOUNS.forEach((inv, i) => {
        out.push({
            band: 3,
            family: 'invariable',
            prompt: 'Quel nom ne change pas au pluriel ?',
            answer: inv,
            distractors: [variable[i % variable.length], variable[(i + 7) % variable.length], variable[(i + 13) % variable.length], variable[(i + 19) % variable.length]].filter(
                (x): x is string => typeof x === 'string',
            ),
            explanation: `Les noms terminés par s, x ou z ne changent pas : un ${inv}, des ${inv}.`,
        });
    });
    return out;
}

/** Féminins : [masculin, féminin, distracteurs, tranche]. */
const FEMININES: readonly (readonly [string, string, string, Band])[] = [
    ['petit', 'petite', 'petitte|petites|petiteu', 1],
    ['grand', 'grande', 'grandd|grandes|grante', 1],
    ['joli', 'jolie', 'jolis|jolies|jollie', 1],
    ['ami', 'amie', 'amies|amis|amiee', 1],
    ['cousin', 'cousine', 'cousinne|cousines|cousins', 1],
    ['voisin', 'voisine', 'voisinne|voisines|voisins', 1],
    ['content', 'contente', 'contentte|contentes|contents', 1],
    ['fort', 'forte', 'fortte|fortes|forts', 1],
    ['noir', 'noire', 'noirre|noires|noirs', 1],
    ['vert', 'verte', 'vertte|vertes|verts', 1],
    ['gris', 'grise', 'grisse|grises|grie', 1],
    ['lion', 'lionne', 'lione|lionnes|lionnesse', 1],
    ['roi', 'reine', 'roie|roiesse|roine', 1],
    ['prince', 'princesse', 'princette|princesses|princeuse', 1],
    ['bon', 'bonne', 'bone|bonnes|bonnette', 2],
    ['gentil', 'gentille', 'gentile|gentilles|gentiye', 2],
    ['gros', 'grosse', 'grose|grosses|grosette', 2],
    ['heureux', 'heureuse', 'heureuxe|heureuses|heureusse', 2],
    ['sportif', 'sportive', 'sportife|sportives|sportiffe', 2],
    ['chanteur', 'chanteuse', 'chanteure|chantrice|chanteuses', 2],
    ['danseur', 'danseuse', 'danseure|dansrice|danseuses', 2],
    ['vendeur', 'vendeuse', 'vendeure|vendrice|vendeuses', 2],
    ['directeur', 'directrice', 'directeuse|directeure|directrices', 2],
    ['acteur', 'actrice', 'acteuse|acteure|actrices', 2],
    ['boulanger', 'boulangère', 'boulangeuse|boulangere|boulangères', 2],
    ['premier', 'première', 'premiere|premières|premieuse', 2],
    ['dernier', 'dernière', 'derniere|dernières|dernieuse', 2],
    ['musicien', 'musicienne', 'musiciene|musiciennes|musicieuse', 2],
    ['pharmacien', 'pharmacienne', 'pharmaciene|pharmaciennes|pharmacieuse', 2],
    ['loup', 'louve', 'loupe|louves|loupesse', 2],
    ['coq', 'poule', 'coqe|coqueuse|coqesse', 2],
    ['oncle', 'tante', 'oncla|onclesse|onclette', 2],
    ['beau', 'belle', 'beaue|belles|bele', 3],
    ['nouveau', 'nouvelle', 'nouveaue|nouvelles|nouvele', 3],
    ['vieux', 'vieille', 'vieuxe|vieilles|vieile', 3],
    ['blanc', 'blanche', 'blance|blanches|blanque', 3],
    ['doux', 'douce', 'douxe|douces|dousse', 3],
    ['long', 'longue', 'longe|longues|lonque', 3],
    ['fou', 'folle', 'foue|folles|fole', 3],
    ['cruel', 'cruelle', 'cruele|cruelles|cruelette', 3],
    ['ancien', 'ancienne', 'anciene|anciennes|ancieuse', 3],
    ['actif', 'active', 'actife|actives|actiffe', 3],
    ['cher', 'chère', 'chere|chères|cheure', 3],
    ['menteur', 'menteuse', 'menteure|mentrice|menteuses', 3],
    ['neveu', 'nièce', 'neveue|neveuse|nièces', 3],
    ['parrain', 'marraine', 'parraine|parrainne|marraines', 3],
    ['héros', 'héroïne', 'hérosse|héroïnes|hérose', 3],
    ['frais', 'fraîche', 'fraise|fraîches|fraisse', 4],
    ['sec', 'sèche', 'secque|sèches|sèque', 4],
    ['public', 'publique', 'publice|publiques|publik', 4],
    ['grec', 'grecque', 'grèque|grecques|grece', 4],
    ['roux', 'rousse', 'rouxe|rousses|rouse', 4],
    ['faux', 'fausse', 'fauxe|fausses|fause', 4],
    ['bas', 'basse', 'base|basses|bass', 4],
    ['épais', 'épaisse', 'épaise|épaisses|épaix', 4],
    ['muet', 'muette', 'muete|muettes|muète', 4],
    ['inquiet', 'inquiète', 'inquiette|inquiètes|inquiete', 4],
    ['complet', 'complète', 'complette|complètes|complete', 4],
    ['secret', 'secrète', 'secrette|secrètes|secrete', 4],
    ['net', 'nette', 'nète|nettes|nete', 4],
    ['mou', 'molle', 'moue|molles|mole', 4],
    ['malin', 'maligne', 'maline|malignes|malinne', 4],
    ['instituteur', 'institutrice', 'instituteuse|instituteure|institutrices', 4],
];

function feminineItems(): Item[] {
    return FEMININES.map(([m, f, d, band]) => ({
        band,
        family: 'feminin',
        prompt: `Quel est le féminin de « ${m} » ?`,
        answer: f,
        distractors: d.split('|').filter((x) => x !== m),
        explanation: `On dit « ${m} » au masculin et « ${f} » au féminin.`,
    }));
}

/** Sujet → personne (0-5), sorte (p personne, a animal), tranche minimale. */
const SUBJECTS: readonly (readonly [string, number, 'p' | 'a', Band])[] = [
    ['Le chat', 2, 'a', 1],
    ['Les enfants', 5, 'p', 1],
    ['Mon frère', 2, 'p', 1],
    ['Mes amies', 5, 'p', 1],
    ['La maîtresse', 2, 'p', 1],
    ['Les oiseaux', 5, 'a', 1],
    ['On', 2, 'p', 2],
    ['Awa et Koffi', 5, 'p', 2],
    ['Le chien des voisins', 2, 'a', 3],
    ['Les cousins de Moussa', 5, 'p', 3],
    ['Mon frère et moi', 3, 'p', 3],
    ['Toi et ta sœur', 4, 'p', 4],
    ['Ma cousine et moi', 3, 'p', 4],
    ['La maman des chatons', 2, 'a', 4],
    ['La sœur des jumeaux', 2, 'p', 4],
];

/** [verbe, complément, sortes de sujets possibles]. */
const PREDICATES: readonly (readonly [string, string, string])[] = [
    ['jouer', 'dans la cour.', 'pa'],
    ['chanter', 'très fort.', 'p'],
    ['regarder', 'les nuages.', 'pa'],
    ['manger', 'à midi.', 'pa'],
    ['dormir', 'sous l’arbre.', 'pa'],
    ['finir', 'le travail.', 'p'],
    ['avoir', 'faim.', 'pa'],
    ['partir', 'demain.', 'p'],
    ['danser', 'au mariage.', 'p'],
    ['courir', 'vite.', 'pa'],
    ['grandir', 'vite.', 'pa'],
];

/** Associations sujet + verbe absurdes (une maman chatte ne « grandit » plus) : écartées. */
const ODD_PAIRS = new Set(['La maman des chatons|grandir']);

/** « être contents » : seulement des sujets masculins ou mixtes au pluriel. */
const CONTENTS = new Set(['Les enfants', 'Awa et Koffi', 'Les cousins de Moussa', 'Mon frère et moi', 'Les oiseaux']);

function agreementItems(): Item[] {
    const out: Item[] = [];
    const preds: (readonly [string, string, string])[] = [...PREDICATES, ['être', 'contents.', 'pa']];
    for (const [subj, person, kind, band] of SUBJECTS) {
        for (const [inf, rest, kinds] of preds) {
            if (!kinds.includes(kind)) continue;
            if (inf === 'être' && !CONTENTS.has(subj)) continue;
            if (ODD_PAIRS.has(`${subj}|${inf}`)) continue;
            const answer = conjugate(inf, 'present', person);
            const forms = [0, 1, 2, 3, 4, 5].map((p) => conjugate(inf, 'present', p));
            const irregular = ['être', 'avoir', 'partir', 'courir', 'dormir'].includes(inf);
            out.push({
                band: irregular && band === 1 ? 2 : band,
                family: 'sujet-verbe',
                prompt: `Complète : ${subj} ___ ${rest}`,
                answer,
                distractors: [...new Set(forms)].filter((f) => f !== answer),
                explanation: `Le verbe s’accorde avec son sujet « ${subj} » : on écrit « ${answer} ».`,
            });
        }
    }
    return out;
}

interface Adj {
    forms: readonly [string, string, string, string]; // ms, fs, mp, fp
    kinds: readonly string[];
    /** Noms avec lesquels l’association n’a pas de sens (« un citron sucré », « une banane ronde »). */
    not?: readonly string[];
}

const ADJS: readonly Adj[] = [
    { forms: ['vert', 'verte', 'verts', 'vertes'], kinds: ['objet', 'fruit'] },
    { forms: ['noir', 'noire', 'noirs', 'noires'], kinds: ['objet', 'animal'] },
    { forms: ['bleu', 'bleue', 'bleus', 'bleues'], kinds: ['objet'] },
    { forms: ['blanc', 'blanche', 'blancs', 'blanches'], kinds: ['objet', 'animal'] },
    { forms: ['rond', 'ronde', 'ronds', 'rondes'], kinds: ['objet', 'fruit'], not: ['banane', 'chemise', 'robe', 'voiture', 'vélo', 'bateau'] },
    { forms: ['lourd', 'lourde', 'lourds', 'lourdes'], kinds: ['objet'] },
    { forms: ['cassé', 'cassée', 'cassés', 'cassées'], kinds: ['objet'], not: ['chemise', 'robe', 'chapeau', 'sac'] },
    { forms: ['mûr', 'mûre', 'mûrs', 'mûres'], kinds: ['fruit'] },
    { forms: ['sucré', 'sucrée', 'sucrés', 'sucrées'], kinds: ['fruit'], not: ['citron'] },
    { forms: ['content', 'contente', 'contents', 'contentes'], kinds: ['personne'] },
    { forms: ['fatigué', 'fatiguée', 'fatigués', 'fatiguées'], kinds: ['personne', 'animal'] },
    { forms: ['gentil', 'gentille', 'gentils', 'gentilles'], kinds: ['personne', 'animal'] },
];

const ADJ_NOUNS: readonly (readonly [string, Gender, string, string, Band])[] = [
    // [singulier, genre, pluriel, sorte, tranche]
    ['sac', 'm', 'sacs', 'objet', 2],
    ['ballon', 'm', 'ballons', 'objet', 2],
    ['vélo', 'm', 'vélos', 'objet', 2],
    ['stylo', 'm', 'stylos', 'objet', 2],
    ['chemise', 'f', 'chemises', 'objet', 2],
    ['robe', 'f', 'robes', 'objet', 2],
    ['voiture', 'f', 'voitures', 'objet', 2],
    ['boîte', 'f', 'boîtes', 'objet', 2],
    ['citron', 'm', 'citrons', 'fruit', 2],
    ['mangue', 'f', 'mangues', 'fruit', 2],
    ['banane', 'f', 'bananes', 'fruit', 2],
    ['pomme', 'f', 'pommes', 'fruit', 2],
    ['garçon', 'm', 'garçons', 'personne', 2],
    ['fille', 'f', 'filles', 'personne', 2],
    ['chat', 'm', 'chats', 'animal', 2],
    ['poule', 'f', 'poules', 'animal', 2],
    ['chapeau', 'm', 'chapeaux', 'objet', 3],
    ['bateau', 'm', 'bateaux', 'objet', 3],
    ['cheval', 'm', 'chevaux', 'animal', 3],
    ['ananas', 'm', 'ananas', 'fruit', 3],
    ['souris', 'f', 'souris', 'animal', 3],
    ['oiseau', 'm', 'oiseaux', 'animal', 3],
];

function adjectiveItems(): Item[] {
    const out: Item[] = [];
    for (const [s, g, p, kind, band] of ADJ_NOUNS) {
        for (const adj of ADJS) {
            if (!adj.kinds.includes(kind) || adj.not?.includes(s)) continue;
            for (const plural of [false, true]) {
                const idx = (plural ? 2 : 0) + (g === 'f' ? 1 : 0);
                const answer = adj.forms[idx] as string;
                const gn = plural ? `des ${p}` : `${g === 'm' ? 'un' : 'une'} ${s}`;
                const genre = g === 'm' ? 'masculin' : 'féminin';
                out.push({
                    band: plural ? (band === 2 ? 3 : 4) : band,
                    family: 'adjectif',
                    prompt: `Complète : ${gn} ___`,
                    answer,
                    distractors: adj.forms.filter((f) => f !== answer),
                    explanation: `« ${plural ? p : s} » est ${genre} ${plural ? 'pluriel' : 'singulier'} : l’adjectif aussi → ${gn} ${answer}.`,
                });
            }
        }
    }
    return out;
}

/** Participe passé avec être : [sujet, genre, pluriel, sorte (p personne, v véhicule)]. */
const ETRE_SUBJ: readonly (readonly [string, Gender, boolean, 'p' | 'v'])[] = [
    ['Les filles', 'f', true, 'p'],
    ['Les garçons', 'm', true, 'p'],
    ['Ma sœur', 'f', false, 'p'],
    ['Mon frère', 'm', false, 'p'],
    ['Mes cousines', 'f', true, 'p'],
    ['Mes cousins', 'm', true, 'p'],
    ['Les voitures', 'f', true, 'v'],
    ['Le bus', 'm', false, 'v'],
    ['La moto', 'f', false, 'v'],
    ['Les camions', 'm', true, 'v'],
];
const ETRE_PP: readonly (readonly [string, string, string])[] = [
    ['arrivé', 'hier.', 'pv'],
    ['parti', 'tôt.', 'pv'],
    ['tombé', 'dans la boue.', 'p'],
    ['resté', 'à la maison.', 'p'],
    ['venu', 'ce matin.', 'p'],
    ['sorti', 'du garage.', 'v'],
    ['entré', 'dans la classe.', 'p'],
];

function etreItems(): Item[] {
    const out: Item[] = [];
    for (const [subj, g, pl, kind] of ETRE_SUBJ) {
        for (const [pp, rest, kinds] of ETRE_PP) {
            if (!kinds.includes(kind)) continue;
            const forms = [pp, `${pp}e`, `${pp}s`, `${pp}es`];
            const answer = forms[(pl ? 2 : 0) + (g === 'f' ? 1 : 0)] as string;
            const aux = pl ? 'sont' : 'est';
            out.push({
                band: 3,
                family: 'participe',
                prompt: `Complète : ${subj} ${aux} ___ ${rest}`,
                answer,
                distractors: forms.filter((f) => f !== answer),
                explanation: `Avec être, le participe passé s’accorde avec le sujet : ${subj.toLowerCase()} ${aux} ${answer}.`,
            });
        }
    }
    return out;
}

const PP_AVOIR = rows(4, 'participe-avoir', [
    ['Complète : Les pommes que j’ai ___ étaient sucrées.', 'mangées', 'mangé|mangée|mangés', 'COD « que » (les pommes) placé avant avoir : on accorde → mangées.'],
    ['Complète : La chanson que nous avons ___ est belle.', 'chantée', 'chanté|chantés|chantées', 'COD « que » (la chanson) placé avant avoir : on accorde → chantée.'],
    ['Complète : Les dessins qu’il a ___ sont accrochés.', 'faits', 'fait|faite|faites', 'COD « que » (les dessins) placé avant avoir : on accorde → faits.'],
    ['Complète : Les lettres que tu as ___ sont arrivées.', 'écrites', 'écrit|écrite|écrits', 'COD « que » (les lettres) placé avant avoir : on accorde → écrites.'],
    ['Complète : Ces fleurs, je les ai ___ ce matin.', 'cueillies', 'cueilli|cueillie|cueillis', 'COD « les » (ces fleurs) placé avant avoir : on accorde → cueillies.'],
    ['Complète : Elles ont ___ une belle histoire.', 'écrit', 'écrite|écrits|écrites', 'Avec avoir, pas d’accord avec le sujet. Le COD est placé après : écrit.'],
    ['Complète : Nous avons ___ nos devoirs.', 'fini', 'finie|finis|finies', 'Avec avoir et le COD placé après, le participe ne s’accorde pas.'],
    ['Complète : Les devoirs que nous avons ___ étaient faciles.', 'finis', 'fini|finie|finies', 'COD « que » (les devoirs) placé avant avoir : on accorde → finis.'],
    ['Complète : Ils ont ___ le match.', 'gagné', 'gagnés|gagnée|gagnées', 'Avec avoir, pas d’accord avec le sujet : ils ont gagné.'],
    ['Complète : La porte que tu as ___ grince.', 'ouverte', 'ouvert|ouverts|ouvertes', 'COD « que » (la porte) placé avant avoir : on accorde → ouverte.'],
    ['Complète : Les livres que Léa a ___ sont passionnants.', 'lus', 'lu|lue|lues', 'COD « que » (les livres) placé avant avoir : on accorde → lus.'],
    ['Complète : Cette robe, elle l’a ___ au marché.', 'achetée', 'acheté|achetés|achetées', 'COD « l’ » (cette robe) placé avant avoir : on accorde → achetée.'],
    ['Complète : Mes clés ? Je les ai ___ !', 'perdues', 'perdu|perdue|perdus', 'COD « les » (mes clés) placé avant avoir : on accorde → perdues.'],
    ['Complète : Les gâteaux qu’elle a ___ sont délicieux.', 'préparés', 'préparé|préparée|préparées', 'COD « que » (les gâteaux) placé avant avoir : on accorde → préparés.'],
    ['Complète : Elles ont ___ la vaisselle.', 'lavé', 'lavée|lavés|lavées', 'Avec avoir et le COD placé après, le participe ne s’accorde pas.'],
    ['Complète : La lettre a été ___ par Awa.', 'écrite', 'écrit|écrits|écrites', 'À la voix passive, le participe s’accorde avec le sujet : la lettre a été écrite.'],
    ['Complète : Les enfants se sont bien ___ au parc.', 'amusés', 'amusé|amusée|amusées', 'Verbe pronominal : ici on accorde avec le sujet « les enfants » → amusés.'],
    ['Complète : Elle s’est ___ tôt ce matin.', 'levée', 'levé|levés|levées', 'Verbe pronominal : elle s’est levée (accord avec le sujet).'],
    ['Complète : Les chansons que vous avez ___ me plaisent.', 'choisies', 'choisi|choisie|choisis', 'COD « que » (les chansons) placé avant avoir : on accorde → choisies.'],
    ['Complète : Ma tante a ___ un gâteau.', 'préparé', 'préparée|préparés|préparées', 'Avec avoir, pas d’accord avec le sujet : ma tante a préparé.'],
]);

const TOUT = rows(3, 'tout', [
    ['Complète : ___ les enfants jouent dehors.', 'Tous', 'Tout|Toute|Toutes', '« Les enfants » est masculin pluriel → tous.'],
    ['Complète : ___ la classe chante.', 'Toute', 'Tout|Tous|Toutes', '« La classe » est féminin singulier → toute.'],
    ['Complète : ___ les filles dansent.', 'Toutes', 'Tout|Tous|Toute', '« Les filles » est féminin pluriel → toutes.'],
    ['Complète : ___ le monde est là.', 'Tout', 'Tous|Toute|Toutes', '« Le monde » est masculin singulier → tout.'],
    ['Complète : J’ai mangé ___ le gâteau.', 'tout', 'tous|toute|toutes', '« Le gâteau » est masculin singulier → tout.'],
    ['Complète : Il pleut ___ la journée.', 'toute', 'tout|tous|toutes', '« La journée » est féminin singulier → toute.'],
    ['Complète : Elle range ___ ses jouets.', 'tous', 'tout|toute|toutes', '« Ses jouets » est masculin pluriel → tous.'],
    ['Complète : Il connaît ___ les réponses.', 'toutes', 'tout|tous|toute', '« Les réponses » est féminin pluriel → toutes.'],
    ['Complète : Nous avons lu ___ le livre.', 'tout', 'tous|toute|toutes', '« Le livre » est masculin singulier → tout.'],
    ['Complète : ___ les voitures s’arrêtent au feu rouge.', 'Toutes', 'Tout|Tous|Toute', '« Les voitures » est féminin pluriel → toutes.'],
    ['Complète : Elle a bu ___ l’eau de la bouteille.', 'toute', 'tout|tous|toutes', '« L’eau » est féminin singulier → toute.'],
    ['Complète : ___ les oiseaux chantent le matin.', 'Tous', 'Tout|Toute|Toutes', '« Les oiseaux » est masculin pluriel → tous.'],
]);

const NOMBRES = rows(4, 'nombres', [
    ['Comment écrit-on 80 en lettres ?', 'quatre-vingts', 'quatre-vingt|quatre-vingtes|quatres-vingts', 'Vingt prend un s quand il est multiplié et termine le nombre : quatre-vingts.'],
    ['Comment écrit-on 83 en lettres ?', 'quatre-vingt-trois', 'quatre-vingts-trois|quatres-vingt-trois|quatre vingt trois', 'Vingt ne prend pas de s s’il est suivi d’un autre nombre : quatre-vingt-trois.'],
    ['Comment écrit-on 90 en lettres ?', 'quatre-vingt-dix', 'quatre-vingts-dix|quatres-vingt-dix|quatre vingt dix', 'Vingt est suivi de dix : pas de s → quatre-vingt-dix.'],
    ['Comment écrit-on 21 en lettres ?', 'vingt et un', 'vingts et un|vint et un|vingt et uns', 'Pas de s à vingt : vingt et un (ou vingt-et-un, avec les traits d’union de la réforme de 1990).'],
    ['Comment écrit-on 1 000 en lettres ?', 'mille', 'milles|mile|mill', 'Mille est invariable : il ne prend jamais de s.'],
    ['Comment écrit-on 3 000 en lettres ?', 'trois mille', 'trois milles|troi mille|trois-milles', 'Mille est invariable : trois mille (ou trois-mille avec la réforme de 1990).'],
]);

export const accordItems = lazy((): Item[] => [
    ...pluralItems(),
    ...feminineItems(),
    ...agreementItems(),
    ...adjectiveItems(),
    ...etreItems(),
    ...PP_AVOIR,
    ...TOUT,
    ...NOMBRES,
]);
