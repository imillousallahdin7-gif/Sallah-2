import type { CatalogSnapshot, Category, Product, StoreSettings } from '../types/catalog';

export const DEFAULT_DELIVERY_CITIES: string[] = [
  'Casablanca',
  'Rabat',
  'Marrakech',
  'Tanger',
  'Fès',
  'Agadir',
  'Meknès',
  'Oujda',
  'Kénitra',
  'Tétouan',
  'Salé',
  'Mohammedia',
  'El Jadida',
  'Béni Mellal',
  'Safi',
  'Nador',
];

export const DEFAULT_SETTINGS: StoreSettings = {
  whatsappNumber: '212612619829',
  instagramUrl: 'https://www.instagram.com/parfumiere_abdallah',
  heroImageUrl: '',
  heroEyebrowFr: 'MAISON PARFUMS & BEAUTÉ',
  heroEyebrowAr: 'منزل العطور والتجميل',
  heroTitleFr: 'Parfums arabes de luxe et cosmétiques authentiques',
  heroTitleAr: 'عطور عربية فاخرة ومستحضرات تجميل أصلية',
  heroSubtitleFr: 'Pour Homme & Femme — Sélection raffinée d’élixirs orientaux et de soins nobles.',
  heroSubtitleAr: 'للرجال والنساء — تشكيلة منتقاة من العطور الشرقية ومستحضرات العناية الأصيلة.',
  deliveryCities: DEFAULT_DELIVERY_CITIES,
  deliveryNoteFr: '',
  deliveryNoteAr: '',
  deliveryClaimFr: '',
  deliveryClaimAr: '',
  trustPoints: [],
  packsBanners: [],
};

export const DEMO_CATEGORIES: Category[] = [
  {
    id: 'parfums-homme',
    nameFr: 'Parfums Homme',
    nameAr: 'عطور الرجال',
    order: 1,
    active: true,
  },
  {
    id: 'parfums-femme',
    nameFr: 'Parfums Femme',
    nameAr: 'عطور النساء',
    order: 2,
    active: true,
  },
  {
    id: 'cosmetiques',
    nameFr: 'Cosmétiques',
    nameAr: 'مستحضرات التجميل',
    order: 3,
    active: true,
  },
];

export const DEMO_PRODUCTS: Product[] = [];

export const DEMO_SNAPSHOT: CatalogSnapshot = {
  categories: DEMO_CATEGORIES,
  products: [],
  settings: DEFAULT_SETTINGS,
  generatedAt: '2026-12-09T00:00:00.000Z',
};
