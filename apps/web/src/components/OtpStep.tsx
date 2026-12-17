import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@ludoskul/ui';
import { PSEUDO_NOT_ALLOWED_MESSAGE, moderatePseudo } from '@ludoskul/shared';
import { OtpInput } from './OtpInput.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { errorMessage } from '../lib/api/client.js';
import type { OtpSent } from '../lib/api/types.js';

export interface OtpStepProps {
    /** Destinataire affiché (email ou numéro masqué). */
    target: string;
    sent: OtpSent;
    onVerify: (code: string) => Promise<void>;
    onResend: (channel?: 'sms') => Promise<OtpSent>;
    onChangeTarget: () => void;
    changeLabel: string;
    /** Téléphone : propose « Recevoir par SMS ». */
    allowSms?: boolean;
    /** Champ pseudo facultatif (première connexion). */
    askPseudo?: boolean;
    pseudo?: string;
    onPseudo?: (v: string) => void;
    /** Contenu ajouté sous le pseudo (ex. case « 15 ans ou plus »). */
    extra?: ReactNode;
}

const CHANNEL_LABEL: Record<string, string> = { whatsapp: 'sur WhatsApp', sms: 'par SMS', email: 'par email' };

/** Étape « code reçu » commune email / téléphone (08b-§6). */
export function OtpStep({ target, sent, onVerify, onResend, onChangeTarget, changeLabel, allowSms = false, askPseudo = false, pseudo = '', onPseudo, extra }: OtpStepProps) {
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [channel, setChannel] = useState(sent.channel);
    const { left, restart } = useCountdown(sent.resendIn ?? 60);

    useEffect(() => {
        setChannel(sent.channel);
    }, [sent.channel]);

    const verify = async (c: string) => {
        if (c.length !== 6 || busy) return;
        // Pré-vérification du pseudo (le serveur fait foi, revue E5) : message immédiat et bienveillant.
        if (askPseudo && pseudo.trim() && moderatePseudo(pseudo.trim())) {
            setError(PSEUDO_NOT_ALLOWED_MESSAGE);
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await onVerify(c);
        } catch (e) {
            setError(errorMessage(e));
            setCode('');
        } finally {
            setBusy(false);
        }
    };

    const resend = async (ch?: 'sms') => {
        setError(null);
        try {
            const r = await onResend(ch);
            setChannel(r.channel ?? ch);
            restart(r.resendIn ?? 60);
        } catch (e) {
            setError(errorMessage(e));
        }
    };

    return (
        <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                void verify(code);
            }}
        >
            <p className="text-lg" aria-live="polite">
                Code envoyé {channel ? CHANNEL_LABEL[channel] ?? '' : ''} à <strong>{target}</strong>. Il est valable {Math.round((sent.expiresIn ?? 300) / 60)} minutes.
            </p>
            <OtpInput value={code} onChange={setCode} onComplete={(c) => void verify(c)} disabled={busy} />
            {askPseudo && onPseudo ? (
                <div className="flex flex-col gap-1">
                    <label className="label" htmlFor="otp-pseudo">
                        Ton pseudo (si c’est ta première fois)
                    </label>
                    <input id="otp-pseudo" className="field" value={pseudo} maxLength={16} autoComplete="nickname" onChange={(e) => onPseudo(e.target.value)} />
                </div>
            ) : null}
            {extra}
            {error ? (
                <p role="alert" className="rounded-2xl bg-danger px-4 py-2 font-bold text-danger-ink">
                    {error}
                </p>
            ) : null}
            <Button type="submit" size="lg" block disabled={busy || code.length !== 6}>
                {busy ? 'Vérification…' : 'Valider le code'}
            </Button>
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" disabled={left > 0} onClick={() => void resend()}>
                    {left > 0 ? `Renvoyer (${left} s)` : 'Renvoyer le code'}
                </Button>
                {allowSms && channel !== 'sms' ? (
                    <Button type="button" variant="secondary" size="sm" disabled={left > 0} onClick={() => void resend('sms')}>
                        Recevoir par SMS
                    </Button>
                ) : null}
                <Button type="button" variant="ghost" size="sm" onClick={onChangeTarget}>
                    {changeLabel}
                </Button>
            </div>
        </form>
    );
}
