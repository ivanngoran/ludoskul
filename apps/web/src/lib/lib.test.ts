import { describe, expect, it } from 'vitest';
import { safeNext, saveOAuthIntent, takeOAuthIntent, isSafeExternalUrl } from './authFlow.js';
import { countryByIso, isEmail, isPseudo, isStrongPassword, maskPhone, toE164 } from './phone.js';
import { clearLocalData, LEGACY_KEY, migrateV0, readRoot, readSlice, STORAGE_KEY, writeSlice } from './storage.js';
import { levelProgress } from './xp.js';
import { frMessage } from './errors.js';

describe('stockage local versionné ludo:v1', () => {
    it('écrit et relit une tranche, efface proprement', () => {
        writeSlice('prefs', { theme: 'jungle' });
        expect(readSlice('prefs')).toEqual({ theme: 'jungle' });
        expect(JSON.parse(localStorage.getItem(STORAGE_KEY) as string)).toMatchObject({ version: 1 });
        writeSlice('prefs', undefined);
        expect(readSlice('prefs')).toBeUndefined();
        clearLocalData();
        expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('migre automatiquement ludo:v0 → ludo:v1', () => {
        localStorage.setItem(LEGACY_KEY, JSON.stringify({ theme: 'nuit', sound: false, pseudo: 'Koala42' }));
        const root = readRoot();
        expect(root).toMatchObject({ version: 1, prefs: { theme: 'sombre', soundOn: false }, localGuest: { pseudo: 'Koala42' } });
        expect(localStorage.getItem(LEGACY_KEY)).toBeNull();
        expect(migrateV0({ theme: 'default' }).prefs).toEqual({ theme: 'clair' });
    });

    it('donnée corrompue : repart à zéro sans planter', () => {
        localStorage.setItem(STORAGE_KEY, '{oups');
        expect(readRoot()).toEqual({ version: 1 });
    });

    it('ne stocke jamais de jeton d’accès', () => {
        writeSlice('prefs', { theme: 'clair' });
        expect(localStorage.getItem(STORAGE_KEY)).not.toMatch(/token/i);
    });
});

describe('téléphone et formulaires', () => {
    it('Côte d’Ivoire : garde le 0 initial (10 chiffres)', () => {
        expect(toE164(countryByIso('CI'), '07 07 12 34 56')).toBe('+2250707123456');
        expect(toE164(countryByIso('CI'), '7 07 12 34 56')).toBeNull();
    });
    it('France : retire le 0 initial', () => {
        expect(toE164(countryByIso('FR'), '06 12 34 56 78')).toBe('+33612345678');
    });
    it('Sénégal, saisie internationale et 00', () => {
        expect(toE164(countryByIso('SN'), '77 123 45 67')).toBe('+221771234567');
        expect(toE164(countryByIso('SN'), '+33 6 12 34 56 78')).toBe('+33612345678');
        expect(toE164(countryByIso('SN'), '0033612345678')).toBe('+33612345678');
        expect(toE164(countryByIso('SN'), '123')).toBeNull();
    });
    it('masque le numéro (08b-§3)', () => {
        expect(maskPhone('+33612345678')).toBe('+336 •• •• 56 78');
        expect(maskPhone('+2250707123456')).toBe('+22507 •• •• 34 56');
    });
    it('email, pseudo, mot de passe parent', () => {
        expect(isEmail(' parent@exemple.fr ')).toBe(true);
        expect(isEmail('parent@exemple')).toBe(false);
        expect(isPseudo('Hibou_42')).toBe(true);
        expect(isPseudo('Élodie')).toBe(false);
        expect(isPseudo('ab')).toBe(false);
        expect(isStrongPassword('motdepasse')).toBe(false);
        expect(isStrongPassword('motdepasse1')).toBe(true);
    });
});

describe('redirections sûres', () => {
    it('safeNext refuse les URL externes', () => {
        expect(safeNext('/play/ADD')).toBe('/play/ADD');
        expect(safeNext('//evil.example')).toBe('/play');
        expect(safeNext('https://evil.example')).toBe('/play');
        expect(safeNext('/\\evil.example')).toBe('/play');
        expect(safeNext(null)).toBe('/play');
        // Revue M1 : caractères de contrôle supprimés par le parseur d'URL (« /\t/evil » devient « //evil »).
        expect(safeNext('/\t/evil.example')).toBe('/play');
        expect(safeNext('/\n/evil.example')).toBe('/play');
        expect(safeNext('/\r\n/evil.example')).toBe('/play');
        expect(safeNext('/\u0000/evil.example')).toBe('/play');
        expect(safeNext('/x\\..\\..\\evil')).toBe('/play');
        expect(safeNext('javascript:alert(1)')).toBe('/play');
        expect(safeNext(' /play')).toBe('/play');
        expect(safeNext('/ranking?x=1#top')).toBe('/ranking?x=1#top');
        expect(safeNext('/%2F%2Fevil.example')).toBe('/%2F%2Fevil.example');
        for (const evil of ['/\t/evil.example', '/\\evil.example', '//evil.example', 'https://evil.example']) {
            const out = safeNext(evil, '/play', 'https://ludoskul.example');
            expect(new URL(out, 'https://ludoskul.example').origin).toBe('https://ludoskul.example');
        }
    });
    it('URL OAuth : https uniquement (pas de javascript:)', () => {
        expect(isSafeExternalUrl('https://accounts.google.com/o/oauth2?x=1')).toBe(true);
        expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
        expect(isSafeExternalUrl('http://evil.example')).toBe(false);
    });
    it('intention OAuth lue une seule fois', () => {
        saveOAuthIntent({ intent: 'upgrade', next: '/play', provider: 'google' });
        expect(takeOAuthIntent()).toMatchObject({ intent: 'upgrade', next: '/play' });
        expect(takeOAuthIntent()).toBeNull();
    });
});

describe('niveau joueur et messages', () => {
    it('niveau = floor(sqrt(xp/100)) + 1', () => {
        expect(levelProgress(0)).toMatchObject({ level: 1, inLevel: 0, span: 100 });
        expect(levelProgress(150)).toMatchObject({ level: 2, inLevel: 50, span: 300 });
        expect(levelProgress(400).level).toBe(3);
    });
    it('messages d’erreur FR, jamais « Faux »', () => {
        expect(frMessage('RATE_LIMITED', 429)).toMatch(/^Doucement/);
        expect(frMessage('INCONNU', 500)).not.toMatch(/faux/i);
        expect(frMessage(undefined, 0)).toBeTruthy();
    });
});
