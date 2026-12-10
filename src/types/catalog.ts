export type Language = 'fr' | 'ar';

export interface Category {
  id: string;
  nameFr: string;
  nameAr: string;
  order: number;
  active: boolean;
  coverImage?: string;
}

export interface ProductSize {
  id: string;
  label: string;
  price: number;
  oldPrice?: number;
  inStock: boolean;
}

export interface Product {
  id: string;
  nameFr: string;
  nameAr?: string;
  descriptionFr?: string;
  descriptionAr?: string;
  brand?: string;
  categoryId: string;
  notes?: string[];
  images: string[];
  sizes: ProductSize[];
  featured: boolean;
  active: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface TrustPoint {
  id: string;
  textFr: string;
  textAr?: string;
}

export interface PackBanner {
  id: string;
  titleFr: string;
  titleAr?: string;
  subtitleFr?: string;
  subtitleAr?: string;
  active: boolean;
}

export interface StoreSettings {
  whatsappNumber: string;
  instagramUrl: string;
  heroImageUrl?: string;
  heroEyebrowFr: string;
  heroEyebrowAr: string;
  heroTitleFr: string;
  heroTitleAr: string;
  heroSubtitleFr: string;
  heroSubtitleAr: string;
  deliveryCities: string[];
  deliveryNoteFr: string;
  deliveryNoteAr: string;
  deliveryClaimFr: string;
  deliveryClaimAr: string;
  trustPoints: TrustPoint[];
  packsBanners: PackBanner[];
}

export interface CartItem {
  productId: string;
  sizeId: string;
  quantity: number;
  productNameFr: string;
  productNameAr?: string;
  sizeLabel: string;
  price: number;
  oldPrice?: number;
  image: string;
}

export interface CustomerOrderForm {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  note: string;
}

export interface CatalogSnapshot {
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
  generatedAt: string;
}
