import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ensureAnonymousAdminAuth } from '../../firebaseAuth';
import { getDictionary } from '../../i18n';
import {
  extractReadableErrorMessage,
  saveProduct,
  seedDefaultCategoriesAndSettings,
} from '../../services/catalogService';
import { uploadProductImageWebP } from '../../services/imageService';
import type { Category, Language, Product, ProductSize } from '../../types/catalog';
import { parseLocalizedNumber, stripMarkdown } from '../../utils/format';
import { ProductImage } from '../ProductImage';

const MAX_PRODUCT_IMAGES = 4;
const SIZE_PRESETS = ['30 ml', '50 ml', '100 ml', '200 ml', 'Coffret'];

interface ProductEditorModalProps {
  open: boolean;
  product: Product | null;
  categories: Category[];
  existingProductIds: Set<string>;
  allOtherImageRefs: Set<string>;
  lang: Language;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

interface SizeDraft {
  id: string;
  label: string;
  price: string;
  oldPrice: string;
  inStock: boolean;
}

function normalizeImageUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^www\./i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function isValidImageUrl(url: string): boolean {
  return (
    (url.startsWith('https://') ||
      url.startsWith('http://') ||
      url.startsWith('/') ||
      url.startsWith('firestore-img://')) &&
    url.length <= 500
  );
}

export function ProductEditorModal({
  open,
  product,
  categories,
  existingProductIds,
  allOtherImageRefs,
  lang,
  onClose,
  onSaved,
  onToast,
}: ProductEditorModalProps) {
  const t = getDictionary(lang);
  const isAr = lang === 'ar';
  const isNew = !product;

  const [nameFr, setNameFr] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [descriptionFr, setDescriptionFr] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [sizes, setSizes] = useState<SizeDraft[]>([]);
  const [featured, setFeatured] = useState(false);
  const [active, setActive] = useState(true);
  const [order, setOrder] = useState('0');

  const [isDirty, setIsDirty] = useState(false);
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [seedingCategories, setSeedingCategories] = useState(false);
  const [saving, setSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [invalidSizeIndices, setInvalidSizeIndices] = useState<Set<number>>(new Set());

  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const sectionBasicRef = useRef<HTMLElement>(null);
  const sectionSizesRef = useRef<HTMLElement>(null);
  const sectionImagesRef = useRef<HTMLElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !savingRef.current) {
        e.preventDefault();
        if (isDirty) {
          setShowUnsavedConfirm(true);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isDirty, onClose]);

  useEffect(() => {
    if (!open) return;
    setValidationErrors([]);
    setSubmitError(null);
    setImageError(null);
    setInvalidSizeIndices(new Set());
    setShowUnsavedConfirm(false);
    setIsDirty(false);
    setImageUrlInput('');
    setSaving(false);
    savingRef.current = false;

    if (product) {
      setNameFr(product.nameFr);
      setNameAr(product.nameAr ?? '');
      setDescriptionFr(product.descriptionFr ?? '');
      setDescriptionAr(product.descriptionAr ?? '');
      setBrand(product.brand ?? '');
      setCategoryId(product.categoryId || (categories[0]?.id ?? ''));
      setNotesInput((product.notes ?? []).join(', '));
      setImages((product.images ?? []).slice(0, MAX_PRODUCT_IMAGES));
      setSizes(
        product.sizes.length > 0
          ? product.sizes.map((s) => ({
              id: s.id,
              label: s.label,
              price: String(s.price),
              oldPrice: s.oldPrice !== undefined ? String(s.oldPrice) : '',
              inStock: s.inStock,
            }))
          : [{ id: 'size-1', label: '50 ml', price: '', oldPrice: '', inStock: true }],
      );
      setFeatured(product.featured);
      setActive(product.active);
      setOrder(String(product.order ?? 0));
    } else {
      setNameFr('');
      setNameAr('');
      setDescriptionFr('');
      setDescriptionAr('');
      setBrand('');
      setCategoryId(categories[0]?.id ?? '');
      setNotesInput('');
      setImages([]);
      setSizes([{ id: 'size-1', label: '50 ml', price: '', oldPrice: '', inStock: true }]);
      setFeatured(false);
      setActive(true);
      setOrder('0');
    }
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product]);

  useEffect(() => {
    if (
      open &&
      categories.length > 0 &&
      (!categoryId || !categories.some((c) => c.id === categoryId))
    ) {
      setCategoryId(categories[0].id);
    }
  }, [open, categoryId, categories]);

  if (!open) return null;

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
    if (submitError) setSubmitError(null);
  };

