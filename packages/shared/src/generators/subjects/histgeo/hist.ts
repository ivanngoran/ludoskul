import { lazy, rows, type Band, type Item } from '../bank.js';

/** HIST — repères du temps, périodes, grandes figures (dont africaines), inventions, siècles. */

/** [événement, année (négative avant notre ère), libellé de l’année] */
const EVENTS: readonly (readonly [string, number, string])[] = [
    ['la construction de la grande pyramide de Khéops', -2560, 'vers 2560 av. J.-C.'],
    ['la défaite de Vercingétorix à Alésia', -52, 'en 52 av. J.-C.'],
    ['la fin de l’Empire romain d’Occident', 476, 'en 476'],
    ['le couronnement de Charlemagne', 800, 'en 800'],
    ['la victoire de Soundiata Keïta à Kirina', 1235, 'vers 1235'],
    ['le grand voyage de Mansa Moussa jusqu’au Caire', 1324, 'en 1324'],
    ['l’invention de l’imprimerie par Gutenberg', 1450, 'vers 1450'],
    ['l’arrivée de Christophe Colomb en Amérique', 1492, 'en 1492'],
    ['la prise de la Bastille', 1789, 'en 1789'],
    ['l’indépendance d’Haïti', 1804, 'en 1804'],
    ['l’abolition définitive de l’esclavage en France', 1848, 'en 1848'],
    ['le premier vaccin contre la rage', 1885, 'en 1885'],
    ['la première projection du cinéma des frères Lumière', 1895, 'en 1895'],
    ['la capture de Samory Touré', 1898, 'en 1898'],
    ['le premier vol en avion à moteur des frères Wright', 1903, 'en 1903'],
    ['la fin de la Seconde Guerre mondiale', 1945, 'en 1945'],
    ['l’indépendance du Ghana', 1957, 'en 1957'],
    ['l’indépendance de la Côte d’Ivoire', 1960, 'en 1960'],
    ['le premier vol d’un humain dans l’espace', 1961, 'en 1961'],
    ['la création de l’Organisation de l’unité africaine', 1963, 'en 1963'],
    ['les premiers pas sur la Lune', 1969, 'en 1969'],
    ['la chute du mur de Berlin', 1989, 'en 1989'],
    ['l’élection de Nelson Mandela à la présidence', 1994, 'en 1994'],
    ['le prix Nobel de la paix de Wangari Maathai', 2004, 'en 2004'],
];

const ROMAN: readonly (readonly [number, string])[] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
];

function roman(n: number): string {
    let out = '';
    let rest = n;
    for (const [v, s] of ROMAN) {
        while (rest >= v) {
            out += s;
            rest -= v;
        }
    }
    return out;
}

const centuryOf = (year: number): number => Math.floor((year - 1) / 100) + 1;
const centuryLabel = (c: number): string => `au ${roman(c)}${c === 1 ? 'er' : 'e'} siècle`;

function centuryItems(): Item[] {
    return EVENTS.filter(([, y]) => y >= 1).map(([what, year, label]) => {
        const c = centuryOf(year);
        const others = c >= 21 ? [c - 1, c - 2, c - 3] : [c - 1, c + 1, c > 2 ? c - 2 : c + 2];
        return {
            band: year >= 1700 ? 3 : 4,
            family: 'siecle',
            prompt: `${label.charAt(0).toUpperCase()}${label.slice(1)}, ${what}. C’était à quel siècle ?`,
            answer: centuryLabel(c),
            distractors: others.map(centuryLabel),
            explanation: `Les années ${(c - 1) * 100 + 1} à ${c * 100} forment le ${roman(c)}${c === 1 ? 'er' : 'e'} siècle.`,
        };
    });
}

/** « Le plus ancien » : chaque événement contre trois événements nettement plus récents. */
function oldestItems(): Item[] {
    const out: Item[] = [];
    EVENTS.forEach(([what, year, label], i) => {
        const later = EVENTS.slice(i + 1).filter(([, y]) => y - year >= 30);
        if (later.length < 3) return;
        const step = Math.max(1, Math.floor(later.length / 3));
        const picked = [later[0], later[step], later[Math.min(later.length - 1, step * 2)]].filter((x) => x !== undefined);
        const distractors = [...new Set(picked.map(([w]) => w))];
        if (distractors.length < 3) return;
        const when = label.startsWith('vers ') ? `d’environ ${label.slice(5)}` : `de ${label.replace(/^en /, '')}`;
        out.push({
            band: 4,
            family: 'chronologie',
            prompt: 'Lequel de ces événements est le plus ancien ?',
            answer: what,
            distractors,
            explanation: `${what.charAt(0).toUpperCase()}${what.slice(1)} date ${when}${when.endsWith('.') ? '' : '.'}`,
            relative: true,
        });
    });
    return out;
}

