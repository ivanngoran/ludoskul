import { lazy, rows, type Band, type Item } from '../bank.js';
import { COUNTRIES, type Continent } from './countries.js';

/** WORLD — continents, océans, fleuves, reliefs, déserts, voisins, vocabulaire de la carte. */

const CONTINENT_NAME: Record<Continent, string> = {
    Afrique: 'l’Afrique',
    Europe: 'l’Europe',
    Asie: 'l’Asie',
    Amérique: 'l’Amérique',
    Océanie: 'l’Océanie',
};
const ALL_CONTINENTS = Object.values(CONTINENT_NAME);

/** Pays à cheval sur deux continents : pas de question de continent. */
const TWO_CONTINENTS = new Set(['la Russie', 'la Turquie']);

function continentItems(): Item[] {
    return COUNTRIES.filter((c) => !TWO_CONTINENTS.has(c.name)).map((c, i) => {
        const answer = CONTINENT_NAME[c.continent];
        const wrong = ALL_CONTINENTS.filter((x) => x !== answer);
        const start = i % wrong.length;
        return {
            band: c.band,
            family: 'continent',
            prompt: `Sur quel continent se trouve ${c.name} ?`,
            answer,
            distractors: [...wrong.slice(start), ...wrong.slice(0, start)],
            explanation: `${c.name.charAt(0).toUpperCase()}${c.name.slice(1)} se trouve en ${c.continent}.`,
        };
    });
}

/** « Lequel de ces pays… » : chaque bonne réponse contre la liste des mauvaises. */
function pick(band: Band, family: string, prompt: string, answers: readonly string[], wrong: readonly string[], why: string): Item[] {
    return answers.map((answer, i) => ({
        band,
        family,
        prompt,
        answer,
        distractors: wrong.map((_, j) => wrong[(i + j) % wrong.length] ?? '').filter(Boolean),
        explanation: why,
    }));
}

function pickItems(): Item[] {
    return [
        ...pick(
            2,
            'voisin',
            'Lequel de ces pays a une frontière avec la Côte d’Ivoire ?',
            ['le Ghana', 'le Liberia', 'la Guinée', 'le Mali', 'le Burkina Faso'],
            ['le Sénégal', 'le Niger', 'le Togo', 'le Cameroun', 'le Bénin'],
            'La Côte d’Ivoire touche le Liberia, la Guinée, le Mali, le Burkina Faso et le Ghana.',
        ),
        ...pick(
            2,
            'voisin',
            'Lequel de ces pays a une frontière avec la France métropolitaine ?',
            ['l’Espagne', 'l’Allemagne', 'la Belgique', 'l’Italie', 'la Suisse'],
            ['le Portugal', 'la Pologne', 'l’Autriche', 'le Danemark', 'la Grèce'],
            'La France métropolitaine touche la Belgique, le Luxembourg, l’Allemagne, la Suisse, l’Italie, Monaco, l’Espagne et Andorre.',
        ),
        ...pick(
            3,
            'voisin',
            'Lequel de ces pays a une frontière avec le Sénégal ?',
            ['la Mauritanie', 'le Mali', 'la Guinée', 'la Gambie'],
            ['la Côte d’Ivoire', 'le Ghana', 'le Niger', 'le Togo', 'le Bénin'],
            'Le Sénégal touche la Mauritanie, le Mali, la Guinée, la Guinée-Bissau et entoure la Gambie.',
        ),
        ...pick(
            3,
            'enclave',
            'Lequel de ces pays n’a pas d’accès à la mer ?',
            ['le Mali', 'le Burkina Faso', 'le Niger', 'le Tchad', 'la Suisse'],
            ['le Sénégal', 'la Côte d’Ivoire', 'le Ghana', 'la France', 'le Maroc'],
            'Un pays sans accès à la mer est dit enclavé : ses marchandises passent par les ports des voisins.',
        ),
        ...pick(
            4,
            'equateur',
            'Lequel de ces pays l’équateur traverse-t-il ?',
            ['le Gabon', 'le Kenya', 'le Brésil', 'l’Ouganda'],
            ['le Sénégal', 'le Maroc', 'l’Égypte', 'la France', 'le Mali'],
            'L’équateur traverse notamment le Gabon, les deux Congo, l’Ouganda, le Kenya, l’Indonésie et le Brésil.',
        ),
    ];
}