  const requestClose = () => {
    if (saving || savingRef.current) return;
    if (isDirty) {
      setShowUnsavedConfirm(true);
    } else {
      onClose();
    }
  };

  const handleInitDefaultCategories = async () => {
    setSeedingCategories(true);
    setSubmitError(null);
    try {
      await ensureAnonymousAdminAuth();
      await seedDefaultCategoriesAndSettings();
      await onSaved();
      onToast(
        isAr ? 'تمت تهيئة التصنيفات الأساسية بنجاح' : 'Catégories de base initialisées avec succès',
      );
    } catch (err) {
      const msg = extractReadableErrorMessage(
        err,
        isAr ? 'تعذر تهيئة التصنيفات.' : 'Erreur lors de l’initialisation des catégories.',
      );
      setSubmitError(msg);
      onToast(msg, 'error');
    } finally {
      setSeedingCategories(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setImageError(null);
    setSubmitError(null);

    if (images.length >= MAX_PRODUCT_IMAGES) {
      const msg = isAr
        ? `الحد الأقصى هو ${MAX_PRODUCT_IMAGES} صور لكل منتج.`
        : `Maximum ${MAX_PRODUCT_IMAGES} images par produit.`;
      setImageError(msg);
      onToast(msg, 'error');
      e.target.value = '';
      return;
    }

    setUploadingImages(true);
    try {
      await ensureAnonymousAdminAuth();
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        if (images.length + uploaded.length >= MAX_PRODUCT_IMAGES) break;
        const ref = await uploadProductImageWebP(file);
        uploaded.push(ref);
      }
      if (uploaded.length > 0) {
        setImages((prev) => [...prev, ...uploaded].slice(0, MAX_PRODUCT_IMAGES));
        setValidationErrors((prev) =>
          prev.filter((err) => !err.includes('صورة') && !err.toLowerCase().includes('image')),
        );
        markDirty();
      }
    } catch (err) {
      const msg = extractReadableErrorMessage(
        err,
        isAr
          ? 'تعذر ضغط الصورة أو حفظها. جرب صورة أصغر أو صيغة JPG/PNG.'
          : 'Erreur lors du traitement de l’image.',
      );
      setImageError(msg);
      onToast(msg, 'error');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    setImageError(null);
    setSubmitError(null);
    if (images.length >= MAX_PRODUCT_IMAGES) {
      const msg = isAr
        ? `الحد الأقصى هو ${MAX_PRODUCT_IMAGES} صور لكل منتج.`
        : `Maximum ${MAX_PRODUCT_IMAGES} images par produit.`;
      setImageError(msg);
      onToast(msg, 'error');
      return;
    }
    const url = normalizeImageUrlInput(imageUrlInput);
    if (!url) return;
    if (url.length > 500) {
      const msg = isAr
        ? 'رابط الصورة طويل جداً (الحد الأقصى 500 حرف). يمكنك رفع الصورة مباشرة من جهازك.'
        : 'L’URL de l’image est trop longue (max 500 caractères). Importez plutôt le fichier.';
      setImageError(msg);
      onToast(msg, 'error');
      return;
    }
    if (!isValidImageUrl(url)) {
      const msg = isAr
        ? 'رابط الصورة غير صالح (يجب أن يبدأ بـ https:// أو http:// أو /).'
        : 'URL d’image invalide (https://, http:// ou chemin relatif requis).';
      setImageError(msg);
      onToast(msg, 'error');
      return;
    }
    if (!images.includes(url)) {
      setImages((prev) => [...prev, url].slice(0, MAX_PRODUCT_IMAGES));
      setValidationErrors((prev) =>
        prev.filter((err) => !err.includes('صورة') && !err.toLowerCase().includes('image')),
      );
      markDirty();
    }
    setImageUrlInput('');
  };

  const handleUrlInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddImageUrl();
    }
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    markDirty();
  };

