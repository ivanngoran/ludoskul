import { Link } from 'react-router-dom';
import { Mascot } from '../components/Mascot.js';

const FAQ: Array<[string, string]> = [
    ['Comment on joue ?', 'Choisis une matière, puis un jeu. Lis la question et touche la bonne carte avec ton doigt ou la souris. Le bouton 🔊 lit la question à voix haute.'],
    ['Entraînement ou Arcade ?', 'En Entraînement, tu choisis ton niveau et tu prends ton temps. En Arcade, tu montes du niveau 1 au niveau 15 avec 3 vies et un chrono, et ton score compte pour le classement.'],
    ['Pourquoi le clavier ne marche pas pendant le jeu ?', 'Pour que tout le monde joue de la même façon et que le classement soit juste, on répond à la souris ou au doigt. Les menus marchent au clavier.'],
    ['Je n’ai pas internet', 'Tu peux t’entraîner hors ligne : ta progression sera envoyée dès que la connexion revient. L’Arcade a besoin d’internet.'],
    ['Comment garder ma progression ?', 'Si tu joues sans compte, touche « Sauvegarder » dans le bandeau. Ton XP et tes badges sont gardés.'],
    ['Je suis parent', 'Créez un compte parent, puis un profil pour chaque enfant dans « Famille ». L’enfant se connecte avec le code famille ou le QR code, sans email ni téléphone.'],
    ['Un pseudo n’est pas gentil', 'Dans le classement, touche le drapeau ⚑ à côté du pseudo pour le signaler. Un adulte vérifiera.'],
];

/** Aide générale + FAQ. */
export default function HelpPage() {
    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
            <header className="card flex items-center gap-4 p-4">
                <Mascot mood="think" size={96} />
                <h1 className="text-3xl font-black">Besoin d’aide ?</h1>
            </header>
            {FAQ.map(([q, a]) => (
                <details key={q} className="card p-4">
                    <summary className="min-h-[48px] cursor-pointer text-xl font-black">{q}</summary>
                    <p className="mt-2 text-lg">{a}</p>
                </details>
            ))}
            <p className="text-center">
                <Link to="/play" className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 text-lg font-extrabold text-primary-ink">
                    Jouer ▶
                </Link>
            </p>
        </div>
    );
}
