import { lazy, type Band, type Item } from '../bank.js';
import { conjugate } from './conj.js';

/**
 * HOMO — homophones grammaticaux. Chaque famille a 4 propositions fixes ; chaque phrase n’en accepte qu’une.
 * Explications : le « truc » de remplacement (avait, était, mon, cela…).
 */
interface Family {
    band: Band;
    name: string;
    options: readonly [string, string, string, string];
    why: Record<string, string>;
    /** [phrase avec ___, bonne réponse] */
    sentences: readonly (readonly [string, string])[];
}

const FAMILIES: readonly Family[] = [
    {
        band: 1,
        name: 'a/à',
        options: ['a', 'à', 'as', 'ah'],
        why: {
            a: 'On peut dire « avait » : c’est le verbe avoir → a.',
            à: 'On ne peut pas dire « avait » : c’est le petit mot → à.',
        },
        sentences: [
            ['Léo ___ un chien.', 'a'],
            ['Je vais ___ l’école.', 'à'],
            ['Maman ___ faim.', 'a'],
            ['Nous allons ___ la plage.', 'à'],
            ['Il ___ un vélo rouge.', 'a'],
            ['Elle joue ___ la balle.', 'à'],
            ['Mon frère ___ sept ans.', 'a'],
            ['Nous mangeons ___ midi.', 'à'],
            ['Le chat ___ soif.', 'a'],
            ['C’est une glace ___ la vanille.', 'à'],
            ['Awa ___ perdu sa gomme.', 'a'],
            ['Il habite ___ Dakar.', 'à'],
            ['Papa ___ une grande voiture.', 'a'],
            ['Je pense ___ toi.', 'à'],
            ['Le bébé ___ sommeil.', 'a'],
            ['On se voit ___ demain !', 'à'],
        ],
    },
    {
        band: 1,
        name: 'et/est',
        options: ['et', 'est', 'es', 'ai'],
        why: {
            est: 'On peut dire « était » : c’est le verbe être → est.',
            et: 'On peut dire « et puis » : c’est le mot qui relie → et.',
        },
        sentences: [
            ['Le ciel ___ bleu.', 'est'],
            ['J’ai un chat ___ un chien.', 'et'],
            ['Awa ___ contente.', 'est'],
            ['Il mange du riz ___ du poisson.', 'et'],
            ['La soupe ___ chaude.', 'est'],
            ['Papa ___ maman sont là.', 'et'],
            ['Mon cartable ___ lourd.', 'est'],
            ['Il fait chaud ___ sec.', 'et'],
            ['Le lion ___ un animal.', 'est'],
            ['Je prends un crayon ___ une gomme.', 'et'],
            ['La mangue ___ sucrée.', 'est'],
            ['Koffi ___ Awa jouent ensemble.', 'et'],
            ['L’eau ___ froide.', 'est'],
            ['Elle chante ___ elle danse.', 'et'],
        ],
    },
    {
        band: 1,
        name: 'son/sont',
        options: ['son', 'sont', 'sons', 'ont'],
        why: {
            sont: 'On peut dire « étaient » : c’est le verbe être → sont.',
            son: 'On peut dire « mon » : c’est à lui ou à elle → son.',
        },
        sentences: [
            ['Ils ___ au parc.', 'sont'],
            ['Paul range ___ cartable.', 'son'],
            ['Les enfants ___ sages.', 'sont'],
            ['Elle cherche ___ chat.', 'son'],
            ['Mes amis ___ en vacances.', 'sont'],
            ['Il lave ___ vélo.', 'son'],
            ['Les mangues ___ mûres.', 'sont'],
            ['Awa prend ___ goûter.', 'son'],
            ['Les élèves ___ dans la classe.', 'sont'],
            ['Le chien mange dans ___ bol.', 'son'],
            ['Ces fleurs ___ belles.', 'sont'],
            ['Koffi fait ___ lit.', 'son'],
            ['Les chats ___ fatigués.', 'sont'],
            ['Elle aime ___ école.', 'son'],
        ],
    },
    {
        band: 2,
        name: 'on/ont',
        options: ['on', 'ont', 'son', 'sont'],
        why: {
            on: 'On peut dire « il » : c’est le pronom → on.',
            ont: 'On peut dire « avaient » : c’est le verbe avoir → ont.',
        },
        sentences: [
            ['Demain, ___ ira à la plage.', 'on'],
            ['Les enfants ___ faim.', 'ont'],
            ['Le soir, ___ regarde les étoiles.', 'on'],
            ['Mes parents ___ une voiture.', 'ont'],
            ['Ce matin, ___ a vu un singe.', 'on'],
            ['Les oiseaux ___ des plumes.', 'ont'],
            ['Au marché, ___ achète des fruits.', 'on'],
            ['Ils ___ gagné le match.', 'ont'],
            ['À l’école, ___ apprend à lire.', 'on'],
            ['Mes cousins ___ un chien.', 'ont'],
            ['Quand il pleut, ___ reste à l’intérieur.', 'on'],
            ['Les filles ___ fini leurs devoirs.', 'ont'],
        ],
    },
    {
        band: 2,
        name: 'ou/où',
        options: ['ou', 'où', 'houx', 'août'],
        why: {
            ou: 'On peut dire « ou bien » : c’est un choix → ou.',
            où: 'Il indique un lieu : il prend un accent → où.',
        },
        sentences: [
            ['Tu préfères le jus ___ l’eau ?', 'ou'],
            ['Dis-moi ___ tu habites.', 'où'],
            ['Je ne sais pas ___ est mon cahier.', 'où'],
            ['Veux-tu une banane ___ une mangue ?', 'ou'],
            ['C’est la maison ___ j’habite.', 'où'],
            ['On joue aux billes ___ à cache-cache ?', 'ou'],
            ['Le pays ___ il vit est chaud.', 'où'],
            ['Rouge ___ vert, quelle couleur choisis-tu ?', 'ou'],
            ['Regarde ___ tu marches !', 'où'],
            ['Tu viens lundi ___ mardi ?', 'ou'],
            ['L’endroit ___ nous allons est loin.', 'où'],
            ['Il lit ___ il dessine.', 'ou'],
        ],
    },
    {
        band: 2,
        name: 'ces/ses',
        options: ['ces', 'ses', 'c’est', 's’est'],
        why: {
            ses: 'Au singulier on dirait « son » ou « sa » : c’est à lui ou à elle → ses.',
            ces: 'On montre quelque chose (…-ci, …-là) : au singulier « ce » ou « cette » → ces.',
        },
        sentences: [
            ['Tom se lave ___ mains.', 'ses'],
            ['Le chat se lèche ___ pattes.', 'ses'],
            ['Elle se brosse ___ dents.', 'ses'],
            ['Regarde ___ nuages là-bas !', 'ces'],
            ['J’aime ___ chaussures-ci.', 'ces'],
            ['Tu sens ___ fleurs-là ?', 'ces'],
            ['Elle se frotte ___ yeux.', 'ses'],
            ['Je voudrais ___ deux gâteaux-là, s’il vous plaît.', 'ces'],
            ['Qui a dessiné ___ beaux dessins-ci ?', 'ces'],
            ['Le chat se nettoie ___ moustaches.', 'ses'],
            ['Il se coupe ___ ongles.', 'ses'],
            ['Ouvre ___ deux fenêtres-là.', 'ces'],
        ],
    },
    {
        band: 2,
        name: 'ce/se',
        options: ['ce', 'se', 'ceux', 'ses'],
        why: {
            se: 'On peut dire « me » ou « te » (je me lave) : c’est le pronom → se.',
            ce: 'Il montre quelque chose, on peut dire « ce …-ci » → ce.',
        },
        sentences: [
            ['Il ___ lave les mains.', 'se'],
            ['J’aime ___ livre.', 'ce'],
            ['Elle ___ cache derrière l’arbre.', 'se'],
            ['Regarde ___ beau papillon !', 'ce'],
            ['Les chats ___ reposent au soleil.', 'se'],
            ['Tôt ___ matin, il a plu.', 'ce'],
            ['Ils ___ disputent souvent.', 'se'],
            ['Je voudrais ___ gâteau.', 'ce'],
            ['Le soleil ___ couche.', 'se'],
            ['Qui a fait ___ dessin ?', 'ce'],
            ['Awa ___ réveille tôt.', 'se'],
            ['Tu as vu ___ film ?', 'ce'],
            ['La fleur ___ fane.', 'se'],
            ['Prends ___ crayon bleu.', 'ce'],
        ],
    },
    {
        band: 2,
        name: 'sa/ça',
        options: ['sa', 'ça', 'son', 'ce'],
        why: {
            sa: 'On peut dire « ma » : c’est à lui ou à elle → sa.',
            ça: 'On peut dire « cela » → ça.',
        },
        sentences: [
            ['Il prend ___ trousse.', 'sa'],
            ['Donne-moi ___, s’il te plaît.', 'ça'],
            ['Elle cherche ___ poupée.', 'sa'],
            ['Tu aimes ___ ?', 'ça'],
            ['Koffi range ___ chambre.', 'sa'],
            ['Comment ___ va ?', 'ça'],
            ['Le chat joue avec ___ queue.', 'sa'],
            ['Regarde ___ ! C’est un arc-en-ciel.', 'ça'],
            ['Awa mange ___ banane.', 'sa'],
            ['Je n’aime pas ___.', 'ça'],
            ['Papa lave ___ voiture.', 'sa'],
            ['C’est ___ qui me fait rire.', 'ça'],
        ],
    },
    {
        band: 3,
        name: 'c’est/s’est',
        options: ['c’est', 's’est', 'ces', 'ses'],
        why: {
            'c’est': 'On peut dire « cela est » → c’est.',
            's’est': 'Au pluriel on dirait « se sont » : verbe pronominal → s’est.',
        },
        sentences: [
            ['Regarde, ___ un papillon !', 'c’est'],
            ['Il ___ levé tôt.', 's’est'],
            ['Elle ___ cachée sous la table.', 's’est'],
            ['Demain, ___ mon anniversaire.', 'c’est'],
            ['Le chat ___ endormi.', 's’est'],
            ['Je crois que ___ l’heure de partir.', 'c’est'],
            ['Koffi ___ blessé au genou.', 's’est'],
            ['Ouvre, ___ moi !', 'c’est'],
            ['La porte ___ fermée toute seule.', 's’est'],
            ['Ce gâteau, ___ ma tante qui l’a fait.', 'c’est'],
            ['Awa ___ trompée de chemin.', 's’est'],
            ['Le soleil ___ couché.', 's’est'],
            ['Oui, ___ vrai.', 'c’est'],
        ],
    },
    {
        band: 3,
        name: 'la/là/l’a',
        options: ['la', 'là', 'l’a', 'las'],
        why: {
            là: 'Il indique un lieu, on peut dire « ici » → là.',
            'l’a': 'On peut dire « l’avait » → l’a.',
            la: 'On peut dire « une » : c’est un déterminant → la.',
        },
        sentences: [
            ['Pose ton sac ___.', 'là'],
            ['Awa ___ vue hier.', 'l’a'],
            ['Je prends ___ balle.', 'la'],
            ['Mon cahier ? Paul ___ pris.', 'l’a'],
            ['Viens ___, mon chat !', 'là'],
            ['Ferme ___ porte.', 'la'],
            ['Cette lettre, il ___ écrite seul.', 'l’a'],
            ['Le livre est ___, sur la table.', 'là'],
            ['Elle mange ___ pomme.', 'la'],
            ['Ce dessin, maman ___ accroché au mur.', 'l’a'],
            ['Ouvre ___ fenêtre.', 'la'],
            ['Mets tes chaussures ___, près de la porte.', 'là'],
        ],
    },
    {
        band: 3,
        name: 'peu/peut/peux',
        options: ['peu', 'peut', 'peux', 'peur'],
        why: {
            peut: 'Verbe pouvoir avec il, elle, on : on peut dire « pouvait » → peut.',
            peux: 'Verbe pouvoir avec je ou tu : je peux, tu peux.',
            peu: 'On peut dire « pas beaucoup » → peu.',
        },
        sentences: [
            ['Il ___ venir demain.', 'peut'],
            ['Tu ___ m’aider ?', 'peux'],
            ['J’ai un ___ froid.', 'peu'],
            ['Je ___ courir vite.', 'peux'],
            ['Elle ___ nager.', 'peut'],
            ['Il reste ___ de pain.', 'peu'],
            ['Awa ___ lire seule.', 'peut'],
            ['Il parle très ___.', 'peu'],
            ['Est-ce que je ___ sortir ?', 'peux'],
            ['On ___ jouer dehors.', 'peut'],
            ['Attends un ___ !', 'peu'],
            ['Tu ne ___ pas entrer.', 'peux'],
        ],
    },
    {
        band: 4,
        name: 'quel/qu’elle',
        options: ['quel', 'quelle', 'qu’elle', 'quels'],
        why: {
            'qu’elle': 'On peut dire « qu’il » → qu’elle.',
            quelle: '« Quelle » va avec un nom féminin singulier.',
            quel: '« Quel » va avec un nom masculin singulier.',
            quels: '« Quels » va avec un nom masculin pluriel.',
        },
        sentences: [
            ['Je crois ___ viendra.', 'qu’elle'],
            ['Oh, ___ belle journée !', 'quelle'],
            ['Dis-moi ___ âge tu as.', 'quel'],
            ['Il faut ___ range sa chambre.', 'qu’elle'],
            ['À ___ heure part le bus ?', 'quelle'],
            ['Je sais ___ aime le chocolat.', 'qu’elle'],
            ['Tu lis ___ livre ?', 'quel'],
            ['Je pense ___ a raison.', 'qu’elle'],
            ['Dans ___ maison habites-tu ?', 'quelle'],
            ['Sais-tu ___ jour nous sommes ?', 'quel'],
            ['Je ne sais pas ___ films choisir.', 'quels'],
            ['Il dit ___ est malade.', 'qu’elle'],
        ],
    },
    {
        band: 4,
        name: 'leur/leurs',
        options: ['leur', 'leurs', 'l’heure', 'leurre'],
        why: {
            leur: '« Leur » devant un verbe (= à eux) ou devant un nom singulier : pas de s.',
            leurs: '« Leurs » + nom pluriel : plusieurs choses à eux.',
            'l’heure': 'Ici, il s’agit du moment : l’heure.',
        },
        sentences: [
            ['Les enfants prennent ___ vélos.', 'leurs'],
            ['Je ___ donne un livre.', 'leur'],
            ['Ils aiment ___ maison.', 'leur'],
            ['Les oiseaux nourrissent ___ petits.', 'leurs'],
            ['Dis-___ bonjour !', 'leur'],
            ['Mes voisins promènent ___ chien.', 'leur'],
            ['Elles rangent ___ affaires.', 'leurs'],
            ['Je ___ ai écrit une lettre.', 'leur'],
            ['Quelle est ___ du départ ?', 'l’heure'],
            ['Les élèves ouvrent ___ cahiers.', 'leurs'],
            ['Ils lavent ___ voiture.', 'leur'],
            ['Nous ___ avons parlé.', 'leur'],
        ],
    },
    {
        band: 4,
        name: 'dans/d’en',
        options: ['dans', 'd’en', 'dent', 'dents'],
        why: {
            dans: '« Dans » indique l’intérieur d’un lieu.',
            'd’en': '« D’en » = de + en (en remplace quelque chose dont on a parlé).',
            dent: 'Il s’agit d’une seule dent.',
            dents: 'Il s’agit de plusieurs dents.',
        },
        sentences: [
            ['Le chat dort ___ son panier.', 'dans'],
            ['Le bébé a une nouvelle ___.', 'dent'],
            ['Je me brosse les ___.', 'dents'],
            ['Ce secret ? Il est temps ___ parler.', 'd’en'],
            ['Mets les jouets ___ la boîte.', 'dans'],
            ['Il a mal aux ___.', 'dents'],
            ['J’ai une ___ qui bouge.', 'dent'],
            ['Les poissons nagent ___ l’eau.', 'dans'],
            ['Ce gâteau ? Elle a envie ___ manger un peu.', 'd’en'],
            ['Nous jouons ___ le jardin.', 'dans'],
            ['Du pain ? Il a besoin ___ acheter.', 'd’en'],
            ['Le dentiste soigne ma ___ cassée.', 'dent'],
        ],
    },
    {
        band: 4,
        name: 'ni/n’y',
        options: ['ni', 'n’y', 'nid', 'nie'],
        why: {
            'n’y': 'On peut dire « ne … pas là » : n’ + y → n’y.',
            ni: '« Ni » relie deux mots dans une phrase négative.',
            nid: 'Le nid est la maison de l’oiseau.',
        },
        sentences: [
            ['Je ___ vais pas.', 'n’y'],
            ['Je ne veux pas de lait ___ de sucre.', 'ni'],
            ['L’oiseau construit son ___.', 'nid'],
            ['Il ___ a personne.', 'n’y'],
            ['Il ne parle pas anglais ___ espagnol.', 'ni'],
            ['On ___ voit rien.', 'n’y'],
            ['Il ___ pense plus.', 'n’y'],
            ['Le ___ est en haut de l’arbre.', 'nid'],
            ['Elle ___ croit pas.', 'n’y'],
            ['Le jardin ? Nous ___ allons jamais.', 'n’y'],
        ],
    },
    {
        band: 4,
        name: 'si/s’y',
        options: ['si', 's’y', 'scie', 'six'],
        why: {
            's’y': '« S’y » = se + y : il s’y promène (dans ce lieu).',
            si: '« Si » exprime une condition ou veut dire « tellement ».',
            scie: 'La scie est un outil pour couper.',
            six: 'Six est un nombre.',
        },
        sentences: [
            ['Ce parc ? Il ___ promène souvent.', 's’y'],
            ['On joue ___ tu veux.', 'si'],
            ['Ce gâteau est ___ bon !', 'si'],
            ['Le bois se coupe avec une ___.', 'scie'],
            ['J’ai ___ livres.', 'six'],
            ['Sa nouvelle école ? Elle ___ sent bien.', 's’y'],
            ['Il fait ___ chaud !', 'si'],
            ['Je viendrai ___ je peux.', 'si'],
            ['Papa coupe la planche avec sa ___.', 'scie'],
            ['Il y a ___ chats dans la rue.', 'six'],
        ],
    },
    {
        band: 4,
        name: 'sans/s’en',
        options: ['sans', 's’en', 'cent', 'sang'],
        why: {
            sans: '« Sans » est le contraire de « avec ».',
            's’en': '« S’en » = se + en : il s’en va.',
            cent: 'Cent est un nombre (100).',
            sang: 'Le sang coule dans nos veines.',
        },
        sentences: [
            ['Il boit son thé ___ sucre.', 'sans'],
            ['Il ___ va.', 's’en'],
            ['Il y a ___ élèves dans l’école.', 'cent'],
            ['Le cœur pompe le ___.', 'sang'],
            ['Elle ___ souvient.', 's’en'],
            ['Il est parti ___ son manteau.', 'sans'],
            ['Il ___ moque.', 's’en'],
            ['Elle s’est coupée : il y a du ___.', 'sang'],
            ['Un jour ___ pluie.', 'sans'],
            ['Il ___ occupe.', 's’en'],
            ['Mon arrière-grand-père a ___ ans.', 'cent'],
        ],
    },
];