  const validate = (
    effectiveImages: string[],
    normalizedPendingUrl: string,
  ): {
    errors: string[];
    badSizes: Set<number>;
    firstInvalidSection: 'basic' | 'sizes' | 'images' | null;
  } => {
    const errs: string[] = [];
    const badSizes = new Set<number>();
    let firstInvalidSection: 'basic' | 'sizes' | 'images' | null = null;

    if (!categoryId.trim()) {
      errs.push(isAr ? 'يرجى اختيار التصنيف.' : 'Veuillez sélectionner une catégorie.');
      firstInvalidSection = 'basic';
    }

    if (sizes.length === 0) {
      errs.push(isAr ? 'حجم واحد على الأقل مطلوب.' : 'Au moins une contenance est requise.');
      if (!firstInvalidSection) firstInvalidSection = 'sizes';
    }

    sizes.forEach((s, i) => {
      let rowInvalid = false;
      const numPrice = parseLocalizedNumber(s.price);
      if (!s.label.trim()) {
        rowInvalid = true;
        errs.push(
          isAr
            ? `يرجى كتابة اسم الحجم (مثل 50 ml) للصف رقم ${i + 1}.`
            : `Le format est requis pour la ligne #${i + 1}.`,
        );
      }
      if (!Number.isFinite(numPrice) || numPrice <= 0 || numPrice > 1000000) {
        rowInvalid = true;
        errs.push(
          isAr
            ? `يرجى إدخال سعر صحيح أكبر من 0 للحجم رقم ${i + 1}.`
            : `Veuillez saisir un prix valide supérieur à 0 pour la ligne #${i + 1}.`,
        );
      }
      if (s.oldPrice.trim() !== '') {
        const numOld = parseLocalizedNumber(s.oldPrice);
        if (!Number.isFinite(numOld) || numOld <= numPrice || numOld > 10000000) {
          rowInvalid = true;
          errs.push(
            isAr
              ? `السعر السابق يجب أن يكون أكبر من السعر الحالي للحجم رقم ${i + 1}.`
              : `L’ancien prix doit être supérieur au prix actuel pour la ligne #${i + 1}.`,
          );
        }
      }
      if (rowInvalid) {
        badSizes.add(i);
        if (!firstInvalidSection) firstInvalidSection = 'sizes';
      }
    });

    if (normalizedPendingUrl && !isValidImageUrl(normalizedPendingUrl)) {
      errs.push(
        normalizedPendingUrl.length > 500
          ? isAr
            ? 'رابط الصورة طويل جداً (الحد الأقصى 500 حرف).'
            : 'L’URL de l’image est trop longue (max 500 caractères).'
          : isAr
            ? 'رابط الصورة غير صالح (يجب أن يبدأ بـ https:// أو /).'
            : 'URL d’image invalide (https:// ou chemin relatif requis).',
      );
      if (!firstInvalidSection) firstInvalidSection = 'images';
    }

    if (effectiveImages.length === 0) {
      errs.push(
        isAr
          ? 'يرجى إضافة صورة واحدة على الأقل للمنتج.'
          : 'Veuillez ajouter au moins une image pour le produit.',
      );
      if (!firstInvalidSection) firstInvalidSection = 'images';
    }

    if (effectiveImages.length > MAX_PRODUCT_IMAGES) {
      errs.push(
        isAr
          ? `الحد الأقصى هو ${MAX_PRODUCT_IMAGES} صور لكل منتج.`
          : `Maximum ${MAX_PRODUCT_IMAGES} images autorisées par produit.`,
      );
      if (!firstInvalidSection) firstInvalidSection = 'images';
    }

    return { errors: errs, badSizes, firstInvalidSection };
  };

