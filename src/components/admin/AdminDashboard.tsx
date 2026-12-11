import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Database,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { firebaseProjectId } from '../../firebase';
import { ensureAnonymousAdminAuth, signOutAdminAuth } from '../../firebaseAuth';
import { getDictionary } from '../../i18n';
import {
  deleteProduct,
  extractReadableErrorMessage,
  fetchAdminCatalog,
  seedDefaultCategoriesAndSettings,
  toggleProductActive,
} from '../../services/catalogService';
import type { Category, Language, Product, StoreSettings } from '../../types/catalog';
import { DEFAULT_SETTINGS } from '../../data/demoCatalog';
import { formatPrice, getLocalizedText, normalizeSearchText } from '../../utils/format';
import { LanguageToggle } from '../LanguageToggle';
import { Logo } from '../Logo';
import { ModalFrame } from '../ModalFrame';
import { ProductImage } from '../ProductImage';
import { CategoriesManager } from './CategoriesManager';
import { ProductEditorModal } from './ProductEditorModal';
import { SettingsManager } from './SettingsManager';

interface AdminDashboardProps {
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onBackToStore: () => void;
  onCatalogUpdated: () => Promise<void>;
  onSignOut: () => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

type AdminTab = 'products' | 'categories' | 'settings';

export default function AdminDashboard({
  lang,
  onLanguageChange,
  onBackToStore,
  onCatalogUpdated,
  onSignOut,
  onToast,
}: AdminDashboardProps) {
  const t = getDictionary(lang);
  const [tab, setTab] = useState<AdminTab>('products');
  const [loadingData, setLoadingData] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [anonymousAuthBlocked, setAnonymousAuthBlocked] = useState(false);
  const [retryingAuth, setRetryingAuth] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteProd, setConfirmDeleteProd] = useState<Product | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    setFirestoreError(null);
    try {
      const data = await fetchAdminCatalog();
      setCategories(data.categories);
      setProducts(data.products);
      setSettings(data.settings);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de chargement Firestore.';
      setFirestoreError(msg);
      onToast(msg, 'error');
    } finally {
      setLoadingData(false);
    }
  }, [onToast]);

  const initAdminSession = useCallback(async () => {
    setRetryingAuth(true);
    setLoadingData(true);
    setAnonymousAuthBlocked(false);
    setFirestoreError(null);
    try {
      await ensureAnonymousAdminAuth();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isProviderDisabled =
        msg.includes('admin-restricted-operation') ||
        msg.includes('operation-not-allowed') ||
        msg.includes('ADMIN_ONLY_OPERATION');
      if (isProviderDisabled) {
        setAnonymousAuthBlocked(true);
        setLoadingData(false);
        setRetryingAuth(false);
        return;
      }
      setFirestoreError(msg);
      setLoadingData(false);
      setRetryingAuth(false);
      return;
    }
    await loadAdminData();
    setRetryingAuth(false);
  }, [loadAdminData]);

  useEffect(() => {
    void initAdminSession();
  }, [initAdminSession]);

  const executeSignOut = () => {
    void signOutAdminAuth();
    onSignOut();
  };

  const handleSignOut = () => {
    if (tab === 'settings' && settingsDirty) {
      setPendingNavAction(() => () => {
        setSettingsDirty(false);
        executeSignOut();
      });
    } else {
      executeSignOut();
    }
  };

  const requestBackToStore = () => {
    if (tab === 'settings' && settingsDirty) {
      setPendingNavAction(() => () => {
        setSettingsDirty(false);
        onBackToStore();
      });
    } else {
      onBackToStore();
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await ensureAnonymousAdminAuth();
      await seedDefaultCategoriesAndSettings();
      onToast(
        lang === 'ar'
          ? 'تمت تهيئة التصنيفات الأساسية بنجاح'
          : 'Catégories de base initialisées',
      );
      await loadAdminData();
      await onCatalogUpdated();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          lang === 'ar' ? 'تعذر تهيئة التصنيفات.' : 'Erreur d’initialisation',
        ),
        'error',
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleExportCatalog = () => {
    const snapshot = {
      categories: categories.filter((c) => c.active),
      products: products.filter((p) => p.active),
      settings,
      generatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'catalog.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredProducts = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearchText(
        [p.nameFr, p.nameAr ?? '', p.brand ?? '', ...(p.notes ?? [])].join(' '),
      );
      return haystack.includes(q);
    });
  }, [products, searchQuery, categoryFilter]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const existingProductIds = useMemo(
    () => new Set(products.map((p) => p.id)),
    [products],
  );

  const getOtherImageRefs = useCallback(
    (excludeProductId?: string, excludeCategoryId?: string): Set<string> => {
      const refs = new Set<string>();
      if (settings.heroImageUrl) refs.add(settings.heroImageUrl);
      for (const c of categories) {
        if (c.id !== excludeCategoryId && c.coverImage) refs.add(c.coverImage);
      }
      for (const p of products) {
        if (p.id !== excludeProductId) {
          for (const img of p.images) refs.add(img);
        }
      }
      return refs;
    },
    [categories, products, settings.heroImageUrl],
  );

  const handleRefreshAll = async () => {
    await Promise.all([loadAdminData(), onCatalogUpdated()]);
  };

  return (
    <div className="min-h-screen bg-[#F8F6F2] text-[#120D0A]">
      <header className="sticky top-0 z-30 h-16 bg-[#120D0A] text-[#F8F6F2] border-b border-[#C9A44C]/25">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={requestBackToStore}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-2.5 text-xs sm:text-sm text-[#F8F6F2]/85 hover:bg-[#1E1511] hover:text-[#F8F6F2]"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              <span className="hidden sm:inline">{t.admin.backToStore}</span>
            </button>
            <button
              type="button"
              onClick={requestBackToStore}
              aria-label={t.admin.backToStore}
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-1.5 text-start hover:bg-[#1E1511] transition-colors min-w-0"
            >
              <Logo lang={lang} tone="gold" variant="monogram" />
              <span className="font-display text-base sm:text-lg font-semibold truncate">
                {t.admin.title}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <LanguageToggle lang={lang} onChange={onLanguageChange} tone="dark" />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[#C9A44C]/30 px-3 text-xs font-medium text-[#F8F6F2]/90 hover:bg-[#1E1511] hover:border-[#C9A44C]/60 hover:text-[#F8F6F2] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.admin.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-8">
        <div className="space-y-6">
          {anonymousAuthBlocked && (
            <div
              role="alert"
              className="rounded-[14px] border border-[#C9A44C]/50 bg-white px-4 py-4 text-xs sm:text-sm text-[#120D0A] space-y-3"
            >
              <p className="font-semibold text-[#B42318]">
                {lang === 'ar'
                  ? 'بقي إجراء واحد في لوحة تحكم Firebase: تفعيل تسجيل الدخول المجهول (Anonymous).'
                  : 'Une dernière étape est requise dans Firebase : activer la connexion anonyme (Anonymous).'}
              </p>
              <p className="text-[#6B615A] leading-relaxed">
                {lang === 'ar'
                  ? 'تم تحديث ونشر قواعد Firestore تلقائياً. افتح صفحة موفري المصادقة في Firebase، اختر «Anonymous»، فعّل الخيار ثم اضغط Save، وبعدها اضغط «إعادة المحاولة».'
                  : 'Les règles Firestore sont déjà mises à jour et déployées. Ouvrez Authentication → Sign-in method dans la console Firebase, activez « Anonymous » puis enregistrez, et cliquez sur « Réessayer ».'}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#120D0A] px-3.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#1E1511]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#C9A44C]" aria-hidden="true" />
                  <span>
                    {lang === 'ar' ? 'فتح إعدادات Firebase Auth' : 'Ouvrir Firebase Authentication'}
                  </span>
                </a>
                <button
                  type="button"
                  disabled={retryingAuth}
                  onClick={() => void initAdminSession()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#C9A44C] px-3.5 text-xs font-semibold text-[#120D0A] hover:bg-[#B8923A] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${retryingAuth ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Réessayer'}</span>
                </button>
              </div>
            </div>
          )}

          {firestoreError && !anonymousAuthBlocked && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#B42318]/30 bg-white px-4 py-3 text-xs sm:text-sm text-[#B42318]"
            >
              <span>
                {firestoreError.includes('Missing or insufficient permissions')
                  ? lang === 'ar'
                    ? 'تعذر الوصول إلى Firestore بسبب صلاحيات الجلسة. تأكد من تفعيل المصادقة المجهولة (Anonymous) ثم أعد المحاولة.'
                    : 'Accès Firestore refusé. Vérifiez que l’authentification anonyme (Anonymous) est activée puis réessayez.'
                  : firestoreError}
              </span>
              <button
                type="button"
                disabled={retryingAuth}
                onClick={() => void initAdminSession()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[#B42318]/30 px-3 text-xs font-medium text-[#B42318] hover:bg-[#B42318]/5"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${retryingAuth ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Réessayer'}</span>
              </button>
            </div>
          )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-[12px] border border-[rgba(18,13,10,0.10)] bg-white p-1">
                {(['products', 'categories', 'settings'] as AdminTab[]).map((tabKey) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      if (tab === 'settings' && tabKey !== 'settings' && settingsDirty) {
                        setPendingNavAction(() => () => {
                          setSettingsDirty(false);
                          setTab(tabKey);
                        });
                      } else {
                        setTab(tabKey);
                      }
                    }}
                    className={`min-h-[40px] rounded-[10px] px-3 sm:px-4 text-sm font-medium transition-colors ${
                      tab === tabKey
                        ? 'bg-[#120D0A] text-[#F8F6F2]'
                        : 'text-[#6B615A] hover:text-[#120D0A]'
                    }`}
                  >
                    {t.admin.tabs[tabKey]}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {categories.length === 0 && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedDefaults}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-xs sm:text-sm font-medium text-[#120D0A] hover:bg-[#F8F6F2] disabled:opacity-50"
                  >
                    <Database className="h-4 w-4 text-[#8A6A1F]" aria-hidden="true" />
                    <span>{t.admin.seedDefaults}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportCatalog}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3.5 text-xs sm:text-sm font-medium text-[#120D0A] hover:bg-[#F8F6F2]"
                >
                  <Download className="h-4 w-4 text-[#8A6A1F]" aria-hidden="true" />
                  <span>{t.admin.exportCatalog}</span>
                </button>
              </div>
            </div>

            {tab === 'products' && (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center max-w-xl">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B615A]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.collection.searchPlaceholder}
                        className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.12)] bg-white ps-10 pe-4 text-sm focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
                      />
                    </div>
                    {categories.length > 0 && (
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        aria-label={t.nav.categories}
                        className="h-11 rounded-[12px] border border-[rgba(18,13,10,0.12)] bg-white px-4 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:ring-2 focus:ring-[#C9A44C]/15 focus:outline-none"
                      >
                        <option value="all">{t.admin.allCategories}</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getLocalizedText(c.nameFr, c.nameAr, lang)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setEditorOpen(true);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-5 py-2.5 text-sm font-semibold text-[#120D0A] hover:bg-[#B8923A]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{t.admin.newProduct}</span>
                  </button>
                </div>

                {loadingData ? (
                  <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-8 text-center text-sm text-[#6B615A]">
                    {lang === 'ar' ? 'جارٍ تحميل الكتالوج...' : 'Chargement du catalogue...'}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-8 text-center space-y-3">
                    <p className="text-sm text-[#6B615A]">
                      {products.length === 0
                        ? lang === 'ar'
                          ? 'لا توجد منتجات في المتجر بعد. أضف أول عطر أو مستحضر حقيقي.'
                          : 'Aucun produit publié pour le moment. Cliquez sur « Nouveau produit » pour ajouter votre premier article.'
                        : t.collection.noResults}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[rgba(18,13,10,0.10)] rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white">
                    {filteredProducts.map((prod) => {
                      const cat = categoryMap.get(prod.categoryId);
                      const prices = prod.sizes.map((s) => s.price);
                      const minP = prices.length ? Math.min(...prices) : 0;
                      const maxP = prices.length ? Math.max(...prices) : 0;
                      const rangeStr =
                        minP === maxP
                          ? formatPrice(minP, lang)
                          : `${formatPrice(minP, lang)} — ${formatPrice(maxP, lang)}`;

                      return (
                        <div
                          key={prod.id}
                          className={`flex items-center justify-between gap-3 p-3.5 sm:p-4 ${
                            !prod.active ? 'opacity-70' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-[rgba(18,13,10,0.08)] bg-[#F4EFE6] p-1">
                              <ProductImage
                                src={prod.images[0]}
                                alt={getLocalizedText(prod.nameFr, prod.nameAr, lang) || prod.brand || ''}
                                width={56}
                                height={56}
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-display text-base sm:text-lg font-semibold text-[#120D0A] truncate">
                                  {getLocalizedText(prod.nameFr, prod.nameAr, lang) ||
                                    prod.brand ||
                                    (lang === 'ar' ? 'منتج بدون عنوان' : 'Produit sans titre')}
                                </p>
                                {prod.featured && (
                                  <span className="rounded bg-[#C9A44C]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#8A6A1F]">
                                    {t.admin.featuredBadge}
                                  </span>
                                )}
                                {!prod.active && (
                                  <span className="rounded bg-[#120D0A]/8 px-1.5 py-0.5 text-[10px] font-medium text-[#6B615A]">
                                    {t.admin.hiddenBadge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#6B615A] truncate">
                                {cat ? getLocalizedText(cat.nameFr, cat.nameAr, lang) : prod.categoryId}{' '}
                                ·{' '}
                                <span className="tabular-nums" dir="ltr">
                                  {rangeStr}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await ensureAnonymousAdminAuth();
                                  await toggleProductActive(prod.id, !prod.active);
                                  await handleRefreshAll();
                                } catch (err) {
                                  onToast(
                                    extractReadableErrorMessage(
                                      err,
                                      lang === 'ar'
                                        ? 'تعذر تحديث حالة المنتج.'
                                        : 'Erreur lors de la mise à jour.',
                                    ),
                                    'error',
                                  );
                                }
                              }}
                              aria-label={
                                prod.active
                                  ? lang === 'ar'
                                    ? 'إخفاء'
                                    : 'Désactiver'
                                  : lang === 'ar'
                                    ? 'تفعيل'
                                    : 'Activer'
                              }
                              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F8F6F2]"
                            >
                              {prod.active ? (
                                <Eye className="h-4 w-4 text-[#8A6A1F]" aria-hidden="true" />
                              ) : (
                                <EyeOff className="h-4 w-4 text-[#6B615A]" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(prod);
                                setEditorOpen(true);
                              }}
                              aria-label={t.admin.editProduct}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F8F6F2]"
                            >
                              <Edit2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProd(prod)}
                              aria-label={t.admin.delete}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#B42318] hover:bg-[#B42318]/10"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'categories' && (
              <CategoriesManager
                categories={categories}
                products={products}
                getOtherImageRefs={(excludeCatId) => getOtherImageRefs(undefined, excludeCatId)}
                lang={lang}
                onRefresh={handleRefreshAll}
                onToast={onToast}
              />
            )}

            {tab === 'settings' && (
              <SettingsManager
                settings={settings}
                lang={lang}
                onRefresh={handleRefreshAll}
                onToast={onToast}
                onDirtyChange={setSettingsDirty}
              />
            )}
        </div>
      </main>

      <ProductEditorModal
        open={editorOpen}
        product={editingProduct}
        categories={categories}
        existingProductIds={existingProductIds}
        allOtherImageRefs={getOtherImageRefs(editingProduct?.id)}
        lang={lang}
        onClose={() => setEditorOpen(false)}
        onSaved={handleRefreshAll}
        onToast={onToast}
      />

      <ModalFrame
        open={Boolean(confirmDeleteProd)}
        onClose={() => setConfirmDeleteProd(null)}
        labelledBy="confirm-del-prod-title"
        maxWidthClass="max-w-sm"
      >
        <div className="p-6 space-y-4">
          <h3 id="confirm-del-prod-title" className="font-display text-xl font-semibold">
            {t.admin.confirmDeleteTitle}
          </h3>
          <p className="text-sm text-[#6B615A]">{t.admin.confirmDeleteProduct}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteProd(null)}
              className="min-h-[44px] rounded-[12px] border border-[rgba(18,13,10,0.16)] px-4 text-sm font-medium"
            >
              {t.admin.cancel}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!confirmDeleteProd) return;
                try {
                  await ensureAnonymousAdminAuth();
                  await deleteProduct(
                    confirmDeleteProd,
                    getOtherImageRefs(confirmDeleteProd.id),
                  );
                  setConfirmDeleteProd(null);
                  onToast(lang === 'ar' ? 'تم حذف المنتج' : 'Produit supprimé');
                  await handleRefreshAll();
                } catch (err) {
                  onToast(
                    extractReadableErrorMessage(
                      err,
                      lang === 'ar' ? 'تعذر حذف المنتج.' : 'Erreur lors de la suppression.',
                    ),
                    'error',
                  );
                }
              }}
              className="min-h-[44px] rounded-[12px] bg-[#B42318] px-4 text-sm font-medium text-white"
            >
              {t.admin.delete}
            </button>
          </div>
        </div>
      </ModalFrame>
      <ModalFrame
        open={Boolean(pendingNavAction)}
        onClose={() => setPendingNavAction(null)}
        labelledBy="unsaved-settings-nav-title"
        maxWidthClass="max-w-sm"
      >
        <div className="p-6 space-y-4">
          <h3 id="unsaved-settings-nav-title" className="font-display text-xl font-semibold">
            {t.admin.unsavedTitle}
          </h3>
          <p className="text-sm text-[#6B615A]">{t.admin.unsavedBody}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingNavAction(null)}
              className="min-h-[44px] rounded-[12px] border border-[rgba(18,13,10,0.16)] px-4 text-sm font-medium"
            >
              {t.admin.keepEditing}
            </button>
            <button
              type="button"
              onClick={() => {
                const action = pendingNavAction;
                setPendingNavAction(null);
                action?.();
              }}
              className="min-h-[44px] rounded-[12px] bg-[#B42318] px-4 text-sm font-medium text-white"
            >
              {t.admin.discardChanges}
            </button>
          </div>
        </div>
      </ModalFrame>
    </div>
  );
}