/** Suites rangées du plus ancien au plus récent, pour les petits. */
const SEQUENCES: readonly (readonly [string, readonly string[], string])[] = [
    [
        'Qu’est-ce qui a existé en premier ?',
        ['les dinosaures', 'les premiers humains', 'les pyramides d’Égypte', 'les châteaux forts', 'les premières voitures', 'les premiers pas sur la Lune'],
        'Dans l’ordre : dinosaures, premiers humains, pyramides, châteaux forts, voitures, Lune.',
    ],
    [
        'Quel moyen de transport est apparu en premier ?',
        ['la charrette', 'le train à vapeur', 'la voiture', 'l’avion', 'la fusée'],
        'Dans l’ordre : charrette, train à vapeur, voiture, avion, fusée.',
    ],
    [
        'Quelle invention est la plus ancienne ?',
        ['la roue', 'l’imprimerie', 'le téléphone', 'la télévision', 'l’ordinateur', 'le smartphone'],
        'Dans l’ordre : roue, imprimerie, téléphone, télévision, ordinateur, smartphone.',
    ],
];

function sequenceItems(): Item[] {
    const out: Item[] = [];
    for (const [prompt, seq, why] of SEQUENCES) {
        for (let i = 0; i + 3 < seq.length; i++) {
            out.push({
                band: 1,
                family: 'ordre',
                prompt,
                answer: seq[i] ?? '',
                distractors: seq.slice(i + 1),
                explanation: why,
                relative: true,
            });
        }
    }
    return out;
}

/** Objets qui n’existaient pas il y a 200 ans. */
function newObjectItems(): Item[] {
    const modern = ['le téléphone portable', 'la télévision', 'l’avion'];
    const old = ['la bougie', 'le livre', 'la charrette', 'la plume d’oie'];
    return modern.map((answer, i) => ({
        band: 1 as Band,
        family: 'objets',
        prompt: 'Lequel de ces objets n’existait pas il y a 200 ans ?',
        answer,
        distractors: old.map((_, j) => old[(i + j) % old.length] ?? ''),
        explanation: 'Il y a 200 ans, on s’éclairait à la bougie et on voyageait à cheval ou en charrette.',
    }));
}

