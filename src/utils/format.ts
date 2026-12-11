import type { CartItem, Language, ProductSize } from '../types/catalog';

/**
 * Strip basic markdown syntax so plain-text descriptions never render raw **, #, or backticks.
 */
export function stripMarkdown(input?: string): string {
  if (!input) return '';
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/[*#_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Truncates a string so its UTF-8 byte length never exceeds `maxBytes`
 * (matching Firestore Security Rules `string.size()` which counts UTF-8 bytes).
 */
export function truncateUtf8Bytes(input: string, maxBytes: number): string {
  if (!input || maxBytes <= 0) return '';
  if (typeof TextEncoder === 'undefined') {
    return input.slice(0, maxBytes);
  }
  const encoder = new TextEncoder();
  if (encoder.encode(input).length <= maxBytes) {
    return input;
  }
  let bytes = 0;
  let result = '';
  for (const ch of input) {
    const chBytes = encoder.encode(ch).length;
    if (bytes + chBytes > maxBytes) break;
    bytes += chBytes;
    result += ch;
  }
  return result.trimEnd();
}

/**
 * Accent-insensitive and Arabic-diacritic-insensitive normalization for search matching.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}

/**
 * Format numbers with Latin digits in both languages.
 * Integers have no decimals; fractions use exactly 2 decimals.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 1e-9;
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: isInt ? 0 : 2,
    maximumFractionDigits: 2,
    useGrouping: true,
  })
    .format(rounded)
    .replace(/\u202f|\u00a0/g, ' ');
}

export function formatPrice(amount: number, lang: Language): string {
  const currency = lang === 'ar' ? 'د.م.' : 'MAD';
  return `${formatNumber(amount)} ${currency}`;
}

/**
 * Text fallback: if Arabic field is empty show French, and vice versa.
 */
export function getLocalizedText(
  fr: string | undefined,
  ar: string | undefined,
  lang: Language,
): string {
  const cleanFr = (fr ?? '').trim();
  const cleanAr = (ar ?? '').trim();
  if (lang === 'ar') {
    return cleanAr || cleanFr;
  }
  return cleanFr || cleanAr;
}

export interface DisplayPriceInfo {
  shownSize: ProductSize | null;
  hasMultipleDifferingPrices: boolean;
  allOutOfStock: boolean;
}

export function getDisplayPriceInfo(sizes: ProductSize[]): DisplayPriceInfo {
  if (!sizes || sizes.length === 0) {
    return {
      shownSize: null,
      hasMultipleDifferingPrices: false,
      allOutOfStock: true,
    };
  }
  const inStockSizes = sizes.filter((s) => s.inStock);
  const pool = inStockSizes.length > 0 ? inStockSizes : sizes;
  const sorted = [...pool].sort((a, b) => a.price - b.price);
  const distinctPrices = new Set(sizes.map((s) => Math.round(s.price * 100)));
  return {
    shownSize: sorted[0] ?? null,
    hasMultipleDifferingPrices: sizes.length > 1 && distinctPrices.size > 1,
    allOutOfStock: inStockSizes.length === 0,
  };
}

export function hasValidOldPrice(size: ProductSize | { price: number; oldPrice?: number } | null): boolean {
  if (!size) return false;
  return typeof size.oldPrice === 'number' && Number.isFinite(size.oldPrice) && size.oldPrice > size.price;
}

/**
 * Formats 212612619829 into +212 612-619829 for display.
 */
export function formatWhatsAppDisplay(rawNumber: string): string {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.startsWith('212') && digits.length === 12) {
    return `+212 ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return `+212 ${digits.slice(1, 4)}-${digits.slice(4)}`;
  }
  return rawNumber.startsWith('+') ? rawNumber : `+${digits}`;
}

function normalizeAsciiDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}

export function parseLocalizedNumber(input: string): number {
  const cleaned = normalizeAsciiDigits(input)
    .trim()
    .replace(/[\u066B,]/g, '.')
    .replace(/[\s\u00A0\u202F\u066C]/g, '');
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

export function sanitizeWhatsAppDigits(rawNumber: string): string {
  const digits = normalizeAsciiDigits(rawNumber).replace(/\D/g, '');
  if (digits.startsWith('2120') && digits.length === 13) {
    return `212${digits.slice(4)}`;
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return `212${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Validates Moroccan mobile phone: 06/07 + 8 digits, or +212 (0)6/7 + 8 digits.
 */
export function validateMoroccanPhone(input: string): { valid: boolean; normalized: string } {
  const compact = normalizeAsciiDigits(input).replace(/[\s\-().]/g, '');
  if (/^0[67]\d{8}$/.test(compact)) {
    return { valid: true, normalized: compact };
  }
  if (/^\+?2120?[67]\d{8}$/.test(compact)) {
    const clean = compact.replace(/^\+?2120?/, '+212');
    return { valid: true, normalized: clean };
  }
  return { valid: false, normalized: compact };
}

export function buildWhatsAppOrderMessage(params: {
  lang: Language;
  storeName: string;
  items: CartItem[];
  customer: {
    fullName: string;
    phone: string;
    city: string;
    address: string;
    note?: string;
  };
}): string {
  const { lang, storeName, items, customer } = params;
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-MA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(now);

  const lines = items.map((item) => {
    const title = getLocalizedText(item.productNameFr, item.productNameAr, lang);
    const lineTotal = item.price * item.quantity;
    return `- ${title} - ${item.sizeLabel} x ${item.quantity} = ${formatPrice(lineTotal, lang)}`;
  });

  const grandTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (lang === 'ar') {
    const parts = [
      `السلام عليكم، طلب جديد من *${storeName}*`,
      `التاريخ: ${dateStr}`,
      '',
      'تفاصيل الطلب:',
      ...lines,
      '',
      `المجموع الإجمالي: ${formatPrice(grandTotal, 'ar')}`,
      '',
      'معلومات الزبون:',
      `الاسم الكامل: ${customer.fullName.trim()}`,
      `الهاتف: ${customer.phone.trim()}`,
      `المدينة: ${customer.city.trim()}`,
      `العنوان: ${customer.address.trim()}`,
    ];
    if (customer.note?.trim()) {
      parts.push(`ملاحظة: ${customer.note.trim()}`);
    }
    return parts.join('\n');
  }

  const parts = [
    `Bonjour, nouvelle commande — *${storeName}*`,
    `Date : ${dateStr}`,
    '',
    'Articles :',
    ...lines,
    '',
    `Total général : ${formatPrice(grandTotal, 'fr')}`,
    '',
    'Coordonnées client :',
    `Nom complet : ${customer.fullName.trim()}`,
    `Téléphone : ${customer.phone.trim()}`,
    `Ville : ${customer.city.trim()}`,
    `Adresse : ${customer.address.trim()}`,
  ];
  if (customer.note?.trim()) {
    parts.push(`Note : ${customer.note.trim()}`);
  }
  return parts.join('\n');
}

export function buildWhatsAppOrderUrl(whatsappNumber: string, message: string): string {
  const target = sanitizeWhatsAppDigits(whatsappNumber);
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}
