import type { ExerciseCode, InputMode, SessionMode } from '@ludoskul/shared/catalog';
import { TERMS_VERSION } from '@ludoskul/shared';
import { api, apiRequest } from './client.js';
import type {
    AbandonResponse,
    ActiveSession,
    AnswerBody,
    AnswerResponse,
    AuthUser,
    BadgeItem,
    Child,
    CompleteResponse,
    ConfigFlags,
    CreateSessionResponse,
    DailyChallenge,
    Device,
    ExerciseDetail,
    ExerciseListItem,
    Identity,
    OtpSent,
    ProgressItem,
    QuestionsResponse,
    RankingMeResponse,
    RankingPeriod,
    RankingReportBody,
    RankingResponse,
    SessionTokens,
    StatsResponse,
    StopResponse,
    SyncBody,
    SyncResponse,
    TrainingLevelResponse,
} from './types.js';

export type OAuthProvider = 'google' | 'apple';
export type { RankingPeriod };
export type OtpPurpose = 'register' | 'login' | 'link' | 'reset_password' | 'delete_account' | 'merge';
/** Preuve d'upgrade invité (packages/shared upgradeProofSchema). */
export type UpgradeProof =
    | { type: 'email'; email: string; code: string }
    | { type: 'phone'; phone: string; code: string }
    | { type: 'oauth'; provider: OAuthProvider; code: string; state: string };

/** Attestation « 15 ans ou plus » + CGU en vigueur (revue E5) : envoyée seulement si la case est cochée. */
export interface Attestation {
    ageConfirmed?: true;
    termsVersion?: string;
}

export function attestation(confirmed: boolean): Attestation {
    return confirmed ? { ageConfirmed: true, termsVersion: TERMS_VERSION } : {};
}

