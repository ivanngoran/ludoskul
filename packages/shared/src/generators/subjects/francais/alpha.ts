import { lazy, rows, type Band, type Item } from '../bank.js';

/** ALPHA — alphabet, voyelles, sons, syllabes, lettres muettes, ordre alphabétique, orthographe d’usage. */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const CONSONANTS = LETTERS.filter((l) => !VOWELS.includes(l) && l !== 'Y');

function letterItems(): Item[] {
    const out: Item[] = [];
    LETTERS.forEach((l, i) => {
        const near = (k: number) => LETTERS[i + k];
        const after = near(1);
        if (after) {
            out.push({
                band: 1,
                family: 'alphabet',
                prompt: `Quelle lettre vient juste après ${l} ?`,
                answer: after,
                distractors: [-1, 2, 3, -2, 4, -3].map(near).filter((x): x is string => !!x && x !== after),
                explanation: `Dans l’alphabet : … ${l}, ${after} …`,
            });
        }
        const before = near(-1);
        if (before) {
            out.push({
                band: 1,
                family: 'alphabet',
                prompt: `Quelle lettre vient juste avant ${l} ?`,
                answer: before,
                distractors: [1, -2, 2, -3, 3, -4].map(near).filter((x): x is string => !!x && x !== before),
                explanation: `Dans l’alphabet : … ${before}, ${l} …`,
            });
        }
    });
    VOWELS.forEach((v, i) => {
        out.push({
            band: 1,
            family: 'voyelle',
            prompt: 'Quelle lettre est une voyelle ?',
            answer: v,
            distractors: CONSONANTS.filter((_, j) => (j + i) % 4 === 0),
            explanation: 'Les voyelles sont a, e, i, o, u et y. Les autres lettres sont des consonnes.',
        });
    });
    CONSONANTS.forEach((c) => {
        out.push({
            band: 1,
            family: 'voyelle',
            prompt: 'Quelle lettre est une consonne ?',
            answer: c,
            distractors: VOWELS,
            explanation: 'Les voyelles sont a, e, i, o, u et y. Les autres lettres sont des consonnes.',
        });
    });
    out.push(
        ...rows(1, 'alphabet', [
            ['Combien de lettres y a-t-il dans l’alphabet français ?', '26', '24|25|28', 'L’alphabet compte 26 lettres, de A à Z.'],
            ['Quelle est la première lettre de l’alphabet ?', 'A', 'B|Z|E', 'L’alphabet commence par A et finit par Z.'],
            ['Quelle est la dernière lettre de l’alphabet ?', 'Z', 'A|Y|W', 'L’alphabet commence par A et finit par Z.'],
            ['Combien y a-t-il de voyelles dans l’alphabet ?', '6', '5|4|7', 'Il y a 6 voyelles : a, e, i, o, u et y.'],
        ]),
    );
    return out;
}

/** Mots découpés en syllabes orales (sans e muet final ni diérèse discutable). */
const SYLLABLES: readonly string[] = [
    'chat', 'lit', 'nid', 'pain', 'loup', 'jus', 'bol', 'sac', 'riz',
    'pa-pa', 'ma-man', 'vé-lo', 'mo-to', 'cha-peau', 'ba-teau', 'la-pin', 'sa-lut', 'bal-lon', 'bon-bon', 'pan-da',
    'ki-wi', 'ta-pis', 'gâ-teau', 'ca-deau', 'oi-seau', 'sou-ris', 'fou-tou', 'gar-ba', 'zé-bu',
    'cho-co-lat', 'pa-pil-lon', 'kan-gou-rou', 'a-na-nas', 'a-ni-mal', 'do-mi-no', 'ci-né-ma', 'la-va-bo', 'py-ja-ma',
    'a-bri-cot', 'es-car-got', 'ma-te-las', 'ca-na-pé', 'pan-ta-lon', 'to-bog-gan', 'al-pha-bet', 'ca-ri-bou', 'chim-pan-zé',
    'al-lo-co', 'ou-ra-gan', 'é-lé-phant',
    'or-di-na-teur', 'é-lé-phan-teau', 'rhi-no-cé-ros', 'ma-ca-ro-ni', 'a-é-ro-port', 'ca-mé-lé-on', 'ac-cor-dé-on', 'har-mo-ni-ca',
    'ré-fri-gé-ra-teur', 'é-lec-tri-ci-té', 'u-ni-ver-si-té', 'vé-lo-ci-rap-tor',
];

