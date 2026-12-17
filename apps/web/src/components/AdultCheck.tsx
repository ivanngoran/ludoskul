import { Link } from 'react-router-dom';

/**
 * Attestation « 15 ans ou plus » + CGU (revue E5, 10-§2). Facultative pour un compte créé par code :
 * sans elle, le compte existe mais reste hors du classement public (activable plus tard dans les réglages).
 */
export function AdultCheck({ checked, onChange, label = 'Nouveau compte :' }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
    return (
        <label className="flex min-h-[48px] items-start gap-3 text-base">
            <input type="checkbox" className="mt-1 h-6 w-6" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <span>
                {label} <strong>j’ai 15 ans ou plus</strong> et j’accepte les{' '}
                <Link to="/legal/cgu" className="underline">
                    conditions d’utilisation
                </Link>
                . Sinon, ton pseudo restera caché dans le classement.
            </span>
        </label>
    );
}