const BAND_1 = rows(1, 'autrefois', [
    ['Comment appelle-t-on la très longue période avant l’invention de l’écriture ?', 'la Préhistoire', 'le Moyen Âge|l’Antiquité|l’époque contemporaine', 'La Préhistoire se termine avec l’invention de l’écriture.'],
    ['Avec quoi les premiers humains fabriquaient-ils leurs outils ?', 'avec des pierres taillées', 'avec du plastique|avec de l’acier|avec des ordinateurs', 'Ils taillaient le silex pour faire des lames et des pointes.'],
    ['Qu’ont appris à maîtriser les humains de la Préhistoire pour se chauffer et cuire ?', 'le feu', 'l’électricité|le gaz en bouteille|le micro-ondes', 'Le feu servait aussi à éloigner les animaux.', '🔥'],
    ['Où les humains de la Préhistoire ont-ils peint des animaux ?', 'sur les parois des grottes', 'sur des écrans|sur du papier|sur des voitures', 'La grotte Chauvet, en France, a des peintures de plus de 30 000 ans.'],
    ['Quel grand animal à longs poils vivait pendant la Préhistoire ?', 'le mammouth', 'le dragon|la licorne|le griffon', 'Les mammouths ont disparu il y a environ 4 000 ans.', '🦣'],
    ['Les dinosaures ont-ils vécu en même temps que les humains ?', 'non, ils avaient disparu bien avant', 'oui, ils chassaient ensemble|oui, au Moyen Âge|oui, il y a 100 ans', 'Les grands dinosaures ont disparu 66 millions d’années avant nous.', '🦕'],
    ['Comment les humains de la Préhistoire trouvaient-ils leur nourriture ?', 'par la chasse, la pêche et la cueillette', 'au supermarché|par le commerce en ligne|à l’usine', 'Plus tard, ils ont appris à cultiver et à élever des animaux.'],
    ['Qui habitait un château fort au Moyen Âge ?', 'un seigneur', 'un astronaute|un pharaon|un président', 'Le seigneur protégeait les paysans de ses terres.', '🏰'],
    ['Que portait un chevalier pour se protéger ?', 'une armure', 'un scaphandre|un gilet de sauvetage|un casque de vélo', 'L’armure en métal était lourde.'],
    ['Comment s’appelle le pont qui se lève à l’entrée d’un château fort ?', 'le pont-levis', 'le pont suspendu|la passerelle|le viaduc', 'Relevé, il empêchait les ennemis d’entrer.', '🏰'],
    ['Comment s’appelaient les rois de l’Égypte ancienne ?', 'les pharaons', 'les présidents|les chevaliers|les sultans', 'Les pharaons ont régné pendant environ 3 000 ans.'],
    ['Qu’ont construit les Égyptiens pour leurs pharaons ?', 'des pyramides', 'des gratte-ciel|des châteaux forts|des fusées', 'Les pyramides de Gizeh ont plus de 4 500 ans.'],
    ['Comment appelle-t-on un corps conservé dans des bandelettes, en Égypte ancienne ?', 'une momie', 'une statue|un fossile|un squelette de dinosaure', 'Les Égyptiens conservaient le corps des défunts importants.'],
    ['Avant les voitures, comment voyageait-on souvent sur terre ?', 'à cheval', 'en avion|en fusée|en trottinette électrique', 'On utilisait aussi des charrettes tirées par des animaux.', '🐎'],
    ['Avant l’électricité, comment s’éclairait-on la nuit ?', 'avec des bougies et des lampes à huile', 'avec des ampoules|avec des écrans|avec des lampes de poche', 'L’électricité n’est arrivée dans les maisons qu’il y a un peu plus de 100 ans.', '🕯️'],
    ['Avant le téléphone, comment envoyait-on des nouvelles lointaines ?', 'par lettre', 'par SMS|par courriel|en visioconférence', 'Une lettre pouvait mettre des semaines à arriver.', '✉️'],
    ['Comment écrivait-on avant le stylo à bille ?', 'avec une plume et de l’encre', 'avec un clavier|avec un téléphone|avec une imprimante', 'On trempait la plume dans un encrier.'],
    ['Avant les machines à laver, où lavait-on souvent le linge ?', 'à la rivière ou au lavoir', 'au supermarché|à la piscine|dans le four', 'Laver le linge à la main prenait beaucoup de temps.'],
    ['Qu’est-ce qu’un musée ?', 'un lieu qui garde et montre des objets anciens ou des œuvres', 'un magasin de jouets|une école|un hôpital', 'Au musée, on découvre le passé.'],
    ['Comment s’appelle une personne qui étudie le passé ?', 'un historien', 'un astronaute|un boulanger|un dentiste', 'L’historien s’appuie sur des documents et des traces.'],
    ['Comment s’appelle une personne qui fouille le sol pour trouver des traces du passé ?', 'un archéologue', 'un jardinier|un pompier|un plombier', 'L’archéologue retrouve des objets, des os, des ruines.'],
    ['Combien d’années dure un siècle ?', '100', '10|50|1 000', 'Un siècle, c’est 100 ans.'],
    ['Comment appelle-t-on une bande qui montre les événements dans l’ordre ?', 'une frise chronologique', 'une carte routière|une recette|une affiche', 'Sur une frise, le passé est à gauche et le présent à droite.'],
    ['Qui est né le plus tôt ?', 'ton grand-père', 'toi|ton petit frère|ton cousin bébé', 'Les grands-parents sont nés bien avant leurs petits-enfants.'],
    ['Lequel de ces mots parle du passé ?', 'hier', 'demain|aujourd’hui|bientôt', 'Hier est passé, demain est à venir.'],
    ['Comment s’appelle la grande demeure d’un roi ?', 'un palais', 'une grotte|une tente|une cabane', 'Le château de Versailles était le palais de Louis XIV.'],
    ['Qu’est-ce qu’une ruine ?', 'les restes d’un bâtiment très ancien', 'un bâtiment tout neuf|une maison en construction|un magasin', 'Les ruines nous renseignent sur la vie d’autrefois.'],
    ['Qu’est-ce qu’un fossile ?', 'la trace d’un être vivant très ancien conservée dans la roche', 'un jouet en plastique|une pièce de monnaie|un bijou moderne', 'Grâce aux fossiles, on connaît les dinosaures.'],
    ['Comment les humains de la Préhistoire allumaient-ils le feu ?', 'en frottant du bois ou en frappant des pierres', 'avec des allumettes|avec un briquet|avec une cuisinière', 'Une étincelle ou la chaleur du frottement enflamme des herbes sèches.', '🔥'],
    ['En Afrique de l’Ouest, qui transmet l’histoire des familles par la parole et le chant ?', 'le griot', 'le pharaon|le chevalier|l’astronaute', 'Les griots sont la mémoire vivante des peuples mandingues.'],
]);

