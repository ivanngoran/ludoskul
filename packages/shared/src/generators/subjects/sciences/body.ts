import { lazy, rows, type Band, type Item } from '../bank.js';

/** BODY — organes et fonctions, sens, squelette, dents, sang, respiration, digestion, alimentation, santé. */

/** [organe, « à quoi sert », question inverse, tranche]. */
const ORGANS: readonly (readonly [string, string, string, Band])[] = [
    ['le cœur', 'à pomper le sang dans tout le corps', 'Quel organe pompe le sang dans tout le corps ?', 1],
    ['les poumons', 'à respirer', 'Quels organes nous permettent de respirer ?', 1],
    ['l’estomac', 'à brasser et digérer les aliments', 'Quel organe, en forme de poche, brasse les aliments ?', 1],
    ['le cerveau', 'à penser et à commander le corps', 'Quel organe commande tout le corps ?', 1],
    ['la peau', 'à protéger le corps et à sentir le toucher', 'Quel organe recouvre et protège tout le corps ?', 2],
    ['les muscles', 'à faire bouger le corps', 'Qu’est-ce qui tire sur les os pour faire bouger le corps ?', 2],
    ['le squelette', 'à soutenir le corps', 'Quel ensemble d’os soutient le corps ?', 2],
    ['les reins', 'à filtrer le sang et fabriquer l’urine', 'Quels organes fabriquent l’urine ?', 3],
    ['la vessie', 'à stocker l’urine', 'Quel organe stocke l’urine avant qu’on aille aux toilettes ?', 3],
    ['l’œsophage', 'à conduire les aliments jusqu’à l’estomac', 'Quel tuyau conduit les aliments de la bouche à l’estomac ?', 3],
    ['l’intestin grêle', 'à faire passer les nutriments dans le sang', 'Dans quel organe les nutriments passent-ils surtout dans le sang ?', 3],
    ['le foie', 'à fabriquer la bile et stocker des réserves', 'Quel organe fabrique la bile ?', 4],
    ['le diaphragme', 'à faire entrer l’air dans les poumons', 'Quel muscle, sous les poumons, aide à respirer ?', 4],
    ['le pancréas', 'à fabriquer l’insuline', 'Quel organe fabrique l’insuline ?', 4],
    ['le gros intestin', 'à absorber l’eau des restes d’aliments', 'Quel organe absorbe l’eau des restes d’aliments ?', 4],
];