const BAND_1 = rows(1, 'carte', [
    ['Sur une carte, où se trouve le nord en général ?', 'en haut', 'en bas|à gauche|au centre', 'Par convention, le nord est en haut des cartes.', '🧭'],
    ['Quels sont les quatre points cardinaux ?', 'nord, sud, est, ouest', 'haut, bas, gauche, droite|matin, midi, soir, nuit|devant, derrière, dessus, dessous', 'Ils servent à s’orienter partout sur Terre.', '🧭'],
    ['Comment s’appelle la boule qui représente la Terre ?', 'un globe', 'un ballon|une carte routière|une boussole', 'Le globe montre la Terre ronde, sans la déformer.', '🌍'],
    ['Sur une carte, quelle couleur représente souvent la mer ?', 'le bleu', 'le rouge|le jaune|le noir', 'Le bleu pour l’eau, le vert pour les plaines, le marron pour les montagnes.', '🗺️'],
    ['Une île est…', 'une terre entourée d’eau', 'une montagne de glace|une grande forêt|une rivière', 'Madagascar et la Corse sont des îles.', '🏝️'],
    ['Comment appelle-t-on la ville choisie officiellement comme centre politique d’un pays ?', 'la capitale', 'le village|la banlieue|la frontière', 'Dakar est la capitale du Sénégal.'],
    ['Comment s’appelle la limite entre deux pays ?', 'une frontière', 'une capitale|une côte|une île', 'On passe une frontière pour aller d’un pays à l’autre.'],
    ['Quel fleuve traverse Paris ?', 'la Seine', 'la Loire|le Rhône|la Garonne', 'La Seine se jette dans la Manche.'],
    ['Quel est le plus haut sommet du monde ?', 'l’Everest', 'le mont Blanc|le Kilimandjaro|le mont Fuji', 'L’Everest, dans l’Himalaya, dépasse 8 800 mètres.', '🏔️'],
    ['Quel est le plus grand désert chaud du monde ?', 'le Sahara', 'le Kalahari|le Gobi|l’Atacama', 'Le Sahara couvre une grande partie du nord de l’Afrique.', '🏜️'],
    ['Quel océan borde la côte de la Côte d’Ivoire ?', 'l’océan Atlantique', 'l’océan Indien|l’océan Pacifique|l’océan Arctique', 'Au sud du pays, c’est le golfe de Guinée, dans l’Atlantique.', '🌊'],
    ['Comment appelle-t-on une immense étendue d’eau salée ?', 'un océan', 'un lac|une rivière|une flaque', 'Les océans couvrent la plus grande partie de la Terre.', '🌊'],
    ['Comment appelle-t-on une étendue d’eau douce entourée de terre ?', 'un lac', 'un océan|un désert|une montagne', 'Le lac Victoria est le plus grand lac d’Afrique.'],
    ['Qu’est-ce qu’un désert ?', 'un endroit où il ne pleut presque jamais', 'une forêt très humide|une grande ville|une mer gelée', 'Il existe des déserts chauds et des déserts froids.', '🏜️'],
    ['Comment appelle-t-on une petite agglomération à la campagne ?', 'un village', 'une capitale|une mégapole|un continent', 'Un village est plus petit qu’une ville.'],
    ['Où se trouve le pôle Nord sur un globe ?', 'tout en haut', 'au milieu de l’Afrique|sous l’océan Indien|au centre de la France', 'Le pôle Sud est tout en bas.', '🌍'],
    ['Que trouve-t-on au pôle Sud ?', 'un continent couvert de glace', 'une forêt tropicale|un grand désert de sable|une ville géante', 'C’est l’Antarctique.', '🧊'],
    ['Comment appelle-t-on le bord de la mer ?', 'la côte', 'la frontière|la source|le sommet', 'Abidjan et Dakar sont des villes de la côte.', '🏖️'],
    ['Comment appelle-t-on le point le plus haut d’une montagne ?', 'le sommet', 'la vallée|la plaine|la côte', 'Le sommet de l’Everest est le plus haut du monde.', '🏔️'],
    ['Comment appelle-t-on le creux entre deux montagnes ?', 'une vallée', 'un sommet|une île|une côte', 'Une rivière coule souvent au fond de la vallée.'],
    ['Quelle est la plus grande ville de Côte d’Ivoire ?', 'Abidjan', 'Bouaké|Yamoussoukro|Korhogo', 'Abidjan est la capitale économique du pays.'],
]);

