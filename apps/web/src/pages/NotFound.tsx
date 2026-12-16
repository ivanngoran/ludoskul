import { Link } from 'react-router-dom';
import { Mascot } from '../components/Mascot.js';

export default function NotFound() {
    return (
        <section className="card mx-auto flex max-w-md flex-col items-center gap-3 p-6 text-center">
            <Mascot mood="oops" size={140} />
            <h1 className="text-3xl font-black">Oups, page introuvable</h1>
            <p className="text-lg">Ludo a cherché partout, mais cette page n’existe pas.</p>
            <Link to="/" className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 text-lg font-extrabold text-primary-ink">
                Retour à l’accueil
            </Link>
        </section>
    );
}
