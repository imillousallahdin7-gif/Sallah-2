import { useEffect, useState } from 'react';
import { ArrowDown, MessageCircle } from 'lucide-react';
import defaultHeroImage from '../assets/images/hero_arabian_perfumery_1796815823864.jpg';
import { getDictionary } from '../i18n';
import { isFirestoreImageRef, resolveImageUrl } from '../services/imageService';
import type { Language, StoreSettings } from '../types/catalog';
import { buildWhatsAppOrderUrl, getLocalizedText } from '../utils/format';
import { ArabesquePattern, PointedArchMotif } from './ArabesqueMotifs';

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

  // Preload non-data-URL hero images for LCP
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
    <section aria-labelledby="hero-heading" className="mx-auto max-w-[1200px] px-4 pt-4 sm:pt-7">
      <div
        className="relative min-h-[380px] sm:min-h-[440px] overflow-hidden rounded-[28px] p-2 sm:p-3 text-[#F8F6F2] soft-shadow"
        style={{
          background:
            'linear-gradient(155deg, #1E1511 0%, #120D0A 56%, #1A110C 100%)',
        }}
      >
        {/* Hero Background Image (Admin custom override or Maison default) under warm high-contrast scrim */}
        {effectiveHeroUrl && (
          <>
            <img
              src={effectiveHeroUrl}
              alt=""
              width={1600}
              height={900}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={handleHeroImageError}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(18,13,10,0.82) 0%, rgba(18,13,10,0.68) 56%, rgba(18,13,10,0.86) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#120D0A]/65 via-transparent to-[#120D0A]/75"
            />
          </>
        )}

        {/* Layer B: Geometric 8-point star arabesque pattern */}
        <ArabesquePattern opacity={effectiveHeroUrl ? 0.035 : 0.06} />

        {/* Layer C: Architectural pointed arch + soft warm amber glow behind headline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className="h-[280px] w-[360px] sm:h-[340px] sm:w-[480px] rounded-full opacity-20 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(201,138,59,0.55) 0%, rgba(18,13,10,0) 70%)',
            }}
          />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-3 flex justify-center opacity-25"
        >
          <PointedArchMotif className="h-[190px] w-[320px] sm:h-[230px] sm:w-[390px]" />
        </div>

        {/* Layer E: Pure CSS slow drifting incense smoke (disabled under prefers-reduced-motion) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="incense-wisp absolute bottom-8 start-1/4 h-44 w-24 rounded-full blur-2xl"
            style={{
              background:
                'linear-gradient(to top, rgba(201,138,59,0.22), rgba(248,246,242,0.06), transparent)',
            }}
          />
          <div
            className="incense-wisp-delayed absolute bottom-10 end-1/4 h-48 w-28 rounded-full blur-2xl"
            style={{
              background:
                'linear-gradient(to top, rgba(201,164,76,0.18), rgba(248,246,242,0.05), transparent)',
            }}
          />
        </div>

        {/* Layer D: Fine antique gold inner border */}
        <div className="relative flex min-h-[364px] sm:min-h-[416px] flex-col items-center justify-center rounded-[22px] border border-[#C9A44C]/40 px-5 py-10 text-center sm:px-10 sm:py-14">
          <p
            className={
              lang === 'fr'
                ? 'text-xs font-medium uppercase tracking-[0.18em] text-[#C9A44C]'
                : 'text-sm font-semibold text-[#C9A44C]'
            }
          >
            {eyebrow || t.hero.eyebrow}
          </p>

          <h1
            id="hero-heading"
            style={{ textWrap: 'balance' }}
            className="font-display mt-3 max-w-2xl text-[2rem] font-semibold leading-[1.16] tracking-tight text-[#F8F6F2] sm:text-5xl"
          >
            {title || t.tagline}
          </h1>

          {subtitle && (
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#F8F6F2]/80 sm:text-base">
              {subtitle}
            </p>
          )}

          <p className="mt-3 text-xs sm:text-sm text-[#C9A44C]/90">
            {t.scentNotesLine}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={scrollToCollection}
              className="btn-glow-gold inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#C9A44C] px-6 py-3 text-sm font-semibold text-[#120D0A] active:scale-[0.98]"
            >
              <span>{t.hero.viewCollection}</span>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>

            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glow-outline inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[#C9A44C]/65 bg-[#120D0A]/35 backdrop-blur-xs px-5 py-3 text-sm font-medium text-[#F8F6F2] hover:border-[#C9A44C] hover:bg-[#C9A44C]/14 active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4 text-[#C9A44C]" aria-hidden="true" />
              <span>{t.hero.whatsappCta}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Optional packs banners (rendered only when configured by admin) */}
      {activeBanners.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {activeBanners.map((banner) => (
            <div
              key={banner.id}
              className="rounded-[20px] border border-[#C9A44C]/35 bg-white px-5 py-4"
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
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-y border-[rgba(18,13,10,0.10)] py-3 text-center text-sm text-[#6B615A]">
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

      {/* Light 3-step How to order strip */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {t.steps.items.map((step) => (
          <div
            key={step.num}
            className="flex items-start gap-3 rounded-[16px] border border-[rgba(18,13,10,0.08)] bg-white/80 px-4 py-3.5"
          >
            <span className="tabular-nums font-display text-xl font-semibold leading-none text-[#8A6A1F]">
              {step.num}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#120D0A]">{step.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#6B615A]">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