const BAND_2 = rows(2, 'monde', [
    ['Quel est le plus grand océan ?', 'l’océan Pacifique', 'l’océan Atlantique|l’océan Indien|l’océan Arctique', 'Le Pacifique est plus grand que toutes les terres réunies.', '🌊'],
    ['Combien d’océans compte-t-on habituellement ?', '5', '2|3|9', 'Pacifique, Atlantique, Indien, Arctique et Austral.', '🌊'],
    ['Quel océan sépare l’Europe de l’Amérique ?', 'l’océan Atlantique', 'l’océan Pacifique|l’océan Indien|l’océan Arctique', 'Christophe Colomb a traversé l’Atlantique en 1492.'],
    ['Quel océan entoure le pôle Nord ?', 'l’océan Arctique', 'l’océan Indien|l’océan Austral|l’océan Pacifique', 'Il est en grande partie couvert de banquise.'],
    ['Quelle mer sépare l’Europe de l’Afrique ?', 'la mer Méditerranée', 'la mer Rouge|la mer du Nord|la mer Baltique', 'La Méditerranée borde le Maroc, l’Algérie, l’Espagne, la France…'],
    ['Quel est le plus grand continent ?', 'l’Asie', 'l’Afrique|l’Europe|l’Océanie', 'L’Asie est aussi le continent le plus peuplé.'],
    ['Quel est le continent le plus froid ?', 'l’Antarctique', 'l’Europe|l’Afrique|l’Asie', 'L’Antarctique, au pôle Sud, est couvert de glace.', '🧊'],
    ['Quel fleuve traverse Le Caire ?', 'le Nil', 'le Niger|le Congo|le Zambèze', 'L’Égypte vit grâce aux eaux du Nil.'],
    ['Quel est le plus long fleuve d’Afrique ?', 'le Nil', 'le Niger|le Congo|le Sénégal', 'Le Nil mesure environ 6 700 km.'],
    ['Quel fleuve passe à Bamako et à Niamey ?', 'le Niger', 'le Nil|le Congo|le Zambèze', 'Le Niger traverse la Guinée, le Mali, le Niger et le Nigeria.'],
    ['Quel fleuve sépare Kinshasa de Brazzaville ?', 'le Congo', 'le Nil|le Niger|le Zambèze', 'Ce sont les deux capitales les plus proches du monde.'],
    ['Quel est le plus long fleuve de France ?', 'la Loire', 'la Seine|le Rhône|la Garonne', 'La Loire mesure plus de 1 000 km.'],
    ['Quel fleuve traverse Lyon et Avignon ?', 'le Rhône', 'la Seine|la Loire|la Garonne', 'Le Rhône se jette dans la Méditerranée.'],
    ['Quel est le plus haut sommet d’Afrique ?', 'le Kilimandjaro', 'le mont Cameroun|le mont Blanc|l’Everest', 'Ce volcan de Tanzanie dépasse 5 800 mètres.', '🏔️'],
    ['Quel est le plus haut sommet des Alpes ?', 'le mont Blanc', 'l’Everest|le Kilimandjaro|le mont Fuji', 'Le mont Blanc, à la frontière franco-italienne, dépasse 4 800 mètres.', '🏔️'],
    ['Quelles montagnes séparent la France de l’Espagne ?', 'les Pyrénées', 'les Alpes|les Vosges|l’Atlas', 'Les Pyrénées vont de l’Atlantique à la Méditerranée.'],
    ['Quelle ligne imaginaire partage la Terre en hémisphère Nord et hémisphère Sud ?', 'l’équateur', 'le méridien de Greenwich|le tropique du Cancer|le cercle polaire', 'L’équateur fait le tour de la Terre en son milieu.'],
    ['Que montre la légende d’une carte ?', 'ce que veulent dire les couleurs et les symboles', 'le nom de l’auteur seulement|l’histoire du pays|la météo du jour', 'Lis toujours la légende avant la carte !', '🗺️'],
    ['Comment s’appelle une carte qui montre le monde entier à plat ?', 'un planisphère', 'un plan de ville|une boussole|un globe', 'Le planisphère déforme un peu les terres pour les mettre à plat.', '🗺️'],
    ['Comment appelle-t-on une terre presque entièrement entourée d’eau ?', 'une presqu’île', 'une île|un désert|une vallée', 'Dakar se trouve sur la presqu’île du Cap-Vert.'],
    ['Comment appelle-t-on l’endroit où un fleuve se jette dans la mer ?', 'l’embouchure', 'la source|le méandre|la vallée', 'Le fleuve naît à sa source et finit à son embouchure.'],
    ['Comment appelle-t-on l’endroit où naît un cours d’eau ?', 'la source', 'l’embouchure|le delta|l’estuaire', 'Beaucoup de fleuves naissent dans les montagnes.'],
    ['Quel est le plus grand pays du monde par la superficie ?', 'la Russie', 'la Chine|le Canada|le Brésil', 'La Russie s’étend sur l’Europe et l’Asie.'],
    ['Quel climat connaît une saison sèche et une saison des pluies ?', 'le climat tropical', 'le climat polaire|le climat tempéré océanique|le climat de haute montagne', 'C’est le climat d’une grande partie de l’Afrique de l’Ouest.'],
    ['Quel climat est très froid toute l’année ?', 'le climat polaire', 'le climat tropical|le climat méditerranéen|le climat équatorial', 'On le trouve près des pôles.', '🧊'],
]);

