import { useEffect, useState } from 'react';
import { ArrowDown, MessageCircle } from 'lucide-react';
import defaultHeroImage from '../assets/images/hero_arabian_perfumery_1796815823864.jpg';
import { getDictionary } from '../i18n';
import { isFirestoreImageRef, resolveImageUrl } from '../services/imageService';
import type { Language, StoreSettings } from '../types/catalog';
import { buildWhatsAppOrderUrl, getLocalizedText } from '../utils/format';
import { ArabesquePattern } from './ArabesqueMotifs';

interface HeroProps {
  lang: Language;
  settings: StoreSettings;
}

export function Hero({ lang, settings }: HeroProps) {
  const t = getDictionary(lang);
  const rawHero = settings.heroImageUrl?.trim() ?? '';
  const [resolvedCustomUrl, setResolvedCustomUrl] = useState<string | null>(() => {
    if (!rawHero) return null;
    return isFirestoreImageRef(rawHero) ? null : rawHero;
  });
  const [customFailed, setCustomFailed] = useState(false);
  const [defaultFailed, setDefaultFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCustomFailed(false);

    if (!rawHero) {
      setResolvedCustomUrl(null);
      return;
    }
    if (!isFirestoreImageRef(rawHero)) {
      setResolvedCustomUrl(rawHero);
      return;
    }
    resolveImageUrl(rawHero).then((url) => {
      if (!cancelled) setResolvedCustomUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [rawHero]);

  const waitingForFirestoreHero = Boolean(
    rawHero && isFirestoreImageRef(rawHero) && !resolvedCustomUrl && !customFailed,
  );
  const usingCustomHero = Boolean(resolvedCustomUrl && !customFailed);
  const effectiveHeroUrl = usingCustomHero
    ? resolvedCustomUrl
    : waitingForFirestoreHero || defaultFailed
      ? null
      : defaultHeroImage;

  useEffect(() => {
    if (!effectiveHeroUrl || effectiveHeroUrl.startsWith('data:')) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = effectiveHeroUrl;
    document.head.appendChild(link);
    return () => {
      if (document.head.contains(link)) {
        document.head.removeChild(link);
      }
    };
  }, [effectiveHeroUrl]);

  const eyebrow = getLocalizedText(settings.heroEyebrowFr, settings.heroEyebrowAr, lang);
  const title = getLocalizedText(settings.heroTitleFr, settings.heroTitleAr, lang);
  const subtitle = getLocalizedText(settings.heroSubtitleFr, settings.heroSubtitleAr, lang);

  const activeBanners = (settings.packsBanners ?? []).filter((b) => b.active);
  const trustPoints = (settings.trustPoints ?? []).slice(0, 3);

  const whatsappDirectUrl = buildWhatsAppOrderUrl(
    settings.whatsappNumber,
    lang === 'ar'
      ? 'السلام عليكم، أود الاستفسار عن عطوركم الفاخرة.'
      : 'Bonjour, je souhaite découvrir votre sélection de parfums.',
  );

  const scrollToCollection = () => {
    const el = document.getElementById('collection');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeroImageError = () => {
    if (usingCustomHero) {
      setCustomFailed(true);
    } else {
      setDefaultFailed(true);
    }
  };

  return (
    <section aria-labelledby="hero-heading" className="mx-auto max-w-[1200px] px-4 pt-5 sm:pt-8">
      {/* Split Editorial Luxury Showcase */}
      <div className="relative overflow-hidden rounded-[24px] border border-[#C9A44C]/32 bg-[#120D0A] text-[#F8F6F2] shadow-[0_24px_60px_rgba(18,13,10,0.18)]">
        {/* Subtle inset architectural hairline on desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 z-10 hidden rounded-[16px] border border-[#C9A44C]/14 lg:block"
        />

        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          {/* Visual Perfume Photography Panel (unobscured crystal bottle, oud, saffron) */}
          <div className="relative order-1 aspect-[16/10] w-full overflow-hidden bg-[#18100C] lg:order-2 lg:col-span-6 lg:aspect-auto lg:min-h-[490px]">
            {effectiveHeroUrl ? (
              <>
                <img
                  src={effectiveHeroUrl}
                  alt={title || t.storeName}
                  width={1600}
                  height={900}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={handleHeroImageError}
                  className="h-full w-full object-cover object-center"
                />
                {/* Soft edge blend on desktop seam & mobile bottom seam without covering the focal bottle */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120D0A] via-transparent to-transparent opacity-70 lg:hidden"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 start-0 hidden w-28 bg-gradient-to-r from-[#120D0A] via-[#120D0A]/55 to-transparent rtl:bg-gradient-to-l lg:block"
                />
              </>
            ) : (
              <div className="relative flex h-full w-full items-center justify-center bg-[#18100C]">
                <ArabesquePattern opacity={0.1} />
              </div>
            )}
          </div>

          {/* Editorial Copy & Primary Action Panel */}
          <div className="relative order-2 flex flex-col justify-center bg-[radial-gradient(circle_at_20%_25%,rgba(201,164,76,0.09),transparent_62%)] px-6 py-8 sm:px-10 sm:py-11 lg:order-1 lg:col-span-6 lg:px-14 lg:py-16">
            <ArabesquePattern opacity={0.045} />

            <div className="relative space-y-5">
              <p
                className={
                  lang === 'fr'
                    ? 'text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A44C]'
                    : 'text-sm font-semibold text-[#C9A44C]'
                }
              >
                {eyebrow || t.hero.eyebrow}
              </p>

              <h1
                id="hero-heading"
                style={{ textWrap: 'balance' }}
                className="font-display text-[2rem] font-semibold leading-[1.15] tracking-tight text-[#F8F6F2] sm:text-[2.65rem] lg:text-[2.95rem]"
              >
                {title || t.tagline}
              </h1>

              {subtitle && (
                <p className="max-w-lg text-sm leading-relaxed text-[#F8F6F2]/80 sm:text-[15.5px]">
                  {subtitle}
                </p>
              )}

              <div className="space-y-3 pt-1">
                <div aria-hidden="true" className="h-px w-14 bg-[#C9A44C]/65" />
                <p className="text-xs sm:text-[13px] tracking-wide text-[#E3C476]/90">
                  {t.scentNotesLine}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={scrollToCollection}
                  className="btn-glow-gold inline-flex min-h-[46px] items-center gap-2 rounded-[12px] px-6 py-2.5 text-sm font-semibold text-[#120D0A] whitespace-nowrap active:scale-[0.98]"
                >
                  <span>{t.hero.viewCollection}</span>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>

                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] border border-[#C9A44C]/45 bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-[#F8F6F2] whitespace-nowrap transition-colors hover:border-[#C9A44C] hover:bg-[#C9A44C]/12 active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4 text-[#C9A44C]" aria-hidden="true" />
                  <span>{t.hero.whatsappCta}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Optional packs banners (rendered only when configured by admin) */}
      {activeBanners.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {activeBanners.map((banner) => (
            <div
              key={banner.id}
              className="rounded-[18px] border border-[#C9A44C]/30 bg-white px-6 py-4"
            >
              <p className="font-display text-lg font-semibold text-[#120D0A]">
                {getLocalizedText(banner.titleFr, banner.titleAr, lang)}
              </p>
              {(banner.subtitleFr || banner.subtitleAr) && (
                <p className="mt-1 text-sm text-[#6B615A]">
                  {getLocalizedText(banner.subtitleFr, banner.subtitleAr, lang)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Optional trust strip (confirmed points only) */}
      {trustPoints.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-y border-[rgba(18,13,10,0.08)] py-3 text-center text-sm text-[#6B615A]">
          {trustPoints.map((tp, idx) => (
            <span key={tp.id} className="inline-flex items-center gap-4">
              <span>{getLocalizedText(tp.textFr, tp.textAr, lang)}</span>
              {idx < trustPoints.length - 1 && (
                <span aria-hidden="true" className="text-[#C9A44C]">
                  ·
                </span>
              )}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