function syllableItems(): Item[] {
    return SYLLABLES.map((cut) => {
        const word = cut.replace(/-/g, '');
        const n = cut.split('-').length;
        const d = [n - 1, n + 1, n + 2, n - 2].filter((x) => x >= 1).map(String);
        return {
            band: (n <= 3 ? 1 : 2) as Band,
            family: 'syllabes',
            prompt: `Combien de syllabes entend-on dans « ${word} » ?`,
            answer: String(n),
            distractors: d.length >= 3 ? d : [...d, String(n + 3)],
            explanation: n === 1 ? `« ${word} » se dit d’un seul coup : 1 syllabe.` : `${cut} : ${n} syllabes.`,
        };
    });
}

/** Sons : mots qui contiennent le son, et réserve de mots qui ne contiennent aucun de ces sons. */
const NO_SOUND = ['lune', 'sac', 'vélo', 'lit', 'moto', 'tasse', 'fil', 'nez', 'bol', 'pomme', 'tulipe', 'radis'];
const SOUNDS: readonly (readonly [string, Band, readonly string[]])[] = [
    ['ou', 1, ['loup', 'poule', 'hibou', 'mouton', 'bouche', 'genou', 'roue', 'soupe', 'chou', 'tour']],
    ['on', 1, ['ballon', 'pont', 'lion', 'maison', 'poisson', 'crayon', 'cochon', 'savon', 'bonbon', 'melon']],
    ['an', 1, ['maman', 'dent', 'enfant', 'éléphant', 'banc', 'tente', 'orange', 'gant', 'vent', 'lampe']],
    ['ch', 1, ['chat', 'cheval', 'chien', 'vache', 'niche', 'chaise', 'mouche', 'poche', 'cloche', 'chocolat']],
    ['oi', 1, ['roi', 'étoile', 'voiture', 'noix', 'bois', 'toit', 'oiseau', 'armoire', 'poire', 'doigt']],
    ['in', 2, ['lapin', 'pain', 'sapin', 'main', 'vin', 'train', 'dessin', 'timbre', 'jardin', 'poussin']],
    ['gn', 2, ['montagne', 'araignée', 'ligne', 'peigne', 'cygne', 'champignon', 'agneau', 'signe', 'vigne', 'poignet']],
    ['eu', 2, ['feu', 'bleu', 'jeu', 'cheveu', 'fleur', 'peur', 'neuf', 'heure', 'beurre', 'deux']],
    ['ill', 2, ['bille', 'feuille', 'abeille', 'soleil', 'grenouille', 'paille', 'oreille', 'famille', 'bouteille', 'médaille']],
];

function soundItems(): Item[] {
    const out: Item[] = [];
    for (const [sound, band, words] of SOUNDS) {
        words.forEach((w, i) => {
            out.push({
                band,
                family: 'sons',
                prompt: `Dans quel mot entend-on le son « ${sound} »${sound === 'ill' ? ' (comme dans « fille »)' : ''} ?`,
                answer: w,
                distractors: NO_SOUND.filter((_, j) => (j + i) % 3 === 0),
                explanation: `On entend bien le son « ${sound} » dans « ${w} ».`,
            });
        });
    }
    return out;
}

const SILENT_YES = ['chat', 'lit', 'loup', 'nez', 'riz', 'tapis', 'souris', 'bras', 'pied', 'dent', 'gant', 'bord', 'sirop', 'escargot', 'chocolat', 'lait'];
const SILENT_NO = ['sac', 'bol', 'fil', 'ours', 'bus', 'mur', 'coq', 'sel', 'lac', 'fer', 'bec', 'sud', 'ciel'];