const BAND_3 = rows(3, 'relief', [
    ['Quel océan borde l’est de l’Afrique ?', 'l’océan Indien', 'l’océan Atlantique|l’océan Pacifique|l’océan Arctique', 'Madagascar se trouve dans l’océan Indien.', '🌊'],
    ['Quel océan entoure l’Antarctique ?', 'l’océan Austral', 'l’océan Arctique|l’océan Indien|l’océan Atlantique', 'C’est l’océan le plus froid du sud.'],
    ['Quelle mer est si salée qu’on y flotte sans effort ?', 'la mer Morte', 'la mer Rouge|la mer Noire|la mer du Nord', 'La mer Morte est environ dix fois plus salée que l’océan.'],
    ['Quel détroit sépare l’Espagne du Maroc ?', 'le détroit de Gibraltar', 'le détroit de Béring|le pas de Calais|le canal de Suez', 'Seulement 14 km séparent l’Europe et l’Afrique à cet endroit.'],
    ['Quel canal relie la Méditerranée à la mer Rouge ?', 'le canal de Suez', 'le canal de Panama|le détroit de Gibraltar|le canal du Midi', 'Il évite aux bateaux de faire le tour de l’Afrique.'],
    ['Quel canal relie l’océan Atlantique à l’océan Pacifique ?', 'le canal de Panama', 'le canal de Suez|le détroit de Gibraltar|le canal du Midi', 'Il traverse l’Amérique centrale.'],
    ['Quel continent compte le plus de pays ?', 'l’Afrique', 'l’Europe|l’Asie|l’Amérique', 'L’Afrique compte 54 pays.'],
    ['Quel continent n’a pas d’habitants permanents ?', 'l’Antarctique', 'l’Océanie|l’Europe|l’Afrique', 'Seuls des scientifiques y vivent quelques mois.'],
    ['Quel fleuve traverse Bordeaux ?', 'la Garonne', 'la Seine|la Loire|le Rhône', 'La Garonne prend sa source en Espagne.'],
    ['Quel fleuve traverse Londres ?', 'la Tamise', 'la Seine|le Danube|le Rhin', 'La Tamise passe sous le célèbre Tower Bridge.'],
    ['Quel fleuve transporte le plus d’eau au monde ?', 'l’Amazone', 'le Nil|le Danube|la Seine', 'L’Amazone traverse la grande forêt d’Amérique du Sud.'],
    ['Quel fleuve traverse Vienne et Budapest ?', 'le Danube', 'le Rhin|la Tamise|la Seine', 'Le Danube traverse dix pays d’Europe.'],
    ['Dans quel pays coule le Mississippi ?', 'aux États-Unis', 'au Canada|au Mexique|au Brésil', 'Il se jette dans le golfe du Mexique.'],
    ['Quel est le plus grand lac d’Afrique ?', 'le lac Victoria', 'le lac Tchad|le lac Tanganyika|le lac Kossou', 'Il est partagé entre l’Ouganda, le Kenya et la Tanzanie.'],
    ['Dans quelle chaîne de montagnes se trouve l’Everest ?', 'l’Himalaya', 'les Alpes|les Andes|l’Atlas', 'L’Himalaya compte les plus hauts sommets du monde.', '🏔️'],
    ['Quelle chaîne de montagnes traverse le Maroc ?', 'l’Atlas', 'les Alpes|les Andes|l’Himalaya', 'Il neige parfois sur les sommets de l’Atlas.'],
    ['Quelle est la plus longue chaîne de montagnes du monde ?', 'les Andes', 'les Alpes|l’Himalaya|les Pyrénées', 'Les Andes longent toute la côte ouest de l’Amérique du Sud.'],
    ['Qu’est-ce que le Sahel ?', 'une bande de savane sèche au sud du Sahara', 'une forêt humide|une chaîne de montagnes|une mer intérieure', 'Il traverse notamment le Sénégal, le Mali, le Niger et le Tchad.'],
    ['Comment appelle-t-on un groupe d’îles ?', 'un archipel', 'un continent|une presqu’île|un détroit', 'Les îles du Cap-Vert et les Comores sont des archipels.', '🏝️'],
    ['Comment appelle-t-on un cours d’eau qui se jette dans un autre ?', 'un affluent', 'un estuaire|un delta|un océan', 'La Saône est un affluent du Rhône.'],
    ['Que permet de calculer l’échelle d’une carte ?', 'les distances réelles', 'la température|l’âge du pays|le nombre d’habitants', 'Sur une carte au 1/100 000, 1 cm représente 1 km.', '🗺️'],
    ['Quel pays a le plus d’habitants au monde ?', 'l’Inde', 'la Chine|les États-Unis|le Brésil', 'L’Inde a dépassé la Chine vers 2023.'],
    ['Quel pays d’Afrique a le plus d’habitants ?', 'le Nigeria', 'l’Égypte|l’Éthiopie|la Côte d’Ivoire', 'Le Nigeria compte plus de 200 millions d’habitants.'],
    ['Quel est le plus grand pays d’Afrique par la superficie ?', 'l’Algérie', 'le Nigeria|l’Égypte|le Kenya', 'Une grande partie de l’Algérie est couverte par le Sahara.'],
    ['Combien d’habitants la Terre compte-t-elle environ ?', 'plus de 8 milliards', 'environ 8 millions|environ 800 millions|environ 80 milliards', 'La population mondiale a dépassé 8 milliards en 2022.'],
    ['Quel est le plus petit pays du monde ?', 'le Vatican', 'Malte|la Belgique|le Togo', 'Le Vatican est entièrement entouré par la ville de Rome.'],
    ['Quel paysage domine le sud de la Côte d’Ivoire ?', 'la forêt dense humide', 'le désert|la banquise|la toundra', 'Le nord du pays est plutôt couvert de savane.'],
    ['Quelle lagune borde Abidjan ?', 'la lagune Ébrié', 'la mer Morte|le lac Victoria|le lac Tchad', 'Plusieurs ponts relient les quartiers d’Abidjan au-dessus de la lagune.'],
]);

