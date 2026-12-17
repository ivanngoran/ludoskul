import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Mascot } from './Mascot.js';

interface State {
    error: Error | null;
}

/** Jamais de page blanche (FE-1.3) : message FR + bouton Réessayer. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        // Journal local sans données personnelles.
        console.error('Erreur d’affichage', error.name, info.componentStack?.split('\n')[1]?.trim());
    }

    render() {
        if (!this.state.error) return this.props.children;
        const chunk = /Loading chunk|dynamically imported module|Failed to fetch/i.test(this.state.error.message);
        return (
            <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-4 p-6 text-center">
                <Mascot mood="oops" size={140} />
                <h1 className="text-3xl font-black">Oups, petit souci !</h1>
                <p className="text-lg text-ink-soft">
                    {chunk ? 'Une partie de l’application n’a pas pu se charger. Vérifie ta connexion.' : 'Quelque chose s’est mal passé. Ce n’est pas de ta faute !'}
                </p>
                <button type="button" className="min-h-[56px] rounded-2xl border-2 border-primary bg-primary px-6 text-lg font-extrabold text-primary-ink" onClick={() => window.location.reload()}>
                    🔄 Réessayer
                </button>
            </main>
        );
    }
}
