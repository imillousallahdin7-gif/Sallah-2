import { useEffect, useRef, useState } from 'react';
import { Instagram, MessageCircle, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { getDictionary } from '../i18n';
import type { Category, Language, StoreSettings } from '../types/catalog';
import { buildWhatsAppOrderUrl, formatWhatsAppDisplay, getLocalizedText } from '../utils/format';
import { LanguageToggle } from './LanguageToggle';
import { Logo } from './Logo';
import { ModalFrame } from './ModalFrame';

export type ActiveSection = 'home' | 'featured' | 'collection';

interface HeaderProps {
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  cartCount: number;
  onOpenCart: () => void;
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  settings: StoreSettings;
  onNavigateAdmin: () => void;
  hasFeatured: boolean;
  activeSection: ActiveSection;
  lockVisible: boolean; // modal, drawer, or search input focused
  onVisibilityChange?: (state: { visible: boolean; condensed: boolean }) => void;
  onResetHome?: () => void;
}

export function Header({
  lang,
  onLanguageChange,
  cartCount,
  onOpenCart,
  categories,
  selectedCategoryId,
  onSelectCategory,
  settings,
  onNavigateAdmin,
  hasFeatured,
  activeSection,
  lockVisible,
  onVisibilityChange,
  onResetHome,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [condensed, setCondensed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [headerFocused, setHeaderFocused] = useState(false);
  const [badgePop, setBadgePop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const prevCartCountRef = useRef(cartCount);
  const lastScrollYRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const homeTabRef = useRef<HTMLButtonElement | null>(null);
  const featuredTabRef = useRef<HTMLButtonElement | null>(null);
  const collectionTabRef = useRef<HTMLButtonElement | null>(null);
  const t = getDictionary(lang);

  // Measure active nav link for smooth gliding gold underline across LTR & RTL
  useEffect(() => {
    const updateIndicator = () => {
      const nav = navRef.current;
      const activeBtn =
        activeSection === 'featured' && hasFeatured
          ? featuredTabRef.current
          : activeSection === 'collection'
            ? collectionTabRef.current
            : homeTabRef.current;
      if (!nav || !activeBtn || nav.offsetParent === null) {
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      setIndicator({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        ready: true,
      });
    };

    updateIndicator();
    const raf = window.requestAnimationFrame(updateIndicator);
    window.addEventListener('resize', updateIndicator);
    const navEl = navRef.current;
    const ro = typeof ResizeObserver !== 'undefined' && navEl ? new ResizeObserver(updateIndicator) : null;
    if (ro && navEl) ro.observe(navEl);
    void document.fonts?.ready?.then(() => updateIndicator());
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateIndicator);
      ro?.disconnect();
    };
  }, [activeSection, hasFeatured, lang]);

  // Animate cart badge whenever count increases
  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setBadgePop(true);
      const timer = window.setTimeout(() => setBadgePop(false), 320);
      prevCartCountRef.current = cartCount;
      return () => window.clearTimeout(timer);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  // Smart scroll behavior + live scroll progress with requestAnimationFrame
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const currentY = window.scrollY;
        const delta = currentY - lastScrollYRef.current;
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        setScrollProgress(Math.min(1, Math.max(0, currentY / maxScroll)));

        setCondensed(currentY > 12);

        if (motionQuery.matches || lockVisible || menuOpen || headerFocused) {
          setHidden(false);
          lastScrollYRef.current = currentY;
          return;
        }

        if (currentY <= 80) {
          setHidden(false);
        } else if (delta > 6) {
          setHidden(true);
        } else if (delta < -6) {
          setHidden(false);
        }
        lastScrollYRef.current = currentY;
      });
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [lockVisible, menuOpen, headerFocused]);

  const effectiveVisible = !hidden || lockVisible || menuOpen || headerFocused;

  useEffect(() => {
    onVisibilityChange?.({ visible: effectiveVisible, condensed });
  }, [effectiveVisible, condensed, onVisibilityChange]);

  const whatsappDirectUrl = buildWhatsAppOrderUrl(
    settings.whatsappNumber,
    lang === 'ar'
      ? 'السلام عليكم، أود الاستفسار عن عطوركم.'
      : 'Bonjour, je souhaite des informations sur vos parfums.',
  );

  const scrollToSection = (id: string) => {
    const wasOpen = menuOpen;
    setMenuOpen(false);
    const performScroll = () => {
      if (id === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    };
    if (wasOpen) {
      window.requestAnimationFrame(() => window.setTimeout(performScroll, 30));
    } else {
      performScroll();
    }
  };

  const handleCategoryPick = (catId: string) => {
    onSelectCategory(catId);
    setMenuOpen(false);
    window.requestAnimationFrame(() =>
      window.setTimeout(() => {
        const el = document.getElementById('collection');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 30),
    );
  };

  return (
    <>
      {/* Fixed spacer to prevent layout shift */}
      <div className="h-16" aria-hidden="true" />

      <header
        onFocusCapture={() => setHeaderFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHeaderFocused(false);
          }
        }}
        className={`fixed top-0 inset-x-0 z-30 transition-[transform,height,background-color,box-shadow] duration-[280ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
          effectiveVisible ? 'translate-y-0' : '-translate-y-full'
        } ${
          condensed
            ? 'h-14 bg-[#120D0A]/88 backdrop-blur-md nav-shadow'
            : 'h-16 bg-[#120D0A]/98 backdrop-blur-sm'
        } text-[#F8F6F2]`}
      >
        {/* Subtle ambient warm amber glow behind the header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(201,164,76,0.12) 0%, transparent 75%)',
          }}
        />

        <div className="relative mx-auto flex h-full max-w-[1200px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4">
          {/* Zone 1: Brand Lockup with subtle hover aura */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onResetHome?.();
              scrollToSection('top');
            }}
            className="group flex min-h-[44px] items-center min-w-0 py-1 focus-visible:rounded-lg transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
            aria-label={t.storeName}
          >
            <Logo
              lang={lang}
              tone="gold"
              variant="adaptive"
              className="transition-[filter] duration-300 group-hover:drop-shadow-[0_0_10px_rgba(201,164,76,0.45)]"
            />
          </a>

          {/* Zone 2: Desktop Scrollspy Navigation with gliding active indicator */}
          <nav
            ref={navRef}
            aria-label={t.nav.menu}
            className="relative hidden lg:flex items-center gap-7 text-sm"
          >
            <button
              ref={homeTabRef}
              type="button"
              onClick={() => scrollToSection('top')}
              className={`relative min-h-[40px] whitespace-nowrap shrink-0 px-1.5 font-medium transition-all duration-200 hover:-translate-y-[1px] ${
                activeSection === 'home'
                  ? 'text-[#E3C476] drop-shadow-[0_0_10px_rgba(201,164,76,0.45)]'
                  : 'text-[#F8F6F2]/80 hover:text-[#F8F6F2]'
              }`}
            >
              {t.nav.home}
            </button>

            {hasFeatured && (
              <button
                ref={featuredTabRef}
                type="button"
                onClick={() => scrollToSection('featured')}
                className={`relative min-h-[40px] whitespace-nowrap shrink-0 px-1.5 font-medium transition-all duration-200 hover:-translate-y-[1px] ${
                  activeSection === 'featured'
                    ? 'text-[#E3C476] drop-shadow-[0_0_10px_rgba(201,164,76,0.45)]'
                    : 'text-[#F8F6F2]/80 hover:text-[#F8F6F2]'
                }`}
              >
                {t.nav.featured}
              </button>
            )}

            <button
              ref={collectionTabRef}
              type="button"
              onClick={() => scrollToSection('collection')}
              className={`relative min-h-[40px] whitespace-nowrap shrink-0 px-1.5 font-medium transition-all duration-200 hover:-translate-y-[1px] ${
                activeSection === 'collection'
                  ? 'text-[#E3C476] drop-shadow-[0_0_10px_rgba(201,164,76,0.45)]'
                  : 'text-[#F8F6F2]/80 hover:text-[#F8F6F2]'
              }`}
            >
              {t.nav.collection}
            </button>

            {/* Gliding active indicator */}
            {indicator.ready && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-gradient-to-r from-[#C9A44C]/80 via-[#F0D68A] to-[#C9A44C]/80 shadow-[0_0_10px_rgba(201,164,76,0.85)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{
                  width: `${indicator.width}px`,
                  transform: `translateX(${indicator.left}px)`,
                }}
              />
            )}
          </nav>

          {/* Zone 3: Language + Cart + Morphing Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageToggle lang={lang} onChange={onLanguageChange} tone="dark" />

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`${t.nav.cart} (${cartCount})`}
              className="btn-glow-outline relative inline-flex h-[44px] w-[44px] items-center justify-center rounded-[12px] border border-[#C9A44C]/25 bg-[#1E1511]/70 text-[#F8F6F2] hover:border-[#C9A44C]/70 hover:bg-[#1E1511] active:scale-95"
            >
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span
                  className={`tabular-nums absolute top-1.5 end-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[#C9A44C] px-1 text-[11px] font-bold text-[#120D0A] shadow-[0_0_10px_rgba(201,164,76,0.7)] ${
                    badgePop ? 'animate-badge-pop' : ''
                  }`}
                >
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? t.nav.closeMenu : t.nav.menu}
              aria-expanded={menuOpen}
              className="btn-glow-outline inline-flex h-[44px] w-[44px] items-center justify-center rounded-[12px] border border-[#C9A44C]/25 bg-[#1E1511]/70 text-[#F8F6F2] hover:border-[#C9A44C]/70 hover:bg-[#1E1511] active:scale-95"
            >
              {/* Morphing Hamburger -> X */}
              <span className="relative flex h-4 w-5 flex-col justify-between" aria-hidden="true">
                <span
                  className={`block h-[1.75px] w-full rounded-full bg-current transition-transform duration-200 ${
                    menuOpen ? 'translate-y-[7px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`block h-[1.75px] w-full rounded-full bg-current transition-opacity duration-150 ${
                    menuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`block h-[1.75px] w-full rounded-full bg-current transition-transform duration-200 ${
                    menuOpen ? '-translate-y-[7px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Living bottom shimmer rail + live scroll progress indicator */}
        <div
          aria-hidden="true"
          className="nav-shimmer-track pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-[#C9A44C]/20"
        >
          <div
            className="nav-shimmer-beam h-full w-1/3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(240,214,138,0.85) 50%, transparent 100%)',
            }}
          />
          <div
            className="absolute inset-y-0 start-0 w-full origin-left rtl:origin-right bg-gradient-to-r from-[#C9A44C] via-[#F0D68A] to-[#C9A44C] shadow-[0_0_8px_rgba(201,164,76,0.75)] transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      </header>

      <ModalFrame
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        labelledBy="mobile-menu-title"
        variant="drawer-end"
      >
        <div className="flex items-center justify-between border-b border-[rgba(18,13,10,0.10)] px-5 py-4">
          <button
            type="button"
            id="mobile-menu-title"
            onClick={() => {
              onResetHome?.();
              scrollToSection('top');
            }}
            aria-label={t.storeName}
            className="flex min-h-[44px] items-center text-start"
          >
            <Logo lang={lang} tone="ink" variant="lockup" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label={t.nav.closeMenu}
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-[12px] text-[#120D0A] hover:bg-[#F8F6F2] transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label={t.nav.menu} className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className={`flex min-h-[44px] w-full items-center rounded-[12px] px-3 text-start text-base transition-colors ${
                activeSection === 'home'
                  ? 'bg-[#F8F6F2] font-semibold text-[#120D0A]'
                  : 'text-[#120D0A]/80 hover:bg-[#F8F6F2]'
              }`}
            >
              {t.nav.home}
            </button>

            {hasFeatured && (
              <button
                type="button"
                onClick={() => scrollToSection('featured')}
                className={`flex min-h-[44px] w-full items-center rounded-[12px] px-3 text-start text-base transition-colors ${
                  activeSection === 'featured'
                    ? 'bg-[#F8F6F2] font-semibold text-[#120D0A]'
                    : 'text-[#120D0A]/80 hover:bg-[#F8F6F2]'
                }`}
              >
                {t.nav.featured}
              </button>
            )}

            <button
              type="button"
              onClick={() => scrollToSection('collection')}
              className={`flex min-h-[44px] w-full items-center rounded-[12px] px-3 text-start text-base transition-colors ${
                activeSection === 'collection'
                  ? 'bg-[#F8F6F2] font-semibold text-[#120D0A]'
                  : 'text-[#120D0A]/80 hover:bg-[#F8F6F2]'
              }`}
            >
              {t.nav.collection}
            </button>
          </div>

          <div className="border-t border-[rgba(18,13,10,0.10)] pt-5">
            {lang === 'fr' ? (
              <p className="mb-3 text-xs font-medium text-[#8A6A1F] uppercase tracking-[0.18em]">
                {t.nav.categories}
              </p>
            ) : (
              <p className="mb-3 text-sm font-semibold text-[#8A6A1F]">
                {t.nav.categories}
              </p>
            )}
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => handleCategoryPick('all')}
                  className={`flex min-h-[44px] w-full items-center rounded-[12px] px-3 text-start text-base transition-colors ${
                    selectedCategoryId === 'all'
                      ? 'bg-[#F8F6F2] font-semibold text-[#120D0A]'
                      : 'text-[#120D0A]/80 hover:bg-[#F8F6F2]'
                  }`}
                >
                  {t.collection.all}
                </button>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleCategoryPick(cat.id)}
                    className={`flex min-h-[44px] w-full items-center rounded-[12px] px-3 text-start text-base transition-colors ${
                      selectedCategoryId === cat.id
                        ? 'bg-[#F8F6F2] font-semibold text-[#120D0A]'
                        : 'text-[#120D0A]/80 hover:bg-[#F8F6F2]'
                    }`}
                  >
                    {getLocalizedText(cat.nameFr, cat.nameAr, lang)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[rgba(18,13,10,0.10)] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#6B615A]">{t.nav.language}</span>
              <LanguageToggle lang={lang} onChange={onLanguageChange} tone="light" />
            </div>
          </div>

          <div className="border-t border-[rgba(18,13,10,0.10)] pt-5 space-y-2">
            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3 text-sm font-medium text-[#120D0A] hover:bg-[#F8F6F2] transition-colors"
              >
                <Instagram className="h-4 w-4 text-[#8A6A1F]" aria-hidden="true" />
                <span>{t.nav.instagram}</span>
              </a>
            )}
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3 text-sm font-medium text-[#120D0A] hover:bg-[#F8F6F2] transition-colors"
            >
              <MessageCircle className="h-4 w-4 text-[#0F7B5F]" aria-hidden="true" />
              <span className="tabular-nums" dir="ltr">
                {formatWhatsAppDisplay(settings.whatsappNumber)}
              </span>
            </a>
          </div>
        </nav>

        <div className="border-t border-[rgba(18,13,10,0.10)] px-5 py-4">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onNavigateAdmin();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[12px] px-3 text-sm text-[#6B615A] hover:bg-[#F8F6F2] hover:text-[#120D0A] transition-colors"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.admin}</span>
          </button>
        </div>
      </ModalFrame>
    </>
  );
}
