import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Plus,
  LogOut,
  User,
  Menu,
  X,
} from 'lucide-react';
import { api } from './lib/api.ts';
import { formatKz, formatPoints, formatPointsDecimal } from './lib/format.ts';
import heroImage from './assets/images/hero_praca_online_1796134424504.jpg';
import { ProductVisual } from './components/ProductVisual.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { CartCheckoutDrawer, type CartEntry } from './components/CartCheckoutDrawer.tsx';
import { OrderStatusView } from './components/OrderStatusView.tsx';
import { AdminConsoleView } from './components/AdminConsoleView.tsx';
import { EventsPointsView } from './components/EventsPointsView.tsx';
import type {
  BankSettings,
  EcoEvent,
  Order,
  PointsTransaction,
  Product,
  UserProfile,
} from './types.ts';

type ActiveSection = 'catalog' | 'orders' | 'events' | 'admin';

const EMPTY_SETTINGS: BankSettings = {
  bankName: '',
  beneficiary: '',
  iban: '',
  deliveryFeeKz: 0,
  pickupLocation: '',
};

export function App() {
  const [section, setSection] = useState<ActiveSection>('catalog');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<PointsTransaction[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [settings, setSettings] = useState<BankSettings>(EMPTY_SETTINGS);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [events, setEvents] = useState<EcoEvent[]>([]);
  const [publicError, setPublicError] = useState('');
  const [accountError, setAccountError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const refreshPublicData = useCallback(async () => {
    const [settingsResult, productsResult, eventsResult] = await Promise.allSettled([
      api.getSettings(),
      api.getProducts(),
      api.getEvents(),
    ]);
    const errors: string[] = [];
    if (settingsResult.status === 'fulfilled') {
      const settingsRes = settingsResult.value;
      setSettings(settingsRes.settings);
    } else {
      errors.push(settingsResult.reason instanceof Error
        ? settingsResult.reason.message
        : 'Não foi possível carregar as definições da loja.');
    }
    if (productsResult.status === 'fulfilled') {
      const productsRes = productsResult.value;
      setProducts(productsRes.products);
    } else {
      errors.push(productsResult.reason instanceof Error
        ? productsResult.reason.message
        : 'Não foi possível carregar o catálogo.');
    }
    if (eventsResult.status === 'fulfilled') {
      const eventsRes = eventsResult.value;
      setEvents(eventsRes.events);
    } else {
      errors.push(eventsResult.reason instanceof Error
        ? eventsResult.reason.message
        : 'Não foi possível carregar os eventos.');
    }
    setPublicError(errors.join(' '));
    setLoadingProducts(false);
    setLoadingEvents(false);
  }, []);

  useEffect(() => {
    void refreshPublicData();
    const intervalId = window.setInterval(() => {
      void refreshPublicData();
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [refreshPublicData]);

  useEffect(() => {
    if (!token || !user || user.role === 'admin') {
      setOrders([]);
      setTransactions([]);
      return;
    }
    let active = true;
    const refreshAccountData = async () => {
      try {
        const [meRes, ordersRes] = await Promise.all([
          api.getMe(token),
          api.getOrders(token),
        ]);
        if (!active) return;
        setUser(meRes.user);
        setTransactions(meRes.transactions);
        setOrders(ordersRes.orders);
        if (ordersRes.orders.length > 0) {
          setSelectedOrderId((prev) => prev || ordersRes.orders[0].id);
        }
        setAccountError('');
      } catch (error) {
        if (!active) return;
        setAccountError(error instanceof Error ? error.message : 'Não foi possível atualizar a conta.');
      }
    };
    void refreshAccountData();
    const intervalId = window.setInterval(() => {
      void refreshAccountData();
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [token, user?.role]);

  const categories = useMemo(
    () => ['Todos', ...new Set(products.map((product) => product.category).filter(Boolean))],
    [products],
  );
  const featuredEvent = events.find((event) => event.status === 'active') ?? events[0];
  const visibleProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategory !== 'Todos' && product.category !== selectedCategory) return false;
      if (!query) return true;
      return `${product.name} ${product.description} ${product.category} ${product.vendor}`
        .toLowerCase()
        .includes(query);
    });
  }, [products, searchQuery, selectedCategory]);

  function handleAuthSuccess(newToken: string, loggedUser: UserProfile) {
    setToken(newToken);
    setUser(loggedUser);
    setAccountError('');
    setAuthModalOpen(false);
  }

  function handleSignOut() {
    if (token) {
      const logout = user?.role === 'admin' ? api.logoutAdmin(token) : api.logoutParticipant(token);
      void logout.catch((error) => console.error('Não foi possível terminar a sessão:', error));
    }
    setToken(null);
    setUser(null);
    setOrders([]);
    setTransactions([]);
    setSelectedOrderId(null);
    setAccountError('');
    setSection('catalog');
  }

  function handleAddToCart(product: Product, qty = 1) {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id
            ? { ...c, quantity: Math.min(product.stock, c.quantity + qty) }
            : c,
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, qty) }];
    });
  }

  function handleUpdateCartQty(productId: string, quantity: number) {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((c) => c.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.product.id === productId ? { ...c, quantity } : c)),
    );
  }

  function handleRemoveCartItem(productId: string) {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  }

  function handleOrderCreated(order: Order, updatedPointsBalance?: number) {
    setOrders((prev) => [order, ...prev]);
    setSelectedOrderId(order.id);
    if (typeof updatedPointsBalance === 'number') {
      setUser((prev) => (prev ? { ...prev, pointsBalance: updatedPointsBalance } : prev));
    }
    // Refresh products & transactions so stock & points ledger reflect immediately
    void refreshPublicData();
    if (token) {
      api
        .getMe(token)
        .then((res) => {
          setTransactions(res.transactions);
          setUser((current) =>
            current ? { ...current, pointsBalance: res.user.pointsBalance } : current,
          );
        })
        .catch((error) => {
          setAccountError(error instanceof Error ? error.message : 'Não foi possível atualizar a conta.');
        });
    }
  }

  function handleOrderUpdated(updated: Order) {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setSelectedOrderId(updated.id);
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  function navigateTo(next: ActiveSection) {
    setSection(next);
    setSelectedProduct(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#181C2E]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single Text Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('catalog')}
            className="text-xl font-display font-bold tracking-tight text-[#181C2E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Praça Online
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#687086]">
            <button
              type="button"
              onClick={() => navigateTo('catalog')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                section === 'catalog'
                  ? 'border-[#0097B2] text-[#181C2E] font-semibold'
                  : 'border-transparent hover:text-[#181C2E] hover:border-slate-300'
              }`}
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => navigateTo('orders')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                section === 'orders'
                  ? 'border-[#0097B2] text-[#181C2E] font-semibold'
                  : 'border-transparent hover:text-[#181C2E] hover:border-slate-300'
              }`}
            >
              Meus Pedidos
            </button>
            <button
              type="button"
              onClick={() => navigateTo('events')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                section === 'events'
                  ? 'border-[#0097B2] text-[#181C2E] font-semibold'
                  : 'border-transparent hover:text-[#181C2E] hover:border-slate-300'
              }`}
            >
              Eventos & pontos
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                section === 'admin'
                  ? 'border-[#0097B2] text-[#181C2E] font-semibold'
                  : 'border-transparent hover:text-[#181C2E] hover:border-slate-300'
              }`}
            >
              Validação
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181C2E] hover:bg-slate-800 text-white text-xs font-display font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#00C3D0]" />
              <span className="tabular-nums">Sacola ({cartCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#181C2E] hover:bg-slate-100 cursor-pointer"
              aria-label="Abrir navegação"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap gap-3 text-sm">
            {(
              [
                ['catalog', 'Catálogo'],
                ['orders', 'Meus Pedidos'],
                ['events', 'Eventos & pontos'],
                ['admin', 'Validação'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigateTo(key)}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap ${
                  section === key ? 'bg-[#F0F5FA] text-[#0097B2] font-bold' : 'text-[#687086]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {(publicError || accountError) && (
          <div
            role="alert"
            className="max-w-7xl mx-auto mt-4 px-4 sm:px-6 lg:px-8"
          >
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {publicError && <p>{publicError}</p>}
              {accountError && <p>{accountError}</p>}
            </div>
          </div>
        )}
        {section === 'catalog' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            settings={settings}
            onBack={() => setSelectedProduct(null)}
            onAddToCart={(product, qty) => {
              handleAddToCart(product, qty);
              setCartOpen(true);
            }}
          />
        )}

        {section === 'catalog' && !selectedProduct && (
          <>
            {/* Section 1: Storefront Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Left Column */}
                <div className="lg:col-span-6 bg-[#F0F5FA] rounded-3xl p-7 sm:p-10 flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-display font-bold uppercase tracking-wider text-[#0097B2]">
                      ECO BETA · {featuredEvent?.title ?? 'Praça Online'}
                    </div>
                    <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] font-display font-bold text-[#181C2E] text-balance">
                      A sua praça digital de recompensas e compras.
                    </h1>
                    <p className="mt-4 text-sm sm:text-base text-[#687086] leading-relaxed max-w-xl">
                      Troque os pontos das suas coletas por produtos disponíveis para levantamento em {settings.pickupLocation || 'locais ECO BETA'}, ou compre em Kwanzas por transferência bancária.
                    </p>
                  </div>

                  {/* Account / Points Bar inside Hero */}
                  <div className="mt-8 pt-6 border-t border-slate-200/90 flex flex-wrap items-center justify-between gap-4">
                    {user ? (
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#0097B2]">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-display font-bold uppercase text-[#0097B2]">
                            {user.name}
                          </div>
                          <div className="text-sm text-[#181C2E]">
                            Meus Pontos:{' '}
                            <span className="font-mono font-bold text-[#08783F] tabular-nums">
                              {formatPointsDecimal(user.pointsBalance)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-sm font-display font-bold text-[#181C2E]">
                          Conta ECO BETA
                        </div>
                        <div className="text-xs text-[#687086]">
                          Entre com o seu telefone +244 para usar pontos e acompanhar pedidos.
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5">
                      {user ? (
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-xs font-semibold text-[#687086] border border-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sair
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAuthModalOpen(true)}
                          className="px-5 py-2.5 rounded-xl bg-[#267773] hover:bg-[#1e605d] text-white text-xs font-display font-bold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Entrar na conta
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: 16:9 Hero Image */}
                <div className="lg:col-span-6 rounded-3xl overflow-hidden bg-[#F6F8FA] min-h-[260px]">
                  <img
                    src={heroImage}
                    alt="Produtos disponíveis na Praça Online ECO BETA em Luanda"
                    referrerPolicy="no-referrer"
                    className="w-full h-full lg:h-full object-cover"
                  />
                </div>
              </div>

              {/* 4-Column KPI / Program Strip directly below hero split */}
              <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-[#F6F8FA] border border-slate-200/70">
                  <div className="text-xs text-[#687086]">Saldo de Pontos</div>
                  <div className="mt-1 text-lg font-display font-bold text-[#08783F] tabular-nums">
                    {user ? formatPointsDecimal(user.pointsBalance) : 'Inicie sessão para consultar'}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#F6F8FA] border border-slate-200/70">
                  <div className="text-xs text-[#687086]">Levantamento Local</div>
                  <div className="mt-1 text-sm font-display font-bold text-[#181C2E]">
                    {settings.pickupLocation || 'Local não configurado'}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#F6F8FA] border border-slate-200/70">
                  <div className="text-xs text-[#687086]">Entrega Luanda</div>
                  <div className="mt-1 text-sm font-display font-bold text-[#181C2E] tabular-nums">
                    {formatKz(settings.deliveryFeeKz)}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#F6F8FA] border border-slate-200/70">
                  <div className="text-xs text-[#687086]">Transferência Bancária</div>
                  <div className="mt-1 text-sm font-display font-bold text-[#181C2E]">
                    {settings.bankName || 'Não configurado'}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Catalog Search, Filter & 3-Column Uniform Product Grid */}
            <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-display font-bold text-[#181C2E]">
                    Produtos disponíveis
                  </h2>
                  <p className="text-xs text-[#687086] mt-0.5 tabular-nums">
                    {visibleProducts.length} {visibleProducts.length === 1 ? 'artigo encontrado' : 'artigos encontrados'} · Acesso imediato e encomendas
                  </p>
                </div>

                {/* Search Input */}
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#A0A5BA] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Procurar por produtos ou serviços..."
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#F6F8FA] border border-slate-200/80 text-sm text-[#181C2E] placeholder:text-[#687086]"
                  />
                </div>
              </div>

              {/* Interactive Category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-[#181C2E] text-white font-semibold'
                        : 'bg-[#F0F5FA] text-[#687086] hover:text-[#181C2E]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Uniform Product Grid */}
              {loadingProducts ? (
                <div className="py-16 text-center text-sm text-[#687086]">
                  A carregar catálogo da Praça Online...
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="py-16 text-center bg-[#F6F8FA] rounded-3xl">
                  <p className="text-base font-display font-bold text-[#181C2E]">
                    {products.length === 0 ? 'Nenhum produto disponível neste momento' : 'Nenhum produto corresponde à pesquisa'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Todos');
                    }}
                    className="mt-3 text-xs font-bold text-[#0097B2] hover:underline cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visibleProducts.map((product) => (
                    <article
                      key={product.id}
                      className="group bg-white rounded-3xl border border-slate-200/80 overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="aspect-[4/3] w-full bg-[#F6F8FA] overflow-hidden cursor-pointer block"
                      >
                        <ProductVisual
                          image={product.image}
                          name={product.name}
                          category={product.category}
                          className="transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="text-xs text-[#687086] flex items-center gap-1.5 truncate">
                            <span className="uppercase tracking-wide font-medium">{product.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{product.vendor}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="mt-1.5 text-left block w-full cursor-pointer"
                          >
                            <h3 className="text-lg font-display font-bold text-[#181C2E] group-hover:text-[#0097B2] transition-colors">
                              {product.name}
                            </h3>
                          </button>
                          <p className="mt-1 text-xs text-[#687086] line-clamp-2 leading-relaxed">
                            {product.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                          <div className="tabular-nums">
                            <div className="text-base font-display font-bold text-[#08783F]">
                              {formatPoints(product.pricePoints)}
                            </div>
                            <div className="text-xs font-mono text-[#687086]">
                              {formatKz(product.priceMoneyKz)}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={product.stock < 1}
                            onClick={() => {
                              handleAddToCart(product, 1);
                              setCartOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00BF63] hover:bg-[#00a857] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-display font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {product.stock < 1 ? 'Esgotado' : 'Adicionar'}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {section === 'orders' && (
          <OrderStatusView
            orders={orders}
            selectedOrderId={selectedOrderId}
            onSelectOrder={setSelectedOrderId}
            token={token}
            settings={settings}
            onOrderUpdated={handleOrderUpdated}
            onBackToCatalog={() => navigateTo('catalog')}
            onRequestAuth={() => setAuthModalOpen(true)}
          />
        )}

        {section === 'events' && (
          <EventsPointsView
            user={user}
            transactions={transactions}
            events={events}
            loading={loadingEvents}
            onRequestAuth={() => setAuthModalOpen(true)}
            onGoToCatalog={() => navigateTo('catalog')}
          />
        )}

        {section === 'admin' && (
          <AdminConsoleView
            user={user}
            token={token}
            products={products}
            onAdminAuthenticated={handleAuthSuccess}
            onOrderReviewed={handleOrderUpdated}
            onProductUpdated={(updated) =>
              setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-[#F6F8FA] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#687086]">
          <div>
            <span className="font-display font-bold text-[#181C2E]">ECO BETA Comercio e Serviços, Lda</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Praça Online ECO BETA</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigateTo('catalog')}
              className="hover:text-[#181C2E] cursor-pointer"
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => navigateTo('orders')}
              className="hover:text-[#181C2E] cursor-pointer"
            >
              Meus Pedidos
            </button>
            <button
              type="button"
              onClick={() => navigateTo('events')}
              className="hover:text-[#181C2E] cursor-pointer"
            >
              Eventos & pontos
            </button>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      {authModalOpen && (
        <AuthModal
          onSuccess={handleAuthSuccess}
          onClose={() => setAuthModalOpen(false)}
        />
      )}

      {/* Cart & Checkout Slide-over Drawer */}
      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        user={user}
        token={token}
        settings={settings}
        onRequestAuth={() => setAuthModalOpen(true)}
        onOrderCreated={handleOrderCreated}
        onOrderUpdated={handleOrderUpdated}
        onViewOrderStatus={(order) => {
          setSelectedOrderId(order.id);
          setSection('orders');
        }}
      />
    </div>
  );
}

export default App;
