import { useState } from 'react';
import { Button } from '@ludoskul/ui';
import { toast } from '../stores/toastStore.js';
import { dismissInstallCard, installCardDismissed, isIos, isStandalone, promptInstall, useInstall } from './install.js';

async function install(): Promise<void> {
    try {
        if (await promptInstall()) toast('Ludoskul est installé 🎉', 'success');
    } catch {
        toast('Installation impossible pour le moment.', 'error');
    }
}

/** Petite carte de l'accueil : seulement si le navigateur propose l'installation ; « Plus tard » la masque 30 jours. */
export function InstallCard() {
    const deferred = useInstall((s) => s.deferred);
    const installed = useInstall((s) => s.installed);
    const [hidden, setHidden] = useState(() => installCardDismissed());
    if (!deferred || installed || hidden || isStandalone()) return null;
    return (
        <section aria-labelledby="install-card" className="card flex flex-wrap items-center gap-3 px-4 py-3">
            <span aria-hidden="true" className="text-3xl">
                📲
            </span>
            <div className="min-w-[12rem] flex-1">
                <h2 id="install-card" className="font-black">
                    Installer Ludoskul
                </h2>
                <p className="text-sm">Une icône sur l’écran d’accueil, et on joue même sans internet.</p>
            </div>
            <div className="flex gap-2">
                <Button size="sm" onClick={() => void install()}>
                    Installer
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                        dismissInstallCard();
                        setHidden(true);
                    }}
                >
                    Plus tard
                </Button>
            </div>
        </section>
    );
}

/** Réglages : toujours visible, avec la marche à suivre sur iPhone/iPad (pas d'invite dans Safari). */
export function InstallSettings() {
    const deferred = useInstall((s) => s.deferred);
    const installed = useInstall((s) => s.installed);
    if (installed || isStandalone()) return <p>Ludoskul est installé sur cet appareil. ✅</p>;
    if (deferred) {
        return (
            <div className="flex flex-col gap-2">
                <p>Ajoute Ludoskul à ton écran d’accueil pour l’ouvrir comme une appli, même sans internet.</p>
                <Button onClick={() => void install()}>Installer l’application</Button>
            </div>
        );
    }
    if (isIos()) {
        return (
            <p>
                Sur iPhone ou iPad, dans Safari : touche <span aria-hidden="true">⬆️</span> <strong>Partager</strong>, puis <strong>Sur l’écran d’accueil</strong>.
            </p>
        );
    }
    return <p>Ouvre le menu de ton navigateur et choisis « Installer » ou « Ajouter à l’écran d’accueil ».</p>;
}