/** é / er / ez / ait : [verbe, complément]. */
const ER_VERBS: readonly (readonly [string, string])[] = [
    ['manger', 'une mangue'],
    ['chanter', 'une chanson'],
    ['regarder', 'un film'],
    ['dessiner', 'un chat'],
    ['laver', 'la vaisselle'],
    ['ranger', 'les jouets'],
    ['préparer', 'le repas'],
    ['porter', 'un sac'],
    ['trouver', 'un trésor'],
    ['chercher', 'la clé'],
    ['écouter', 'de la musique'],
    ['fermer', 'la porte'],
    ['ramasser', 'les feuilles'],
    ['donner', 'un cadeau'],
    ['parler', 'anglais'],
];

function erItems(): Item[] {
    const out: Item[] = [];
    for (const [inf, obj] of ER_VERBS) {
        const pp = conjugate(inf, 'passeCompose', 0).replace(/^ai /, '');
        const vous = conjugate(inf, 'present', 4);
        const ait = conjugate(inf, 'imparfait', 2);
        const opts = [inf, pp, vous, ait];
        const tests: readonly (readonly [string, string, string])[] = [
            [`Je vais ___ ${obj}.`, inf, 'Après « aller », on met l’infinitif (on peut dire « prendre ») → -er.'],
            [`Il faut ___ ${obj}.`, inf, 'Après « il faut », on met l’infinitif (on peut dire « prendre ») → -er.'],
            [`Tu as ___ ${obj}.`, pp, 'Après « avoir », c’est le participe passé (on peut dire « pris ») → -é.'],
            [`Vous ___ ${obj}.`, vous, 'Avec « vous », le verbe se termine par -ez.'],
        ];
        for (const [prompt, answer, why] of tests) {
            out.push({ band: 3, family: 'é/er/ez', prompt: `Complète : ${prompt}`, answer, distractors: opts.filter((o) => o !== answer), explanation: why });
        }
    }
    return out;
}

export const homoItems = lazy((): Item[] => {
    const out: Item[] = [];
    for (const f of FAMILIES) {
        for (const [sentence, answer] of f.sentences) {
            if (!f.options.includes(answer)) throw new Error(`HOMO ${f.name} : réponse hors options (${answer})`);
            out.push({
                band: f.band,
                family: f.name,
                prompt: `Complète : ${sentence}`,
                answer,
                distractors: f.options.filter((o) => o !== answer),
                explanation: f.why[answer] ?? `La bonne réponse est « ${answer} ».`,
            });
        }
    }
    return [...out, ...erItems()];
});
