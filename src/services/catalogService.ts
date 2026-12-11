import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS, DEMO_CATEGORIES } from '../data/demoCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Category, Product, ProductSize, StoreSettings } from '../types/catalog';
import { stripMarkdown, truncateUtf8Bytes } from '../utils/format';
import { cleanupOrphanedImages } from './imageService';
import {
  CATALOG_CACHE_KEY,
  getStaticCatalogSnapshot,
  mapSettingsDoc,
} from './staticCatalog';

export { getStaticCatalogSnapshot };

function toMillis(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = (val as { seconds?: number }).seconds;
    if (typeof secs === 'number') return secs * 1000;
  }
  return fallback;
}

function sanitizeSizes(rawSizes: unknown): ProductSize[] {
  if (!Array.isArray(rawSizes)) return [];
  return rawSizes
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .slice(0, 8)
    .map((s, idx) => {
      const price = Number(s.price);
      const oldPriceRaw =
        s.oldPrice !== undefined && s.oldPrice !== null && s.oldPrice !== ''
          ? Number(s.oldPrice)
          : undefined;
      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 64) : `size-${idx + 1}`,
        label: typeof s.label === 'string' ? s.label.trim().slice(0, 40) : '',
        price: Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : 0,
        ...(oldPriceRaw !== undefined && Number.isFinite(oldPriceRaw) && oldPriceRaw > price
          ? { oldPrice: Math.round(oldPriceRaw * 100) / 100 }
          : {}),
        inStock: Boolean(s.inStock),
      };
    })
    .filter((s) => s.label.length > 0 && s.price > 0);
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const now = Date.now();
  return {
    id,
    nameFr: typeof data.nameFr === 'string' ? data.nameFr : '',
    nameAr: typeof data.nameAr === 'string' ? data.nameAr : '',
    descriptionFr: stripMarkdown(typeof data.descriptionFr === 'string' ? data.descriptionFr : ''),
    descriptionAr: stripMarkdown(typeof data.descriptionAr === 'string' ? data.descriptionAr : ''),
    brand: typeof data.brand === 'string' ? data.brand : '',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : '',
    notes: Array.isArray(data.notes)
      ? data.notes.filter((n): n is string => typeof n === 'string' && n.trim().length > 0).slice(0, 15)
      : [],
    images: Array.isArray(data.images)
      ? data.images.filter((img): img is string => typeof img === 'string' && img.trim().length > 0).slice(0, 4)
      : [],
    sizes: sanitizeSizes(data.sizes),
    featured: Boolean(data.featured),
    active: data.active !== false,
    order: typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0,
    createdAt: toMillis(data.createdAt, now),
    updatedAt: toMillis(data.updatedAt, now),
  };
}

function mapCategoryDoc(id: string, data: Record<string, unknown>): Category {
  return {
    id,
    nameFr: typeof data.nameFr === 'string' ? data.nameFr : '',
    nameAr: typeof data.nameAr === 'string' ? data.nameAr : '',
    order: typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0,
    active: data.active === true,
    coverImage: typeof data.coverImage === 'string' ? data.coverImage : '',
  };
}

function writeCatalogCache(snapshot: { categories: Category[]; products: Product[]; settings: StoreSettings }) {
  try {
    window.localStorage.setItem(
      CATALOG_CACHE_KEY,
      JSON.stringify({ ...snapshot, generatedAt: new Date().toISOString() }),
    );
  } catch {
    // Ignore quota / iframe errors
  }
}

export interface LiveCatalogResult {
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
  isFromFirestore: boolean;
}

export async function fetchPublicCatalog(): Promise<LiveCatalogResult> {
  const fallback = getStaticCatalogSnapshot();
  try {
    const [catSnap, prodSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(50))),
      getDocs(query(collection(db, 'products'), where('active', '==', true), limit(200))),
      getDoc(doc(db, 'settings', 'main')),
    ]);

    const categories = catSnap.docs
      .map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order);

    const products = prodSnap.docs
      .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order);

    const settings = settingsSnap.exists()
      ? mapSettingsDoc(settingsSnap.data() as Record<string, unknown>)
      : fallback.settings;

    const result = {
      categories: categories.length > 0 ? categories : fallback.categories,
      products,
      settings,
      isFromFirestore: true,
    };

    writeCatalogCache({
      categories: result.categories,
      products: result.products,
      settings: result.settings,
    });

    return result;
  } catch (error) {
    console.warn('Using cached catalog fallback:', error);
    return {
      categories: fallback.categories,
      products: fallback.products,
      settings: fallback.settings,
      isFromFirestore: false,
    };
  }
}

