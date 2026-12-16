import { useId } from 'react';
import { countryByIso, PHONE_COUNTRIES } from '../lib/phone.js';

export interface PhoneInputProps {
    country: string;
    onCountry: (iso: string) => void;
    value: string;
    onChange: (v: string) => void;
    invalid?: boolean;
}

/** Numéro avec choix du pays + exemple (08b-§1). */
export function PhoneInput({ country, onCountry, value, onChange, invalid = false }: PhoneInputProps) {
    const id = useId();
    const c = countryByIso(country);
    return (
        <div className="flex flex-col gap-2">
            <label className="label" htmlFor={`${id}-country`}>
                Pays
            </label>
            <select id={`${id}-country`} className="field" value={c.iso} onChange={(e) => onCountry(e.target.value)}>
                {PHONE_COUNTRIES.map((p) => (
                    <option key={p.iso} value={p.iso}>
                        {p.flag} {p.name} (+{p.dial})
                    </option>
                ))}
            </select>
            <label className="label" htmlFor={`${id}-num`}>
                Numéro de téléphone
            </label>
            <div className="flex items-center gap-2">
                <span className="rounded-2xl bg-surface-2 px-3 py-3 font-bold" aria-hidden="true">
                    +{c.dial}
                </span>
                <input
                    id={`${id}-num`}
                    className="field flex-1"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder={c.example}
                    value={value}
                    aria-invalid={invalid || undefined}
                    aria-describedby={`${id}-hint`}
                    onChange={(e) => onChange(e.target.value)}
                />
            </div>
            <p id={`${id}-hint`} className="text-sm text-ink-soft">
                Exemple : {c.example}
            </p>
        </div>
    );
}