  const scrollInsideBodyTo = (target: HTMLElement | null) => {
    const container = scrollBodyRef.current;
    if (!container || !target) return;
    const top = Math.max(0, target.offsetTop - 16);
    container.scrollTo({ top, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || savingRef.current) return;

    if (uploadingImages) {
      const waitMsg = isAr
        ? 'يرجى الانتظار حتى يكتمل رفع الصور.'
        : 'Veuillez patienter pendant le chargement des images.';
      setSubmitError(waitMsg);
      onToast(waitMsg, 'error');
      scrollInsideBodyTo(sectionImagesRef.current);
      return;
    }

    setSubmitError(null);
    setImageError(null);

    const pendingUrl = normalizeImageUrlInput(imageUrlInput);
    const effectiveImages =
      pendingUrl &&
      isValidImageUrl(pendingUrl) &&
      !images.includes(pendingUrl) &&
      images.length < MAX_PRODUCT_IMAGES
        ? [...images, pendingUrl]
        : images;

    const { errors, badSizes, firstInvalidSection } = validate(effectiveImages, pendingUrl);
    setValidationErrors(errors);
    setInvalidSizeIndices(badSizes);

    if (errors.length > 0) {
      onToast(errors[0], 'error');
      if (firstInvalidSection === 'basic') {
        scrollInsideBodyTo(sectionBasicRef.current);
      } else if (firstInvalidSection === 'sizes') {
        scrollInsideBodyTo(sectionSizesRef.current);
      } else if (firstInvalidSection === 'images') {
        scrollInsideBodyTo(sectionImagesRef.current);
      }
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      await ensureAnonymousAdminAuth();

      const parsedSizes: ProductSize[] = sizes.slice(0, 8).map((s, idx) => {
        const price = Math.round(parseLocalizedNumber(s.price) * 100) / 100;
        const hasOld = s.oldPrice.trim() !== '';
        const oldPrice = hasOld
          ? Math.round(parseLocalizedNumber(s.oldPrice) * 100) / 100
          : undefined;
        return {
          id: s.id || `size-${idx + 1}`,
          label: s.label.trim(),
          price,
          ...(oldPrice !== undefined ? { oldPrice } : {}),
          inStock: s.inStock,
        };
      });

      const notes = notesInput
        .split(/[,،]+/)
        .map((n) => n.trim())
        .filter(Boolean)
        .slice(0, 15);

      const parsedOrder = parseLocalizedNumber(order);
      const productPayload = {
        id: product?.id,
        nameFr: nameFr.trim(),
        nameAr: nameAr.trim(),
        descriptionFr: stripMarkdown(descriptionFr),
        descriptionAr: stripMarkdown(descriptionAr),
        brand: brand.trim(),
        categoryId,
        notes,
        images: effectiveImages.slice(0, MAX_PRODUCT_IMAGES),
        sizes: parsedSizes,
        featured,
        active,
        order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      };

      try {
        await saveProduct(
          productPayload,
          isNew,
          product?.images ?? [],
          existingProductIds,
          allOtherImageRefs,
        );
      } catch (firstErr) {
        const errText = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (errText.toLowerCase().includes('permission') || errText.includes('Missing or insufficient')) {
          await ensureAnonymousAdminAuth(true);
          await saveProduct(
            productPayload,
            isNew,
            product?.images ?? [],
            existingProductIds,
            allOtherImageRefs,
          );
        } else {
          throw firstErr;
        }
      }

      setImageUrlInput('');
      setIsDirty(false);
      onToast(
        isNew
          ? isAr
            ? 'تمت إضافة المنتج وحفظه بنجاح'
            : 'Nouveau produit ajouté et enregistré'
          : isAr
            ? 'تم حفظ تعديلات المنتج بنجاح'
            : 'Produit mis à jour avec succès',
      );
      onClose();
      void onSaved().catch(() => {});
    } catch (err) {
      const msg = extractReadableErrorMessage(
        err,
        isAr ? 'تعذر حفظ المنتج في قاعدة البيانات.' : 'Erreur lors de l’enregistrement.',
      );
      setSubmitError(msg);
      onToast(msg, 'error');
      scrollInsideBodyTo(errorBannerRef.current ?? sectionBasicRef.current);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const hasCategoryError = validationErrors.some(
    (err) => err.includes('التصنيف') || err.toLowerCase().includes('catégorie'),
  );
  const hasImageError =
    Boolean(imageError) ||
    validationErrors.some((err) => err.includes('صورة') || err.toLowerCase().includes('image'));

  const bannerErrors = submitError ? [submitError, ...validationErrors] : validationErrors;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-editor-title"
      className="fixed inset-0 z-50 flex flex-col bg-[#F8F6F2] text-[#120D0A]"
    >
      {/* Top fixed header */}
      <div className="shrink-0 border-b border-[rgba(18,13,10,0.10)] bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="product-editor-title"
              className="font-display text-xl sm:text-2xl font-semibold text-[#120D0A] truncate"
            >
              {isNew ? t.admin.newProduct : t.admin.editProduct}
            </h2>
            <p className="mt-0.5 text-xs text-[#6B615A]">
              {isAr
                ? 'املأ المعلومات المتوفرة ثم اضغط «حفظ» في أسفل الصفحة لإضافة المنتج فوراً.'
                : 'Renseignez les informations puis cliquez sur « Enregistrer » en bas de la page.'}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={saving}
            aria-label={t.product.close}
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[#120D0A] hover:bg-[#F8F6F2] disabled:opacity-40"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {showUnsavedConfirm ? (
        <div className="flex-1 overflow-y-auto px-4 py-10 sm:px-6">
          <div className="mx-auto max-w-md rounded-[20px] border border-[rgba(18,13,10,0.12)] bg-white p-6 space-y-4 shadow-sm">
            <h3 className="font-display text-xl font-semibold text-[#120D0A]">
              {t.admin.unsavedTitle}
            </h3>
            <p className="text-sm text-[#6B615A]">{t.admin.unsavedBody}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowUnsavedConfirm(false)}
                className="min-h-[44px] flex-1 rounded-[12px] border border-[rgba(18,13,10,0.16)] px-4 py-2 text-sm font-medium text-[#120D0A]"
              >
                {t.admin.keepEditing}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-[12px] bg-[#B42318] px-4 py-2 text-sm font-medium text-white"
              >
                {t.admin.discardChanges}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Scrollable middle form body */}
          <div
            ref={scrollBodyRef}
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6"
          >
            <div className="mx-auto w-full max-w-3xl space-y-5 pb-4">
              {bannerErrors.length > 0 && (
                <div
                  ref={errorBannerRef}
                  role="alert"
                  className="rounded-[14px] border border-[#B42318]/40 bg-white p-3.5 text-xs sm:text-sm text-[#B42318] shadow-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <ul className="space-y-1 font-medium">
                      {bannerErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {categories.length === 0 && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#C9A44C]/60 bg-white p-3.5 text-sm text-[#120D0A]"
                >
                  <span className="text-xs sm:text-sm">
                    {isAr
                      ? 'لا توجد تصنيفات بعد. أنشئ التصنيفات الأساسية بنقرة واحدة لإكمال الحفظ:'
                      : 'Aucune catégorie existante. Initialisez les catégories de base en un clic :'}
                  </span>
                  <button
                    type="button"
                    disabled={seedingCategories}
                    onClick={() => void handleInitDefaultCategories()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-[#120D0A] px-3.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#1E1511] disabled:opacity-50"
                  >
                    {seedingCategories && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {isAr ? 'تهيئة التصنيفات الأساسية' : 'Initialiser les catégories'}
                    </span>
                  </button>
                </div>
              )}

              {/* Section 1: Basic Information */}
              <section
                ref={sectionBasicRef}
                className="rounded-[18px] border border-[rgba(18,13,10,0.10)] bg-white p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgba(18,13,10,0.08)] pb-2.5">
                  <h3 className="text-sm font-semibold text-[#120D0A]">
                    {isAr ? '1. معلومات المنتج الأساسية' : '1. Informations principales'}
                  </h3>
                  <span className="text-[11px] text-[#6B615A]">
                    {isAr
                      ? 'الاسم والوصف اختياريان بأي لغة (عربية أو فرنسية)'
                      : 'Titres & descriptions optionnels (FR et/ou AR)'}
                  </span>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'اسم المنتج بالعربية (اختياري)' : 'Titre AR (optionnel)'}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={nameAr}
                      placeholder="مثال: عود ملكي"
                      onChange={(e) => {
                        setNameAr(e.target.value);
                        markDirty();
                      }}
                      className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] px-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'اسم المنتج بالفرنسية (اختياري)' : 'Titre FR (optionnel)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={nameFr}
                      placeholder="Ex : Oud Royal"
                      onChange={(e) => {
                        setNameFr(e.target.value);
                        markDirty();
                      }}
                      className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] px-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'التصنيف *' : 'Catégorie *'}
                    </label>
                    <select
                      value={categoryId}
                      onChange={(e) => {
                        setCategoryId(e.target.value);
                        setValidationErrors((prev) =>
                          prev.filter(
                            (err) => !err.includes('التصنيف') && !err.toLowerCase().includes('catégorie'),
                          ),
                        );
                        markDirty();
                      }}
                      className={`h-11 w-full rounded-[12px] border bg-[#FAF8F4] px-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none ${
                        hasCategoryError ? 'border-[#B42318]' : 'border-[rgba(18,13,10,0.16)]'
                      }`}
                    >
                      {categories.length === 0 ? (
                        <option value="">{isAr ? 'لا توجد تصنيفات' : 'Aucune catégorie'}</option>
                      ) : (
                        categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameFr && c.nameAr
                              ? `${c.nameFr} / ${c.nameAr}`
                              : c.nameFr || c.nameAr || c.id}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'العلامة / الدار (اختياري)' : 'Marque / Maison (optionnel)'}
                    </label>
                    <input
                      type="text"
                      value={brand}
                      placeholder={isAr ? 'مثال: دار العطور' : 'Ex : Maison Atelier'}
                      onChange={(e) => {
                        setBrand(e.target.value);
                        markDirty();
                      }}
                      className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] px-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'الوصف بالعربية (اختياري)' : 'Description AR (optionnel)'}
                    </label>
                    <textarea
                      rows={3}
                      dir="rtl"
                      value={descriptionAr}
                      placeholder="وصف مختصر للعطر وثباته ومكوناته..."
                      onChange={(e) => {
                        setDescriptionAr(e.target.value);
                        markDirty();
                      }}
                      className="w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] p-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'الوصف بالفرنسية (اختياري)' : 'Description FR (optionnel)'}
                    </label>
                    <textarea
                      rows={3}
                      dir="ltr"
                      value={descriptionFr}
                      placeholder="Notes de tête, tenue, caractère de la fragrance..."
                      onChange={(e) => {
                        setDescriptionFr(e.target.value);
                        markDirty();
                      }}
                      className="w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] p-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                    {isAr
                      ? 'النوتات العطرية (اختياري — مفصولة بفاصلة)'
                      : 'Notes olfactives (optionnel — séparées par des virgules)'}
                  </label>
                  <input
                    type="text"
                    value={notesInput}
                    onChange={(e) => {
                      setNotesInput(e.target.value);
                      markDirty();
                    }}
                    placeholder={
                      isAr
                        ? 'عود، عنبر، مسك، ورد، زعفران، بخور'
                        : 'Oud, Ambre, Musc, Rose, Safran, Encens'
                    }
                    className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] px-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                  />
                </div>
              </section>