export function subscribePublicCatalog(
  onData: (result: LiveCatalogResult) => void,
  onError?: (error: unknown) => void,
): () => void {
  const fallback = getStaticCatalogSnapshot();
  let latestCategories: Category[] = fallback.categories;
  let latestProducts: Product[] = fallback.products;
  let latestSettings: StoreSettings = fallback.settings;
  let hasCats = false;
  let hasProds = false;
  let hasSettings = false;

  const emit = () => {
    const result: LiveCatalogResult = {
      categories: latestCategories,
      products: latestProducts,
      settings: latestSettings,
      isFromFirestore: true,
    };
    if (hasCats && hasProds && hasSettings) {
      writeCatalogCache({
        categories: result.categories,
        products: result.products,
        settings: result.settings,
      });
    }
    onData(result);
  };

  const unsubCats = onSnapshot(
    query(collection(db, 'categories'), where('active', '==', true), limit(50)),
    (snap) => {
      const mapped = snap.docs
        .map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);
      latestCategories = mapped.length > 0 ? mapped : fallback.categories;
      hasCats = true;
      emit();
    },
    (err) => {
      console.warn('Live categories listener warning:', err);
      onError?.(err);
    },
  );

  const unsubProds = onSnapshot(
    query(collection(db, 'products'), where('active', '==', true), limit(200)),
    (snap) => {
      latestProducts = snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);
      hasProds = true;
      emit();
    },
    (err) => {
      console.warn('Live products listener warning:', err);
      onError?.(err);
    },
  );

  const unsubSettings = onSnapshot(
    doc(db, 'settings', 'main'),
    (snap) => {
      latestSettings = snap.exists()
        ? mapSettingsDoc(snap.data() as Record<string, unknown>)
        : fallback.settings;
      hasSettings = true;
      emit();
    },
    (err) => {
      console.warn('Live settings listener warning:', err);
      onError?.(err);
    },
  );

  return () => {
    unsubCats();
    unsubProds();
    unsubSettings();
  };
}

export function extractReadableErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return parsed.error;
      }
    } catch {
      // Fall back to raw message
    }
  }
  return raw || fallback;
}

export async function fetchAdminCatalog(): Promise<{
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
}> {
  let categories: Category[] = [];
  let products: Product[] = [];
  let settings: StoreSettings = DEFAULT_SETTINGS;

  try {
    const catSnap = await getDocs(query(collection(db, 'categories'), orderBy('order', 'asc'), limit(100)));
    categories = catSnap.docs.map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }

  try {
    const prodSnap = await getDocs(query(collection(db, 'products'), orderBy('order', 'asc'), limit(250)));
    products = prodSnap.docs.map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }

  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'main'));
    if (settingsSnap.exists()) {
      settings = mapSettingsDoc(settingsSnap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/main');
  }

  return { categories, products, settings };
}