const BAND_2 = rows(2, 'periodes', [
    ['Quelle période vient après la Préhistoire ?', 'l’Antiquité', 'le Moyen Âge|les Temps modernes|l’époque contemporaine', 'Préhistoire, Antiquité, Moyen Âge, Temps modernes, époque contemporaine.'],
    ['Quelle période vient après l’Antiquité ?', 'le Moyen Âge', 'la Préhistoire|les Temps modernes|l’époque contemporaine', 'En France, on fait commencer le Moyen Âge en 476.'],
    ['Quelle période vient après le Moyen Âge ?', 'les Temps modernes', 'l’Antiquité|la Préhistoire|l’époque contemporaine', 'En France, on la fait souvent commencer en 1492.'],
    ['Quelle période commence en France avec la Révolution de 1789 ?', 'l’époque contemporaine', 'le Moyen Âge|l’Antiquité|la Préhistoire', 'Nous vivons à l’époque contemporaine.'],
    ['Quelle invention marque la fin de la Préhistoire ?', 'l’écriture', 'la roue|le feu|l’imprimerie', 'L’écriture apparaît il y a environ 5 000 ans.'],
    ['Combien d’années compte un millénaire ?', '1 000', '100|10|10 000', 'Un millénaire, c’est dix siècles.'],
    ['Dans quel siècle sont les années 1901 à 2000 ?', 'le XXe siècle', 'le XIXe siècle|le XXIe siècle|le XVe siècle', 'Nous vivons aujourd’hui au XXIe siècle.'],
    ['Quelle écriture utilisaient les Égyptiens de l’Antiquité ?', 'les hiéroglyphes', 'l’alphabet latin|le braille|les emoji', 'Les hiéroglyphes sont de petits dessins.'],
    ['Quel fleuve permettait aux Égyptiens de cultiver dans le désert ?', 'le Nil', 'le Niger|le Congo|le Rhône', 'Les crues du Nil déposaient une terre fertile.'],
    ['Quel animal a été domestiqué le premier par les humains ?', 'le chien', 'le chat|le cheval|la vache', 'Le chien accompagne les humains depuis des dizaines de milliers d’années.', '🐕'],
    ['Qui a fondé l’empire du Mali au XIIIe siècle ?', 'Soundiata Keïta', 'Mansa Moussa|Samory Touré|Kwame Nkrumah', 'Son histoire est racontée par les griots dans l’épopée de Soundiata.'],
    ['Quel empereur du Mali est célèbre pour son immense richesse en or ?', 'Mansa Moussa', 'Soundiata Keïta|Charlemagne|Napoléon Ier', 'Son voyage de 1324 a fait connaître la richesse du Mali.'],
    ['Qui a été le premier président de la Côte d’Ivoire ?', 'Félix Houphouët-Boigny', 'Léopold Sédar Senghor|Kwame Nkrumah|Nelson Mandela', 'Il a dirigé le pays de l’indépendance, en 1960, à 1993.'],
    ['Qui a été le premier président du Sénégal ?', 'Léopold Sédar Senghor', 'Félix Houphouët-Boigny|Kwame Nkrumah|Modibo Keïta', 'Il a été président de 1960 à 1980.'],
    ['Quel jour la Côte d’Ivoire fête-t-elle son indépendance ?', 'le 7 août', 'le 14 juillet|le 1er janvier|le 25 décembre', 'La Côte d’Ivoire est indépendante depuis le 7 août 1960.'],
    ['En quelle année de nombreux pays d’Afrique sont-ils devenus indépendants ?', '1960', '1900|1930|1990', 'On l’appelle « l’année de l’Afrique » : 17 pays deviennent indépendants.'],
    ['Quel événement de 1789 rappelle la fête nationale française du 14 juillet ?', 'la prise de la Bastille', 'la découverte de l’Amérique|le sacre de Charlemagne|la fin de la Seconde Guerre mondiale', 'La Bastille était une prison, symbole du pouvoir du roi.'],
    ['Quel navigateur a atteint l’Amérique en 1492 ?', 'Christophe Colomb', 'Vasco de Gama|Magellan|Marco Polo', 'Il pensait être arrivé en Inde.', '⛵'],
    ['Qui a inventé l’imprimerie à caractères mobiles en Europe ?', 'Gutenberg', 'Léonard de Vinci|Louis Pasteur|Thomas Edison', 'Grâce à l’imprimerie, les livres se sont multipliés.'],
    ['Quels frères ont inventé le cinématographe en 1895 ?', 'les frères Lumière', 'les frères Wright|les frères Montgolfier|les frères Grimm', 'Leur premier film montre la sortie d’une usine.', '🎬'],
    ['En 1903, quels frères américains ont fait voler un avion à moteur ?', 'les frères Wright', 'les frères Lumière|les frères Montgolfier|les frères Grimm', 'Le premier vol a duré 12 secondes.', '✈️'],
    ['Quel empereur a été couronné en l’an 800 ?', 'Charlemagne', 'Napoléon Ier|Louis XIV|Jules César', 'Charlemagne régnait sur une grande partie de l’Europe.'],
    ['Qui a lutté contre l’apartheid avant de devenir président de l’Afrique du Sud ?', 'Nelson Mandela', 'Kwame Nkrumah|Léopold Sédar Senghor|Félix Houphouët-Boigny', 'Il a été élu président en 1994.'],
    ['Quel peuple a construit le Colisée ?', 'les Romains', 'les Égyptiens|les Gaulois|les Vikings', 'Le Colisée de Rome accueillait des spectacles.'],
    ['Quel chef gaulois a résisté à Jules César ?', 'Vercingétorix', 'Charlemagne|Clovis|Astérix', 'Il a été vaincu à Alésia en 52 av. J.-C.'],
    ['Dans quel pays de l’Antiquité les Jeux olympiques sont-ils nés ?', 'la Grèce', 'l’Égypte|la Chine|le Mali', 'Ils se déroulaient à Olympie.'],
    ['Comment appelait-on les bateaux des Vikings ?', 'des drakkars', 'des pirogues|des paquebots|des sous-marins', 'Leur proue était souvent sculptée en tête de dragon.'],
    ['Quelle embarcation creusée dans un tronc utilisent les pêcheurs d’Afrique de l’Ouest depuis des siècles ?', 'la pirogue', 'le drakkar|le paquebot|la caravelle', 'On voit encore de grandes pirogues colorées sur les plages du Sénégal.'],
    ['Quels animaux portaient l’or et le sel à travers le Sahara ?', 'les dromadaires', 'les éléphants|les chevaux|les zèbres', 'Les caravanes reliaient l’Afrique de l’Ouest à l’Afrique du Nord.', '🐪'],
    ['Comment s’appelaient les murs épais qui entouraient les villes du Moyen Âge ?', 'les remparts', 'les gratte-ciel|les ponts|les autoroutes', 'Les remparts protégeaient les habitants des attaques.'],
    ['Que faisaient la plupart des gens au Moyen Âge ?', 'ils cultivaient la terre', 'ils pilotaient des avions|ils travaillaient sur ordinateur|ils voyageaient dans l’espace', 'La grande majorité de la population était paysanne.'],
    ['Quel peuple de l’Antiquité a construit des routes pavées dans tout son empire ?', 'les Romains', 'les Vikings|les Gaulois|les Aztèques', 'Certaines voies romaines existent encore.'],
    ['Quelle langue parlaient les Romains ?', 'le latin', 'l’anglais|le wolof|le japonais', 'Le français vient en grande partie du latin.'],
    ['Comment appelle-t-on les habitants de la Gaule avant la conquête romaine ?', 'les Gaulois', 'les Vikings|les Égyptiens|les Aztèques', 'La Gaule correspondait à peu près à la France actuelle.'],
    ['Comment appelle-t-on le souverain d’un empire ?', 'un empereur', 'un maire|un chevalier|un capitaine', 'Charlemagne et Napoléon Ier étaient empereurs.'],
    ['Avant 1960, qu’était la Côte d’Ivoire ?', 'une colonie française', 'une colonie anglaise|une île du Pacifique|un royaume viking', 'Elle est devenue indépendante le 7 août 1960.'],
    ['Quel bateau à voiles utilisaient les grands navigateurs comme Christophe Colomb ?', 'la caravelle', 'le drakkar|la montgolfière|le paquebot', 'La caravelle était légère et rapide.', '⛵'],
    ['Quel monument de Paris a été construit pour l’Exposition universelle de 1889 ?', 'la tour Eiffel', 'le Colisée|les pyramides de Gizeh|la Grande Muraille', 'Elle devait être démontée après l’exposition !'],
    ['Quel immense mur a été construit en Chine pour se protéger des invasions ?', 'la Grande Muraille', 'le mur de Berlin|le Colisée|la tour Eiffel', 'Elle s’étend sur des milliers de kilomètres.'],
    ['Que permettait de fabriquer en grand nombre l’imprimerie ?', 'des livres', 'des voitures|des avions|des vêtements', 'Avant, les livres étaient copiés à la main.', '📚'],
    ['Qui a peint la Joconde ?', 'Léonard de Vinci', 'Pablo Picasso|Claude Monet|Vincent Van Gogh', 'La Joconde est exposée au musée du Louvre, à Paris.', '🖼️'],
]);

