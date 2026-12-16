/** Lecture à voix haute de l'énoncé (Web Speech API), fr-FR ou en-US pour l'anglais. Jamais d'autoplay. */

export type SpeechLang = 'fr-FR' | 'en-US';

export function speechAvailable(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

/** Rend lisibles les symboles mathématiques pour la synthèse vocale française. */
export function speakableText(text: string, lang: SpeechLang = 'fr-FR'): string {
    if (lang !== 'fr-FR') return text.replace(/_{2,}/g, ' blank ');
    return text
        .replace(/×/g, ' fois ')
        .replace(/÷/g, ' divisé par ')
        .replace(/(\d)\s*-\s*(\d)/g, '$1 moins $2')
        .replace(/−/g, ' moins ')
        .replace(/\+/g, ' plus ')
        .replace(/=\s*\?/g, ' égale combien ?')
        .replace(/=/g, ' égale ')
        .replace(/_{2,}/g, ' blanc ')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | undefined {
    const voices = window.speechSynthesis.getVoices();
    const prefix = lang.slice(0, 2);
    return voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.startsWith(prefix));
}

export function speak(text: string, lang: SpeechLang = 'fr-FR', onEnd?: () => void): boolean {
    if (!speechAvailable()) return false;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(speakableText(text, lang));
    u.lang = lang;
    u.rate = 0.9;
    u.pitch = 1.05;
    const voice = pickVoice(lang);
    if (voice) u.voice = voice;
    if (onEnd) {
        u.onend = onEnd;
        u.onerror = onEnd;
    }
    synth.speak(u);
    return true;
}

export function stopSpeaking(): void {
    if (speechAvailable()) window.speechSynthesis.cancel();
}