/** Endpoints 08/08b/16 (le front n'invente aucun chemin). */
export const endpoints = {
    // --- Auth (08b-§4)
    flags: () => api.get<ConfigFlags>('/api/config/flags'),
    me: () => api.get<AuthUser>('/api/auth/me'),
    patchMe: (
        body: Partial<Pick<AuthUser, 'pseudo' | 'avatarId' | 'country' | 'theme' | 'rankingPublic'>> & { accessibility?: Record<string, unknown> } & Attestation,
    ) =>
        api.patch<AuthUser>('/api/auth/me', body),
    deleteMe: (body: { password?: string; otp?: { email: string; code: string }; oauth?: { provider: OAuthProvider; code: string; state: string } }) =>
        api.del<null>('/api/auth/me', body),
    logout: () => apiRequest<null>('/api/auth/logout', { method: 'POST', body: {}, retryOn401: false }),
    guest: (pseudo: string) => api.post<SessionTokens>('/api/auth/guest', { pseudo }),
    guestUpgrade: (proof: UpgradeProof, attest: Attestation = {}) =>
        api.post<SessionTokens & { upgraded: boolean }>('/api/auth/guest/upgrade', { proof, ...attest }),
    emailCode: (email: string, purpose: OtpPurpose = 'login') => api.post<OtpSent>('/api/auth/email/code', { email, purpose }),
    emailVerify: (body: { email: string; code: string; pseudo?: string } & Attestation) => api.post<SessionTokens>('/api/auth/email/verify', body),
    /** Lien magique : la page front POSTe le jeton (un GET ne consomme rien, revue « faibles »). */
    emailMagic: (token: string) => api.post<SessionTokens>('/api/auth/email/magic', { token }),
    phoneCode: (phone: string, channel: 'auto' | 'whatsapp' | 'sms' = 'auto') => api.post<OtpSent>('/api/auth/phone/code', { phone, channel }),
    phoneVerify: (body: { phone: string; code: string; pseudo?: string } & Attestation) => api.post<SessionTokens>('/api/auth/phone/verify', body),
    login: (emailOrPseudo: string, password: string) => api.post<SessionTokens>('/api/auth/login', { emailOrPseudo, password }),
    /**
     * Inscription en 2 temps (revues E1/M8) : 202 + code envoyé ; le compte naît à `emailVerify`.
     * Réponse identique que l'adresse soit déjà inscrite ou non.
     */
    register: (body: { email: string; pseudo: string; password: string; birthYear?: number }) =>
        api.post<OtpSent>('/api/auth/register', { ...body, ageConfirmed: true, termsVersion: TERMS_VERSION }),
    passwordForgot: (email: string) => api.post<OtpSent>('/api/auth/password/forgot', { email }),
    passwordReset: (body: { email: string; code: string; newPassword: string }) => api.post<{ reset: boolean }>('/api/auth/password/reset', body),
    oauthUrl: (provider: OAuthProvider, redirect: string) => api.get<{ url: string; state?: string }>(`/api/auth/oauth/${provider}/url`, { redirect }),
    oauthCallback: (provider: OAuthProvider, code: string, state: string) =>
        api.get<SessionTokens>(`/api/auth/oauth/${provider}/callback`, { code, state }),
    oauthLink: (provider: OAuthProvider, code: string, state: string) => api.post<{ linked: boolean }>(`/api/auth/oauth/${provider}/link`, { code, state }),
    identities: () => api.get<{ identities: Identity[] }>('/api/auth/identities'),
    unlinkIdentity: (provider: string) => api.del<null>(`/api/auth/identities/${encodeURIComponent(provider)}`),
    devices: () => api.get<{ devices: Device[] }>('/api/auth/devices'),
    revokeDevice: (id: string) => api.del<null>(`/api/auth/devices/${encodeURIComponent(id)}`),
    // --- Famille
    children: () => api.get<{ children: Child[] }>('/api/family/children'),
    /** `consent: true` = case de consentement parental cochée (revue M7). */
    createChild: (pseudo: string, birthYear: number) => api.post<{ child: Child }>('/api/family/children', { pseudo, birthYear, consent: true }),
    patchChild: (id: string, rankingPublic: boolean) => api.patch<{ child: Child }>(`/api/family/children/${encodeURIComponent(id)}`, { rankingPublic }),
    deleteChild: (id: string) => api.del<null>(`/api/family/children/${encodeURIComponent(id)}`, {}),
    familyInvite: (childId: string) => api.post<{ token: string; expiresIn: number }>('/api/family/invite', { childId }),
    familyJoin: (token: string) => api.post<SessionTokens>('/api/family/join', { token }),
    // --- Exercices, défi, progression
    exercises: () => api.get<{ exercises: ExerciseListItem[] }>('/api/exercises'),
    exercise: (code: ExerciseCode) => api.get<ExerciseDetail>(`/api/exercises/${code}`),
    daily: () => api.get<DailyChallenge>('/api/daily'),
    progress: () => api.get<{ progress: ProgressItem[] }>('/api/progress'),
    stats: () => api.get<StatsResponse>('/api/stats'),
    badges: () => api.get<{ badges: BadgeItem[] }>('/api/badges'),
    exportData: () => api.get<unknown>('/api/export'),
    /** Sync hors-ligne `ludo:v1` (objets stricts : un champ inconnu = 400). */
    sync: (body: SyncBody) => api.put<SyncResponse>('/api/progress/sync', body),
    // --- Sessions (08-§3)
    createSession: (body: { exerciseCode: ExerciseCode; mode: SessionMode; level?: number; inputMode: InputMode }) =>
        api.post<CreateSessionResponse>('/api/sessions', body),
    activeSessions: () => api.get<{ sessions: ActiveSession[] }>('/api/sessions/active'),
    /** Sans `block` : le serveur sert le bloc (entraînement) ou la tentative (arcade) en cours. */
    questions: (id: string, level: number, block?: number) =>
        api.get<QuestionsResponse>(`/api/sessions/${encodeURIComponent(id)}/questions`, { level, block }),
    trainingLevel: (id: string, level: number) => api.post<TrainingLevelResponse>(`/api/sessions/${encodeURIComponent(id)}/training-level`, { level }),
    answer: (id: string, body: AnswerBody) => api.post<AnswerResponse>(`/api/sessions/${encodeURIComponent(id)}/answers`, body),
    complete: (id: string, assisted = false) => api.post<CompleteResponse>(`/api/sessions/${encodeURIComponent(id)}/complete`, { assisted }),
    stop: (id: string) => api.post<StopResponse>(`/api/sessions/${encodeURIComponent(id)}/stop`, {}),
    abandon: (id: string) => api.post<AbandonResponse>(`/api/sessions/${encodeURIComponent(id)}/abandon`, {}),
    // --- Classement (08-§4, 09)
    ranking: (code: ExerciseCode, period: RankingPeriod, limit = 100) => api.get<RankingResponse>(`/api/ranking/${code}`, { period, limit }),
    rankingMe: (code: ExerciseCode, period: RankingPeriod = 'week') => api.get<RankingMeResponse>(`/api/ranking/${code}/me`, { period }),
    /** Signalement par pseudo (jamais d'identifiant interne exposé). */
    report: (code: ExerciseCode, body: RankingReportBody) => api.post<{ received: boolean }>(`/api/ranking/${code}/report`, body),
};