const BAND_3 = rows(3, 'figures', [
    ['Léopold Sédar Senghor était aussi un grand…', 'poète', 'footballeur|astronaute|navigateur', 'Il a été le premier Africain élu à l’Académie française.'],
    ['Qui a mené le Ghana à l’indépendance en 1957 ?', 'Kwame Nkrumah', 'Nelson Mandela|Félix Houphouët-Boigny|Patrice Lumumba', 'Le Ghana a été l’un des premiers pays d’Afrique noire indépendants.'],
    ['Quel chef a longtemps résisté à la conquête coloniale en Afrique de l’Ouest, jusqu’en 1898 ?', 'Samory Touré', 'Soundiata Keïta|Mansa Moussa|Toussaint Louverture', 'Il a dirigé un vaste empire entre la Guinée et la Côte d’Ivoire actuelles.'],
    ['Quelle femme kényane a reçu le prix Nobel de la paix pour avoir fait planter des arbres ?', 'Wangari Maathai', 'Marie Curie|Miriam Makeba|Malala Yousafzai', 'Son mouvement a fait planter des dizaines de millions d’arbres.', '🌳'],
    ['Combien d’années Nelson Mandela est-il resté en prison ?', '27 ans', '2 ans|10 ans|50 ans', 'Libéré en 1990, il a été élu président en 1994.'],
    ['D’après la tradition, quelle reine a guidé le peuple baoulé jusqu’en Côte d’Ivoire ?', 'la reine Abla Pokou', 'la reine Cléopâtre|la reine Amina|la reine Victoria', 'Le nom « baoulé » viendrait de ce récit.'],
    ['Quelle ville du Mali était un grand centre de savoir aux nombreux manuscrits ?', 'Tombouctou', 'Bamako|Dakar|Abidjan', 'Ses manuscrits anciens parlent de sciences, de droit, d’histoire…'],
    ['Comment appelle-t-on le commerce d’Africains réduits en esclavage à travers l’Atlantique ?', 'la traite atlantique', 'la route de la soie|le commerce équitable|la ruée vers l’or', 'Des millions de personnes ont été déportées vers l’Amérique.'],
    ['Quelle île du Sénégal est un lieu de mémoire de la traite atlantique ?', 'l’île de Gorée', 'l’île de Ré|l’île Maurice|Madagascar', 'Elle est inscrite au patrimoine mondial de l’UNESCO.'],
    ['Que signifie l’abréviation « av. J.-C. » dans une date ?', 'avant Jésus-Christ', 'avant la Journée Culturelle|avant juillet|après Jules César', 'C’est le repère du calendrier utilisé en France pour compter les années.'],
    ['Quelle guerre a duré de 1914 à 1918 ?', 'la Première Guerre mondiale', 'la Seconde Guerre mondiale|la guerre de Cent Ans|la guerre de Troie', 'Des soldats venus d’Afrique, les tirailleurs, y ont aussi combattu.'],
    ['De quand à quand a duré la Seconde Guerre mondiale ?', 'de 1939 à 1945', 'de 1914 à 1918|de 1789 à 1799|de 1960 à 1970', 'C’est la guerre la plus meurtrière de l’histoire.'],
    ['Où Vercingétorix a-t-il été vaincu en 52 av. J.-C. ?', 'à Alésia', 'à Gergovie|à Rome|à Waterloo', 'Après Alésia, la Gaule devient romaine.'],
    ['Qui a recréé les Jeux olympiques modernes en 1896 ?', 'Pierre de Coubertin', 'Louis Pasteur|Victor Hugo|Jules Verne', 'Les premiers Jeux modernes ont eu lieu à Athènes.'],
    ['Quelle période de renouveau des arts et des sciences s’épanouit aux XVe et XVIe siècles ?', 'la Renaissance', 'la Préhistoire|la révolution industrielle|l’Antiquité', 'Léonard de Vinci est un grand artiste de la Renaissance.'],
    ['Comment appelle-t-on l’essor des usines et des machines à vapeur au XIXe siècle ?', 'la révolution industrielle', 'la Renaissance|la Révolution française|la Préhistoire', 'Le charbon fait tourner les machines et les trains.'],
    ['Quelle scientifique a reçu deux prix Nobel ?', 'Marie Curie', 'Wangari Maathai|Simone Veil|Valentina Terechkova', 'Elle a étudié la radioactivité.'],
    ['Quel roi de France était surnommé le Roi-Soleil ?', 'Louis XIV', 'Louis XVI|Charlemagne|Henri IV', 'Il a fait construire le château de Versailles.'],
    ['Quel empereur des Français a été battu à Waterloo en 1815 ?', 'Napoléon Ier', 'Louis XIV|Charlemagne|Jules César', 'Il a fini sa vie en exil sur l’île de Sainte-Hélène.'],
    ['Quels frères ont fait voler la première montgolfière en 1783 ?', 'les frères Montgolfier', 'les frères Wright|les frères Lumière|les frères Grimm', 'Le ballon s’élevait grâce à l’air chaud.', '🎈'],
    ['Quelle reine a été la dernière souveraine de l’Égypte antique ?', 'Cléopâtre', 'Néfertiti|Abla Pokou|Victoria', 'Après sa mort, en 30 av. J.-C., l’Égypte devient romaine.'],
    ['Quel jeune pharaon est célèbre pour son trésor découvert en 1922 ?', 'Toutânkhamon', 'Ramsès II|Khéops|Cléopâtre', 'Son masque d’or est l’un des objets les plus célèbres du monde.'],
    ['Contre quoi échangeait-on surtout l’or d’Afrique de l’Ouest dans le commerce à travers le Sahara ?', 'le sel', 'le pétrole|le plastique|le café', 'Le sel, rare au sud du Sahara, valait très cher.'],
    ['Quel voyageur vénitien a raconté son séjour en Chine au XIIIe siècle ?', 'Marco Polo', 'Christophe Colomb|Vasco de Gama|Magellan', 'Son livre a fait rêver les Européens de l’Asie.'],
    ['Qui a écrit « Le Petit Prince », publié en 1943 ?', 'Antoine de Saint-Exupéry', 'Victor Hugo|Jules Verne|Léopold Sédar Senghor', 'L’auteur était aussi aviateur.'],
    ['Qui a mis au point une ampoule électrique durable en 1879 ?', 'Thomas Edison', 'Isaac Newton|Louis Pasteur|Gutenberg', 'Son ampoule pouvait briller de nombreuses heures.', '💡'],
]);