export function slugifyUniqueId(
  text: string,
  existingIds: Set<string>,
  prefix = 'item',
): string {
  const base =
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || prefix;

  if (!existingIds.has(base)) return base;
  let counter = 2;
  while (existingIds.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

async function ensureUniqueDocId(
  collectionName: 'products' | 'categories',
  candidateId: string,
): Promise<string> {
  let id = candidateId;
  for (let attempt = 0; attempt < 8; attempt++) {
    const snap = await getDoc(doc(db, collectionName, id));
    if (!snap.exists()) return id;
    id = `${candidateId.slice(0, 48)}-${attempt + 2}`;
  }
  return `${candidateId.slice(0, 40)}-${Date.now().toString(36)}`;
}

export async function saveProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number },
  isNew: boolean,
  previousImages: string[] = [],
  existingProductIds: Set<string> = new Set(),
  allOtherImageRefs: Set<string> = new Set(),
): Promise<string> {
  const slugSource = product.nameFr.trim() || (product.nameAr ?? '').trim() || (product.brand ?? '').trim() || 'prod';
  const baseId =
    product.id && /^[a-zA-Z0-9_-]+$/.test(product.id)
      ? product.id
      : slugifyUniqueId(slugSource, existingProductIds, 'prod');
  const id = isNew && !product.id ? await ensureUniqueDocId('products', baseId) : baseId;
  const path = `products/${id}`;

  const cleanSizes = product.sizes.slice(0, 8).map((s, index) => {
    const price = Math.round(Number(s.price) * 100) / 100;
    const oldPrice =
      typeof s.oldPrice === 'number' && Number.isFinite(s.oldPrice) && s.oldPrice > price
        ? Math.round(s.oldPrice * 100) / 100
        : undefined;
    return {
      id: s.id && /^[a-zA-Z0-9_-]+$/.test(s.id) ? truncateUtf8Bytes(s.id, 64) : `size-${index + 1}`,
      label: truncateUtf8Bytes(s.label.trim(), 40),
      price,
      ...(oldPrice !== undefined ? { oldPrice } : {}),
      inStock: Boolean(s.inStock),
    };
  });

  const cleanImages = product.images
    .map((img) => truncateUtf8Bytes(img.trim(), 500))
    .filter(Boolean)
    .slice(0, 4);

  const clampedOrder = Number.isFinite(product.order)
    ? Math.max(-1000, Math.min(10000, Math.round(product.order)))
    : 0;

  const payload = {
    nameFr: truncateUtf8Bytes(product.nameFr.trim(), 140),
    nameAr: truncateUtf8Bytes((product.nameAr ?? '').trim(), 140),
    descriptionFr: truncateUtf8Bytes(stripMarkdown(product.descriptionFr), 2000),
    descriptionAr: truncateUtf8Bytes(stripMarkdown(product.descriptionAr), 2000),
    brand: truncateUtf8Bytes((product.brand ?? '').trim(), 80),
    categoryId: product.categoryId.trim(),
    notes: (product.notes ?? [])
      .map((n) => truncateUtf8Bytes(n.trim(), 60))
      .filter(Boolean)
      .slice(0, 15),
    images: cleanImages,
    sizes: cleanSizes,
    featured: Boolean(product.featured),
    active: Boolean(product.active),
    order: clampedOrder,
    updatedAt: serverTimestamp(),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', id), payload);
    } else {
      await setDoc(doc(db, 'products', id), payload, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }

  // Clean up any removed images that are not used elsewhere
  const stillReferenced = new Set([...allOtherImageRefs, ...cleanImages]);
  await cleanupOrphanedImages(previousImages, stillReferenced);

  return id;
}

export async function toggleProductActive(productId: string, active: boolean): Promise<void> {
  const path = `products/${productId}`;
  try {
    await setDoc(
      doc(db, 'products', productId),
      { active, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(
  product: Product,
  allOtherImageRefs: Set<string> = new Set(),
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    await deleteDoc(doc(db, 'products', product.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  await cleanupOrphanedImages(product.images, allOtherImageRefs);
}

export async function saveCategory(
  category: Category,
  isNew: boolean,
  existingCategoryIds: Set<string> = new Set(),
  previousCoverImage?: string,
  allOtherImageRefs: Set<string> = new Set(),
): Promise<string> {
  const catSlugSource = category.nameFr.trim() || category.nameAr.trim() || 'cat';
  const baseId =
    category.id && /^[a-zA-Z0-9_-]+$/.test(category.id)
      ? category.id
      : slugifyUniqueId(catSlugSource, existingCategoryIds, 'cat');
  const id = isNew && !category.id ? await ensureUniqueDocId('categories', baseId) : baseId;
  const path = `categories/${id}`;
  const cleanCover = truncateUtf8Bytes((category.coverImage ?? '').trim(), 500);
  const clampedCatOrder = Number.isFinite(category.order)
    ? Math.max(-1000, Math.min(10000, Math.round(category.order)))
    : 0;
  const payload = {
    nameFr: truncateUtf8Bytes(category.nameFr.trim(), 80),
    nameAr: truncateUtf8Bytes(category.nameAr.trim(), 80),
    order: clampedCatOrder,
    active: Boolean(category.active),
    coverImage: cleanCover,
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', id), payload);
    } else {
      await setDoc(doc(db, 'categories', id), payload, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }

  if (previousCoverImage && previousCoverImage !== cleanCover) {
    const refs = new Set([...allOtherImageRefs]);
    if (cleanCover) refs.add(cleanCover);
    await cleanupOrphanedImages([previousCoverImage], refs);
  }

  return id;
}

export async function deleteCategory(
  category: Category,
  reassignToCategoryId?: string,
  affectedProducts: Product[] = [],
  allOtherImageRefs: Set<string> = new Set(),
): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    if (reassignToCategoryId && affectedProducts.length > 0) {
      const batch = writeBatch(db);
      for (const p of affectedProducts) {
        batch.set(
          doc(db, 'products', p.id),
          { categoryId: reassignToCategoryId, updatedAt: serverTimestamp() },
          { merge: true },
        );
      }
      batch.delete(doc(db, 'categories', category.id));
      await batch.commit();
    } else {
      await deleteDoc(doc(db, 'categories', category.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  if (category.coverImage) {
    await cleanupOrphanedImages([category.coverImage], allOtherImageRefs);
  }
}

export async function saveSettings(
  settings: StoreSettings,
  previousHeroImage?: string,
): Promise<void> {
  const path = 'settings/main';
  const cleanHero = truncateUtf8Bytes((settings.heroImageUrl ?? '').trim(), 500);
  const payload: StoreSettings = {
    whatsappNumber: settings.whatsappNumber.replace(/\D/g, '').slice(0, 20) || DEFAULT_SETTINGS.whatsappNumber,
    instagramUrl: truncateUtf8Bytes(settings.instagramUrl.trim(), 240),
    heroImageUrl: cleanHero,
    heroEyebrowFr: truncateUtf8Bytes(settings.heroEyebrowFr.trim(), 80),
    heroEyebrowAr: truncateUtf8Bytes(settings.heroEyebrowAr.trim(), 80),
    heroTitleFr: truncateUtf8Bytes(settings.heroTitleFr.trim(), 160),
    heroTitleAr: truncateUtf8Bytes(settings.heroTitleAr.trim(), 160),
    heroSubtitleFr: truncateUtf8Bytes(settings.heroSubtitleFr.trim(), 280),
    heroSubtitleAr: truncateUtf8Bytes(settings.heroSubtitleAr.trim(), 280),
    deliveryCities: settings.deliveryCities
      .map((c) => truncateUtf8Bytes(c.trim(), 60))
      .filter(Boolean)
      .slice(0, 60),
    deliveryNoteFr: truncateUtf8Bytes(settings.deliveryNoteFr.trim(), 280),
    deliveryNoteAr: truncateUtf8Bytes(settings.deliveryNoteAr.trim(), 280),
    deliveryClaimFr: truncateUtf8Bytes(settings.deliveryClaimFr.trim(), 120),
    deliveryClaimAr: truncateUtf8Bytes(settings.deliveryClaimAr.trim(), 120),
    trustPoints: settings.trustPoints
      .filter((t) => t.textFr.trim().length > 0 || (t.textAr ?? '').trim().length > 0)
      .slice(0, 3)
      .map((t, i) => ({
        id: t.id || `tp-${i + 1}`,
        textFr: truncateUtf8Bytes(t.textFr.trim(), 80),
        textAr: truncateUtf8Bytes((t.textAr ?? '').trim(), 80),
      })),
    packsBanners: settings.packsBanners
      .filter(
        (b) =>
          b.titleFr.trim().length > 0 ||
          (b.titleAr ?? '').trim().length > 0 ||
          (b.subtitleFr ?? '').trim().length > 0 ||
          (b.subtitleAr ?? '').trim().length > 0,
      )
      .slice(0, 6)
      .map((b, i) => ({
        id: b.id || `pack-${i + 1}`,
        titleFr: truncateUtf8Bytes(b.titleFr.trim(), 120),
        titleAr: truncateUtf8Bytes((b.titleAr ?? '').trim(), 120),
        subtitleFr: truncateUtf8Bytes((b.subtitleFr ?? '').trim(), 200),
        subtitleAr: truncateUtf8Bytes((b.subtitleAr ?? '').trim(), 200),
        active: Boolean(b.active),
      })),
  };

  try {
    await setDoc(doc(db, 'settings', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  if (previousHeroImage && previousHeroImage !== cleanHero) {
    await cleanupOrphanedImages([previousHeroImage], cleanHero ? new Set([cleanHero]) : new Set());
  }
}

/**
 * Initializes default starter categories and store settings ONLY if missing (never seeds fake products).
 */
export async function seedDefaultCategoriesAndSettings(): Promise<void> {
  const [existingCatsSnap, existingSettingsSnap] = await Promise.all([
    getDocs(query(collection(db, 'categories'), limit(100))),
    getDoc(doc(db, 'settings', 'main')),
  ]);

  const existingCatIds = new Set(existingCatsSnap.docs.map((d) => d.id));
  const batch = writeBatch(db);
  let writeCount = 0;

  for (const cat of DEMO_CATEGORIES) {
    if (!existingCatIds.has(cat.id)) {
      batch.set(doc(db, 'categories', cat.id), {
        nameFr: cat.nameFr,
        nameAr: cat.nameAr,
        order: cat.order,
        active: cat.active,
        coverImage: '',
      });
      writeCount++;
    }
  }

  if (!existingSettingsSnap.exists()) {
    batch.set(doc(db, 'settings', 'main'), DEFAULT_SETTINGS);
    writeCount++;
  }

  if (writeCount === 0) return;

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed-defaults');
  }
}
