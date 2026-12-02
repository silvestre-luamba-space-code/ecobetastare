import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  Home,
  LogOut,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import {
  approveNetDeposit,
  clearStoredNetToken,
  createMarketplaceProduct,
  createNetAgent,
  createNetParticipant,
  getApiErrorMessage,
  getMarketplaceAdminSettings,
  getNetMe,
  getNetPlatformSettings,
  getStoredNetToken,
  listMarketplaceAdminOrders,
  listMarketplaceAdminProducts,
  listNetAgentApplications,
  listNetAgents,
  listNetEvents,
  listNetNotifications,
  listNetParticipants,
  listNetTransactions,
  logoutNetAdmin,
  markAllNetNotificationsRead,
  markNetNotificationRead,
  rejectNetDeposit,
  reviewMarketplaceOrder,
  reviewNetAgentApplication,
  saveMarketplaceAdminSettings,
  saveNetPlatformSettings,
  setStoredNetToken,
  toggleNetAgentStatus,
  updateMarketplaceProduct,
  updateNetParticipant,
} from './api';
import { ASSETS } from './constants/assets';
import type {
  ActiveTab,
  AdminIdentity,
  AgentApplicationItem,
  EcoAgent,
  EcoUser,
  EventOverview,
  ManualPaymentOrder,
  MarketProduct,
  MarketplaceBankSettings,
  NotificationItem,
  RecyclingTransaction,
  SystemSettings,
} from './types';
import { AuthPortalModal } from './components/AuthPortalModal';
import { DashboardView } from './components/DashboardView';
import { UsersView } from './components/UsersView';
import { AgentsView } from './components/AgentsView';
import { MarketSubTab, MarketView } from './components/MarketView';
import { ReportsSubTab, ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';

const DEFAULT_SETTINGS: SystemSettings = {
  pointsPerGram: 0.5,
  channels: {
    validationEmail: true,
    realtimePush: true,
    agentSmsAlerts: false,
  },
  acceptedMaterials: {
    plastico: true,
    vidro: true,
    metal: true,
    papel: true,
    organico: false,
  },
  twoFactorAuth: true,
};

export default function App() {
  const [adminUser, setAdminUser] = useState<AdminIdentity | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() => getStoredNetToken());
  const [checkingSession, setCheckingSession] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [marketSubTab, setMarketSubTab] = useState<MarketSubTab>('payments');
  const [reportsSubTab, setReportsSubTab] = useState<ReportsSubTab>('metrics');

  const [users, setUsers] = useState<EcoUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [agents, setAgents] = useState<EcoAgent[]>([]);
  const [agentApplications, setAgentApplications] = useState<AgentApplicationItem[]>([]);
  const [transactions, setTransactions] = useState<RecyclingTransaction[]>([]);
  const [payments, setPayments] = useState<ManualPaymentOrder[]>([]);
  const [products, setProducts] = useState<MarketProduct[]>([]);
  const [marketSettings, setMarketSettings] =
    useState<MarketplaceBankSettings | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [events, setEvents] = useState<EventOverview[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  const [toastMessage, setToastMessage] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const notify = (message: string) => {
    setToastMessage({ message, isError: false });
  };

  const notifyApiError = (error: unknown) => {
    setToastMessage({
      message: `Erro da API: ${getApiErrorMessage(error)}`,
      isError: true,
    });
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const token = getStoredNetToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    getNetMe()
      .then((user) => {
        setAdminUser(user);
        setAuthToken(token);
      })
      .catch(() => {
        clearStoredNetToken();
        setAuthToken(null);
        setAdminUser(null);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  const refreshData = useCallback(async () => {
    if (!authToken) return;
    setIsLoading(true);
    setApiError(null);
    try {
      const [
        loadedUsers,
        loadedAgents,
        loadedApplications,
        loadedTransactions,
        loadedSettings,
        loadedNotifications,
        loadedEvents,
      ] = await Promise.all([
        listNetParticipants(),
        listNetAgents(),
        listNetAgentApplications(),
        listNetTransactions(),
        getNetPlatformSettings(),
        listNetNotifications(),
        listNetEvents(),
      ]);
      setUsers(loadedUsers);
      setAgents(loadedAgents);
      setAgentApplications(loadedApplications);
      setTransactions(loadedTransactions);
      setSettings(loadedSettings);
      setNotifications(loadedNotifications);
      setEvents(loadedEvents);
      setSelectedUserId((current) =>
        loadedUsers.some((user) => user.id === current)
          ? current
          : loadedUsers[0]?.id ?? '',
      );
    } catch (error) {
      setApiError(getApiErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [authToken]);

  const refreshMarketplaceData = useCallback(async (token: string) => {
    setMarketLoading(true);
    setMarketError(null);
    try {
      const [loadedProducts, loadedPayments, loadedSettings] = await Promise.all([
        listMarketplaceAdminProducts(token),
        listMarketplaceAdminOrders(token),
        getMarketplaceAdminSettings(token),
      ]);
      setProducts(loadedProducts);
      setPayments(loadedPayments);
      setMarketSettings(loadedSettings);
    } catch (error) {
      setMarketError(getApiErrorMessage(error));
    } finally {
      setMarketLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminUser || !authToken) return;
    void refreshData();
    void refreshMarketplaceData(authToken);
    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void refreshData();
        void refreshMarketplaceData(authToken);
      }
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [adminUser, authToken, refreshData, refreshMarketplaceData]);

  const handleAuthenticated = (
    user: AdminIdentity,
    token: string,
    remember: boolean,
  ) => {
    setStoredNetToken(token, remember);
    setAuthToken(token);
    setAdminUser(user);
    notify(`Sessão iniciada como ${user.name}.`);
  };

  const handleLogout = async () => {
    try {
      await logoutNetAdmin();
    } catch {
      // Ignore logout network failure while clearing local session
    } finally {
      clearStoredNetToken();
      setAuthToken(null);
      setAdminUser(null);
      setUsers([]);
      setAgents([]);
      setTransactions([]);
      setProducts([]);
      setPayments([]);
      setNotifications([]);
    }
  };

  const handleCreateUser = async (payload: {
    name: string;
    phone: string;
    email?: string;
    nif?: string;
  }) => {
    try {
      const result = await createNetParticipant(payload);
      setUsers((prev) => [result.user, ...prev]);
      return result;
    } catch (error) {
      notifyApiError(error);
      return null;
    }
  };

  const handleUpdateUser = async (updated: EcoUser) => {
    try {
      const saved = await updateNetParticipant(updated.id, updated);
      setUsers((prev) => prev.map((u) => (u.id === saved.id ? saved : u)));
    } catch (error) {
      notifyApiError(error);
    }
  };

  const handleCreateAgent = async (payload: {
    name: string;
    location: string;
    province: string;
    phone: string;
    badgeRole: EcoAgent['badgeRole'];
    nif?: string;
  }) => {
    try {
      const result = await createNetAgent(payload);
      setAgents((prev) => [result.agent, ...prev]);
      return result;
    } catch (error) {
      notifyApiError(error);
      return null;
    }
  };

  const handleToggleAgentStatus = async (agentId: string) => {
    try {
      const saved = await toggleNetAgentStatus(agentId);
      setAgents((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
    } catch (error) {
      notifyApiError(error);
    }
  };

  const handleReviewAgentApplication = async (
    applicationId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ) => {
    try {
      const result = await reviewNetAgentApplication(applicationId, decision, reason);
      await refreshData();
      return result;
    } catch (error) {
      notifyApiError(error);
      return null;
    }
  };

  const handleApproveDeposit = async (depositId: string) => {
    try {
      await approveNetDeposit(depositId);
      await refreshData();
    } catch (error) {
      notifyApiError(error);
    }
  };

  const handleRejectDeposit = async (depositId: string) => {
    try {
      await rejectNetDeposit(depositId);
      await refreshData();
    } catch (error) {
      notifyApiError(error);
    }
  };

  const handleCreateMarketplaceProduct = async (product: MarketProduct) => {
    if (!authToken) return null;
    const saved = await createMarketplaceProduct(authToken, product);
    setProducts((current) => [saved, ...current]);
    return saved;
  };

  const handleUpdateMarketplaceProduct = async (product: MarketProduct) => {
    if (!authToken) return null;
    const saved = await updateMarketplaceProduct(authToken, product);
    setProducts((current) =>
      current.map((item) => (item.id === saved.id ? saved : item)),
    );
    return saved;
  };

  const handleSaveMarketplaceSettings = async (
    nextSettings: MarketplaceBankSettings,
  ) => {
    if (!authToken) return null;
    const saved = await saveMarketplaceAdminSettings(authToken, nextSettings);
    setMarketSettings(saved);
    return saved;
  };

  const handleReviewMarketplacePayment = async (
    paymentId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ) => {
    if (!authToken) return null;
    const reviewed = await reviewMarketplaceOrder(
      authToken,
      paymentId,
      decision,
      reason,
    );
    setPayments((current) =>
      current.map((payment) => (payment.id === reviewed.id ? reviewed : payment)),
    );
    return reviewed;
  };

  const handleSaveSettings = async (
    nextSettings: SystemSettings,
  ): Promise<boolean> => {
    try {
      const savedSettings = await saveNetPlatformSettings(nextSettings);
      setSettings(savedSettings);
      return true;
    } catch (error) {
      notifyApiError(error);
      return false;
    }
  };

  const markNotificationRead = (notification: NotificationItem) => {
    if (notification.read) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n)),
    );
    void markNetNotificationRead(notification.id).catch(notifyApiError);
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void markAllNetNotificationsRead().catch(notifyApiError);
  };

  const handleNavigate = (tab: ActiveTab, subTab?: string) => {
    setActiveTab(tab);
    if (tab === 'market' && subTab) {
      if (subTab === 'payments' || subTab === 'products' || subTab === 'settings') {
        setMarketSubTab(subTab);
      }
    }
    if (tab === 'reports' && subTab) {
      if (subTab === 'metrics' || subTab === 'transactions' || subTab === 'schedule') {
        setReportsSubTab(subTab);
      }
    }
  };

  const handleSelectUserFromDashboard = (userId: string) => {
    setSelectedUserId(userId);
    setActiveTab('users');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center text-sm text-[#676767]">
        A verificar sessão Eco beta NET...
      </div>
    );
  }

  if (!adminUser || !authToken) {
    return <AuthPortalModal onAuthenticated={handleAuthenticated} />;
  }

  const featuredEvent = events[0] ?? null;
  const pendingPaymentsCount = payments.filter((p) => p.status === 'Pendente').length;
  const pendingApplicationsCount = agentApplications.filter((a) => a.status === 'pending').length;
  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }> = [
    { id: 'dashboard', label: 'Início', shortLabel: 'Início', icon: Home },
    { id: 'users', label: 'Utilizadores', shortLabel: 'Utiliz.', icon: Users },
    {
      id: 'agents',
      label: 'Agentes',
      shortLabel: 'Agentes',
      icon: ShieldCheck,
      badgeCount: pendingApplicationsCount,
    },
    {
      id: 'market',
      label: 'Payment e Shop',
      shortLabel: 'Shop',
      icon: ShoppingBag,
      badgeCount: pendingPaymentsCount,
    },
    { id: 'reports', label: 'Relatórios', shortLabel: 'Relat.', icon: BarChart3 },
    { id: 'settings', label: 'Definições', shortLabel: 'Config.', icon: Settings },
  ];

  const mobileNavItems = navItems.slice(0, 5);

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#181C2E]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[260px] shrink-0 flex-col justify-between border-r border-[#ECF0F4] bg-white lg:flex">
          <div>
            <div className="flex items-center gap-3 border-b border-[#ECF0F4] px-6 py-5">
              <img
                src={ASSETS.emblem}
                alt="Eco beta NET"
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-xl object-cover"
              />
              <div>
                <p className="font-brand text-lg tracking-tight text-[#181C2E]">
                  Eco beta <span className="text-[#0097B2]">NET</span>
                </p>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#676767]">
                  Portal Admin
                </p>
              </div>
            </div>

            <nav aria-label="Navegação Principal" className="space-y-1 p-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
                      isActive
                        ? 'bg-[#0097B2]/10 text-[#0097B2]'
                        : 'text-[#676767] hover:bg-[#F6F8FB] hover:text-[#181C2E]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span className="font-mono-tabular rounded-md bg-[#0097B2] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 border-t border-[#ECF0F4] p-4">
            <button
              type="button"
              onClick={() => {
                void refreshData();
                void refreshMarketplaceData(authToken);
              }}
              disabled={isLoading}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#676767] transition-colors hover:bg-[#F6F8FB] hover:text-[#181C2E]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isLoading ? 'A sincronizar...' : 'Sincronizar dados'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2.5 rounded-xl border border-[#ECF0F4] px-3.5 py-2.5 text-xs font-bold text-[#B42318] transition-colors hover:bg-[#FFF0EE]"
            >
              <LogOut className="h-4 w-4" />
              <span>Terminar Sessão</span>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          <header className="sticky top-0 z-30 border-b border-[#ECF0F4] bg-white/95 backdrop-blur-xs">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <img
                  src={ASSETS.emblem}
                  alt="Eco beta NET"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-xl object-cover lg:hidden"
                />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
                    {adminUser.roleLabel}
                  </p>
                  <p className="text-sm font-bold text-[#181C2E]">
                    {adminUser.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  aria-label="Definições"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors lg:hidden ${
                    activeTab === 'settings'
                      ? 'border-[#0097B2] bg-[#0097B2]/10 text-[#0097B2]'
                      : 'border-[#ECF0F4] bg-white text-[#676767]'
                  }`}
                >
                  <Settings className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Terminar sessão"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ECF0F4] bg-white text-[#B42318] lg:hidden"
                >
                  <LogOut className="h-4 w-4" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowNotifications((v) => !v)}
                    aria-label="Notificações"
                    className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#ECF0F4] bg-white text-[#181C2E] transition-colors hover:border-[#0097B2] hover:text-[#0097B2]"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotifCount > 0 && (
                      <span className="font-mono-tabular absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0097B2] px-1 text-[9px] font-bold text-white">
                        {unreadNotifCount}
                      </span>
                    )}
                  </button>

                  {showNotifications && (
                    <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#ECF0F4] bg-white p-4 shadow-xl sm:w-96">
                      <div className="flex items-center justify-between border-b border-[#ECF0F4] pb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#181C2E]">
                          Notificações ({unreadNotifCount} novas)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="text-[11px] font-bold text-[#0097B2] hover:underline"
                          >
                            Marcar lidas
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowNotifications(false)}
                            className="text-[#A0A5BA] hover:text-[#181C2E]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 divide-y divide-[#ECF0F4] max-h-80 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-4 text-center text-xs text-[#676767]">
                            Sem notificações registadas.
                          </p>
                        ) : (
                          notifications.map((notif) => (
                            <button
                              key={notif.id}
                              type="button"
                              onClick={() => {
                                markNotificationRead(notif);
                                setActiveTab(notif.targetTab);
                                setShowNotifications(false);
                              }}
                              className="block w-full py-3 text-left transition-colors hover:bg-[#F9FBFD]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-xs font-bold ${
                                    notif.read ? 'text-[#676767]' : 'text-[#181C2E]'
                                  }`}
                                >
                                  {notif.title}
                                </span>
                                <span className="text-[10px] text-[#A0A5BA]">
                                  {notif.timeAgo}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-[#676767]">
                                {notif.description}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="h-9 w-9 rounded-xl bg-[#181C2E] text-white text-xs font-bold flex items-center justify-center">
                  {adminUser.initials}
                </div>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {apiError && (
              <div
                role="alert"
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E53935]/30 bg-[#E53935]/5 px-4 py-3 text-sm text-[#B42318]"
              >
                <span>Não foi possível carregar os dados da API: {apiError}</span>
                <button
                  type="button"
                  onClick={() => void refreshData()}
                  className="font-bold underline"
                >
                  Tentar novamente
                </button>
              </div>
            )}
            {isLoading && users.length === 0 && (
              <p role="status" className="mb-5 text-sm text-[#676767]">
                A carregar dados da API...
              </p>
            )}

            {activeTab === 'dashboard' && (
              <DashboardView
                users={users}
                agents={agents}
                transactions={transactions}
                payments={payments}
                featuredEvent={featuredEvent}
                onNavigate={handleNavigate}
                onSelectUser={handleSelectUserFromDashboard}
              />
            )}

            {activeTab === 'users' && (
              <UsersView
                users={users}
                selectedUserId={selectedUserId}
                onSelectUser={setSelectedUserId}
                onUpdateUser={handleUpdateUser}
                onCreateUser={handleCreateUser}
                onNotify={notify}
              />
            )}

            {activeTab === 'agents' && (
              <AgentsView
                agents={agents}
                applications={agentApplications}
                onCreateAgent={handleCreateAgent}
                onToggleAgentStatus={handleToggleAgentStatus}
                onReviewApplication={handleReviewAgentApplication}
                onNotify={notify}
              />
            )}

            {activeTab === 'market' && (
              <MarketView
                token={authToken}
                subTab={marketSubTab}
                onChangeSubTab={setMarketSubTab}
                payments={payments}
                products={products}
                settings={marketSettings}
                isLoading={marketLoading}
                error={marketError}
                onRefresh={() => void refreshMarketplaceData(authToken)}
                onLogout={() => void handleLogout()}
                onSaveSettings={handleSaveMarketplaceSettings}
                onUpdateProduct={handleUpdateMarketplaceProduct}
                onCreateProduct={handleCreateMarketplaceProduct}
                onReviewPayment={handleReviewMarketplacePayment}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                subTab={reportsSubTab}
                onChangeSubTab={setReportsSubTab}
                transactions={transactions}
                agents={agents}
                featuredEvent={featuredEvent}
                onApproveTransaction={handleApproveDeposit}
                onRejectTransaction={handleRejectDeposit}
                onNotify={notify}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onSaveSettings={handleSaveSettings}
                onNotify={notify}
              />
            )}
          </main>
        </div>
      </div>

      <nav
        aria-label="Navegação Mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#ECF0F4] bg-white lg:hidden"
      >
        <div className="grid grid-cols-5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold transition-colors ${
                  isActive ? 'text-[#0097B2]' : 'text-[#A0A5BA]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="font-mono-tabular absolute right-3 top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#0097B2] px-1 text-[8px] font-bold text-white">
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {toastMessage && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-xl bg-[#181C2E] px-4 py-3 text-xs font-bold text-white shadow-lg lg:bottom-6">
          {toastMessage.isError ? (
            <X className="h-4 w-4 text-[#E53935]" />
          ) : (
            <Check className="h-4 w-4 text-[#00BF63]" />
          )}
          <span>{toastMessage.message}</span>
        </div>
      )}
    </div>
  );
}
