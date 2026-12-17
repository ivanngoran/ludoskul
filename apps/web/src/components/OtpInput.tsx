import { useRef } from 'react';

export interface OtpInputProps {
    value: string;
    onChange: (v: string) => void;
    onComplete?: (v: string) => void;
    length?: number;
    disabled?: boolean;
    label?: string;
}

/** Code à 6 chiffres (08b-§6) : 6 cases larges, avance auto, collage autorisé, pavé numérique tactile. */
export function OtpInput({ value, onChange, onComplete, length = 6, disabled = false, label = 'Code reçu' }: OtpInputProps) {
    const refs = useRef<Array<HTMLInputElement | null>>([]);
    const digits = Array.from({ length }, (_, i) => value[i] ?? '');

    const setAt = (i: number, chars: string) => {
        const clean = chars.replace(/\D/g, '');
        if (!clean) return;
        const arr = value.padEnd(length, ' ').split('').slice(0, length);
        let pos = i;
        for (const c of clean) {
            if (pos >= length) break;
            arr[pos] = c;
            pos += 1;
        }
        const next = arr.join('').replace(/\s+$/, '');
        onChange(next);
        refs.current[Math.min(pos, length - 1)]?.focus();
        if (next.replace(/\s/g, '').length === length && !next.includes(' ')) onComplete?.(next);
    };

    return (
        <fieldset className="flex flex-col gap-2" disabled={disabled}>
            <legend className="label">{label}</legend>
            <div className="flex justify-center gap-2">
                {digits.map((d, i) => (
                    <input
                        key={i}
                        ref={(el) => {
                            refs.current[i] = el;
                        }}
                        value={d.trim()}
                        inputMode="numeric"
                        autoComplete={i === 0 ? 'one-time-code' : 'off'}
                        pattern="[0-9]*"
                        maxLength={length}
                        aria-label={`Chiffre ${i + 1} sur ${length}`}
                        className="h-16 w-12 rounded-2xl border-2 border-border bg-surface text-center text-3xl font-black text-ink sm:w-14"
                        onChange={(e) => setAt(i, e.target.value)}
                        onPaste={(e) => {
                            e.preventDefault();
                            setAt(0, e.clipboardData.getData('text'));
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Backspace') {
                                e.preventDefault();
                                const arr = value.padEnd(length, ' ').split('').slice(0, length);
                                const target = arr[i]?.trim() ? i : Math.max(0, i - 1);
                                arr[target] = ' ';
                                onChange(arr.join('').replace(/\s+$/, ''));
                                refs.current[target]?.focus();
                            } else if (e.key === 'ArrowLeft') refs.current[Math.max(0, i - 1)]?.focus();
                            else if (e.key === 'ArrowRight') refs.current[Math.min(length - 1, i + 1)]?.focus();
                        }}
                    />
                ))}
            </div>
        </fieldset>
    );
}