function cap(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

function organItems(): Item[] {
    const out: Item[] = [];
    ORGANS.forEach(([organ, useFor, reverse, band], i) => {
        const verb = organ.startsWith('les ') ? 'servent' : 'sert';
        const others = ORGANS.filter((_, j) => j !== i);
        const explanation = `${cap(organ)} ${verb} ${useFor}.`;
        out.push({
            band,
            family: 'organe',
            prompt: `À quoi ${verb} ${organ} ?`,
            answer: useFor,
            distractors: others.filter((_, j) => (j + i) % 2 === 0).map((o) => o[1]),
            explanation,
        });
        out.push({
            band,
            family: 'organe',
            prompt: reverse,
            answer: organ,
            distractors: others.filter((_, j) => (j + i) % 2 === 1).map((o) => o[0]),
            explanation,
        });
    });
    return out;
}

const SENSES = rows(1, 'sens', [
    ['Avec quel organe sent-on les odeurs ?', 'le nez', 'les oreilles|la langue|les yeux', 'L’odorat est le sens du nez.', '👃'],
    ['Avec quel organe entend-on les sons ?', 'les oreilles', 'le nez|la langue|la peau', 'L’ouïe est le sens des oreilles.', '👂'],
    ['Avec quel organe voit-on ?', 'les yeux', 'le nez|les oreilles|la langue', 'La vue est le sens des yeux.', '👁️'],
    ['Avec quel organe sent-on le goût des aliments ?', 'la langue', 'le nez|les yeux|les oreilles', 'Le goût est le sens de la langue.', '👅'],
    ['Quel organe permet de sentir le chaud, le froid et le doux ?', 'la peau', 'les oreilles|les yeux|le nez', 'Le toucher est le sens de la peau.', '✋'],
    ['Quel sens utilise-t-on avec les yeux ?', 'la vue', 'l’ouïe|l’odorat|le goût', 'Les yeux servent à voir : c’est la vue.', '👁️'],
    ['Quel sens utilise-t-on avec les oreilles ?', 'l’ouïe', 'la vue|le toucher|le goût', 'Les oreilles servent à entendre : c’est l’ouïe.', '👂'],
    ['Quel sens utilise-t-on avec le nez ?', 'l’odorat', 'la vue|l’ouïe|le toucher', 'Le nez sert à sentir les odeurs : c’est l’odorat.', '👃'],
    ['Quel sens utilise-t-on avec la langue ?', 'le goût', 'l’ouïe|la vue|l’odorat', 'La langue reconnaît le sucré, le salé, l’acide, l’amer.', '👅'],
    ['Quel sens utilise-t-on avec la peau ?', 'le toucher', 'le goût|l’ouïe|la vue', 'La peau sent le contact, le chaud et le froid.', '✋'],
    ['Combien avons-nous de sens ?', '5', '3|4|7', 'La vue, l’ouïe, l’odorat, le goût et le toucher.'],
]);

const FACTS_1 = rows(1, 'sante', [
    ['Quand faut-il se laver les mains ?', 'avant de manger', 'après avoir mangé seulement|une fois par semaine|jamais', 'Se laver les mains avant de manger enlève les microbes.', '🧼'],
    ['Combien de fois par jour faut-il se brosser les dents ?', 'au moins 2 fois', 'une fois par semaine|jamais|une fois par mois', 'On se brosse les dents matin et soir, au moins 2 fois par jour.'],
    ['Que faut-il boire quand on a soif ?', 'de l’eau', 'du soda|du sirop pur|du café', 'L’eau est la meilleure boisson pour le corps.', '💧'],
    ['Pourquoi faut-il bien dormir ?', 'pour grandir et reprendre des forces', 'pour avoir faim|pour être fatigué|pour avoir froid', 'Pendant le sommeil, le corps grandit et se repose.', '😴'],
    ['Que protège le crâne ?', 'le cerveau', 'le cœur|l’estomac|les poumons', 'Le crâne est une boîte d’os qui protège le cerveau.'],
    ['Que protègent les côtes ?', 'le cœur et les poumons', 'le cerveau|les pieds|les dents', 'Les côtes forment une cage autour du cœur et des poumons.'],
    ['Où se trouve le cœur ?', 'dans la poitrine', 'dans la tête|dans le pied|dans le bras', 'Le cœur est dans la poitrine, un peu à gauche.', '❤️'],
    ['Que fait le cœur quand on court ?', 'il bat plus vite', 'il s’arrête|il bat moins vite|il change de place', 'Pendant l’effort, le cœur bat plus vite pour envoyer plus de sang.'],
    ['Que respire-t-on pour vivre ?', 'de l’air', 'de l’eau|du sable|de la fumée', 'Nos poumons prennent l’oxygène de l’air.'],
    ['Pourquoi fait-on du sport ?', 'pour garder un corps en bonne santé', 'pour avoir mal|pour grossir|pour moins dormir', 'Le sport renforce les muscles, le cœur et les os.', '⚽'],
    ['Que contient le lait qui est bon pour les os ?', 'du calcium', 'du sucre|du sel|du sable', 'Le calcium du lait aide les os et les dents à être solides.', '🥛'],
    ['Pourquoi tousse-t-on dans son coude ?', 'pour ne pas transmettre les microbes', 'pour avoir chaud|pour parler plus fort|pour se cacher', 'Tousser dans son coude protège les autres, et les mains restent propres.'],
    ['Que se passe-t-il quand on a de la fièvre ?', 'la température du corps monte', 'les cheveux poussent|les dents tombent|le cœur s’arrête', 'La fièvre aide le corps à combattre une maladie.', '🌡️'],
]);

const PARTS_1 = rows(1, 'partie', [
    ['Combien de doigts a une main ?', '5', '4|6|10', 'Une main a 5 doigts, le pouce compris.', '✋'],
    ['Combien d’orteils a un pied ?', '5', '4|6|10', 'Chaque pied a 5 orteils.', '🦶'],
    ['Comment s’appelle l’articulation au milieu du bras ?', 'le coude', 'le genou|la cheville|l’épaule', 'Le coude permet de plier le bras.', '💪'],
    ['Comment s’appelle l’articulation au milieu de la jambe ?', 'le genou', 'le coude|le poignet|l’épaule', 'Le genou permet de plier la jambe.', '🦵'],
    ['Qu’est-ce qui relie la main au bras ?', 'le poignet', 'la cheville|le genou|le cou', 'Le poignet fait tourner la main.'],
    ['Qu’est-ce qui relie le pied à la jambe ?', 'la cheville', 'le poignet|le coude|la hanche', 'La cheville fait bouger le pied.', '🦶'],
    ['Qu’est-ce qui relie la tête au reste du corps ?', 'le cou', 'le coude|le genou|la cheville', 'Le cou permet de tourner la tête.'],
    ['Avec quoi mâche-t-on les aliments ?', 'les dents', 'les oreilles|les cheveux|les ongles', 'Les dents coupent et écrasent les aliments.', '🦷'],
    ['Que met-on pour protéger sa tête du soleil ?', 'un chapeau', 'des gants|une écharpe|des bottes', 'Un chapeau protège du soleil et de la chaleur.', '👒'],
    ['Quel aliment faut-il manger rarement ?', 'les bonbons', 'les fruits|les légumes|l’eau', 'Trop de sucre abîme les dents et la santé.', '🍬'],
    ['Que mange-t-on pour avoir des vitamines ?', 'des fruits et des légumes', 'des bonbons|des chips|du soda', 'Fruits et légumes apportent des vitamines.', '🥕'],
    ['Que faut-il faire avant de traverser la rue pour garder son corps en sécurité ?', 'regarder des deux côtés', 'courir sans regarder|fermer les yeux|jouer au ballon', 'On regarde à gauche, à droite, puis encore à gauche.'],
]);

const FACTS_2 = rows(2, 'corps', [
    ['Combien de dents de lait a un enfant ?', '20', '32|10|28', 'Un enfant a 20 dents de lait, remplacées peu à peu.', '🦷'],
    ['Combien de dents a un adulte avec ses dents de sagesse ?', '32', '20|28|40', 'Un adulte a 32 dents en comptant les 4 dents de sagesse.', '🦷'],
    ['À quoi servent les incisives ?', 'à couper les aliments', 'à broyer les aliments|à déchirer la viande|à goûter', 'Les incisives, devant, coupent comme des ciseaux.', '🦷'],
    ['À quoi servent les canines ?', 'à déchirer les aliments', 'à couper les aliments|à broyer les aliments|à avaler', 'Les canines sont pointues pour déchirer.', '🦷'],
    ['À quoi servent les molaires ?', 'à broyer les aliments', 'à couper les aliments|à déchirer la viande|à parler', 'Les molaires, au fond, écrasent les aliments.', '🦷'],
    ['Qu’est-ce qui provoque les caries ?', 'le sucre et les bactéries', 'l’eau|le lait|le brossage', 'Les bactéries transforment le sucre en acide qui abîme les dents.', '🦷'],
    ['Combien d’os a un adulte ?', '206', '106|306|26', 'Le squelette d’un adulte compte 206 os.', '🦴'],
    ['Quel est l’os le plus long du corps ?', 'le fémur', 'le crâne|la rotule|la clavicule', 'Le fémur est l’os de la cuisse.', '🦴'],
    ['Comment s’appelle l’os de la cuisse ?', 'le fémur', 'l’omoplate|la clavicule|le tibia', 'Le fémur relie la hanche au genou.'],
    ['Comment s’appelle l’os rond devant le genou ?', 'la rotule', 'le fémur|le coude|la clavicule', 'La rotule protège l’avant du genou.'],
    ['De quoi est faite la colonne vertébrale ?', 'de vertèbres', 'de côtes|de dents|de muscles', 'La colonne vertébrale est une pile de vertèbres.'],
    ['Où se trouvent les poumons ?', 'dans la cage thoracique', 'dans le ventre|dans la tête|dans les jambes', 'Les côtes protègent les poumons, dans la poitrine.'],
    ['Que transporte le sang ?', 'l’oxygène et les nutriments', 'des pierres|de l’air pur seulement|de l’eau salée', 'Le sang apporte à tout le corps l’oxygène et la nourriture.', '🩸'],
    ['Après la bouche, où vont les aliments ?', 'dans l’œsophage', 'dans les poumons|dans le cœur|dans les reins', 'L’œsophage est le tuyau qui mène à l’estomac.'],
    ['Quel est le plus grand organe du corps ?', 'la peau', 'le cœur|le foie|le cerveau', 'La peau recouvre tout le corps : c’est le plus grand organe.'],
    ['Que produit la bouche pour aider à avaler ?', 'la salive', 'la bile|le sang|les larmes', 'La salive humidifie les aliments et commence la digestion.'],
    ['Quel aliment est riche en vitamine C ?', 'l’orange', 'le sucre|le beurre|le sel', 'Les agrumes comme l’orange et le citron sont riches en vitamine C.', '🍊'],
    ['Quel aliment est riche en protéines ?', 'le poisson', 'le sucre|l’huile|le soda', 'Poisson, viande, œufs et haricots apportent des protéines.', '🐟'],
    ['Quel aliment donne surtout de l’énergie (féculent) ?', 'le riz', 'l’eau|le sel|le thé', 'Riz, pain, manioc et igname sont des féculents énergétiques.', '🍚'],
    ['Combien d’heures environ un enfant de 8 ans doit-il dormir ?', 'environ 10 heures', 'environ 4 heures|environ 6 heures|environ 18 heures', 'Un enfant a besoin d’environ 9 à 12 heures de sommeil.', '😴'],
    ['Quel animal transmet le paludisme ?', 'le moustique', 'la mouche|l’abeille|la fourmi', 'Une moustiquaire protège des piqûres la nuit.', '🦟'],
    ['Comment se protéger du paludisme la nuit ?', 'dormir sous une moustiquaire', 'dormir sans drap|manger du sucre|boire du lait', 'La moustiquaire empêche les moustiques de piquer.', '🦟'],
]);

const FACTS_3 = rows(3, 'corps', [
    ['Quel est le plus petit os du corps ?', 'l’étrier', 'la rotule|la phalange|la vertèbre', 'L’étrier est un minuscule os de l’oreille.'],
    ['Comment s’appelle l’endroit où deux os se rejoignent ?', 'une articulation', 'un muscle|un tendon|une veine', 'Le genou et le coude sont des articulations.'],
    ['Qu’est-ce qui relie un muscle à un os ?', 'un tendon', 'une veine|un nerf|un ongle', 'Le tendon d’Achille relie le mollet au talon.'],
    ['Quel muscle plie le bras ?', 'le biceps', 'le triceps|le mollet|le diaphragme', 'Le biceps se contracte pour plier le bras, le triceps pour le tendre.', '💪'],
    ['Combien de cavités a le cœur ?', '4', '2|3|6', 'Le cœur a deux oreillettes et deux ventricules.', '❤️'],
    ['Le cœur est…', 'un muscle', 'un os|une glande|un nerf', 'Le cœur est un muscle qui se contracte sans s’arrêter.', '❤️'],
    ['Quels vaisseaux transportent le sang du cœur vers les organes ?', 'les artères', 'les veines|les nerfs|les tendons', 'Les artères partent du cœur, les veines y reviennent.'],
    ['Quels vaisseaux ramènent le sang vers le cœur ?', 'les veines', 'les artères|les nerfs|les tendons', 'Les veines ramènent le sang au cœur.'],
    ['Que transportent les globules rouges ?', 'l’oxygène', 'les microbes|le sucre seulement|l’urine', 'Les globules rouges portent l’oxygène grâce à l’hémoglobine.', '🩸'],
    ['À quoi servent les globules blancs ?', 'à défendre le corps contre les microbes', 'à transporter l’oxygène|à digérer|à faire pousser les cheveux', 'Les globules blancs sont les soldats du corps.'],
    ['À quoi servent les plaquettes du sang ?', 'à arrêter les saignements', 'à respirer|à transporter l’oxygène|à digérer', 'Les plaquettes forment un bouchon : c’est la coagulation.'],
    ['Quel gaz nos poumons prennent-ils dans l’air ?', 'le dioxygène', 'le dioxyde de carbone|l’hélium|la vapeur d’eau', 'Le dioxygène passe des poumons dans le sang.'],
    ['Par rapport à l’air inspiré, l’air expiré contient plus de…', 'dioxyde de carbone', 'dioxygène|hélium|poussière d’or', 'Le corps rejette le dioxyde de carbone en expirant.'],
    ['Par quel tuyau l’air descend-il vers les poumons ?', 'la trachée', 'l’œsophage|l’intestin|l’artère', 'La trachée conduit l’air jusqu’aux bronches et aux poumons.'],
    ['Après l’estomac, où vont les aliments ?', 'dans l’intestin grêle', 'dans l’œsophage|dans les poumons|dans la vessie', 'L’intestin grêle mesure plusieurs mètres.'],
    ['Que transportent les nerfs ?', 'des messages entre le cerveau et le corps', 'le sang|l’air|les aliments', 'Les nerfs sont comme des câbles électriques.'],
    ['Où se trouve la moelle épinière ?', 'dans la colonne vertébrale', 'dans le crâne|dans l’estomac|dans le cœur', 'La moelle épinière est protégée par les vertèbres.'],
    ['Quelle partie de l’œil donne sa couleur ?', 'l’iris', 'la pupille|la rétine|le cristallin', 'L’iris peut être marron, bleu, vert…', '👁️'],
    ['Comment s’appelle le trou noir au centre de l’œil ?', 'la pupille', 'l’iris|la rétine|la paupière', 'La pupille s’agrandit dans le noir pour laisser entrer la lumière.', '👁️'],
    ['Quelle fine membrane de l’oreille vibre avec les sons ?', 'le tympan', 'la rétine|la pupille|la rotule', 'Le tympan transmet les vibrations aux osselets.', '👂'],
    ['À quoi sert un vaccin ?', 'à protéger contre une maladie', 'à guérir une fracture|à faire grandir|à rendre fort au sport', 'Le vaccin apprend au corps à se défendre contre un microbe.', '💉'],
]);

const FACTS_4 = rows(4, 'corps', [
    ['Contre quoi les antibiotiques sont-ils efficaces ?', 'les bactéries', 'les virus|les fractures|les allergies', 'Les antibiotiques ne marchent pas contre les virus, comme ceux du rhume.'],
    ['Quelle partie de l’œil reçoit l’image, comme un écran ?', 'la rétine', 'l’iris|la pupille|la paupière', 'La rétine envoie l’image au cerveau par le nerf optique.'],
    ['Quelle lentille de l’œil fait la mise au point ?', 'le cristallin', 'la rétine|l’iris|la paupière', 'Le cristallin se déforme pour voir net de près ou de loin.'],
    ['Combien de litres de sang a environ un adulte ?', 'environ 5 litres', 'environ 1 litre|environ 20 litres|environ 50 litres', 'Un adulte a environ 5 litres de sang.'],
    ['Dans quel organe le sang se charge-t-il en dioxygène ?', 'les poumons', 'le foie|les reins|l’estomac', 'Dans les alvéoles des poumons, le sang prend le dioxygène.'],
    ['Comment s’appellent les petits sacs d’air au bout des bronches ?', 'les alvéoles', 'les ventricules|les vertèbres|les villosités', 'Les alvéoles pulmonaires échangent les gaz avec le sang.'],
    ['Quelle substance est la plus dure du corps humain ?', 'l’émail des dents', 'l’os du fémur|l’ongle|le cartilage', 'L’émail recouvre et protège la couronne des dents.', '🦷'],
    ['Quelle hormone, fabriquée par le pancréas, règle le sucre dans le sang ?', 'l’insuline', 'l’adrénaline|la salive|la bile', 'Sans assez d’insuline, on peut avoir du diabète.'],
    ['Que fabriquent les reins ?', 'l’urine', 'la bile|la salive|le sang', 'Les reins filtrent le sang et rejettent les déchets dans l’urine.'],
    ['Qu’est-ce qui relie les os entre eux dans une articulation ?', 'les ligaments', 'les tendons|les nerfs|les veines', 'Une entorse est une blessure d’un ligament.'],
    ['Comment s’appelle le battement du sang qu’on sent au poignet ?', 'le pouls', 'la tension|la digestion|le réflexe', 'Le pouls compte les battements du cœur.'],
    ['Quelle maladie est due au manque de vitamine C ?', 'le scorbut', 'la grippe|le rhume|la varicelle', 'Les marins sans fruits frais attrapaient le scorbut.'],
    ['Quels aliments apportent surtout des lipides (graisses) ?', 'l’huile et le beurre', 'le riz et le pain|les fruits et les légumes|l’eau et le thé', 'Les lipides donnent beaucoup d’énergie : à manger avec modération.'],
    ['Qui a découvert le premier antibiotique, la pénicilline ?', 'Alexander Fleming', 'Louis Pasteur|Marie Curie|Isaac Newton', 'Fleming a découvert la pénicilline en 1928.'],
    ['Qui a mis au point le vaccin contre la rage ?', 'Louis Pasteur', 'Alexander Fleming|Marie Curie|Albert Einstein', 'Pasteur a vacciné le jeune Joseph Meister en 1885.'],
    ['Quelle maladie transmise par l’eau sale fait beaucoup se déshydrater ?', 'le choléra', 'le rhume|la rougeole|la varicelle', 'Boire de l’eau potable et se laver les mains protège du choléra.'],
    ['Comment s’appelle la réaction rapide et involontaire du genou tapé ?', 'un réflexe', 'une crampe|une fracture|une allergie', 'Le réflexe passe par la moelle épinière, très vite.'],
]);

const MORE_2 = rows(2, 'sante', [
    ['Combien de poumons a-t-on ?', '2', '1|3|4', 'Nous avons 2 poumons, un de chaque côté du cœur.'],
    ['Pourquoi se brosse-t-on les dents après les repas ?', 'pour enlever les restes et les microbes', 'pour avoir faim|pour faire pousser les dents|pour avoir moins sommeil', 'Le brossage évite les caries.', '🦷'],
    ['Quel aliment est riche en calcium ?', 'le fromage', 'le sucre|l’huile|le soda', 'Les produits laitiers apportent du calcium pour les os.', '🧀'],
    ['Combien de fois environ le cœur d’un enfant bat-il par minute au repos ?', 'environ 80 fois', 'environ 5 fois|environ 500 fois|environ 2 000 fois', 'On peut compter ses battements en prenant son pouls.', '❤️'],
    ['Combien de fois environ respire-t-on par minute au repos ?', 'environ 20 fois', 'environ 2 fois|environ 200 fois|environ 1 000 fois', 'Pendant un effort, on respire plus vite.'],
    ['Que se passe-t-il quand on inspire ?', 'l’air entre dans les poumons', 'l’air sort des poumons|le cœur s’arrête|l’estomac se vide', 'Inspirer, c’est faire entrer l’air.'],
    ['Que se passe-t-il quand on expire ?', 'l’air sort des poumons', 'l’air entre dans les poumons|on avale|on digère', 'Expirer, c’est rejeter l’air.'],
    ['Que fait le corps pour se refroidir quand il a chaud ?', 'il transpire', 'il frissonne|il bâille|il éternue', 'La sueur s’évapore et rafraîchit la peau.'],
    ['Que fait le corps pour se réchauffer quand il a froid ?', 'il frissonne', 'il transpire|il bâille|il éternue', 'En frissonnant, les muscles produisent de la chaleur.'],
    ['Que faut-il porter à vélo pour protéger sa tête ?', 'un casque', 'une casquette|un bonnet|des lunettes', 'Le casque protège le crâne en cas de chute.', '🚲'],
    ['Comment s’appelle le liquide salé qui coule des yeux quand on pleure ?', 'les larmes', 'la salive|la sueur|la bile', 'Les larmes nettoient et protègent les yeux.'],
    ['Quel organe fait partie de l’appareil digestif ?', 'l’intestin', 'les poumons|le cerveau|la peau', 'Bouche, œsophage, estomac et intestins digèrent les aliments.'],
    ['Quelle est la meilleure boisson pendant le sport ?', 'l’eau', 'le soda|le café|le sirop pur', 'L’eau remplace ce que l’on perd en transpirant.', '💧'],
    ['Quels aliments apportent des fibres qui aident à digérer ?', 'les fruits et les légumes', 'le sucre et le sel|le beurre et l’huile|le soda et les bonbons', 'Les fibres aident l’intestin à bien fonctionner.', '🥦'],
    ['Pourquoi éviter les écrans juste avant de dormir ?', 'ils retardent l’endormissement', 'ils font grandir|ils reposent les yeux|ils remplacent le sommeil', 'La lumière des écrans trompe le cerveau, qui croit qu’il fait jour.'],
]);

const MORE_3 = rows(3, 'corps', [
    ['Comment appelle-t-on le trajet du sang dans tout le corps ?', 'la circulation sanguine', 'la digestion|la respiration|la croissance', 'Le cœur fait circuler le sang dans les vaisseaux.'],
    ['Combien de muscles environ a le corps humain ?', 'plus de 600', 'environ 10|environ 50|environ 100', 'Plus de 600 muscles permettent tous nos mouvements.', '💪'],
    ['Quel est le plus gros muscle du corps ?', 'le grand fessier', 'le biceps|la langue|le mollet', 'Le grand fessier aide à se tenir debout et à monter les marches.'],
    ['Quel liquide fabriqué par le foie aide à digérer les graisses ?', 'la bile', 'la salive|l’urine|la sueur', 'La bile est stockée dans la vésicule biliaire.'],
    ['Où commence la digestion ?', 'dans la bouche', 'dans l’estomac|dans l’intestin|dans le foie', 'Les dents broient et la salive commence à digérer.'],
    ['Quel est le trajet de l’air quand on inspire ?', 'nez, trachée, bronches, poumons', 'poumons, bronches, trachée, nez|nez, œsophage, estomac, poumons|bouche, estomac, trachée, poumons', 'L’air descend par la trachée puis se répartit dans les bronches.'],
    ['Que fait la cage thoracique quand on inspire ?', 'elle se soulève', 'elle s’abaisse|elle reste immobile|elle se remplit de sang', 'Les poumons se gonflent d’air et la poitrine se soulève.'],
    ['Combien d’os environ a un bébé à la naissance ?', 'environ 300', 'environ 50|environ 100|environ 1 000', 'Certains os se soudent en grandissant : l’adulte en a 206.'],
    ['Qu’est-ce qu’une fracture ?', 'un os cassé', 'un muscle froissé|une dent cariée|une coupure de la peau', 'On immobilise l’os cassé avec un plâtre pour qu’il se ressoude.', '🦴'],
    ['Qu’est-ce qu’une entorse ?', 'une blessure d’un ligament', 'un os cassé|une carie|une piqûre d’insecte', 'L’entorse de la cheville est très fréquente en sport.'],
    ['Quels microbes ne se voient qu’au microscope ?', 'les bactéries et les virus', 'les vers de terre|les moustiques|les poux', 'Le microscope grossit des centaines de fois.', '🔬'],
]);

const MORE_4 = rows(4, 'corps', [
    ['Que fait le diaphragme quand on inspire ?', 'il se contracte et descend', 'il remonte et se relâche|il s’arrête|il se remplit d’air', 'En descendant, il laisse les poumons se gonfler.'],
    ['Comment s’appellent les cellules du système nerveux ?', 'les neurones', 'les globules rouges|les alvéoles|les vertèbres', 'Les neurones transmettent des messages électriques.'],
    ['Combien de neurones environ a le cerveau humain ?', 'des dizaines de milliards', 'quelques centaines|quelques milliers|quelques millions', 'Les neurones forment un immense réseau.'],
    ['Quels replis de l’intestin grêle absorbent les nutriments ?', 'les villosités', 'les alvéoles|les ventricules|les vertèbres', 'Les villosités augmentent énormément la surface d’échange.'],
    ['Combien mesure environ l’intestin grêle d’un adulte ?', 'environ 6 mètres', 'environ 50 centimètres|environ 60 mètres|environ 1 kilomètre', 'Il est replié plusieurs fois dans le ventre.'],
    ['Dans quelles cavités du cœur le sang arrive-t-il ?', 'les oreillettes', 'les ventricules|les alvéoles|les bronches', 'Le sang entre dans les oreillettes, puis passe dans les ventricules.', '❤️'],
    ['Quelles cavités du cœur envoient le sang dans les artères ?', 'les ventricules', 'les oreillettes|les alvéoles|les bronches', 'Les ventricules se contractent fort pour propulser le sang.', '❤️'],
    ['Quel côté du cœur envoie le sang vers les poumons ?', 'le côté droit', 'le côté gauche|aucun côté|les deux côtés en même temps', 'Le cœur droit envoie le sang aux poumons, le cœur gauche à tout le corps.'],
    ['Quels nutriments fournissent de l’énergie ?', 'glucides, lipides et protéines', 'vitamines, eau et sel|sel, poivre et eau|fer, calcium et zinc', 'Les glucides et les lipides sont les principales sources d’énergie.'],
    ['Le manque de quel minéral peut provoquer une anémie ?', 'le fer', 'le sel|le sucre|l’iode', 'Le fer sert à fabriquer l’hémoglobine des globules rouges.'],
    ['Quelle vitamine la peau fabrique-t-elle grâce au soleil ?', 'la vitamine D', 'la vitamine C|la vitamine A|la vitamine B12', 'La vitamine D aide à fixer le calcium dans les os.', '☀️'],
    ['Comment appelle-t-on une maladie qui se transmet d’une personne à l’autre ?', 'une maladie contagieuse', 'une maladie génétique|une fracture|une allergie', 'La grippe et la varicelle sont contagieuses.'],
    ['Qu’est-ce qu’une allergie ?', 'une réaction exagérée du corps', 'un os cassé|un manque de sommeil|une coupure', 'Pollen, arachides ou poils d’animaux peuvent provoquer des allergies.'],
    ['Quelle partie du cerveau aide à garder l’équilibre ?', 'le cervelet', 'le cœur|la rétine|le tympan', 'Le cervelet coordonne les mouvements et l’équilibre.'],
    ['Quel organe des sens contient les osselets ?', 'l’oreille', 'l’œil|le nez|la langue', 'Marteau, enclume et étrier transmettent le son.', '👂'],
    ['Comment s’appelle la maladie où le sucre reste trop élevé dans le sang ?', 'le diabète', 'le scorbut|le rhume|l’asthme', 'Le diabète est lié à un manque ou à une mauvaise action de l’insuline.'],
]);

export const bodyItems = lazy((): Item[] => [...organItems(), ...SENSES, ...PARTS_1, ...FACTS_1, ...FACTS_2, ...FACTS_3, ...FACTS_4, ...MORE_2, ...MORE_3, ...MORE_4]);