function silentItems(): Item[] {
    return SILENT_YES.map((w, i) => ({
        band: 2 as Band,
        family: 'lettre-muette',
        prompt: 'Dans quel mot la dernière lettre ne se prononce pas ?',
        answer: w,
        distractors: SILENT_NO.filter((_, j) => (j + i) % 3 === 0),
        explanation: `Dans « ${w} », la dernière lettre est muette : on l’écrit mais on ne l’entend pas.`,
    }));
}

/** Mots pour l’ordre alphabétique (sans ambiguïté d’accent). */
const DICO = [
    'abeille', 'abricot', 'acrobate', 'aigle', 'ananas', 'arbre', 'avion', 'balle', 'banane', 'bateau', 'bijou', 'biscuit', 'bonbon', 'bouche',
    'cahier', 'camion', 'canard', 'carotte', 'castor', 'chat', 'cheval', 'chien', 'citron', 'cochon', 'crayon', 'dauphin', 'dragon', 'école',
    'éléphant', 'étoile', 'fleur', 'forêt', 'fourmi', 'fusée', 'gâteau', 'girafe', 'gorille', 'guitare', 'hibou', 'igloo', 'jardin', 'jouet',
    'kangourou', 'koala', 'lampe', 'lapin', 'lion', 'loup', 'lune', 'mangue', 'maison', 'manteau', 'marché', 'masque', 'matin', 'melon', 'mouton',
    'nuage', 'orange', 'ours', 'panda', 'papillon', 'parapluie', 'parc', 'pirate', 'poisson', 'pomme', 'pont', 'radis', 'renard', 'robot', 'sable',
    'salade', 'sapin', 'singe', 'soleil', 'souris', 'tambour', 'tapis', 'tigre', 'tomate', 'tortue', 'train', 'vache', 'valise', 'vélo', 'zèbre',
    'cartable', 'carnet', 'cartes', 'cascade', 'caméra', 'mardi', 'marmite', 'marteau', 'marin', 'paradis', 'parasol', 'parole', 'partie',
    'tablier', 'tableau', 'tabouret', 'table', 'chapeau', 'chaton', 'chameau', 'chaussure', 'chant',
];

