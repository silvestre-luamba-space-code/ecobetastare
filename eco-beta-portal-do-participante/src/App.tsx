/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Bell,
  Loader2,
  Recycle,
  Trophy,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthViews } from './components/AuthViews';
import { ProfileMarketView } from './components/ProfileMarketView';
import { RankingEventsView } from './components/RankingEventsView';
import { RecyclePanel } from './components/RecyclePanel';
import { WalletView } from './components/WalletView';
import { apiRequest, formatPoints, HttpError } from './lib/api';
import type {
  AgentApplication,
  AuthScreen,
  CommunityHistoryEntry,
  Deposit,
  EcoEvent,
  LeaderboardEntry,
  PlatformSettings,
  PointsTransaction,
  PortalTab,
  RewardItem,
  User,
} from './types/portal';

const EMPTY_SETTINGS: PlatformSettings = {
  _id: 'platform',
  acceptedMaterials: [],
  materialLabels: {},
  pointsPerKg: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export default function App() {
  const [authScreen, setAuthScreen] = useState<AuthScreen>('landing');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>('reciclar');
  const [profileSection, setProfileSection] = useState<
    'profile' | 'market' | 'agent' | 'addresses'
  >('profile');

  const [events, setEvents] = useState<EcoEvent[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(EMPTY_SETTINGS);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentHistory, setRecentHistory] = useState<CommunityHistoryEntry[]>(
    []
  );
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [transactions, setTransactions] = useState<PointsTransaction[]>([]);
  const [agentApplication, setAgentApplication] =
    useState<AgentApplication | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const loadPublicData = useCallback(async () => {
    try {
      const [eventsRes, rewardsRes, rankingRes] = await Promise.all([
        apiRequest<{ events: EcoEvent[]; settings: PlatformSettings }>(
          '/api/events'
        ),
        apiRequest<{ rewards: RewardItem[] }>('/api/rewards'),
        apiRequest<{
          leaderboard: LeaderboardEntry[];
          recentHistory: CommunityHistoryEntry[];
        }>('/api/ranking'),
      ]);

      if (
        !Array.isArray(eventsRes?.events) ||
        !eventsRes.events.every(
          (event) => isRecord(event) && Array.isArray(event.schedule)
        ) ||
        !Array.isArray(eventsRes?.settings?.acceptedMaterials) ||
        !isRecord(eventsRes?.settings?.materialLabels) ||
        !isRecord(eventsRes?.settings?.pointsPerKg) ||
        !Array.isArray(rewardsRes?.rewards) ||
        !Array.isArray(rankingRes?.leaderboard) ||
        !Array.isArray(rankingRes?.recentHistory)
      ) {
        throw new Error(
          'A resposta da API não corresponde ao portal do participante. Verifique a configuração da API ECO BETA.'
        );
      }

      setEvents(eventsRes.events);
      setSettings(eventsRes.settings);
      setRewards(rewardsRes.rewards);
      setLeaderboard(rankingRes.leaderboard);
      setRecentHistory(rankingRes.recentHistory);
      setDataError('');
    } catch (error) {
      setDataError(
        error instanceof Error ? error.message : 'Não foi possível carregar os dados.'
      );
    }
  }, []);

  const loadAuthenticatedData = useCallback(
    async (authToken: string) => {
      setLoadingData(true);
      try {
        const [meRes, depRes, txRes, appRes] = await Promise.all([
          apiRequest<{ user: User }>('/api/participants/me', {
            token: authToken,
          }),
          apiRequest<{ deposits: Deposit[] }>(
            '/api/participants/me/deposits?limit=25',
            { token: authToken }
          ),
          apiRequest<{ transactions: PointsTransaction[] }>(
            '/api/participants/me/transactions?limit=30',
            { token: authToken }
          ),
          apiRequest<{ application: AgentApplication | null }>(
            '/api/participants/me/agent-application',
            { token: authToken }
          ),
        ]);

        if (
          !isRecord(meRes?.user) ||
          !Array.isArray(meRes.user.addresses) ||
          !Array.isArray(depRes?.deposits) ||
          !Array.isArray(txRes?.transactions)
        ) {
          throw new Error(
            'A API do participante devolveu um perfil, depósitos ou transações num formato inválido.'
          );
        }

        setUser(meRes.user);
        setDeposits(depRes.deposits);
        setTransactions(txRes.transactions);
        setAgentApplication(appRes.application);
        setDataError('');
        await loadPublicData();
      } catch (error) {
        if (error instanceof HttpError && error.status === 401) {
          setToken(null);
          setUser(null);
          setAuthScreen('login');
        } else {
          setDataError(
            error instanceof Error
              ? error.message
              : 'Não foi possível atualizar os dados da conta.'
          );
        }
      } finally {
        setLoadingData(false);
      }
    },
    [loadPublicData]
  );

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    if (!token) return;
    const intervalId = window.setInterval(() => {
      void loadAuthenticatedData(token);
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [loadAuthenticatedData, token]);

  const handleAuthenticated = (
    authedUser: User,
    authedToken: string,
    nextScreen: AuthScreen = 'welcome'
  ) => {
    setUser(authedUser);
    setToken(authedToken);
    setAuthScreen(nextScreen);
    void loadAuthenticatedData(authedToken);
  };

  const handleLogout = () => {
    if (token) {
      void apiRequest('/api/participants/logout', { method: 'POST', token }).catch(
        (error) => console.error('Could not revoke participant session:', error)
      );
    }
    setToken(null);
    setUser(null);
    setDeposits([]);
    setTransactions([]);
    setAgentApplication(null);
    setActiveTab('reciclar');
    setAuthScreen('landing');
  };

  if (!token || !user || authScreen === 'welcome') {
    return (
      <AuthViews
        screen={authScreen}
        onNavigate={setAuthScreen}
        onAuthenticated={handleAuthenticated}
        userName={user?.name}
        publicDataError={dataError}
        events={events}
        onEnterPortal={() => {
          setAuthScreen('landing');
          setActiveTab('reciclar');
        }}
      />
    );
  }

  const pendingCount = deposits.filter((d) => d.status === 'pending').length;

  const navItems: Array<{
    id: PortalTab;
    label: string;
    icon: typeof Recycle;
  }> = [
    { id: 'reciclar', label: 'Reciclar', icon: Recycle },
    { id: 'carteira', label: 'Carteira', icon: Wallet },
    { id: 'ranking', label: 'Ranking', icon: Trophy },
    { id: 'perfil', label: 'Perfil', icon: UserIcon },
  ];

  const openProfileSection = (
    sec: 'profile' | 'market' | 'agent' | 'addresses'
  ) => {
    setProfileSection(sec);
    setActiveTab('perfil');
  };

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-[#181C2E] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 px-5 py-6 justify-between">
        <div>
          <div className="flex items-center gap-3 px-2 pb-6 border-b border-slate-100">
            <img
              src="/src/assets/images/ecobeta_logo_mark_1796133342750.jpg"
              alt="ECO BETA"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-contain border border-slate-100"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#121223] whitespace-nowrap">
              ECO BETA
            </span>
          </div>

          <nav className="mt-6 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'perfil') setProfileSection('profile');
                    setActiveTab(item.id);
                  }}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0097B2]/10 text-[#0097B2]'
                      : 'text-[#646982] hover:bg-[#F4F7F9] hover:text-[#181C2E]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-8 pt-6 border-t border-slate-100 space-y-1.5">
            <button
              type="button"
              onClick={() => openProfileSection('market')}
              className="w-full min-h-[40px] text-left px-3.5 py-2 rounded-xl text-xs font-semibold text-[#32343E] hover:bg-[#F4F7F9] cursor-pointer"
            >
              Praça Online · Recompensas
            </button>
            <button
              type="button"
              onClick={() => openProfileSection('agent')}
              className="w-full min-h-[40px] text-left px-3.5 py-2 rounded-xl text-xs font-semibold text-[#32343E] hover:bg-[#F4F7F9] cursor-pointer"
            >
              Candidatura a Agente
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F4F7F9] p-4">
          <p className="text-xs font-bold text-[#181C2E]">
            {events[0]?.title ?? 'Programa ECO BETA'}
          </p>
          <p className="mt-1 text-[11px] text-[#646982] leading-relaxed">
            {events[0]?.dates ?? 'Eventos e reciclagem'}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (compact on mobile, 3-zone on desktop) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/src/assets/images/participant_avatar_luanda_1796133345269.jpg"
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0 lg:hidden"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-[#0097B2] truncate">
                {user.name}
              </p>
              <p className="text-[11px] text-[#646982] truncate">
                Meu Painel · {user.tier}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline font-mono-tabular text-xs font-bold text-[#059C6A]">
              {formatPoints(user.pointsBalance)} pts
            </span>

            <button
              type="button"
              onClick={() => setActiveTab('reciclar')}
              aria-label={`Depósitos QR pendentes: ${pendingCount}`}
              className="relative h-10 w-10 rounded-full bg-[#181C2E] text-white flex items-center justify-center hover:bg-[#121223] transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {pendingCount > 0 && (
                <span className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-[#0097B2] text-[11px] font-mono-tabular font-bold text-white flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {dataError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            >
              {dataError}
            </div>
          )}
          {loadingData && deposits.length === 0 && transactions.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-[#646982]">
              <Loader2 className="h-7 w-7 animate-spin text-[#0097B2] mb-3" />
              <p className="text-sm">A carregar o seu painel de participante...</p>
            </div>
          ) : (
            <>
              {activeTab === 'reciclar' && (
                <RecyclePanel
                  user={user}
                  token={token}
                  events={events}
                  settings={settings}
                  deposits={deposits}
                  onRefreshData={() => loadAuthenticatedData(token)}
                  onOpenMarketplace={() => openProfileSection('market')}
                />
              )}

              {activeTab === 'carteira' && (
                <WalletView
                  user={user}
                  token={token}
                  transactions={transactions}
                  onRefreshData={() => loadAuthenticatedData(token)}
                  onUserUpdated={setUser}
                />
              )}

              {activeTab === 'ranking' && (
                <RankingEventsView
                  user={user}
                  leaderboard={leaderboard}
                  recentHistory={recentHistory}
                  events={events}
                />
              )}

              {activeTab === 'perfil' && (
                <ProfileMarketView
                  key={profileSection}
                  user={user}
                  token={token}
                  rewards={rewards}
                  agentApplication={agentApplication}
                  initialSection={profileSection}
                  onUserUpdated={setUser}
                  onRefreshData={() => loadAuthenticatedData(token)}
                  onLogout={handleLogout}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (64px height, within 15% sticky cap) */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'perfil') setProfileSection('profile');
                setActiveTab(item.id);
              }}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-[#0097B2]' : 'text-[#646982]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
