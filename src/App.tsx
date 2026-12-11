import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { OrnamentalDivider } from './components/ArabesqueMotifs';
import { CartDrawer } from './components/CartDrawer';
import { CategoryTabs } from './components/CategoryTabs';
import { CustomerOrderModal } from './components/CustomerOrderModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header, type ActiveSection } from './components/Header';
import { Hero } from './components/Hero';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductGrid } from './components/ProductGrid';
import { SearchBar } from './components/SearchBar';
import { ToastContainer, type ToastItem } from './components/Toast';
import { WhatsAppFab } from './components/WhatsAppFab';
import { AdminLoginScreen, closeAdminSession, hasAdminSession } from './components/admin/AdminLoginScreen';
import {
  applyDocumentLanguage,
  detectInitialLanguage,
  getDictionary,
} from './i18n';
import { getStaticCatalogSnapshot } from './services/staticCatalog';
import type {
  CartItem,
  Category,
  Language,
  Product,
  ProductSize,
  StoreSettings,
} from './types/catalog';
import {
  getLocalizedText,
  hasValidOldPrice,
  normalizeSearchText,
} from './utils/format';

const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));

const CART_STORAGE_KEY = 'maison_parfums_cart_v1';

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredCart(items: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    /\/admin(\/|$)/i.test(window.location.pathname) ||
    window.location.hash.startsWith('#/admin')
  );
}

