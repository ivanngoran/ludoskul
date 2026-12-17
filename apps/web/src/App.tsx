import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { Layout } from './components/Layout.js';
import { NetWatcher } from './components/NetWatcher.js';
import { Splash } from './components/Spinner.js';
import { Toaster } from './components/Toaster.js';
import Landing from './pages/Landing.js';
import { PwaUpdatePrompt } from './pwa/PwaUpdatePrompt.js';
import { hasPlayer, useAuth } from './stores/authStore.js';

const LoginPage = lazy(() => import('./pages/LoginPage.js'));
const SavePage = lazy(() => import('./pages/SavePage.js'));
const OAuthCallback = lazy(() => import('./pages/AuthCallbacks.js').then((m) => ({ default: m.OAuthCallback })));
const MagicLink = lazy(() => import('./pages/AuthCallbacks.js').then((m) => ({ default: m.MagicLink })));
const FamilyJoin = lazy(() => import('./pages/AuthCallbacks.js').then((m) => ({ default: m.FamilyJoin })));
const HubPage = lazy(() => import('./pages/HubPage.js'));
const ExercisePage = lazy(() => import('./pages/ExercisePage.js'));
const PlayPage = lazy(() => import('./pages/PlayPage.js'));
const RankingPage = lazy(() => import('./pages/RankingPage.js'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.js'));
const FamilyPage = lazy(() => import('./pages/FamilyPage.js'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.js'));
const HelpPage = lazy(() => import('./pages/HelpPage.js'));
const LegalPage = lazy(() => import('./pages/LegalPage.js'));
const NotFound = lazy(() => import('./pages/NotFound.js'));

/** Accès réservé à un joueur (compte, invité ou invité local) ; sinon /login?next=… (FE-2.1). */
function RequirePlayer({ children }: { children: ReactNode }) {
    const status = useAuth((s) => s.status);
    const ok = useAuth(hasPlayer);
    const location = useLocation();
    if (status !== 'ready') return <Splash />;
    if (!ok) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
    return <>{children}</>;
}

/** Accès réservé à un compte serveur (profil, famille, réglages du compte). */
function RequireAccount({ children }: { children: ReactNode }) {
    const status = useAuth((s) => s.status);
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    const location = useLocation();
    if (status !== 'ready') return <Splash />;
    if (!user && !localGuest) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
    return <>{children}</>;
}

export default function App() {
    const bootstrap = useAuth((s) => s.bootstrap);
    useEffect(() => {
        void bootstrap();
    }, [bootstrap]);

    return (
        <ErrorBoundary>
            <NetWatcher />
            <PwaUpdatePrompt />
            <Suspense fallback={<Splash />}>
                <Routes>
                    <Route path="/" element={<Landing />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<LoginPage initialView="register" />} />
                    <Route path="/auth/:provider/callback" element={<OAuthCallback />} />
                    <Route path="/auth/magic" element={<MagicLink />} />
                    <Route path="/family/join" element={<FamilyJoin />} />
                    <Route
                        path="/play/:code/:mode"
                        element={
                            <RequirePlayer>
                                <PlayPage />
                            </RequirePlayer>
                        }
                    />
                    <Route element={<Layout />}>
                        <Route
                            path="/play"
                            element={
                                <RequirePlayer>
                                    <HubPage />
                                </RequirePlayer>
                            }
                        />
                        <Route
                            path="/play/:code"
                            element={
                                <RequirePlayer>
                                    <ExercisePage />
                                </RequirePlayer>
                            }
                        />
                        <Route path="/ranking" element={<RankingPage />} />
                        <Route path="/ranking/:code" element={<RankingPage />} />
                        <Route
                            path="/profile"
                            element={
                                <RequireAccount>
                                    <ProfilePage />
                                </RequireAccount>
                            }
                        />
                        <Route
                            path="/family"
                            element={
                                <RequireAccount>
                                    <FamilyPage />
                                </RequireAccount>
                            }
                        />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route
                            path="/save"
                            element={
                                <RequireAccount>
                                    <SavePage />
                                </RequireAccount>
                            }
                        />
                        <Route path="/help" element={<HelpPage />} />
                        <Route path="/legal/:doc" element={<LegalPage />} />
                        <Route path="*" element={<NotFound />} />
                    </Route>
                </Routes>
            </Suspense>
            <Toaster />
        </ErrorBoundary>
    );
}
