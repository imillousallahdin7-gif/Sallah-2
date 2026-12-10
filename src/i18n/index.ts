import type { Language } from '../types/catalog';
import { ar } from './ar';
import { fr } from './fr';

export const LANG_STORAGE_KEY = 'maison_parfums_lang_v1';

export function detectInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'fr') return saved;
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  if (typeof navigator !== 'undefined') {
    const browserLang = (navigator.language || '').toLowerCase();
    if (browserLang.startsWith('ar')) return 'ar';
  }
  return 'fr';
}

export function getDictionary(lang: Language) {
  return lang === 'ar' ? ar : fr;
}

export function applyDocumentLanguage(lang: Language): void {
  const dict = getDictionary(lang);
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.seoTitle;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector<HTMLMetaElement>(selector);
    if (el) el.content = content;
  };
  setMeta('meta[name="description"]', dict.seoDescription);
  setMeta('meta[property="og:title"]', dict.seoTitle);
  setMeta('meta[property="og:description"]', dict.seoDescription);
  setMeta('meta[name="twitter:title"]', dict.seoTitle);
  setMeta('meta[name="twitter:description"]', dict.seoDescription);

  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage write errors
  }
}
