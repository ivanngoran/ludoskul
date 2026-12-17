/** Saisie téléphone (08b-§1 : E.164, picker pays + exemple). Pur et testable. */
export interface PhoneCountry {
    iso: string;
    name: string;
    flag: string;
    dial: string;
    /** Nombre de chiffres du numéro national (sans indicatif). */
    digits: number;
    /** Le 0 initial fait partie du numéro (Côte d'Ivoire, Bénin depuis 2021/2024). */
    keepLeadingZero: boolean;
    example: string;
}

export const PHONE_COUNTRIES: PhoneCountry[] = [
    { iso: 'CI', name: 'Côte d’Ivoire', flag: '🇨🇮', dial: '225', digits: 10, keepLeadingZero: true, example: '07 07 12 34 56' },
    { iso: 'SN', name: 'Sénégal', flag: '🇸🇳', dial: '221', digits: 9, keepLeadingZero: false, example: '77 123 45 67' },
    { iso: 'ML', name: 'Mali', flag: '🇲🇱', dial: '223', digits: 8, keepLeadingZero: false, example: '65 12 34 56' },
    { iso: 'BF', name: 'Burkina Faso', flag: '🇧🇫', dial: '226', digits: 8, keepLeadingZero: false, example: '70 12 34 56' },
    { iso: 'BJ', name: 'Bénin', flag: '🇧🇯', dial: '229', digits: 10, keepLeadingZero: true, example: '01 97 12 34 56' },
    { iso: 'TG', name: 'Togo', flag: '🇹🇬', dial: '228', digits: 8, keepLeadingZero: false, example: '90 12 34 56' },
    { iso: 'NE', name: 'Niger', flag: '🇳🇪', dial: '227', digits: 8, keepLeadingZero: false, example: '90 12 34 56' },
    { iso: 'GN', name: 'Guinée', flag: '🇬🇳', dial: '224', digits: 9, keepLeadingZero: false, example: '620 12 34 56' },
    { iso: 'CM', name: 'Cameroun', flag: '🇨🇲', dial: '237', digits: 9, keepLeadingZero: false, example: '6 71 23 45 67' },
    { iso: 'FR', name: 'France', flag: '🇫🇷', dial: '33', digits: 9, keepLeadingZero: false, example: '06 12 34 56 78' },
    { iso: 'BE', name: 'Belgique', flag: '🇧🇪', dial: '32', digits: 9, keepLeadingZero: false, example: '0470 12 34 56' },
    { iso: 'CA', name: 'Canada', flag: '🇨🇦', dial: '1', digits: 10, keepLeadingZero: false, example: '514 555 0123' },
];

export function countryByIso(iso: string): PhoneCountry {
    return PHONE_COUNTRIES.find((c) => c.iso === iso) ?? (PHONE_COUNTRIES[0] as PhoneCountry);
}

/**
 * Convertit une saisie nationale (ou déjà internationale) en E.164.
 * Renvoie null si le nombre de chiffres ne correspond pas au pays.
 */
export function toE164(country: PhoneCountry, raw: string): string | null {
    const trimmed = raw.trim();
    if (trimmed.startsWith('+')) {
        const d = trimmed.slice(1).replace(/\D/g, '');
        return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
    }
    let d = trimmed.replace(/\D/g, '');
    if (d.startsWith('00')) {
        d = d.slice(2);
        return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
    }
    if (!country.keepLeadingZero && d.startsWith('0')) d = d.slice(1);
    if (d.length !== country.digits) return null;
    return `+${country.dial}${d}`;
}

/** Affichage masqué (08b-§3) : +225 07 •• •• 34 56. */
export function maskPhone(e164: string): string {
    const d = e164.replace(/\D/g, '');
    if (d.length < 9) return e164;
    // On masque les 4 chiffres qui précèdent les 4 derniers.
    return `+${d.slice(0, d.length - 8)} •• •• ${d.slice(-4, -2)} ${d.slice(-2)}`;
}

/** Validation email simple côté client (le serveur fait foi). */
export function isEmail(v: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

/** Pseudo 3-16 caractères : lettres sans accent, chiffres, _ et - (pseudoSchema partagé). */
export function isPseudo(v: string): boolean {
    return /^[A-Za-z0-9_-]{3,16}$/.test(v.trim());
}

/** Mot de passe parent ≥ 8 caractères avec au moins 1 chiffre et 1 autre caractère (08b-§1 ; le serveur refuse aussi les mots de passe courants). */
export function isStrongPassword(v: string): boolean {
    return v.length >= 8 && v.length <= 128 && /\d/.test(v) && /\D/.test(v) && new Set(v).size >= 4;
}