const BAND_4 = rows(4, 'histoire', [
    ['En quelle année l’esclavage a-t-il été aboli définitivement dans les colonies françaises ?', '1848', '1789|1905|1960', 'Victor Schœlcher a porté ce décret d’abolition.'],
    ['Quel empire a précédé l’empire du Mali en Afrique de l’Ouest ?', 'l’empire du Ghana', 'l’empire songhaï|l’Empire romain|l’empire de Charlemagne', 'On l’appelait aussi le Wagadou ; il était riche du commerce de l’or.'],
    ['Quel grand empire domine la boucle du Niger après le Mali, au XVe siècle ?', 'l’empire songhaï', 'l’empire du Ghana|l’Empire romain|l’empire ottoman', 'Sa capitale était Gao.'],
    ['Quelle ville était la capitale de l’empire songhaï ?', 'Gao', 'Dakar|Abidjan|Accra', 'Gao se trouve sur le fleuve Niger, au Mali.'],
    ['Quelle organisation africaine a été fondée en 1963 à Addis-Abeba ?', 'l’Organisation de l’unité africaine', 'l’Union européenne|l’Organisation des Nations unies|la Croix-Rouge', 'L’Union africaine l’a remplacée en 2002.'],
    ['Qui est devenu le chef de la révolte des esclaves de Saint-Domingue, future Haïti ?', 'Toussaint Louverture', 'Samory Touré|Napoléon Ier|Victor Schœlcher', 'Haïti devient indépendante en 1804.'],
    ['Quel pays est devenu en 1804 la première république fondée par d’anciens esclaves ?', 'Haïti', 'le Brésil|Cuba|le Liberia', 'Haïti a conquis son indépendance face à la France.'],
    ['En 1498, quel navigateur portugais a atteint l’Inde en contournant l’Afrique ?', 'Vasco de Gama', 'Christophe Colomb|Magellan|Marco Polo', 'Il a passé le cap de Bonne-Espérance.', '⛵'],
    ['Quelle expédition a réalisé le premier tour du monde en bateau, de 1519 à 1522 ?', 'l’expédition de Magellan', 'l’expédition de Christophe Colomb|l’expédition de Vasco de Gama|l’expédition de Marco Polo', 'Magellan est mort en route ; une partie de l’équipage est revenue.'],
    ['En quelle année les Françaises ont-elles obtenu le droit de vote ?', '1944', '1789|1848|1981', 'Elles ont voté pour la première fois en 1945.'],
    ['En quelle année le mur de Berlin est-il tombé ?', '1989', '1945|1961|2001', 'Sa chute a mené à la réunification de l’Allemagne en 1990.'],
    ['Quelle déclaration a été adoptée par l’ONU en 1948 ?', 'la Déclaration universelle des droits de l’homme', 'la Déclaration d’indépendance américaine|le traité de Versailles|la Constitution française', 'Elle affirme que tous les êtres humains naissent libres et égaux en dignité et en droits.'],
    ['Quelle déclaration a été adoptée en France en août 1789 ?', 'la Déclaration des droits de l’homme et du citoyen', 'la Déclaration universelle des droits de l’homme|la Convention des droits de l’enfant|le Code civil', '« Les hommes naissent et demeurent libres et égaux en droits. »'],
    ['Depuis quelle année Yamoussoukro est-elle la capitale politique de la Côte d’Ivoire ?', '1983', '1960|1945|2000', 'Abidjan, l’ancienne capitale, reste la capitale économique.'],
    ['Comment appelle-t-on la période de domination de pays d’Afrique par des puissances européennes ?', 'la colonisation', 'la Renaissance|la mondialisation|la décolonisation', 'La décolonisation, surtout après 1945, mène aux indépendances.'],
    ['Quelle conférence de 1884-1885 a organisé le partage de l’Afrique entre puissances européennes ?', 'la conférence de Berlin', 'la conférence de Yalta|le congrès de Vienne|la conférence de Bandung', 'Les Africains n’y étaient pas invités.'],
    ['Quel héros de l’indépendance a été le premier Premier ministre du Congo-Léopoldville en 1960 ?', 'Patrice Lumumba', 'Kwame Nkrumah|Nelson Mandela|Léopold Sédar Senghor', 'Il est devenu un symbole des indépendances africaines.'],
    ['Quel ancien président du Burkina Faso a rebaptisé la Haute-Volta en 1984 ?', 'Thomas Sankara', 'Félix Houphouët-Boigny|Kwame Nkrumah|Modibo Keïta', '« Burkina Faso » signifie « pays des hommes intègres ».'],
]);

export const histItems = lazy((): Item[] => [
    ...sequenceItems(),
    ...newObjectItems(),
    ...centuryItems(),
    ...oldestItems(),
    ...BAND_1,
    ...BAND_2,
    ...BAND_3,
    ...BAND_4,
]);
