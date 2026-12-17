import type { ExerciseCode, InputMode, SessionMode } from '@ludoskul/shared/catalog';
import { api, apiRequest } from './client.js';
import type {
    ActiveSession,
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
    RankingAroundResponse,
    RankingResponse,
    SessionTokens,
    StatsResponse,
    StopResponse,
    SyncResponse,
} from './types.js';

export type OAuthProvider = 'google' | 'apple';
export type RankingPeriod = 'week' | 'month' | 'all';
export type OtpPurpose = 'register' | 'login' | 'link' | 'reset_password' | 'delete_account' | 'merge';
/** Preuve d'upgrade invité (packages/shared upgradeProofSchema). */
export type UpgradeProof =
    | { type: 'email'; email: string; code: string }
    | { type: 'phone'; phone: string; code: string }
    | { type: 'oauth'; provider: OAuthProvider; code: string };

/** Endpoints 08/08b/16 (le front n'invente aucun chemin). */
export const endpoints = {
    // --- Auth (08b-§4)
    flags: () => api.get<ConfigFlags>('/api/config/flags'),
    me: () => api.get<AuthUser>('/api/auth/me'),
    patchMe: (body: Partial<Pick<AuthUser, 'pseudo' | 'avatarId' | 'country' | 'theme'>> & { accessibility?: Record<string, unknown> }) =>
        api.patch<AuthUser>('/api/auth/me', body),
    deleteMe: (body: { password?: string; otp?: { email: string; code: string } }) => api.del<null>('/api/auth/me', body),
    logout: () => apiRequest<null>('/api/auth/logout', { method: 'POST', body: {}, retryOn401: false }),
    guest: (pseudo: string) => api.post<SessionTokens>('/api/auth/guest', { pseudo }),
    guestUpgrade: (proof: UpgradeProof) => api.post<SessionTokens & { upgraded: boolean }>('/api/auth/guest/upgrade', { proof }),
    emailCode: (email: string, purpose: OtpPurpose = 'login') => api.post<OtpSent>('/api/auth/email/code', { email, purpose }),
    emailVerify: (body: { email: string; code: string; pseudo?: string }) => api.post<SessionTokens>('/api/auth/email/verify', body),
    emailMagic: (token: string) => api.get<SessionTokens>('/api/auth/email/magic', { token }),
    phoneCode: (phone: string, channel: 'auto' | 'whatsapp' | 'sms' = 'auto') => api.post<OtpSent>('/api/auth/phone/code', { phone, channel }),
    phoneVerify: (body: { phone: string; code: string; pseudo?: string }) => api.post<SessionTokens>('/api/auth/phone/verify', body),
    login: (emailOrPseudo: string, password: string) => api.post<SessionTokens>('/api/auth/login', { emailOrPseudo, password }),
    register: (body: { email: string; pseudo: string; password: string; birthYear?: number }) => api.post<SessionTokens>('/api/auth/register', body),
    passwordForgot: (email: string) => api.post<OtpSent>('/api/auth/password/forgot', { email }),
    passwordReset: (body: { email: string; code: string; newPassword: string }) => api.post<{ reset: boolean }>('/api/auth/password/reset', body),
    oauthUrl: (provider: OAuthProvider, redirect: string) => api.get<{ url: string; state?: string }>(`/api/auth/oauth/${provider}/url`, { redirect }),
    oauthCallback: (provider: OAuthProvider, code: string, state: string) =>
        api.get<SessionTokens>(`/api/auth/oauth/${provider}/callback`, { code, state }),
    oauthLink: (provider: OAuthProvider, code: string) => api.post<{ linked: boolean }>(`/api/auth/oauth/${provider}/link`, { code }),
    identities: () => api.get<{ identities: Identity[] }>('/api/auth/identities'),
    unlinkIdentity: (provider: string) => api.del<null>(`/api/auth/identities/${encodeURIComponent(provider)}`),
    devices: () => api.get<{ devices: Device[] }>('/api/auth/devices'),
    revokeDevice: (id: string) => api.del<null>(`/api/auth/devices/${encodeURIComponent(id)}`),
    // --- Famille
    children: () => api.get<{ children: Child[] }>('/api/family/children'),
    createChild: (pseudo: string, birthYear: number) => api.post<{ child: Child }>('/api/family/children', { pseudo, birthYear }),
    patchChild: (id: string, rankingPublic: boolean) => api.patch<{ child: Child }>(`/api/family/children/${encodeURIComponent(id)}`, { rankingPublic }),
    deleteChild: (id: string) => api.del<null>(`/api/family/children/${encodeURIComponent(id)}`, {}),
    familyInvite: (childId: string) => api.post<{ token: string; expiresIn: number }>('/api/family/invite', { childId }),
    familyJoin: (token: string) => api.get<SessionTokens>('/api/family/join', { token }),
    // --- Exercices, défi, progression
    exercises: () => api.get<{ exercises: ExerciseListItem[] }>('/api/exercises'),
    exercise: (code: ExerciseCode) => api.get<ExerciseDetail>(`/api/exercises/${code}`),
    daily: () => api.get<DailyChallenge>('/api/daily'),
    progress: () => api.get<{ progress: ProgressItem[] }>('/api/progress'),
    stats: () => api.get<StatsResponse>('/api/stats'),
    badges: () => api.get<{ badges: BadgeItem[] }>('/api/badges'),
    exportData: () => api.get<unknown>('/api/export'),
    sync: (body: { clientProgress: unknown; clientPrefs: unknown; at: string }) => api.put<SyncResponse>('/api/progress/sync', body),
    // --- Sessions (08-§3)
    createSession: (body: { exerciseCode: ExerciseCode; mode: SessionMode; level?: number; inputMode: InputMode }) =>
        api.post<CreateSessionResponse>('/api/sessions', body),
    activeSessions: () => api.get<{ sessions: ActiveSession[] }>('/api/sessions/active'),
    questions: (id: string, level: number, block?: number) =>
        api.get<QuestionsResponse>(`/api/sessions/${encodeURIComponent(id)}/questions`, { level, block }),
    trainingLevel: (id: string, level: number) => api.post<{ level: number; blockIndex: number }>(`/api/sessions/${encodeURIComponent(id)}/training-level`, { level }),
    answer: (
        id: string,
        body: { level: number; blockIndex?: number; index: number; questionHash: string; chosen: string; timeMs: number; inputMode: InputMode },
    ) => api.post<AnswerResponse>(`/api/sessions/${encodeURIComponent(id)}/answers`, body),
    complete: (id: string, assisted = false) => api.post<CompleteResponse>(`/api/sessions/${encodeURIComponent(id)}/complete`, { assisted }),
    stop: (id: string) => api.post<StopResponse>(`/api/sessions/${encodeURIComponent(id)}/stop`, {}),
    abandon: (id: string) => api.post<{ maxLevel: number; saved: boolean }>(`/api/sessions/${encodeURIComponent(id)}/abandon`, {}),
    // --- Classement (08-§4)
    ranking: (code: ExerciseCode, period: RankingPeriod, limit = 100) => api.get<RankingResponse>(`/api/ranking/${code}`, { period, limit }),
    rankingMe: (code: ExerciseCode) => api.get<RankingAroundResponse>(`/api/ranking/${code}/me`),
    report: (code: ExerciseCode, reportedUserId: string, reason: 'pseudo' | 'score') =>
        api.post<{ received: boolean }>(`/api/ranking/${code}/report`, { reportedUserId, reason }),
};
