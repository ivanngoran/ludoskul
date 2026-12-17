import { lazy, rows, type Item } from '../bank.js';

/** SPACE — Soleil, Terre, Lune, planètes, étoiles, conquête spatiale. */

const PLANETS = ['Mercure', 'Vénus', 'la Terre', 'Mars', 'Jupiter', 'Saturne', 'Uranus', 'Neptune'] as const;
const ROCKY = PLANETS.slice(0, 4);
const GIANTS = PLANETS.slice(4);

function ordinal(n: number): string {
    return n === 1 ? '1re' : `${n}e`;
}

function cap(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Les distracteurs les plus proches dans l’ordre des planètes. */
function near(i: number): string[] {
    return PLANETS.map((p, j) => ({ p, d: Math.abs(j - i) }))
        .filter((x) => x.d > 0)
        .sort((x, y) => x.d - y.d)
        .slice(0, 4)
        .map((x) => x.p);
}

function planetItems(): Item[] {
    const out: Item[] = [];
    const list = PLANETS.join(', ');
    PLANETS.forEach((p, i) => {
        out.push({
            band: 2,
            family: 'ordre',
            prompt: `Quelle est la ${ordinal(i + 1)} planète en partant du Soleil ?`,
            answer: p,
            distractors: near(i),
            explanation: `Dans l’ordre : ${list}.`,
        });
        if (i < PLANETS.length - 1) {
            const next = PLANETS[i + 1] ?? p;
            out.push({
                band: 3,
                family: 'ordre',
                prompt: `Quelle planète vient juste après ${p} en s’éloignant du Soleil ?`,
                answer: next,
                distractors: near(i + 1).filter((x) => x !== p),
                explanation: `Dans l’ordre : ${list}.`,
            });
            out.push({
                band: 3,
                family: 'ordre',
                prompt: `Quelle planète vient juste avant ${next} en partant du Soleil ?`,
                answer: p,
                distractors: near(i).filter((x) => x !== next),
                explanation: `Dans l’ordre : ${list}.`,
            });
        }
    });
    for (const g of GIANTS) {
        out.push({
            band: 3,
            family: 'type',
            prompt: 'Laquelle de ces planètes est une planète géante ?',
            answer: g,
            distractors: [...ROCKY],
            explanation: `${cap(g)} est une planète géante : Jupiter, Saturne, Uranus et Neptune sont surtout faites de gaz et de glaces.`,
        });
    }
    for (const r of ROCKY) {
        out.push({
            band: 3,
            family: 'type',
            prompt: 'Laquelle de ces planètes est une planète rocheuse ?',
            answer: r,
            distractors: [...GIANTS],
            explanation: 'Mercure, Vénus, la Terre et Mars sont les quatre planètes rocheuses, les plus proches du Soleil.',
        });
    }
    return out;
}

const BAND_1 = rows(1, 'ciel', [
    ['Quelle étoile nous éclaire le jour ?', 'le Soleil', 'la Lune|Mars|l’étoile polaire', 'Le Soleil est une étoile : il produit lumière et chaleur.', '☀️'],
    ['Sur quelle planète vivons-nous ?', 'la Terre', 'la Lune|le Soleil|Mars', 'Nous vivons sur la Terre, la 3e planète du système solaire.', '🌍'],
    ['Quel astre voit-on souvent la nuit, rond ou en croissant ?', 'la Lune', 'le Soleil|un arc-en-ciel|un nuage', 'La Lune change de forme au fil du mois.', '🌙'],
    ['Le Soleil est…', 'une étoile', 'une planète|un satellite|un nuage', 'Le Soleil est une étoile, la plus proche de nous.', '☀️'],
    ['Autour de quel astre la Lune tourne-t-elle ?', 'la Terre', 'Mars|Jupiter|Vénus', 'La Lune est le satellite naturel de la Terre.', '🌙'],
    ['Autour de quel astre la Terre tourne-t-elle ?', 'le Soleil', 'la Lune|Mars|Jupiter', 'La Terre fait le tour du Soleil en un an.', '🌍'],
    ['Combien de temps met la Terre pour faire un tour sur elle-même ?', 'environ 24 heures', 'environ 1 heure|environ 1 semaine|environ 1 an', 'Un tour sur elle-même, c’est une journée : un jour et une nuit.'],
    ['Combien de temps met la Terre pour faire le tour du Soleil ?', 'environ un an', 'environ un jour|environ une semaine|environ un mois', 'Un tour complet autour du Soleil dure environ 365 jours.'],
    ['Pourquoi y a-t-il le jour et la nuit ?', 'la Terre tourne sur elle-même', 'le Soleil s’éteint le soir|la Lune cache le Soleil|les nuages cachent le Soleil', 'Le côté tourné vers le Soleil a le jour, l’autre a la nuit.'],
    ['La nuit, où est passé le Soleil ?', 'il éclaire l’autre côté de la Terre', 'il est éteint|il dort sous la mer|il est caché par la Lune', 'Quand il fait nuit chez nous, il fait jour de l’autre côté de la Terre.'],
    ['Combien de saisons y a-t-il en France ?', '4', '2|3|6', 'Printemps, été, automne, hiver. Près de l’équateur, on parle plutôt de saison sèche et de saison des pluies.'],
    ['Quelle est la saison la plus chaude en France ?', 'l’été', 'l’hiver|l’automne|le printemps', 'En été, les jours sont longs et le Soleil monte haut.'],
    ['Quelle est la saison la plus froide en France ?', 'l’hiver', 'l’été|le printemps|l’automne', 'En hiver, les jours sont courts et le Soleil reste bas.'],
    ['Quelle saison vient après l’hiver ?', 'le printemps', 'l’automne|l’été|l’hiver encore', 'Hiver, printemps, été, automne.'],
    ['Quelle saison vient après le printemps ?', 'l’été', 'l’hiver|l’automne|le printemps encore', 'Printemps, été, automne, hiver.'],
    ['Quelle saison vient après l’été ?', 'l’automne', 'le printemps|l’hiver|l’été encore', 'Été, automne, hiver, printemps.'],
    ['Quelle saison vient après l’automne ?', 'l’hiver', 'l’été|le printemps|l’automne encore', 'Automne, hiver, printemps, été.'],
    ['Que voit-on dans le ciel la nuit quand il n’y a pas de nuages ?', 'des étoiles', 'le Soleil|un arc-en-ciel|la pluie', 'Les étoiles sont là aussi le jour, mais le Soleil les cache.', '⭐'],
    ['Pourquoi ne voit-on pas les étoiles le jour ?', 'la lumière du Soleil est trop forte', 'elles s’éteignent|elles dorment|elles tombent', 'Le ciel est trop lumineux le jour pour voir les étoiles.', '⭐'],
    ['Avec quel instrument regarde-t-on les étoiles de près ?', 'un télescope', 'un microscope|un stéthoscope|un thermomètre', 'Le télescope grossit les objets très lointains.', '🔭'],
    ['Comment s’appelle une personne qui voyage dans l’espace ?', 'un astronaute', 'un pilote de course|un plongeur|un jardinier', 'On dit aussi cosmonaute ou spationaute.', '🚀'],
    ['Avec quoi les astronautes partent-ils dans l’espace ?', 'une fusée', 'un bateau|un train|un vélo', 'Une fusée est assez puissante pour quitter l’atmosphère.', '🚀'],
    ['Que porte un astronaute pour sortir dans l’espace ?', 'une combinaison spatiale', 'un maillot de bain|un imperméable|un pyjama', 'La combinaison lui donne de l’air et le protège.', '🚀'],
    ['Quelle est la forme de la Terre ?', 'une boule', 'un cube|une assiette plate|une pyramide', 'La Terre est presque une sphère, un peu aplatie aux pôles.', '🌍'],
    ['Vue de l’espace, la Terre paraît surtout…', 'bleue', 'rouge|violette|jaune', 'Les océans couvrent environ 70 % de la Terre : c’est la planète bleue.', '🌍'],
    ['Pourquoi ne faut-il jamais regarder le Soleil en face ?', 'cela abîme les yeux', 'cela donne faim|cela fait pousser les cheveux|cela rend invisible', 'La lumière du Soleil peut brûler l’œil, même avec des lunettes de soleil.', '😎'],
    ['À quel moment le Soleil se lève-t-il ?', 'le matin', 'le soir|à minuit|l’après-midi', 'Le lever du Soleil marque le début du jour.', '🌅'],
    ['À quel moment le Soleil se couche-t-il ?', 'le soir', 'le matin|à midi|à minuit', 'Après le coucher du Soleil vient la nuit.'],
    ['À quel moment de la journée le Soleil est-il le plus haut ?', 'vers midi', 'le matin tôt|le soir|à minuit', 'Vers midi, le Soleil est au plus haut dans le ciel.', '☀️'],
    ['Quel astre change d’aspect : pleine, croissant, quartier ?', 'la Lune', 'le Soleil|la Terre|une étoile', 'Ce sont les phases de la Lune.', '🌙'],
    ['Comment appelle-t-on la Lune quand on la voit toute ronde ?', 'la pleine lune', 'la nouvelle lune|le croissant|le premier quartier', 'À la pleine lune, toute la face éclairée est tournée vers nous.', '🌕'],
    ['Quand la Lune ressemble à une fine banane, c’est…', 'un croissant', 'la pleine lune|une éclipse|une comète', 'On voit seulement un fin morceau éclairé.', '🌙'],
    ['Comparé à la Terre, le Soleil est…', 'beaucoup plus grand', 'plus petit|de la même taille|à peine plus grand', 'Plus d’un million de Terres tiendraient dans le Soleil.', '☀️'],
    ['Pourquoi le Soleil paraît-il petit dans le ciel ?', 'il est très loin', 'il est minuscule|il est caché|il est tout près', 'Le Soleil est à environ 150 millions de kilomètres.', '☀️'],
    ['Que donne le Soleil à la Terre ?', 'la lumière et la chaleur', 'la pluie et la neige|la nuit|le sable', 'Sans le Soleil, pas de vie sur Terre.', '☀️'],
    ['Quel astre aide les plantes à pousser grâce à sa lumière ?', 'le Soleil', 'la Lune|les étoiles|Mars', 'Les plantes utilisent la lumière du Soleil pour fabriquer leur nourriture.', '🌱'],
    ['Combien de mois y a-t-il dans une année ?', '12', '10|7|52', 'En un an, la Terre fait le tour du Soleil.'],
    ['Combien d’heures y a-t-il dans une journée entière ?', '24', '12|10|60', 'Une journée de 24 heures, c’est un jour et une nuit.'],
    ['Quelle planète appelle-t-on la planète rouge ?', 'Mars', 'Vénus|la Terre|Jupiter', 'Son sol est couvert de poussière rouge.'],
    ['Combien de lunes (satellites naturels) a la Terre ?', '1', '0|2|4', 'La Terre n’a qu’un satellite naturel : la Lune.', '🌙'],
    ['Que voit-on à la surface de la Lune ?', 'des cratères', 'des forêts|des rivières|des villes', 'Les cratères sont des trous laissés par des chutes de roches.', '🌕'],
    ['Quel est l’astre le plus proche de la Terre ?', 'la Lune', 'le Soleil|Mars|Vénus', 'La Lune est à environ 384 000 kilomètres.', '🌙'],
]);

const BAND_2 = rows(2, 'systeme', [
    ['Combien y a-t-il de planètes dans le système solaire ?', '8', '7|9|12', 'Mercure, Vénus, la Terre, Mars, Jupiter, Saturne, Uranus et Neptune.'],
    ['Quelle est la plus grosse planète du système solaire ?', 'Jupiter', 'Saturne|la Terre|Neptune', 'Plus de 1 000 Terres tiendraient dans Jupiter.'],
    ['Quelle est la planète la plus proche du Soleil ?', 'Mercure', 'Vénus|la Terre|Mars', 'Mercure est la 1re planète en partant du Soleil.'],
    ['Quelle est la planète la plus éloignée du Soleil ?', 'Neptune', 'Uranus|Saturne|Jupiter', 'Depuis 2006, Pluton n’est plus comptée parmi les planètes.'],
    ['Quelle planète a de grands anneaux très visibles ?', 'Saturne', 'Mars|Mercure|Vénus', 'Les anneaux de Saturne sont faits de glace et de roches.', '🪐'],
    ['Sur quelle planète sait-on qu’il y a de la vie ?', 'la Terre', 'Mars|Vénus|Jupiter', 'La Terre a de l’eau liquide, de l’air et une bonne température.', '🌍'],
    ['De quel côté le Soleil se lève-t-il ?', 'à l’est', 'à l’ouest|au nord|au sud', 'Le Soleil se lève à l’est et se couche à l’ouest.', '🌅'],
    ['De quel côté le Soleil se couche-t-il ?', 'à l’ouest', 'à l’est|au nord|au sud', 'Le Soleil se lève à l’est et se couche à l’ouest.'],
    ['Quel point cardinal est à l’opposé du nord ?', 'le sud', 'l’est|l’ouest|le nord-est', 'Nord et sud sont opposés, comme est et ouest.'],
    ['Quel objet indique le nord grâce à son aiguille aimantée ?', 'une boussole', 'un thermomètre|un télescope|une balance', 'L’aiguille de la boussole pointe vers le nord.', '🧭'],
    ['Qui a marché le premier sur la Lune ?', 'Neil Armstrong', 'Youri Gagarine|Thomas Pesquet|Christophe Colomb', 'Neil Armstrong a posé le pied sur la Lune en juillet 1969.', '🌕'],
    ['En quelle année des humains ont-ils marché sur la Lune pour la première fois ?', '1969', '1929|1999|2009', 'C’était la mission Apollo 11, en juillet 1969.', '🌕'],
    ['Qui a été le premier humain à voyager dans l’espace ?', 'Youri Gagarine', 'Neil Armstrong|Thomas Pesquet|Louis Pasteur', 'Youri Gagarine a fait le tour de la Terre le 12 avril 1961.', '🚀'],
    ['Qui est Thomas Pesquet ?', 'un astronaute français', 'un footballeur|un peintre|un roi de France', 'Il a séjourné deux fois dans la Station spatiale internationale.', '🚀'],
    ['Pourquoi la Lune brille-t-elle la nuit ?', 'elle renvoie la lumière du Soleil', 'elle fabrique sa propre lumière|elle brûle comme un feu|elle est couverte d’ampoules', 'La Lune n’a pas de lumière à elle : elle est éclairée par le Soleil.', '🌕'],
    ['Combien de temps environ sépare deux pleines lunes ?', 'environ un mois', 'environ une semaine|environ un an|environ un jour', 'Il faut environ 29 jours et demi pour revoir une pleine lune.', '🌕'],
    ['Comment appelle-t-on le Soleil et tout ce qui tourne autour de lui ?', 'le système solaire', 'la Voie lactée|une constellation|l’atmosphère', 'Planètes, lunes, astéroïdes et comètes forment le système solaire.'],
    ['Comment s’appelle notre galaxie ?', 'la Voie lactée', 'Andromède|la Grande Ourse|le système solaire', 'La Voie lactée contient des milliards d’étoiles, dont le Soleil.'],
    ['Qu’est-ce qu’une constellation ?', 'un groupe d’étoiles qui forme un dessin', 'une planète géante|une fusée|un nuage de pluie', 'La Grande Ourse et Orion sont des constellations.', '⭐'],
    ['Quelle constellation contient des étoiles en forme de casserole ?', 'la Grande Ourse', 'Orion|la Croix du Sud|Cassiopée', 'Sept étoiles brillantes de la Grande Ourse dessinent une casserole.'],
    ['Que doit emporter un astronaute pour respirer sur la Lune ?', 'de l’oxygène', 'de l’eau gazeuse|du sable|un parapluie', 'Il n’y a pas d’air sur la Lune.'],
    ['Quand notre ombre est-elle la plus courte ?', 'vers midi', 'le matin tôt|le soir|juste avant la nuit', 'Le Soleil est alors au plus haut : l’ombre raccourcit.'],
    ['Combien de jours compte une année ordinaire ?', '365', '100|52|12', 'Une année ordinaire a 365 jours.'],
    ['Combien de jours compte une année bissextile ?', '366', '365|360|400', 'Tous les 4 ans environ, on ajoute le 29 février.'],
    ['Comment s’appelle le satellite naturel de la Terre ?', 'la Lune', 'le Soleil|Mars|Vénus', 'La Lune tourne autour de la Terre en environ 27 jours.', '🌙'],
    ['Pourquoi fait-il plus chaud à midi que le matin ?', 'le Soleil est plus haut dans le ciel', 'le Soleil est plus près de la Terre|la Lune est couchée|le vent s’arrête', 'Plus le Soleil est haut, plus ses rayons chauffent fort.', '☀️'],
    ['Qu’est-ce qu’une étoile ?', 'une boule de gaz très chaude qui brille', 'une planète froide|un morceau de Lune|un trou dans le ciel', 'Une étoile produit sa propre lumière, comme le Soleil.', '⭐'],
    ['Quelle est l’étoile la plus proche de la Terre ?', 'le Soleil', 'l’étoile polaire|Sirius|la Lune', 'Le Soleil est une étoile, et c’est la plus proche de nous.', '☀️'],
    ['Quelle planète appelle-t-on « l’étoile du berger » ?', 'Vénus', 'Mars|Jupiter|Saturne', 'Vénus brille fort le soir ou le matin : ce n’est pas une étoile.'],
    ['Qu’est-ce qu’un satellite artificiel ?', 'un engin construit par l’homme qui tourne autour de la Terre', 'une étoile|une planète naine|une comète', 'Des milliers de satellites artificiels tournent autour de la Terre.', '🛰️'],
    ['À quoi servent certains satellites artificiels ?', 'à prévoir la météo et à communiquer', 'à arroser les champs|à éclairer les rues|à faire pleuvoir', 'Météo, GPS, télévision, téléphone : les satellites rendent bien des services.', '🛰️'],
    ['Où des astronautes vivent-ils plusieurs mois en tournant autour de la Terre ?', 'dans la Station spatiale internationale', 'sur la Lune|sur Mars|sur le Soleil', 'La Station spatiale tourne à environ 400 km au-dessus de nous.', '🚀'],
    ['Comment appelle-t-on la ligne où le ciel semble toucher la terre ?', 'l’horizon', 'l’équateur|l’orbite|le méridien', 'Le Soleil se lève et se couche sur l’horizon.', '🌅'],
    ['Comment s’appelle le chemin d’une planète autour du Soleil ?', 'son orbite', 'son horizon|son axe|son équateur', 'La Terre suit son orbite autour du Soleil en un an.'],
]);

const BAND_3 = rows(3, 'astre', [
    ['Quelle est la planète la plus chaude du système solaire ?', 'Vénus', 'Mercure|Mars|la Terre', 'Vénus est plus chaude que Mercure : son épaisse atmosphère retient la chaleur.'],
    ['Quelle est la plus petite planète du système solaire ?', 'Mercure', 'Mars|Vénus|la Terre', 'Mercure est la plus petite des 8 planètes.'],
    ['Depuis 2006, Pluton est classée comme…', 'une planète naine', 'une étoile|un satellite de la Terre|une comète', 'Pluton n’a pas « fait le ménage » sur son orbite : beaucoup d’autres petits objets y tournent avec elle.'],
    ['Quelle planète possède la Grande Tache rouge, une énorme tempête ?', 'Jupiter', 'Mars|Saturne|Mercure', 'La Grande Tache rouge est une tempête plus large que la Terre.'],
    ['Quelle est la plus grande planète rocheuse ?', 'la Terre', 'Mars|Vénus|Mercure', 'Vénus est un peu plus petite que la Terre.'],
    ['Pourquoi y a-t-il des saisons ?', 'l’axe de la Terre est penché', 'la Terre s’approche puis s’éloigne beaucoup du Soleil|la Lune cache le Soleil|le Soleil s’éteint parfois', 'Selon la période, chaque moitié de la Terre reçoit les rayons plus ou moins droits.'],
    ['Vers le 21 juin, dans l’hémisphère Nord, c’est le jour…', 'le plus long de l’année', 'le plus court de l’année|sans soleil|de la pleine lune', 'C’est le solstice d’été dans l’hémisphère Nord.'],
    ['Vers le 21 décembre, dans l’hémisphère Nord, c’est le jour…', 'le plus court de l’année', 'le plus long de l’année|sans nuit|de la pleine lune', 'C’est le solstice d’hiver dans l’hémisphère Nord.'],
    ['Que se passe-t-il pendant une éclipse de Soleil ?', 'la Lune passe devant le Soleil', 'la Terre passe devant le Soleil|le Soleil s’éteint|un nuage cache le Soleil', 'La Lune cache le Soleil et fait de l’ombre sur la Terre.'],
    ['Que se passe-t-il pendant une éclipse de Lune ?', 'l’ombre de la Terre couvre la Lune', 'la Lune s’éteint|le Soleil passe devant la Lune|un nuage cache la Lune', 'La Terre se place entre le Soleil et la Lune.', '🌕'],
    ['Qu’est-ce qu’une étoile filante ?', 'une poussière qui brûle en entrant dans l’atmosphère', 'une étoile qui tombe|une planète qui explose|un avion', 'Ce n’est pas une étoile : c’est une petite poussière de l’espace.'],
    ['Qu’est-ce qu’une comète ?', 'une boule de glace et de poussière avec une queue', 'une étoile qui tombe|une planète géante|un satellite artificiel', 'Près du Soleil, la glace de la comète forme une longue queue.', '☄️'],
    ['Quel animal a été le premier à tourner autour de la Terre, en 1957 ?', 'une chienne, Laïka', 'un chat|un singe|une souris', 'Laïka a voyagé à bord de Spoutnik 2.'],
    ['Comment s’appelait le premier satellite artificiel, lancé en 1957 ?', 'Spoutnik', 'Apollo|Hubble|Ariane', 'Spoutnik 1 a été lancé par l’Union soviétique.', '🛰️'],
    ['Dans la Station spatiale, les astronautes…', 'flottent en apesanteur', 'marchent normalement|nagent dans l’eau|volent avec des ailes', 'La station tombe sans cesse autour de la Terre : tout flotte à bord.', '🚀'],
    ['Comment s’appelle la couche d’air qui entoure la Terre ?', 'l’atmosphère', 'l’orbite|la croûte|le noyau', 'L’atmosphère nous permet de respirer et nous protège.'],
    ['Combien de temps la Lune met-elle environ pour faire le tour de la Terre ?', 'environ un mois', 'environ un jour|environ une semaine|environ un an', 'Elle met environ 27 jours.', '🌙'],
    ['Pourquoi le ciel est-il noir sur la Lune, même le jour ?', 'il n’y a pas d’atmosphère', 'le Soleil y est éteint|il y a trop de nuages|la Lune est peinte en noir', 'Sur Terre, c’est l’air qui rend le ciel bleu.', '🌕'],
    ['Pourquoi les traces de pas des astronautes sont-elles encore sur la Lune ?', 'il n’y a ni vent ni pluie', 'des robots les gardent|elles sont gravées dans le béton|il y neige tous les jours', 'Sans vent ni pluie, rien n’efface les traces.', '🌕'],
    ['Quelle mission a déposé les premiers humains sur la Lune ?', 'Apollo 11', 'Spoutnik 1|Ariane 5|Hubble', 'Apollo 11 s’est posée sur la Lune en juillet 1969.', '🚀'],
    ['Comment s’appelle la fusée européenne lancée depuis la Guyane ?', 'Ariane', 'Apollo|Spoutnik|Hubble', 'Les fusées Ariane décollent de Kourou, près de l’équateur.', '🚀'],
    ['Quelle force nous retient au sol et fait tomber les objets ?', 'la gravité', 'le magnétisme|le vent|l’électricité', 'La gravité attire les objets vers le centre de la Terre.'],
    ['Quel savant a proposé que la Terre tourne autour du Soleil ?', 'Copernic', 'Ptolémée|Jules Verne|Louis Pasteur', 'Au XVIe siècle, Copernic place le Soleil au centre.'],
    ['Qui a découvert des lunes de Jupiter avec une lunette en 1610 ?', 'Galilée', 'Copernic|Newton|Einstein', 'Galilée a été l’un des premiers à pointer une lunette vers le ciel.', '🔭'],
]);

const BAND_4 = rows(4, 'univers', [
    ['Une année-lumière, c’est…', 'une distance', 'une durée|une vitesse|une masse', 'C’est la distance parcourue par la lumière en un an.'],
    ['Combien de temps la lumière du Soleil met-elle pour arriver sur Terre ?', 'environ 8 minutes', 'environ 8 secondes|environ 8 heures|environ 8 jours', 'La lumière parcourt 150 millions de kilomètres en 8 minutes environ.', '☀️'],
    ['Quelle est la vitesse de la lumière environ ?', '300 000 km par seconde', '300 km par seconde|3 000 km par heure|30 km par heure', 'Rien ne va plus vite que la lumière.'],
    ['Quelle est la distance moyenne entre la Terre et le Soleil ?', 'environ 150 millions de km', 'environ 150 000 km|environ 1,5 million de km|environ 15 milliards de km', 'On appelle cette distance l’unité astronomique.'],
    ['Quelle est la distance moyenne entre la Terre et la Lune ?', 'environ 384 000 km', 'environ 3 840 km|environ 38 millions de km|environ 384 km', 'Les astronautes d’Apollo ont mis environ 3 jours pour y aller.', '🌙'],
    ['Pourquoi voit-on toujours la même face de la Lune ?', 'elle tourne sur elle-même au même rythme qu’autour de la Terre', 'elle ne tourne pas du tout|la Terre cache l’autre face|ses deux faces sont identiques', 'Un tour sur elle-même et un tour de la Terre prennent le même temps.', '🌕'],
    ['Quelle planète tourne comme couchée sur le côté ?', 'Uranus', 'Neptune|Mars|Vénus', 'L’axe d’Uranus est presque à plat.'],
    ['Quelle est l’étoile la plus proche après le Soleil ?', 'Proxima du Centaure', 'Sirius|l’étoile polaire|Bételgeuse', 'Elle est à environ 4,2 années-lumière.', '⭐'],
    ['Quelle direction l’étoile polaire indique-t-elle ?', 'le nord', 'le sud|l’est|l’ouest', 'L’étoile polaire reste presque fixe au-dessus du pôle Nord.', '⭐'],
    ['Quelle constellation aide à trouver le sud dans l’hémisphère Sud ?', 'la Croix du Sud', 'la Grande Ourse|l’étoile polaire|Cassiopée', 'La Croix du Sud est visible depuis l’hémisphère Sud.', '⭐'],
    ['Quel est le plus gros satellite naturel du système solaire ?', 'Ganymède', 'la Lune|Phobos|Europe', 'Ganymède, une lune de Jupiter, est plus grande que Mercure.'],
    ['Combien de satellites naturels a Mars ?', '2', '0|1|27', 'Ce sont Phobos et Déimos, deux petites lunes.'],
    ['Quel est le plus haut volcan connu du système solaire ?', 'Olympus Mons, sur Mars', 'le mont Everest|le Kilimandjaro|le mont Fuji', 'Olympus Mons mesure plus de 20 km de haut.'],
    ['Qu’est-ce que Hubble ?', 'un télescope spatial', 'une fusée|une planète|une station spatiale', 'Lancé en 1990, Hubble photographie l’Univers depuis l’espace.', '🔭'],
    ['Quel télescope spatial, lancé en 2021, observe surtout en infrarouge ?', 'James Webb', 'Hubble|Spoutnik|Ariane', 'Le télescope James Webb observe les galaxies très lointaines.', '🔭'],
    ['Quel âge a environ le système solaire ?', 'environ 4,6 milliards d’années', 'environ 6 000 ans|environ 4,6 millions d’années|environ 460 milliards d’années', 'Le Soleil et les planètes sont nés d’un nuage de gaz et de poussière.'],
    ['Quel âge les scientifiques donnent-ils à l’Univers ?', 'environ 13,8 milliards d’années', 'environ 4 600 ans|environ 1 million d’années|environ 500 milliards d’années', 'C’est l’âge estimé depuis le Big Bang.'],
    ['La Voie lactée est…', 'une galaxie', 'une étoile|une planète|une constellation', 'Notre galaxie compte des centaines de milliards d’étoiles.'],
    ['Quelle grande galaxie spirale est la plus proche de la Voie lactée ?', 'Andromède', 'la Grande Ourse|Orion|Sirius', 'Andromède est à environ 2,5 millions d’années-lumière.'],
    ['Où se trouve la ceinture principale d’astéroïdes ?', 'entre Mars et Jupiter', 'entre la Terre et Mars|entre Saturne et Uranus|entre Mercure et Vénus', 'Des millions de roches y tournent autour du Soleil.'],
    ['Quelle planète naine se trouve dans la ceinture d’astéroïdes ?', 'Cérès', 'Pluton|Ganymède|Titan', 'Cérès est le plus gros objet de la ceinture d’astéroïdes.'],
    ['Sur la Lune, la pesanteur est…', 'environ 6 fois plus faible que sur Terre', 'environ 2 fois plus forte|identique à celle de la Terre|nulle', 'C’est pourquoi les astronautes faisaient de grands bonds.', '🌕'],
    ['Qu’est-ce qui cause surtout les marées ?', 'l’attraction de la Lune', 'le vent|les bateaux|la pluie', 'Le Soleil joue aussi un rôle, plus faible.', '🌊'],
    ['Quel savant a énoncé la loi de la gravitation universelle ?', 'Isaac Newton', 'Galilée|Copernic|Charles Darwin', 'Newton l’a publiée en 1687.'],
    ['Comment appelle-t-on les deux moments où le jour et la nuit durent à peu près autant ?', 'les équinoxes', 'les solstices|les éclipses|les marées', 'Les équinoxes ont lieu vers le 20 mars et le 22 septembre.'],
    ['Comment appelle-t-on le jour le plus long ou le plus court de l’année ?', 'le solstice', 'l’équinoxe|l’éclipse|la marée', 'Il y a deux solstices par an, en juin et en décembre.'],
    ['Qui a été la première femme à voyager dans l’espace, en 1963 ?', 'Valentina Terechkova', 'Marie Curie|Claudie Haigneré|Ada Lovelace', 'Elle a fait 48 fois le tour de la Terre.', '🚀'],
    ['Qui a été la première Française à aller dans l’espace, en 1996 ?', 'Claudie Haigneré', 'Valentina Terechkova|Marie Curie|Simone Veil', 'Médecin et astronaute, elle est allée à bord de la station Mir puis de la Station spatiale internationale.', '🚀'],
    ['Où naissent les étoiles ?', 'dans des nuages de gaz et de poussière', 'dans les océans|au centre de la Terre|dans les comètes', 'Ces nuages s’appellent des nébuleuses.', '⭐'],
    ['Dans des milliards d’années, le Soleil deviendra…', 'une géante rouge', 'un trou noir|une planète|une comète', 'Le Soleil n’est pas assez massif pour devenir un trou noir.', '☀️'],
    ['Qu’est-ce qu’un trou noir ?', 'un astre dont même la lumière ne peut s’échapper', 'un trou dans la Terre|une planète sombre|un nuage de fumée', 'Sa gravité est si forte que rien ne s’en échappe.'],
    ['Quelle est la température à la surface du Soleil ?', 'environ 5 500 °C', 'environ 100 °C|environ 550 °C|environ 55 millions de °C', 'Le cœur du Soleil est bien plus chaud : environ 15 millions de °C.', '☀️'],
    ['Pourquoi Mars est-elle rouge ?', 'son sol contient de l’oxyde de fer (de la rouille)', 'elle est très chaude|elle est couverte de lave|elle reflète le coucher du Soleil', 'Cette poussière rouillée couvre toute la planète.'],
    ['Quel robot de la NASA, arrivé sur Mars en 2021, emportait un petit hélicoptère ?', 'Perseverance', 'Hubble|Spoutnik|Apollo 11', 'L’hélicoptère Ingenuity a été le premier à voler sur une autre planète.'],
    ['Comment appelle-t-on la distance moyenne Terre-Soleil prise comme unité ?', 'l’unité astronomique', 'l’année-lumière|le mètre|le nœud', 'Une unité astronomique vaut environ 150 millions de km.'],
    ['Pourquoi ajoute-t-on un 29 février tous les 4 ans environ ?', 'l’année dure environ 365 jours et un quart', 'pour avoir plus de vacances|la Lune le demande|février est trop froid', 'Quatre quarts de jour font un jour entier tous les 4 ans.'],
    ['Quelle planète met le plus de temps à faire le tour du Soleil ?', 'Neptune', 'Mercure|la Terre|Mars', 'Une année sur Neptune dure environ 165 années terrestres.'],
    ['Quelle planète fait le tour du Soleil le plus vite ?', 'Mercure', 'Neptune|Jupiter|la Terre', 'Une année sur Mercure dure seulement 88 jours.'],
    ['De quels gaz le Soleil est-il surtout fait ?', 'l’hydrogène et l’hélium', 'l’oxygène et l’azote|le dioxyde de carbone|la vapeur d’eau', 'Dans son cœur, l’hydrogène se transforme en hélium en libérant de l’énergie.', '☀️'],
    ['Quel gaz compose surtout l’air de la Terre ?', 'l’azote', 'le dioxygène|le dioxyde de carbone|l’hélium', 'L’air contient environ 78 % d’azote et 21 % de dioxygène.'],
    ['Quelle couche de l’atmosphère nous protège des rayons ultraviolets ?', 'la couche d’ozone', 'la croûte terrestre|le noyau|la ceinture d’astéroïdes', 'L’ozone filtre une grande partie des UV du Soleil.'],
]);

export const spaceItems = lazy((): Item[] => [...planetItems(), ...BAND_1, ...BAND_2, ...BAND_3, ...BAND_4]);
