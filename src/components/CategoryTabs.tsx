import { getDictionary } from '../i18n';
import type { Category, Language } from '../types/catalog';
import { getLocalizedText } from '../utils/format';
import { ProductImage } from './ProductImage';

interface CategoryTabsProps {
  lang: Language;
  categories: Category[];
  selectedCategoryId: string;
  onSelect: (categoryId: string) => void;
  headerState: { visible: boolean; condensed: boolean };
}

export function CategoryTabs({
  lang,
  categories,
  selectedCategoryId,
  onSelect,
  headerState,
}: CategoryTabsProps) {
  const t = getDictionary(lang);

  const topOffsetClass = !headerState.visible
    ? 'top-0'
    : headerState.condensed
      ? 'top-14'
      : 'top-16';

  return (
    <div
      className={`sticky z-20 border-b border-[rgba(18,13,10,0.10)] bg-[#F8F6F2]/95 backdrop-blur-sm transition-[top] duration-[250ms] ease-out ${topOffsetClass}`}
    >
      <div className="relative mx-auto max-w-[1200px] px-4">
        <div
          role="tablist"
          aria-label={t.nav.categories}
          className="no-scrollbar flex snap-x snap-mandatory items-center gap-5 overflow-x-auto py-0.5 pe-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === 'all'}
            onClick={() => onSelect('all')}
            className={`relative min-h-[44px] shrink-0 snap-start whitespace-nowrap px-1 py-2.5 text-sm transition-colors ${
              selectedCategoryId === 'all'
                ? 'font-semibold text-[#120D0A]'
                : 'font-normal text-[#6B615A] hover:text-[#120D0A]'
            }`}
          >
            {t.collection.all}
            {selectedCategoryId === 'all' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#C9A44C] shadow-[0_0_8px_rgba(201,164,76,0.7)]"
              />
            )}
          </button>

          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelect(cat.id)}
                className={`relative inline-flex min-h-[44px] shrink-0 snap-start items-center gap-2 whitespace-nowrap px-1 py-2.5 text-sm transition-colors ${
                  active
                    ? 'font-semibold text-[#120D0A]'
                    : 'font-normal text-[#6B615A] hover:text-[#120D0A]'
                }`}
              >
                {cat.coverImage && (
                  <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full border border-[rgba(18,13,10,0.10)] bg-white">
                    <ProductImage
                      src={cat.coverImage}
                      alt=""
                      width={24}
                      height={24}
                      className="h-full w-full object-cover"
                    />
                  </span>
                )}
                <span>{getLocalizedText(cat.nameFr, cat.nameAr, lang)}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#C9A44C] shadow-[0_0_8px_rgba(201,164,76,0.7)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Subtle edge fade for horizontal scroll */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 end-4 w-8 bg-gradient-to-l from-[#F8F6F2] to-transparent rtl:bg-gradient-to-r"
        />
      </div>
    </div>
  );
}