export default function App() {
  const staticSnapshot = useMemo(() => getStaticCatalogSnapshot(), []);

  const [lang, setLang] = useState<Language>(() => detectInitialLanguage());
  const [routeAdmin, setRouteAdmin] = useState<boolean>(() => isAdminPath());

  const [categories, setCategories] = useState<Category[]>(staticSnapshot.categories);
  const [products, setProducts] = useState<Product[]>(staticSnapshot.products);
  const [settings, setSettings] = useState<StoreSettings>(staticSnapshot.settings);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    staticSnapshot.products.length === 0,
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [headerState, setHeaderState] = useState<{ visible: boolean; condensed: boolean }>({
    visible: true,
    condensed: false,
  });
  const [activeSection, setActiveSection] = useState<ActiveSection>('home');

  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [orderOpen, setOrderOpen] = useState<boolean>(false);
  const [directOrderItem, setDirectOrderItem] = useState<CartItem | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredCart());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [adminAuthed, setAdminAuthed] = useState<boolean>(() => hasAdminSession());

  const t = getDictionary(lang);

  useEffect(() => {
    applyDocumentLanguage(lang);
  }, [lang]);

  useEffect(() => {
    writeStoredCart(cart);
  }, [cart]);

  useEffect(() => {
    const onPopState = () => setRouteAdmin(isAdminPath());
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const syncLiveCatalog = useCallback(async () => {
    try {
      const { fetchPublicCatalog } = await import('./services/catalogService');
      const live = await fetchPublicCatalog();
      setCategories(live.categories);
      setProducts(live.products);
      setSettings(live.settings);
    } catch {
      // Keep static snapshot on transient failures
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeAdmin) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        const { subscribePublicCatalog } = await import('./services/catalogService');
        if (cancelled) return;
        unsubscribe = subscribePublicCatalog(
          (live) => {
            if (cancelled) return;
            setCategories(live.categories);
            setProducts(live.products);
            setSettings(live.settings);
            setCatalogLoading(false);
          },
          () => {
            if (!cancelled) {
              setCatalogLoading(false);
            }
          },
        );
      } catch {
        if (!cancelled) {
          setCatalogLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [routeAdmin]);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.active && p.featured),
    [products],
  );

  // Scrollspy for Home / Featured / Collection
  useEffect(() => {
    if (routeAdmin) return;
    let raf: number | null = null;
    const onScroll = () => {
      if (raf !== null) return;
      raf = window.requestAnimationFrame(() => {
        raf = null;
        const collectionEl = document.getElementById('collection');
        const featuredEl = document.getElementById('featured');
        const offset = 150;
        const nearBottom =
          window.scrollY > 40 &&
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
        if (nearBottom || (collectionEl && collectionEl.getBoundingClientRect().top <= offset)) {
          setActiveSection('collection');
        } else if (featuredEl && featuredEl.getBoundingClientRect().top <= offset) {
          setActiveSection('featured');
        } else {
          setActiveSection('home');
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf !== null) window.cancelAnimationFrame(raf);
    };
  }, [routeAdmin, featuredProducts.length]);

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '#/admin');
    setRouteAdmin(true);
    window.scrollTo({ top: 0 });
  };

  const navigateToStore = () => {
    const cleanPath = window.location.pathname.replace(/\/admin\/?$/i, '/') || '/';
    window.history.pushState({}, '', cleanPath);
    setRouteAdmin(false);
    window.scrollTo({ top: 0 });
  };

  // Hide categories with 0 active products (never show "(0)")
  const visibleCategories = useMemo(() => {
    const activeCatIds = new Set(products.filter((p) => p.active).map((p) => p.categoryId));
    return categories
      .filter((c) => c.active && activeCatIds.has(c.id))
      .sort((a, b) => a.order - b.order);
  }, [categories, products]);

  // Reset category filter if selected category became empty
  useEffect(() => {
    if (
      selectedCategoryId !== 'all' &&
      !visibleCategories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId('all');
    }
  }, [selectedCategoryId, visibleCategories]);

  const filteredProducts = useMemo(() => {
    const normalizedQ = normalizeSearchText(searchQuery);
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) {
        return false;
      }
      if (!normalizedQ) return true;
      const haystack = normalizeSearchText(
        [p.nameFr, p.nameAr ?? '', p.brand ?? '', ...(p.notes ?? [])].join(' '),
      );
      return haystack.includes(normalizedQ);
    });
  }, [products, selectedCategoryId, searchQuery]);

  const addItemToCart = useCallback(
    (incoming: CartItem) => {
      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (i) => i.productId === incoming.productId && i.sizeId === incoming.sizeId,
        );
        if (existingIdx >= 0) {
          return prev.map((item, idx) =>
            idx === existingIdx
              ? { ...item, quantity: Math.min(20, item.quantity + incoming.quantity) }
              : item,
          );
        }
        return [...prev, incoming];
      });
      showToast(t.collection.addedToast);
    },
    [showToast, t.collection.addedToast],
  );

  const handleQuickAdd = useCallback(
    (product: Product, size: ProductSize) => {
      if (!size.inStock) return;
      addItemToCart({
        productId: product.id,
        sizeId: size.id,
        quantity: 1,
        productNameFr: product.nameFr,
        productNameAr: product.nameAr,
        sizeLabel: size.label,
        price: size.price,
        ...(hasValidOldPrice(size) ? { oldPrice: size.oldPrice } : {}),
        image: product.images[0] ?? '',
      });
    },
    [addItemToCart],
  );

  const handleUpdateCartQty = (productId: string, sizeId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveCartItem(productId, sizeId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.sizeId === sizeId
          ? { ...item, quantity: Math.min(20, quantity) }
          : item,
      ),
    );
  };

  const handleRemoveCartItem = (productId: string, sizeId: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.sizeId === sizeId)),
    );
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const activeProductsCount = useMemo(
    () => products.filter((p) => p.active).length,
    [products],
  );

  const detailCategoryLabel = useMemo(() => {
    if (!detailProduct) return undefined;
    const cat = categories.find((c) => c.id === detailProduct.categoryId);
    return cat ? getLocalizedText(cat.nameFr, cat.nameAr, lang) : undefined;
  }, [detailProduct, categories, lang]);

  const anyOverlayOpen = Boolean(detailProduct || cartOpen || orderOpen);

  if (routeAdmin) {
    return (
      <ErrorBoundary>
        <ToastContainer toasts={toasts} />
        {!adminAuthed ? (
          <AdminLoginScreen onAuthenticated={() => setAdminAuthed(true)} />
        ) : (
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-[#F8F6F2] text-sm text-[#6B615A]">
                Chargement de l’administration...
              </div>
            }
          >
            <AdminDashboard
              lang={lang}
              onLanguageChange={setLang}
              onBackToStore={navigateToStore}
              onCatalogUpdated={syncLiveCatalog}
              onSignOut={() => {
                closeAdminSession();
                setAdminAuthed(false);
              }}
              onToast={showToast}
            />
          </Suspense>
        )}
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div
        id="top"
        className="relative min-h-screen bg-[#F8F6F2] bg-[radial-gradient(ellipse_at_top,rgba(201,164,76,0.06)_0%,transparent_55%)] text-[#120D0A]"
      >
        <ToastContainer toasts={toasts} headerState={headerState} />

        <Header
          lang={lang}
          onLanguageChange={setLang}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          categories={visibleCategories}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={setSelectedCategoryId}
          settings={settings}
          onNavigateAdmin={navigateToAdmin}
          hasFeatured={featuredProducts.length > 0}
          activeSection={activeSection}
          lockVisible={anyOverlayOpen || searchFocused}
          onVisibilityChange={setHeaderState}
          onResetHome={() => {
            setSelectedCategoryId('all');
            setSearchQuery('');
          }}
        />

        <main className="relative z-[1]">
          <Hero lang={lang} settings={settings} />

          {/* Optional Featured Row */}
          {featuredProducts.length > 0 && (
            <>
              <OrnamentalDivider className="my-10 sm:my-12" />
              <section
                id="featured"
                aria-labelledby="featured-title"
                className="mx-auto max-w-[1200px] px-4"
              >
                <div className="mb-6 flex items-end justify-between gap-4">
                  <div>
                    {lang === 'fr' ? (
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6A1F]">
                        {t.featured.eyebrow}
                      </p>
                    ) : (
                      <p className="text-sm font-semibold text-[#8A6A1F]">
                        {t.featured.eyebrow}
                      </p>
                    )}
                    <h2
                      id="featured-title"
                      className="font-display mt-1 text-2xl sm:text-3xl font-semibold text-[#120D0A]"
                    >
                      {t.featured.title}
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                  {featuredProducts.slice(0, 8).map((product) => (
                    <ProductCard
                      key={`feat-${product.id}`}
                      product={product}
                      lang={lang}
                      onOpenDetail={setDetailProduct}
                      onQuickAdd={handleQuickAdd}
                    />
                  ))}
                </div>
              </section>
            </>
          )}

          <OrnamentalDivider className="my-10 sm:my-14" />

          {/* Collection Header & Search */}
          <section id="collection" aria-labelledby="collection-title">
            <div className="mx-auto max-w-[1200px] px-4 pb-6">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div>
                  {lang === 'fr' ? (
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6A1F]">
                      {t.collection.eyebrow}
                    </p>
                  ) : (
                    <p className="text-sm font-semibold text-[#8A6A1F]">
                      {t.collection.eyebrow}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2
                      id="collection-title"
                      className="font-display text-3xl sm:text-4xl font-semibold text-[#120D0A]"
                    >
                      {t.collection.title}
                    </h2>
                    {!catalogLoading && filteredProducts.length > 0 && (
                      <span className="tabular-nums text-xs sm:text-sm font-medium text-[#8A6A1F]">
                        {lang === 'ar'
                          ? `${filteredProducts.length} عطور`
                          : filteredProducts.length === 1
                            ? '1 création'
                            : `${filteredProducts.length} créations`}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-[#6B615A]">{t.tagline}</p>
                </div>

                {activeProductsCount > 0 && (
                  <div className="w-full md:max-w-sm">
                    <SearchBar
                      lang={lang}
                      value={searchQuery}
                      onDebouncedChange={setSearchQuery}
                      onFocusChange={setSearchFocused}
                    />
                  </div>
                )}
              </div>
            </div>

            {visibleCategories.length > 0 && (
              <CategoryTabs
                lang={lang}
                categories={visibleCategories}
                selectedCategoryId={selectedCategoryId}
                onSelect={setSelectedCategoryId}
                headerState={headerState}
              />
            )}

            <div className="mx-auto max-w-[1200px] px-4 pt-8 sm:pt-10">
              <ProductGrid
                lang={lang}
                products={filteredProducts}
                loading={catalogLoading}
                hasAnyProducts={activeProductsCount > 0}
                whatsappNumber={settings.whatsappNumber}
                onOpenDetail={setDetailProduct}
                onQuickAdd={handleQuickAdd}
                onResetFilters={
                  searchQuery.trim() !== '' || selectedCategoryId !== 'all'
                    ? () => {
                        setSearchQuery('');
                        setSelectedCategoryId('all');
                      }
                    : undefined
                }
              />
            </div>
          </section>
        </main>

        <Footer lang={lang} settings={settings} onNavigateAdmin={navigateToAdmin} />

        <WhatsAppFab
          lang={lang}
          whatsappNumber={settings.whatsappNumber}
          hidden={anyOverlayOpen}
        />

        <ProductDetailModal
          product={detailProduct}
          categoryLabel={detailCategoryLabel}
          lang={lang}
          onClose={() => setDetailProduct(null)}
          onAddToCart={addItemToCart}
          onOrderDirect={(item) => {
            setDetailProduct(null);
            setDirectOrderItem(item);
            setOrderOpen(true);
          }}
        />

        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          lang={lang}
          items={cart}
          settings={settings}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onCheckout={() => {
            setCartOpen(false);
            setDirectOrderItem(null);
            setOrderOpen(true);
          }}
        />

        <CustomerOrderModal
          open={orderOpen}
          onClose={() => {
            setOrderOpen(false);
            setDirectOrderItem(null);
          }}
          lang={lang}
          items={directOrderItem ? [directOrderItem] : cart}
          settings={settings}
          onOrderConfirmed={() => {
            if (!directOrderItem) {
              setCart([]);
            }
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