function fold(w: string): string {
    return w.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function orderItems(): Item[] {
    const words = [...new Set(DICO)].sort((a, b) => (fold(a) < fold(b) ? -1 : 1));
    const out: Item[] = [];
    const bandFor = (k: number): Band => (k === 0 ? 1 : k === 1 ? 2 : k === 2 ? 3 : 4);
    for (let k = 0; k <= 3; k++) {
        // Groupes de mots partageant les k premières lettres, puis 4 mots à k-ième lettre toutes différentes.
        const groups = new Map<string, string[]>();
        for (const w of words) {
            const f = fold(w);
            if (f.length <= k) continue;
            const key = f.slice(0, k);
            groups.set(key, [...(groups.get(key) ?? []), w]);
        }
        const seen = new Set<string>();
        for (const group of groups.values()) {
            const byLetter = new Map<string, string[]>();
            for (const w of group) {
                const c = fold(w)[k] as string;
                byLetter.set(c, [...(byLetter.get(c) ?? []), w]);
            }
            const letters = [...byLetter.keys()].sort();
            if (letters.length < 4) continue;
            const cap = k === 0 ? 70 : 60;
            for (let s = 0; s + 3 < letters.length * 3 && out.filter((o) => o.band === bandFor(k)).length < cap; s++) {
                const pickLetters = [0, 1, 2, 3].map((j) => letters[(s + j * (1 + (s % 3))) % letters.length] as string);
                if (new Set(pickLetters).size < 4) continue;
                const four = pickLetters.map((c, j) => {
                    const list = byLetter.get(c) ?? [];
                    return list[(s + j) % list.length] as string;
                });
                const key = [...four].sort().join('|');
                if (seen.has(key)) continue;
                seen.add(key);
                const sorted = [...four].sort((a, b) => (fold(a) < fold(b) ? -1 : 1));
                const pos = ['première', 'deuxième', 'troisième', 'quatrième'][k] ?? '';
                const first = sorted[0] as string;
                const last = sorted[3] as string;
                out.push({
                    band: bandFor(k),
                    family: 'ordre',
                    prompt: 'Quel mot vient en premier dans l’ordre alphabétique ?',
                    answer: first,
                    distractors: sorted.slice(1),
                    explanation: k === 0 ? `On compare la première lettre : « ${first} » vient avant.` : `Mêmes premières lettres : on compare la ${pos} lettre. « ${first} » vient avant.`,
                    relative: true,
                });
                if (k >= 1 && k <= 2) {
                    out.push({
                        band: bandFor(k + 1),
                        family: 'ordre',
                        prompt: 'Quel mot vient en dernier dans l’ordre alphabétique ?',
                        answer: last,
                        distractors: sorted.slice(0, 3),
                        explanation: `Mêmes premières lettres : on compare la ${pos} lettre. « ${last} » vient après les autres.`,
                        relative: true,
                    });
                }
            }
        }
    }
    return out;
}

const SPELLING = rows(3, 'orthographe', [
    ['Quel mot est bien écrit ?', 'jambe', 'janbe|jembe|jammbe', 'Devant m, b, p, on écrit m au lieu de n : jambe.'],
    ['Quel mot est bien écrit ?', 'pompier', 'ponpier|pompié|pomppier', 'Devant m, b, p, on écrit m au lieu de n : pompier.'],
    ['Quel mot est bien écrit ?', 'lampe', 'lanpe|lempe|lamppe', 'Devant m, b, p, on écrit m au lieu de n : lampe.'],
    ['Quel mot est bien écrit ?', 'ampoule', 'anpoule|empoule|ampoulle', 'Devant m, b, p, on écrit m au lieu de n : ampoule.'],
    ['Quel mot est bien écrit ?', 'bonbon', 'bombon|bonnbon|bonbont', 'Bonbon est une exception : on écrit n devant b.'],
    ['Quel mot est bien écrit ?', 'garçon', 'garcon|garsson|garçont', 'La cédille donne au c le son [s] devant a, o, u : garçon.'],
    ['Quel mot est bien écrit ?', 'leçon', 'lecon|lesson|leçont', 'La cédille donne au c le son [s] devant a, o, u : leçon.'],
    ['Quel mot est bien écrit ?', 'maçon', 'macon|masson|maçont', 'La cédille donne au c le son [s] devant a, o, u : maçon.'],
    ['Quel mot est bien écrit ?', 'pigeon', 'pijon|pigon|pigeont', 'Le e après le g donne le son « je » devant o : pigeon.'],
    ['Quel mot est bien écrit ?', 'guitare', 'gitare|guitarre|ghitare', 'Devant i, on écrit gu pour faire le son [g] : guitare.'],
    ['Quel mot est bien écrit ?', 'poisson', 'poissont|poisçon|poasson', 'Entre deux voyelles, ss fait le son [s] : poisson.'],
    ['Quel mot est bien écrit ?', 'chemise', 'chemize|chémise|chemmise', 'Entre deux voyelles, un seul s fait le son [z] : chemise.'],
    ['Quel mot est bien écrit ?', 'orange', 'oranje|orrange|oranche', 'Le g devant e fait le son « je » : orange.'],
    ['Quel mot est bien écrit ?', 'girafe', 'jirafe|giraffe|girrafe', 'En français, girafe s’écrit avec un seul f et un seul r.'],
    ['Quel mot est bien écrit ?', 'bougie', 'boujie|bougi|bouggie', 'Le g devant i fait le son « je » : bougie.'],
    ['Quel mot est bien écrit ?', 'champion', 'chanpion|champyon|champpion', 'Devant m, b, p, on écrit m au lieu de n : champion.'],
    ['Quel mot est bien écrit ?', 'baguette', 'bagette|baguete|bagguette', 'Devant e, on écrit gu pour faire le son [g] : baguette.'],
    ['Quel mot est bien écrit ?', 'glaçon', 'glacon|glasson|glaçont', 'La cédille donne au c le son [s] devant o : glaçon.'],
    ['Quel mot est bien écrit ?', 'mangeoire', 'mangoire|manjoire|mangeoir', 'On garde le e après le g pour faire le son « je » devant o : mangeoire.'],
    ['Quel mot est bien écrit ?', 'trompette', 'tronpette|trompete|trompètte', 'Devant m, b, p, on écrit m au lieu de n : trompette.'],
]);

const ACCENTS = rows(4, 'orthographe', [
    ['Quel mot est bien écrit ?', 'château', 'chateau|châtau|chatêau', 'Château prend un accent circonflexe sur le a.'],
    ['Quel mot est bien écrit ?', 'fenêtre', 'fenetre|fenètre|fenétre', 'Fenêtre prend un accent circonflexe sur le e.'],
    ['Quel mot est bien écrit ?', 'hôpital', 'hopital|hôspital|hôpitale', 'Hôpital prend un accent circonflexe sur le o.'],
    ['Quel mot est bien écrit ?', 'fête', 'fete|fète|féte', 'Fête prend un accent circonflexe sur le e.'],
    ['Quel mot est bien écrit ?', 'pâte', 'pate|pâtte|pàte', 'La pâte à pain prend un accent circonflexe sur le a.'],
    ['Quel mot est bien écrit ?', 'élève', 'éleve|elève|élêve', 'Élève : accent aigu puis accent grave.'],
    ['Quel mot est bien écrit ?', 'frère', 'frére|frere|frêre', 'Frère prend un accent grave.'],
    ['Quel mot est bien écrit ?', 'théâtre', 'théatre|téâtre|théâttre', 'Théâtre : th, accent aigu et accent circonflexe.'],
    ['Quel mot est bien écrit ?', 'rhinocéros', 'rinocéros|rhinoceros|rhinocérosse', 'Rhinocéros s’écrit avec rh au début.'],
    ['Quel mot est bien écrit ?', 'pharmacie', 'farmacie|pharmassie|pharmacy', 'Pharmacie s’écrit avec ph, qui fait le son [f].'],
]);

const HOMONYMS_ALL: readonly (readonly [string, string, string, string])[] = [
    ['Complète : Le ___ de terre vit dans le sol.', 'ver', 'verre|vert|vers', 'Le ver de terre est un petit animal.'],
    ['Complète : Je bois dans un ___.', 'verre', 'ver|vert|vers', 'Le verre sert à boire.'],
    ['Complète : Le feu est passé au ___.', 'vert', 'verre|ver|vers', 'Vert est une couleur : au feu vert, on peut passer.'],
    ['Complète : Il marche ___ la maison.', 'vers', 'verre|vert|ver', '« Vers » indique la direction.'],
    ['Complète : La ___ est remplie de poissons.', 'mer', 'mère|maire|mers', 'La mer est une grande étendue d’eau salée.'],
    ['Complète : Ma ___ prépare le repas.', 'mère', 'mer|maire|mers', 'La mère est la maman.'],
    ['Complète : Le ___ dirige la commune.', 'maire', 'mer|mère|mers', 'Le maire est élu pour diriger la commune.'],
    ['Complète : La girafe a un long ___.', 'cou', 'coup|coût|coud', 'Le cou relie la tête au corps.'],
    ['Complète : Il donne un ___ de pied dans le ballon.', 'coup', 'cou|coût|coud', 'Un coup de pied, c’est frapper avec le pied.'],
    ['Complète : Mamie ___ un bouton sur ma veste.', 'coud', 'cou|coup|coût', '« Coud » vient du verbe coudre.'],
    ['Complète : Le boulanger fait du ___.', 'pain', 'pin|peint|peins', 'Le pain se fait avec de la farine.'],
    ['Complète : Le ___ est un arbre toujours vert.', 'pin', 'pain|peint|peins', 'Le pin est un conifère : il garde ses aiguilles.'],
    ['Complète : Il a ___ le mur en bleu.', 'peint', 'pain|pin|peins', '« Peint » vient du verbe peindre.'],
    ['Complète : Ajoute du ___ dans la soupe.', 'sel', 'selle|celle|sels', 'Le sel donne du goût.'],
    ['Complète : Le cavalier monte sur la ___.', 'selle', 'sel|celle|sels', 'La selle est le siège du cavalier sur le cheval.'],
    ['Complète : Le ___ de blé est doré.', 'champ', 'chant|champs|chants', 'Le champ est un terrain cultivé.'],
    ['Complète : J’entends le ___ des oiseaux.', 'chant', 'champ|champs|chants', 'Le chant vient du verbe chanter.'],
    ['Complète : Mamie me lit un ___ de fées.', 'conte', 'compte|comte|contes', 'Un conte est une histoire.'],
    ['Complète : Je ___ jusqu’à dix.', 'compte', 'conte|comte|contes', '« Compte » vient du verbe compter.'],
    ['Complète : Le bateau entre au ___.', 'port', 'porc|pore|ports', 'Le port accueille les bateaux.'],
    ['Complète : Le ___ vit à la ferme.', 'porc', 'port|pore|ports', 'Le porc est le cochon.'],
    ['Complète : C’est la ___ du film.', 'fin', 'faim|fins|faims', 'La fin, c’est le moment où ça se termine.'],
];
const HOMONYMS = [...rows(3, 'homonymes', HOMONYMS_ALL.slice(0, 13)), ...rows(4, 'homonymes', HOMONYMS_ALL.slice(13))];

const SPELLING_4 = rows(4, 'orthographe', [
    ['Quel mot est bien écrit ?', 'rythme', 'rhythme|ritme|rytme', 'Rythme s’écrit avec y et th.'],
    ['Quel mot est bien écrit ?', 'pyramide', 'piramide|pyrhamide|pyramyde', 'Pyramide s’écrit avec un y après le p.'],
    ['Quel mot est bien écrit ?', 'cygne', 'cigne|sygne|cyne', 'Le cygne (l’oiseau) s’écrit avec un y.'],
    ['Quel mot est bien écrit ?', 'gymnastique', 'gimnastique|gymnastic|gymnastike', 'Gymnastique s’écrit avec un y.'],
    ['Quel mot est bien écrit ?', 'photographie', 'fotographie|photografie|fotografie', 'Photographie s’écrit deux fois avec ph.'],
    ['Quel mot est bien écrit ?', 'téléphone', 'téléfone|telephone|téléphonne', 'Téléphone : ph fait le son [f].'],
    ['Quel mot est bien écrit ?', 'dauphin', 'dofin|dauffin|dophin', 'Dauphin s’écrit avec au et ph.'],
    ['Quel mot est bien écrit ?', 'orthographe', 'ortographe|orthografe|hortographe', 'Orthographe : th puis ph.'],
    ['Quel mot est bien écrit ?', 'accueil', 'acceuil|accueuil|acueil', 'Accueil : on écrit « ue » après le c pour garder le son [k].'],
    ['Quel mot est bien écrit ?', 'cueillir', 'ceuillir|cueuillir|queillir', 'Cueillir : on écrit « ue » après le c pour garder le son [k].'],
    ['Quel mot est bien écrit ?', 'aujourd’hui', 'aujourdhui|aujourd’hi|ojourd’hui', 'Aujourd’hui s’écrit avec une apostrophe.'],
    ['Quel mot est bien écrit ?', 'appartement', 'apartement|appartemant|apartemment', 'Appartement prend deux p et un seul t au milieu.'],
    ['Quel mot est bien écrit ?', 'immeuble', 'imeuble|immeuple|imeuuble', 'Immeuble prend deux m.'],
    ['Quel mot est bien écrit ?', 'addition', 'adition|additionn|addission', 'Addition prend deux d.'],
    ['Quel mot est bien écrit ?', 'beaucoup', 'beaucou|baucoup|beaucoups', 'Beaucoup se termine par un p muet.'],
    ['Quel mot est bien écrit ?', 'toujours', 'toujour|toujoure|toujourt', 'Toujours se termine par un s.'],
]);

export const alphaItems = lazy((): Item[] => [
    ...letterItems(),
    ...syllableItems(),
    ...soundItems(),
    ...silentItems(),
    ...orderItems(),
    ...SPELLING,
    ...ACCENTS,
    ...SPELLING_4,
    ...HOMONYMS,
]);
