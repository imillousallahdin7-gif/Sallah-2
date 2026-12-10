import staticCatalogJson from '../data/catalog.json';
import { DEFAULT_SETTINGS, DEMO_CATEGORIES } from '../data/demoCatalog';
import type { CatalogSnapshot, StoreSettings } from '../types/catalog';

export const CATALOG_CACHE_KEY = 'maison_parfums_catalog_cache_v2';

export function mapSettingsDoc(data: Record<string, unknown> | undefined): StoreSettings {
  if (!data) return DEFAULT_SETTINGS;
  return {
    whatsappNumber:
      typeof data.whatsappNumber === 'string' && data.whatsappNumber.trim()
        ? data.whatsappNumber.trim()
        : DEFAULT_SETTINGS.whatsappNumber,
    instagramUrl:
      typeof data.instagramUrl === 'string'
        ? data.instagramUrl.trim()
        : DEFAULT_SETTINGS.instagramUrl,
    heroImageUrl: typeof data.heroImageUrl === 'string' ? data.heroImageUrl.trim() : '',
    heroEyebrowFr:
      typeof data.heroEyebrowFr === 'string' && data.heroEyebrowFr.trim()
        ? data.heroEyebrowFr
        : DEFAULT_SETTINGS.heroEyebrowFr,
    heroEyebrowAr:
      typeof data.heroEyebrowAr === 'string' && data.heroEyebrowAr.trim()
        ? data.heroEyebrowAr
        : DEFAULT_SETTINGS.heroEyebrowAr,
    heroTitleFr:
      typeof data.heroTitleFr === 'string' && data.heroTitleFr.trim()
        ? data.heroTitleFr
        : DEFAULT_SETTINGS.heroTitleFr,
    heroTitleAr:
      typeof data.heroTitleAr === 'string' && data.heroTitleAr.trim()
        ? data.heroTitleAr
        : DEFAULT_SETTINGS.heroTitleAr,
    heroSubtitleFr:
      typeof data.heroSubtitleFr === 'string'
        ? data.heroSubtitleFr
        : DEFAULT_SETTINGS.heroSubtitleFr,
    heroSubtitleAr:
      typeof data.heroSubtitleAr === 'string'
        ? data.heroSubtitleAr
        : DEFAULT_SETTINGS.heroSubtitleAr,
    deliveryCities: Array.isArray(data.deliveryCities)
      ? data.deliveryCities.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : DEFAULT_SETTINGS.deliveryCities,
    deliveryNoteFr: typeof data.deliveryNoteFr === 'string' ? data.deliveryNoteFr : '',
    deliveryNoteAr: typeof data.deliveryNoteAr === 'string' ? data.deliveryNoteAr : '',
    deliveryClaimFr: typeof data.deliveryClaimFr === 'string' ? data.deliveryClaimFr : '',
    deliveryClaimAr: typeof data.deliveryClaimAr === 'string' ? data.deliveryClaimAr : '',
    trustPoints: Array.isArray(data.trustPoints)
      ? data.trustPoints
          .filter((tp): tp is { id: string; textFr: string; textAr?: string } =>
            Boolean(tp && typeof tp === 'object' && typeof (tp as { textFr?: string }).textFr === 'string'),
          )
          .slice(0, 3)
      : [],
    packsBanners: Array.isArray(data.packsBanners)
      ? data.packsBanners
          .filter((b): b is { id: string; titleFr: string; titleAr?: string; subtitleFr?: string; subtitleAr?: string; active: boolean } =>
            Boolean(b && typeof b === 'object' && typeof (b as { titleFr?: string }).titleFr === 'string'),
          )
          .slice(0, 6)
      : [],
  };
}

export function getStaticCatalogSnapshot(): CatalogSnapshot {
  const raw = staticCatalogJson as unknown as CatalogSnapshot;
  try {
    const cachedRaw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as Partial<CatalogSnapshot>;
      if (Array.isArray(parsed.categories) && Array.isArray(parsed.products) && parsed.settings) {
        return {
          categories: parsed.categories,
          products: parsed.products,
          settings: mapSettingsDoc(parsed.settings as unknown as Record<string, unknown>),
          generatedAt: parsed.generatedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return {
    categories: raw.categories ?? DEMO_CATEGORIES,
    products: Array.isArray(raw.products) ? raw.products : [],
    settings: mapSettingsDoc(raw.settings as unknown as Record<string, unknown>),
    generatedAt: raw.generatedAt ?? new Date().toISOString(),
  };
}
