import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './styles.js';

export type { ButtonSize, ButtonVariant };


export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    children: ReactNode;
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** En jeu : non focalisable au clavier (10-§1), activation pointeur uniquement. */
    inGame?: boolean;
    /** Prend toute la largeur disponible. */
    block?: boolean;
}

/** Bouton du design system (04). Hors jeu : clavier + focus visible ; en jeu (`inGame`) : pointeur uniquement. */
export function Button({
    children,
    variant = 'primary',
    size = 'md',
    inGame = false,
    block = false,
    className,
    type,
    tabIndex,
    onClick,
    onMouseDown,
    ...rest
}: ButtonProps) {
    const cls = `${buttonClasses(variant, size, block)}${className ? ` ${className}` : ''}`;
    return (
        <button
            {...rest}
            type={type ?? 'button'}
            className={cls}
            tabIndex={inGame ? -1 : tabIndex}
            data-in-game={inGame ? 'true' : undefined}
            onMouseDown={(e) => {
                // En jeu, le clic ne donne pas le focus (sinon Entrée pourrait réactiver le bouton).
                if (inGame) e.preventDefault();
                onMouseDown?.(e);
            }}
            onClick={(e) => {
                // Activation clavier (Entrée/Espace) = click avec detail 0 : ignorée en jeu (10-§1).
                if (inGame && e.detail === 0) return;
                onClick?.(e);
            }}
        >
            {children}
        </button>
    );
}