const BAND_4 = rows(4, 'geographie', [
    ['Quel méridien sert de référence pour les longitudes ?', 'le méridien de Greenwich', 'l’équateur|le tropique du Capricorne|le cercle polaire arctique', 'Il passe près de Londres, et aussi en Afrique de l’Ouest, par exemple au Ghana.'],
    ['Comment s’appellent les lignes imaginaires parallèles à l’équateur ?', 'les parallèles', 'les méridiens|les fuseaux|les frontières', 'Elles servent à mesurer la latitude.'],
    ['Comment s’appellent les lignes imaginaires qui relient les deux pôles ?', 'les méridiens', 'les parallèles|les tropiques|les équateurs', 'Elles servent à mesurer la longitude.'],
    ['Comment appelle-t-on l’embouchure d’un fleuve divisée en plusieurs bras ?', 'un delta', 'un estuaire|un affluent|une source', 'Le Nil et le Niger se terminent par un delta.'],
    ['Comment appelle-t-on l’embouchure large d’un fleuve envahie par la marée ?', 'un estuaire', 'un delta|un affluent|une source', 'La Seine et la Gironde se terminent par un estuaire.'],
    ['Quel fleuve traverse Rome ?', 'le Tibre', 'le Pô|le Danube|la Tamise', 'Rome a été fondée sur les bords du Tibre.'],
    ['Sur quel fleuve de Côte d’Ivoire se trouve le barrage de Kossou ?', 'le Bandama', 'le Niger|le Comoé|le Sassandra', 'Le lac de Kossou est le plus grand lac artificiel du pays.'],
    ['Quel lac d’Afrique, partagé entre quatre pays du Sahel, a beaucoup rétréci ?', 'le lac Tchad', 'le lac Victoria|le lac Malawi|le lac Tanganyika', 'Sa surface a fortement diminué depuis les années 1960.'],
    ['Quel est le lac le plus profond du monde ?', 'le lac Baïkal', 'le lac Victoria|le lac Léman|le lac Tchad', 'Ce lac de Sibérie dépasse 1 600 mètres de profondeur.'],
    ['Quel est le point culminant de la Côte d’Ivoire ?', 'le mont Nimba', 'le mont Cameroun|le Kilimandjaro|le mont Blanc', 'Il s’élève à environ 1 750 mètres, à la frontière avec la Guinée.'],
    ['Quel volcan actif, haut de plus de 4 000 mètres, domine la côte du golfe de Guinée ?', 'le mont Cameroun', 'le mont Nimba|le Kilimandjaro|l’Etna', 'C’est le plus haut sommet du Cameroun ; il est entré en éruption en 2000.'],
    ['Quel désert couvre une grande partie du Botswana ?', 'le Kalahari', 'le Sahara|le Gobi|l’Atacama', 'Le Kalahari est un désert de sable rouge.'],
    ['Quel désert s’étend en Mongolie et en Chine ?', 'le Gobi', 'le Sahara|le Kalahari|l’Atacama', 'L’hiver y est très froid.'],
    ['Quel désert du Chili est l’un des plus secs du monde ?', 'l’Atacama', 'le Sahara|le Gobi|le Kalahari', 'Certaines stations n’y ont presque jamais vu de pluie.'],
    ['Quelle grande ville portuaire ivoirienne se trouve au sud-ouest du pays ?', 'San-Pédro', 'Bouaké|Korhogo|Man', 'San-Pédro est un grand port d’exportation du cacao.'],
    ['Quel tropique passe au nord de l’équateur ?', 'le tropique du Cancer', 'le tropique du Capricorne|le cercle polaire antarctique|le méridien de Greenwich', 'Le tropique du Capricorne passe au sud.'],
    ['Quel tropique passe au sud de l’équateur ?', 'le tropique du Capricorne', 'le tropique du Cancer|le cercle polaire arctique|le méridien de Greenwich', 'Il traverse Madagascar, l’Australie et le Brésil.'],
    ['En combien de fuseaux horaires principaux divise-t-on la Terre ?', '24', '12|7|60', 'Un fuseau par heure de la journée.'],
    ['Quel fleuve forme les chutes Victoria ?', 'le Zambèze', 'le Nil|le Niger|le Congo', 'Les chutes Victoria sont entre la Zambie et le Zimbabwe.'],
    ['Comment appelle-t-on la montée et la descente régulières de la mer ?', 'la marée', 'la houle|le courant|le tsunami', 'Les marées sont dues surtout à l’attraction de la Lune.', '🌊'],
    ['Qu’est-ce qu’un pays enclavé ?', 'un pays sans accès à la mer', 'un pays entouré de montagnes|un pays formé d’îles|un pays sans capitale', 'Le Mali, le Burkina Faso et le Niger sont enclavés.'],
    ['Qu’est-ce que l’exode rural ?', 'le départ des habitants des campagnes vers les villes', 'le retour des citadins à la campagne|une migration d’oiseaux|un voyage en mer', 'Il fait grandir très vite des villes comme Abidjan ou Lagos.'],
    ['Comment appelle-t-on une très grande ville de plus de 10 millions d’habitants ?', 'une mégapole', 'un village|une préfecture|une commune', 'Lagos, Le Caire et Tokyo sont des mégapoles.'],
]);

export const worldItems = lazy((): Item[] => [...continentItems(), ...pickItems(), ...BAND_1, ...BAND_2, ...BAND_3, ...BAND_4]);
