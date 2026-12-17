import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';

const VERSION = 'v1 — 16/12/2026 (modèle à faire relire par un juriste avant ouverture publique)';

interface Doc {
    title: string;
    body: ReactNode;
}

function H({ children }: { children: ReactNode }) {
    return <h2 className="mt-4 text-xl font-black">{children}</h2>;
}

const DOCS: Record<string, Doc> = {
    cgu: {
        title: 'Conditions d’utilisation',
        body: (
            <>
                <H>Ludoskul, c’est quoi ?</H>
                <p>Un jeu éducatif gratuit pour s’entraîner en maths, français, sciences, histoire-géo et anglais. Ce n’est pas une évaluation scolaire : rien n’est noté.</p>
                <H>Deux façons de jouer</H>
                <p>L’Entraînement (niveau au choix, sans vies, à ton rythme) et l’Arcade (niveaux 1 à 15, 3 vies, chrono). Seule l’Arcade compte pour le classement de la semaine.</p>
                <H>Jouer à la souris ou au doigt</H>
                <p>
                    Pendant une partie, on répond uniquement à la souris ou au doigt, pour que le classement reste juste. Les menus, l’aide et la connexion restent utilisables au clavier. Un parent ou un
                    enseignant peut lancer la partie et aider l’enfant si besoin.
                </p>
                <H>Comptes</H>
                <p>
                    On peut jouer sans compte (progression gardée sur l’appareil) ou se connecter avec Google, Apple, un email ou un téléphone. Les moins de 15 ans jouent avec un profil enfant créé par un
                    parent.
                </p>
                <H>Respect</H>
                <p>Les pseudos doivent être gentils et ne pas contenir de vrai nom. Un pseudo ou un score bizarre peut être signalé en un geste depuis le classement.</p>
                <H>Suppression</H>
                <p>Le compte peut être supprimé à tout moment depuis les réglages. Le pseudo est réservé 30 jours pour éviter qu’on se fasse passer pour toi.</p>
            </>
        ),
    },
    confidentialite: {
        title: 'Politique de confidentialité',
        body: (
            <>
                <H>Ce que nous gardons</H>
                <p>
                    Ton pseudo, ton avatar, tes moyens de connexion vérifiés (le téléphone est chiffré), tes parties, ta progression et tes appareils connectés. Pour un enfant : pseudo, avatar et âge
                    approximatif, jamais d’email ni de téléphone.
                </p>
                <H>Pourquoi</H>
                <p>Pour faire fonctionner le jeu, le classement, la lutte contre la triche et la sécurité des comptes. Zéro publicité, zéro revente de données.</p>
                <H>Combien de temps</H>
                <ul className="list-disc pl-6">
                    <li>Compte : tant qu’il est actif, puis 30 jours.</li>
                    <li>Détail des parties : 13 mois, puis statistiques anonymes.</li>
                    <li>Codes de connexion : 30 jours maximum (seule une empreinte est gardée).</li>
                    <li>Journaux techniques : 12 mois, sans donnée personnelle.</li>
                </ul>
                <H>Tes droits</H>
                <p>Tu peux télécharger toutes tes données en un clic et supprimer ton compte depuis les réglages. Un parent peut le faire pour chaque profil enfant.</p>
                <H>Classement public</H>
                <p>Pour les profils enfants, l’affichage dans le classement public est désactivé tant qu’un parent ne l’a pas activé.</p>
                <H>Stockage sur l’appareil</H>
                <p>Ludoskul garde tes réglages et tes entraînements hors ligne sur ton appareil. Aucun cookie publicitaire, aucun traceur.</p>
            </>
        ),
    },
    mentions: {
        title: 'Mentions légales',
        body: (
            <>
                <H>Éditeur</H>
                <p>Ludoskul — coordonnées de l’éditeur et du directeur de la publication à compléter avant l’ouverture publique.</p>
                <H>Hébergement</H>
                <p>Hébergeurs situés dans l’Union européenne, listés dans la politique de confidentialité avant l’ouverture publique.</p>
                <H>Illustrations</H>
                <p>La mascotte Ludo et les illustrations du jeu sont des créations originales de Ludoskul.</p>
            </>
        ),
    },
};

/** Pages légales minimales (20-§1), versionnées. */
export default function LegalPage() {
    const { doc = '' } = useParams();
    const d = DOCS[doc];
    if (!d) return <Navigate to="/legal/cgu" replace />;
    return (
        <article className="card mx-auto flex max-w-3xl flex-col gap-2 p-5 text-lg leading-relaxed">
            <h1 className="text-3xl font-black">{d.title}</h1>
            <p className="text-sm text-ink-soft">{VERSION}</p>
            {d.body}
            <nav aria-label="Documents légaux" className="mt-6 flex flex-wrap gap-4 font-bold">
                <Link className="underline" to="/legal/cgu">
                    Conditions d’utilisation
                </Link>
                <Link className="underline" to="/legal/confidentialite">
                    Confidentialité
                </Link>
                <Link className="underline" to="/legal/mentions">
                    Mentions légales
                </Link>
            </nav>
        </article>
    );
}