              {/* Section 2: Sizes & Pricing */}
              <section
                ref={sectionSizesRef}
                className={`rounded-[18px] border p-4 sm:p-5 space-y-3 ${
                  invalidSizeIndices.size > 0
                    ? 'border-[#B42318]/50 bg-[#B42318]/[0.03]'
                    : 'border-[rgba(18,13,10,0.10)] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#120D0A]">
                      {isAr ? '2. الأحجام والأسعار *' : '2. Contenances & Prix *'}
                    </h3>
                    <p className="text-[11px] text-[#6B615A]">
                      {isAr
                        ? 'أدخل الحجم والسعر بالدرهم (السعر السابق اختياري لإظهار التخفيض).'
                        : 'Indiquez la contenance et le prix en MAD (ancien prix optionnel pour afficher une promo).'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sizes.length >= 8}
                    onClick={() => {
                      if (sizes.length >= 8) return;
                      setSizes((prev) => [
                        ...prev,
                        {
                          id: `size-${Date.now().toString(36)}`,
                          label: '',
                          price: '',
                          oldPrice: '',
                          inStock: true,
                        },
                      ]);
                      markDirty();
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[#120D0A] bg-white px-3 text-xs font-medium text-[#120D0A] hover:bg-[#120D0A] hover:text-white transition-colors disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isAr ? 'إضافة حجم' : 'Ajouter un format'}</span>
                  </button>
                </div>

                <datalist id="product-size-presets">
                  {SIZE_PRESETS.map((preset) => (
                    <option key={preset} value={preset} />
                  ))}
                </datalist>

                <div className="space-y-2.5">
                  {sizes.map((size, idx) => {
                    const rowHasError = invalidSizeIndices.has(idx);
                    return (
                      <div
                        key={size.id}
                        className={`grid grid-cols-1 gap-2.5 rounded-[12px] border bg-[#FAF8F4] p-3 sm:grid-cols-12 sm:items-center ${
                          rowHasError ? 'border-[#B42318]' : 'border-[rgba(18,13,10,0.10)]'
                        }`}
                      >
                        <div className="sm:col-span-3">
                          <label className="mb-0.5 block text-[11px] font-medium text-[#6B615A]">
                            {isAr ? 'الحجم *' : 'Format *'}
                          </label>
                          <input
                            type="text"
                            list="product-size-presets"
                            value={size.label}
                            placeholder="50 ml"
                            onChange={(e) => {
                              const val = e.target.value;
                              setSizes((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, label: val } : item)),
                              );
                              setInvalidSizeIndices((prev) => {
                                const next = new Set(prev);
                                next.delete(idx);
                                return next;
                              });
                              markDirty();
                            }}
                            className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-white px-2.5 text-sm focus:border-[#C9A44C] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-0.5 block text-[11px] font-medium text-[#6B615A]">
                            {isAr ? 'السعر (د.م.) *' : 'Prix (MAD) *'}
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            placeholder="250"
                            value={size.price}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSizes((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, price: val } : item)),
                              );
                              setInvalidSizeIndices((prev) => {
                                const next = new Set(prev);
                                next.delete(idx);
                                return next;
                              });
                              markDirty();
                            }}
                            className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-white px-2.5 text-sm focus:border-[#C9A44C] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-0.5 block text-[11px] font-medium text-[#6B615A]">
                            {isAr ? 'السعر السابق (اختياري)' : 'Ancien prix (opt.)'}
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            placeholder="320"
                            value={size.oldPrice}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSizes((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, oldPrice: val } : item,
                                ),
                              );
                              setInvalidSizeIndices((prev) => {
                                const next = new Set(prev);
                                next.delete(idx);
                                return next;
                              });
                              markDirty();
                            }}
                            className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-white px-2.5 text-sm focus:border-[#C9A44C] focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 sm:col-span-3 sm:pt-4">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#120D0A]">
                            <input
                              type="checkbox"
                              checked={size.inStock}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSizes((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, inStock: checked } : item,
                                  ),
                                );
                                markDirty();
                              }}
                              className="h-4 w-4 accent-[#8A6A1F]"
                            />
                            <span>{isAr ? 'متوفر' : 'En stock'}</span>
                          </label>
                          {sizes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSizes((prev) => prev.filter((_, i) => i !== idx));
                                setInvalidSizeIndices(new Set());
                                markDirty();
                              }}
                              aria-label={isAr ? 'حذف هذا الحجم' : 'Supprimer ce format'}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[#B42318] hover:bg-[#B42318]/10"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Section 3: Images Manager */}
              <section
                ref={sectionImagesRef}
                className={`rounded-[18px] border p-4 sm:p-5 space-y-3 ${
                  hasImageError
                    ? 'border-[#B42318]/50 bg-[#B42318]/[0.03]'
                    : 'border-[rgba(18,13,10,0.10)] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#120D0A]">
                      {isAr
                        ? `3. صور المنتج * (${images.length}/${MAX_PRODUCT_IMAGES})`
                        : `3. Photos du produit * (${images.length}/${MAX_PRODUCT_IMAGES})`}
                    </h3>
                    <p className="text-[11px] text-[#6B615A]">
                      {isAr
                        ? 'ارفع صورة من جهازك (يتم ضغطها تلقائياً) أو الصق رابط صورة مباشر.'
                        : 'Importez depuis votre appareil (compression auto WebP) ou collez un lien direct.'}
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingImages || images.length >= MAX_PRODUCT_IMAGES}
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImages || images.length >= MAX_PRODUCT_IMAGES}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] bg-[#120D0A] px-4 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#1E1511] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {uploadingImages ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-[#C9A44C]" aria-hidden="true" />
                    )}
                    <span>
                      {uploadingImages
                        ? isAr
                          ? 'جارٍ معالجة الصورة...'
                          : 'Compression en cours...'
                        : isAr
                          ? 'رفع صور من الجهاز'
                          : 'Importer des images'}
                    </span>
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={imageUrlInput}
                    onChange={(e) => {
                      setImageUrlInput(e.target.value);
                      if (imageError) setImageError(null);
                    }}
                    onKeyDown={handleUrlInputKeyDown}
                    placeholder="https://example.com/parfum.jpg"
                    className="h-10 flex-1 rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] px-3 text-xs focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={images.length >= MAX_PRODUCT_IMAGES || !imageUrlInput.trim()}
                    onClick={handleAddImageUrl}
                    className="min-h-[40px] rounded-[10px] border border-[#120D0A] bg-white px-3.5 text-xs font-medium text-[#120D0A] hover:bg-[#120D0A] hover:text-white transition-colors disabled:opacity-40"
                  >
                    {isAr ? 'إضافة الرابط' : 'Ajouter URL'}
                  </button>
                </div>

                {imageError && (
                  <p role="alert" className="text-xs font-medium text-[#B42318]">
                    {imageError}
                  </p>
                )}

                {images.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 rounded-[12px] border border-dashed border-[rgba(18,13,10,0.18)] bg-[#FAF8F4] py-5 text-xs text-[#6B615A]">
                    <ImagePlus className="h-4 w-4 text-[#8A6A1F]" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'لم تُضف أي صورة بعد — أضف صورة واحدة على الأقل.'
                        : 'Aucune image ajoutée — ajoutez au moins 1 image.'}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {images.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        className="relative rounded-[12px] border border-[rgba(18,13,10,0.12)] bg-[#FAF8F4] p-1.5"
                      >
                        {idx === 0 && (
                          <span className="absolute start-2.5 top-2.5 z-[1] rounded-md bg-[#120D0A]/85 px-1.5 py-0.5 text-[10px] font-medium text-[#F8F6F2]">
                            {isAr ? 'الرئيسية' : 'Principale'}
                          </span>
                        )}
                        <div className="aspect-square w-full overflow-hidden rounded-[8px] bg-white">
                          <ProductImage
                            src={img}
                            alt={isAr ? `معاينة ${idx + 1}` : `Aperçu ${idx + 1}`}
                            width={140}
                            height={140}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            aria-label={isAr ? 'تقديم الصورة' : 'Déplacer avant'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-white disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setImages((prev) => prev.filter((_, i) => i !== idx));
                              markDirty();
                            }}
                            aria-label={isAr ? 'حذف الصورة' : 'Retirer l’image'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-[#B42318] hover:bg-[#B42318]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            aria-label={isAr ? 'تأخير الصورة' : 'Déplacer après'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-white disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 4: Display & Publish Options */}
              <section className="rounded-[18px] border border-[rgba(18,13,10,0.10)] bg-white p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#120D0A]">
                  {isAr ? '4. خيارات العرض والنشر' : '4. Options d’affichage'}
                </h3>
                <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                      {isAr ? 'ترتيب الظهور' : 'Ordre d’affichage'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={order}
                      onChange={(e) => {
                        setOrder(e.target.value);
                        markDirty();
                      }}
                      className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-[#FAF8F4] px-3 text-sm focus:border-[#C9A44C] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-[10px] border border-[rgba(18,13,10,0.12)] bg-[#FAF8F4] px-3 text-xs sm:text-sm text-[#120D0A]">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => {
                        setFeatured(e.target.checked);
                        markDirty();
                      }}
                      className="h-4 w-4 accent-[#C9A44C]"
                    />
                    <span>{isAr ? 'منتج مميز' : 'Produit vedette'}</span>
                  </label>
                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-[10px] border border-[rgba(18,13,10,0.12)] bg-[#FAF8F4] px-3 text-xs sm:text-sm text-[#120D0A]">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => {
                        setActive(e.target.checked);
                        markDirty();
                      }}
                      className="h-4 w-4 accent-[#8A6A1F]"
                    />
                    <span>{isAr ? 'ظاهر في المتجر' : 'Visible en boutique'}</span>
                  </label>
                </div>
              </section>
            </div>
          </div>

          {/* Fixed bottom action bar — permanently anchored at bottom of the screen */}
          <div className="shrink-0 border-t border-[rgba(18,13,10,0.12)] bg-white px-4 py-3 sm:px-6 shadow-[0_-6px_24px_rgba(18,13,10,0.06)]">
            <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
              <div className="hidden sm:block text-xs text-[#6B615A]">
                {uploadingImages
                  ? isAr
                    ? 'جارٍ معالجة الصورة...'
                    : 'Traitement de l’image en cours...'
                  : bannerErrors.length > 0
                    ? isAr
                      ? 'تحقق من الحقول المطلوبة أعلاه'
                      : 'Vérifiez les champs signalés ci-dessus'
                    : isAr
                      ? 'سيُحفظ المنتج ويظهر فوراً في المتجر'
                      : 'Le produit sera publié immédiatement en boutique'}
              </div>
              <div className="flex w-full sm:w-auto items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={requestClose}
                  className="min-h-[46px] flex-1 sm:flex-none rounded-[12px] border border-[rgba(18,13,10,0.18)] bg-white px-5 py-2 text-sm font-medium text-[#120D0A] hover:bg-[#F8F6F2] disabled:opacity-40"
                >
                  {t.admin.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[46px] flex-1 sm:flex-none min-w-[130px] items-center justify-center gap-2 rounded-[12px] bg-[#C9A44C] px-7 py-2 text-sm font-semibold text-[#120D0A] hover:bg-[#B8923A] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{saving ? t.admin.saving : t.admin.save}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
