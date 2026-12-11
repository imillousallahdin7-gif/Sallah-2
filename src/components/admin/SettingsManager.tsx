import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { ensureAnonymousAdminAuth } from '../../firebaseAuth';
import { getDictionary } from '../../i18n';
import { extractReadableErrorMessage, saveSettings } from '../../services/catalogService';
import { cleanupOrphanedImages, uploadHeroImageWebP } from '../../services/imageService';
import type { Language, PackBanner, StoreSettings, TrustPoint } from '../../types/catalog';
import { ProductImage } from '../ProductImage';

interface SettingsManagerProps {
  settings: StoreSettings;
  lang: Language;
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function SettingsManager({
  settings,
  lang,
  onRefresh,
  onToast,
  onDirtyChange,
}: SettingsManagerProps) {
  const t = getDictionary(lang);
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [citiesText, setCitiesText] = useState(settings.deliveryCities.join('\n'));
  const [pendingHeroUploads, setPendingHeroUploads] = useState<string[]>([]);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [saving, setSaving] = useState(false);
  const heroFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(settings);
    setCitiesText(settings.deliveryCities.join('\n'));
    setPendingHeroUploads([]);
  }, [settings]);

  const normalizedCities = citiesText
    .split(/[\n,]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const isDirty =
    JSON.stringify({ ...draft, deliveryCities: normalizedCities }) !==
    JSON.stringify(settings);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const isAr = lang === 'ar';

  const handleHeroUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      await ensureAnonymousAdminAuth();
      const ref = await uploadHeroImageWebP(file);
      setPendingHeroUploads((prev) => [...prev, ref]);
      setDraft((prev) => ({ ...prev, heroImageUrl: ref }));
      onToast(
        isAr
          ? 'صورة الخلفية جاهزة — اضغط «حفظ» لتطبيق التغيير.'
          : 'Image d’arrière-plan prête — cliquez sur Enregistrer pour publier.',
      );
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر معالجة صورة الخلفية.' : 'Erreur image Hero',
        ),
        'error',
      );
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleDiscard = async () => {
    if (pendingHeroUploads.length > 0) {
      await cleanupOrphanedImages(
        pendingHeroUploads,
        settings.heroImageUrl ? new Set([settings.heroImageUrl]) : new Set(),
      );
    }
    setDraft(settings);
    setCitiesText(settings.deliveryCities.join('\n'));
    setPendingHeroUploads([]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const digits = draft.whatsappNumber.replace(/\D/g, '');
    if (digits.length < 8) {
      onToast(
        isAr
          ? 'رقم واتساب غير صالح (8 أرقام على الأقل).'
          : 'Numéro WhatsApp invalide (8 chiffres minimum).',
        'error',
      );
      return;
    }
    if (
      draft.instagramUrl.trim() &&
      !/^https?:\/\//i.test(draft.instagramUrl.trim())
    ) {
      onToast(
        isAr
          ? 'رابط إنستغرام يجب أن يبدأ بـ https:// أو يُترك فارغاً.'
          : 'L’URL Instagram doit commencer par https:// ou être vide.',
        'error',
      );
      return;
    }

    setSaving(true);
    try {
      await ensureAnonymousAdminAuth();
      const deliveryCities = normalizedCities;

      await saveSettings(
        {
          ...draft,
          deliveryCities,
        },
        settings.heroImageUrl,
      );

      // Clean up any intermediate pending uploads replaced before saving
      const abandoned = pendingHeroUploads.filter((ref) => ref !== draft.heroImageUrl);
      if (abandoned.length > 0) {
        await cleanupOrphanedImages(
          abandoned,
          draft.heroImageUrl ? new Set([draft.heroImageUrl]) : new Set(),
        );
      }
      setPendingHeroUploads([]);

      onToast(isAr ? 'تم حفظ الإعدادات بنجاح' : 'Paramètres enregistrés');
      await onRefresh();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر حفظ الإعدادات.' : 'Erreur lors de l’enregistrement.',
        ),
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const addTrustPoint = () => {
    if (draft.trustPoints.length >= 3) return;
    const next: TrustPoint = {
      id: `tp-${Date.now()}`,
      textFr: '',
      textAr: '',
    };
    setDraft({ ...draft, trustPoints: [...draft.trustPoints, next] });
  };

  const addPackBanner = () => {
    const next: PackBanner = {
      id: `pack-${Date.now()}`,
      titleFr: '',
      titleAr: '',
      subtitleFr: '',
      subtitleAr: '',
      active: true,
    };
    setDraft({ ...draft, packsBanners: [...draft.packsBanners, next] });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {isDirty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#C9A44C]/55 bg-[#C9A44C]/12 px-4 py-3 text-xs sm:text-sm text-[#120D0A]">
          <span className="font-medium">
            {isAr
              ? 'لديك تغييرات غير محفوظة في الإعدادات.'
              : 'Modifications non enregistrées — cliquez sur Enregistrer pour publier.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDiscard}
              className="min-h-[36px] rounded-[10px] border border-[rgba(18,13,10,0.2)] bg-white px-3 text-xs font-medium hover:bg-[#F8F6F2]"
            >
              {t.admin.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingHero}
              className="min-h-[36px] rounded-[10px] bg-[#C9A44C] px-3.5 text-xs font-semibold text-[#120D0A] hover:bg-[#B8923A] disabled:opacity-50"
            >
              {saving ? t.admin.saving : t.admin.save}
            </button>
          </div>
        </div>
      )}
      <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-5 space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#120D0A]">
          {isAr ? 'التواصل والشبكات الاجتماعية' : 'Contact & Réseaux'}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">
              {isAr ? 'رقم واتساب (بصيغة 212...)' : 'Numéro WhatsApp (format 212...)'}
            </label>
            <input
              type="text"
              dir="ltr"
              value={draft.whatsappNumber}
              onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
              className="tabular-nums h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {isAr ? 'رابط إنستغرام (اختياري)' : 'URL Instagram'}
            </label>
            <input
              type="text"
              dir="ltr"
              value={draft.instagramUrl}
              onChange={(e) => setDraft({ ...draft, instagramUrl: e.target.value })}
              className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Hero Background Image & Copy */}
      <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-5 space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#120D0A]">
          {lang === 'ar' ? 'خلفية ونصوص الواجهة الرئيسية' : 'Arrière-plan & Textes Hero'}
        </h3>
        <p className="text-xs text-[#6B615A]">
          {lang === 'ar'
            ? 'جميع العناوين والنصوص التوضيحية اختيارية ويمكن إدخالها بالعربية أو الفرنسية أو كليهما.'
            : 'Tous les titres et sous-titres sont optionnels et utilisables en français, en arabe ou dans les deux langues.'}
        </p>

        <div className="rounded-[14px] border border-[rgba(18,13,10,0.10)] bg-[#F8F6F2] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#120D0A]">
                {lang === 'ar'
                  ? 'صورة خلفية الصفحة الرئيسية (اختياري)'
                  : 'Image d’arrière-plan Hero (optionnel)'}
              </p>
              <p className="text-xs text-[#6B615A]">
                {lang === 'ar'
                  ? 'تُضغط تلقائياً بصيغة WebP (الحد الأقصى 1600px، ≤ 250 ك.ب). بدون صورة مخصصة، تظهر الخلفية الافتراضية للدار.'
                  : 'Compressée automatiquement en WebP (max 1600px, ≤ 250 Ko). Sans image personnalisée, l’arrière-plan signature de la maison s’affiche.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={heroFileInputRef}
                type="file"
                accept="image/*"
                disabled={uploadingHero}
                onChange={handleHeroUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingHero}
                onClick={() => heroFileInputRef.current?.click()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] bg-[#120D0A] px-3.5 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#1E1511] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingHero
                    ? isAr
                      ? 'جارٍ الضغط...'
                      : 'Compression...'
                    : draft.heroImageUrl
                      ? isAr
                        ? 'تغيير'
                        : 'Remplacer'
                      : isAr
                        ? 'رفع صورة'
                        : 'Importer'}
                </span>
              </button>

              {draft.heroImageUrl && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, heroImageUrl: '' }))}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-[10px] border border-[#B42318]/40 bg-white px-3 text-xs font-medium text-[#B42318]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.admin.delete}</span>
                </button>
              )}
            </div>
          </div>

          {draft.heroImageUrl && (
            <div className="h-36 w-full overflow-hidden rounded-[12px] border border-[rgba(18,13,10,0.10)] bg-[#120D0A]">
              <ProductImage
                src={draft.heroImageUrl}
                alt="Aperçu arrière-plan Hero"
                width={800}
                height={300}
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'العنوان الصغير بالفرنسية (اختياري)' : 'Surtitre FR (optionnel)'}
            </label>
            <input
              type="text"
              value={draft.heroEyebrowFr}
              onChange={(e) => setDraft({ ...draft, heroEyebrowFr: e.target.value })}
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'العنوان الصغير بالعربية (اختياري)' : 'Surtitre AR (optionnel)'}
            </label>
            <input
              type="text"
              dir="rtl"
              value={draft.heroEyebrowAr}
              onChange={(e) => setDraft({ ...draft, heroEyebrowAr: e.target.value })}
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'العنوان الرئيسي بالفرنسية (اختياري)' : 'Titre principal FR (optionnel)'}
            </label>
            <input
              type="text"
              value={draft.heroTitleFr}
              onChange={(e) => setDraft({ ...draft, heroTitleFr: e.target.value })}
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'العنوان الرئيسي بالعربية (اختياري)' : 'Titre principal AR (optionnel)'}
            </label>
            <input
              type="text"
              dir="rtl"
              value={draft.heroTitleAr}
              onChange={(e) => setDraft({ ...draft, heroTitleAr: e.target.value })}
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'الوصف الفرعي بالفرنسية (اختياري)' : 'Sous-titre FR (optionnel)'}
            </label>
            <textarea
              rows={2}
              value={draft.heroSubtitleFr}
              onChange={(e) => setDraft({ ...draft, heroSubtitleFr: e.target.value })}
              className="w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] p-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'الوصف الفرعي بالعربية (اختياري)' : 'Sous-titre AR (optionnel)'}
            </label>
            <textarea
              rows={2}
              dir="rtl"
              value={draft.heroSubtitleAr}
              onChange={(e) => setDraft({ ...draft, heroSubtitleAr: e.target.value })}
              className="w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] p-3 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-5 space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#120D0A]">
          {isAr ? 'التوصيل والمدن' : 'Livraison'}
        </h3>
        <div>
          <label className="mb-1 block text-xs font-medium">
            {isAr ? 'مدن التوصيل (مدينة واحدة في كل سطر)' : 'Villes de livraison (une ville par ligne)'}
          </label>
          <textarea
            rows={5}
            value={citiesText}
            onChange={(e) => setCitiesText(e.target.value)}
            className="w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] p-3 text-sm"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'ملاحظة التوصيل في السلة FR (اختياري)' : 'Note panier livraison FR (optionnel)'}
            </label>
            <input
              type="text"
              value={draft.deliveryNoteFr}
              onChange={(e) => setDraft({ ...draft, deliveryNoteFr: e.target.value })}
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'ملاحظة التوصيل في السلة AR (اختياري)' : 'Note panier livraison AR (optionnel)'}
            </label>
            <input
              type="text"
              dir="rtl"
              value={draft.deliveryNoteAr}
              onChange={(e) => setDraft({ ...draft, deliveryNoteAr: e.target.value })}
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'عبارة التوصيل في التذييل FR (اختياري)' : 'Mention livraison pied de page FR (optionnel)'}
            </label>
            <input
              type="text"
              value={draft.deliveryClaimFr}
              onChange={(e) => setDraft({ ...draft, deliveryClaimFr: e.target.value })}
              placeholder="Ex. Livraison partout au Maroc"
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              {lang === 'ar' ? 'عبارة التوصيل في التذييل AR (اختياري)' : 'Mention livraison pied de page AR (optionnel)'}
            </label>
            <input
              type="text"
              dir="rtl"
              value={draft.deliveryClaimAr}
              onChange={(e) => setDraft({ ...draft, deliveryClaimAr: e.target.value })}
              placeholder="مثال: توصيل لجميع مدن المغرب"
              className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-[#120D0A]">
            {lang === 'ar' ? 'نقاط الثقة (اختياري، بحد أقصى 3)' : 'Arguments de confiance (optionnel, max 3)'}
          </h3>
          {draft.trustPoints.length < 3 && (
            <button
              type="button"
              onClick={addTrustPoint}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-[10px] border border-[#120D0A] px-3 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'إضافة' : 'Ajouter'}</span>
            </button>
          )}
        </div>
        {draft.trustPoints.map((tp, idx) => (
          <div key={tp.id} className="grid gap-2 sm:grid-cols-11 sm:items-center">
            <input
              type="text"
              placeholder="FR (optionnel)"
              value={tp.textFr}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  trustPoints: draft.trustPoints.map((item, i) =>
                    i === idx ? { ...item, textFr: e.target.value } : item,
                  ),
                })
              }
              className="h-10 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm sm:col-span-5"
            />
            <input
              type="text"
              dir="rtl"
              placeholder="AR (اختياري)"
              value={tp.textAr ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  trustPoints: draft.trustPoints.map((item, i) =>
                    i === idx ? { ...item, textAr: e.target.value } : item,
                  ),
                })
              }
              className="h-10 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm sm:col-span-5"
            />
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  trustPoints: draft.trustPoints.filter((_, i) => i !== idx),
                })
              }
              aria-label="Supprimer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#B42318] hover:bg-[#B42318]/10 sm:col-span-1"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <div className="rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-[#120D0A]">
            {lang === 'ar' ? 'لافتات الباقات والعروض (اختياري)' : 'Bannières Coffrets / Packs (optionnel)'}
          </h3>
          <button
            type="button"
            onClick={addPackBanner}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-[10px] border border-[#120D0A] px-3 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'إضافة' : 'Ajouter'}</span>
          </button>
        </div>
        {draft.packsBanners.map((b, idx) => (
          <div key={b.id} className="rounded-[12px] border border-[rgba(18,13,10,0.10)] p-3 space-y-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Titre FR (optionnel)"
                value={b.titleFr}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    packsBanners: draft.packsBanners.map((item, i) =>
                      i === idx ? { ...item, titleFr: e.target.value } : item,
                    ),
                  })
                }
                className="h-10 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
              <input
                type="text"
                dir="rtl"
                placeholder="العنوان AR (اختياري)"
                value={b.titleAr ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    packsBanners: draft.packsBanners.map((item, i) =>
                      i === idx ? { ...item, titleAr: e.target.value } : item,
                    ),
                  })
                }
                className="h-10 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
              <input
                type="text"
                placeholder="Sous-titre FR (optionnel)"
                value={b.subtitleFr ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    packsBanners: draft.packsBanners.map((item, i) =>
                      i === idx ? { ...item, subtitleFr: e.target.value } : item,
                    ),
                  })
                }
                className="h-10 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
              <input
                type="text"
                dir="rtl"
                placeholder="الوصف AR (اختياري)"
                value={b.subtitleAr ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    packsBanners: draft.packsBanners.map((item, i) =>
                      i === idx ? { ...item, subtitleAr: e.target.value } : item,
                    ),
                  })
                }
                className="h-10 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={b.active}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      packsBanners: draft.packsBanners.map((item, i) =>
                        i === idx ? { ...item, active: e.target.checked } : item,
                      ),
                    })
                  }
                  className="h-4 w-4 accent-[#8A6A1F]"
                />
                <span>{isAr ? 'مفعّل' : 'Active'}</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    packsBanners: draft.packsBanners.filter((_, i) => i !== idx),
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-[#B42318]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.admin.delete}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || uploadingHero}
          className="min-h-[48px] rounded-[12px] bg-[#C9A44C] px-6 py-2.5 text-sm font-semibold text-[#120D0A] hover:bg-[#B8923A] disabled:opacity-50"
        >
          {saving ? t.admin.saving : t.admin.save}
        </button>
      </div>
    </form>
  );
}
