import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2, Upload, X } from 'lucide-react';
import { ensureAnonymousAdminAuth } from '../../firebaseAuth';
import { getDictionary } from '../../i18n';
import { extractReadableErrorMessage, saveProduct } from '../../services/catalogService';
import { uploadProductImageWebP } from '../../services/imageService';
import type { Category, Language, Product, ProductSize } from '../../types/catalog';
import { stripMarkdown } from '../../utils/format';
import { ModalFrame } from '../ModalFrame';
import { ProductImage } from '../ProductImage';

const MAX_PRODUCT_IMAGES = 4;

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
  const [saving, setSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setValidationErrors([]);
    setShowUnsavedConfirm(false);
    setIsDirty(false);
    setImageUrlInput('');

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

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  const requestClose = () => {
    if (isDirty && !saving) {
      setShowUnsavedConfirm(true);
    } else {
      onClose();
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (images.length >= MAX_PRODUCT_IMAGES) {
      onToast(`Maximum ${MAX_PRODUCT_IMAGES} images par produit.`, 'error');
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
        markDirty();
      }
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          lang === 'ar' ? 'تعذر ضغط الصورة أو حفظها.' : 'Erreur lors de la compression de l’image.',
        ),
        'error',
      );
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const isValidImageUrl = (url: string): boolean =>
    (url.startsWith('https://') || url.startsWith('/') || url.startsWith('firestore-img://')) &&
    url.length <= 500;

  const handleAddImageUrl = () => {
    if (images.length >= MAX_PRODUCT_IMAGES) {
      onToast(`Maximum ${MAX_PRODUCT_IMAGES} images par produit.`, 'error');
      return;
    }
    const url = imageUrlInput.trim();
    if (!url) return;
    if (url.length > 500) {
      onToast(
        lang === 'ar'
          ? 'رابط الصورة طويل جداً (الحد الأقصى 500 حرف).'
          : 'L’URL de l’image est trop longue (max 500 caractères).',
        'error',
      );
      return;
    }
    if (!isValidImageUrl(url)) {
      onToast(
        lang === 'ar'
          ? 'رابط الصورة غير صالح (يجب أن يبدأ بـ https:// أو /).'
          : 'URL d’image invalide (https:// ou chemin relatif requis).',
        'error',
      );
      return;
    }
    if (!images.includes(url)) {
      setImages((prev) => [...prev, url].slice(0, MAX_PRODUCT_IMAGES));
      markDirty();
    }
    setImageUrlInput('');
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

  const validate = (effectiveImages: string[]): string[] => {
    const errs: string[] = [];
    if (!categoryId.trim()) {
      errs.push(lang === 'ar' ? 'يرجى اختيار التصنيف.' : 'Veuillez sélectionner une catégorie.');
    }
    const pendingUrl = imageUrlInput.trim();
    if (pendingUrl && !isValidImageUrl(pendingUrl)) {
      errs.push(
        pendingUrl.length > 500
          ? lang === 'ar'
            ? 'رابط الصورة طويل جداً (الحد الأقصى 500 حرف).'
            : 'L’URL de l’image est trop longue (max 500 caractères).'
          : lang === 'ar'
            ? 'رابط الصورة غير صالح (يجب أن يبدأ بـ https:// أو /).'
            : 'URL d’image invalide (https:// ou chemin relatif requis).',
      );
    }
    if (effectiveImages.length === 0) {
      errs.push(lang === 'ar' ? 'صورة واحدة على الأقل مطلوبة.' : 'Au moins une image est requise.');
    }
    if (effectiveImages.length > MAX_PRODUCT_IMAGES) {
      errs.push(`Maximum ${MAX_PRODUCT_IMAGES} images autorisées par produit.`);
    }
    if (sizes.length === 0) {
      errs.push(lang === 'ar' ? 'حجم واحد على الأقل مطلوب.' : 'Au moins une contenance est requise.');
    }
    sizes.forEach((s, i) => {
      const numPrice = Number(s.price);
      if (!s.label.trim()) {
        errs.push(
          lang === 'ar'
            ? `التسمية مطلوبة للحجم رقم ${i + 1}.`
            : `Le libellé est requis pour la contenance #${i + 1}.`,
        );
      }
      if (!Number.isFinite(numPrice) || numPrice <= 0 || numPrice > 1000000) {
        errs.push(
          lang === 'ar'
            ? `السعر يجب أن يكون بين 1 و 1,000,000 للحجم #${i + 1}.`
            : `Le prix doit être compris entre 0 et 1 000 000 pour la contenance #${i + 1}.`,
        );
      }
      if (s.oldPrice.trim() !== '') {
        const numOld = Number(s.oldPrice);
        if (!Number.isFinite(numOld) || numOld <= numPrice || numOld > 10000000) {
          errs.push(
            lang === 'ar'
              ? `السعر السابق يجب أن يكون أكبر تماماً من السعر الحالي (وأقل من 10,000,000) للحجم #${i + 1}.`
              : `L’ancien prix doit être strictement supérieur au prix actuel (max 10 000 000) pour la contenance #${i + 1}.`,
          );
        }
      }
    });
    return errs;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const pendingUrl = imageUrlInput.trim();
    const effectiveImages =
      pendingUrl &&
      isValidImageUrl(pendingUrl) &&
      !images.includes(pendingUrl) &&
      images.length < MAX_PRODUCT_IMAGES
        ? [...images, pendingUrl]
        : images;

    const errs = validate(effectiveImages);
    setValidationErrors(errs);
    if (errs.length > 0) return;

    setSaving(true);
    try {
      await ensureAnonymousAdminAuth();

      const parsedSizes: ProductSize[] = sizes.slice(0, 8).map((s, idx) => {
        const price = Math.round(Number(s.price) * 100) / 100;
        const hasOld = s.oldPrice.trim() !== '';
        const oldPrice = hasOld ? Math.round(Number(s.oldPrice) * 100) / 100 : undefined;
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
        .map((n) => n.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 15);

      await saveProduct(
        {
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
          order: Number(order) || 0,
        },
        isNew,
        product?.images ?? [],
        existingProductIds,
        allOtherImageRefs,
      );

      setImageUrlInput('');
      setIsDirty(false);
      onToast(lang === 'ar' ? 'تم حفظ المنتج بنجاح' : 'Produit enregistré avec succès');
      await onSaved();
      onClose();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          lang === 'ar' ? 'تعذر حفظ المنتج في قاعدة البيانات.' : 'Erreur lors de l’enregistrement.',
        ),
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      open={open}
      onClose={requestClose}
      labelledBy="product-editor-title"
      variant="sheet"
      maxWidthClass="max-w-2xl"
    >
      <div className="flex items-center justify-between border-b border-[rgba(18,13,10,0.10)] px-5 py-4">
        <h2 id="product-editor-title" className="font-display text-2xl font-semibold text-[#120D0A]">
          {isNew ? t.admin.newProduct : t.admin.editProduct}
        </h2>
        <button
          type="button"
          onClick={requestClose}
          aria-label={t.product.close}
          className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-[12px] text-[#120D0A] hover:bg-[#F8F6F2]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {showUnsavedConfirm ? (
        <div className="p-6 space-y-4">
          <h3 className="font-display text-xl font-semibold text-[#120D0A]">
            {t.admin.unsavedTitle}
          </h3>
          <p className="text-sm text-[#6B615A]">{t.admin.unsavedBody}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowUnsavedConfirm(false)}
              className="min-h-[44px] rounded-[12px] border border-[rgba(18,13,10,0.16)] px-4 py-2 text-sm font-medium text-[#120D0A]"
            >
              {t.admin.keepEditing}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-[12px] bg-[#B42318] px-4 py-2 text-sm font-medium text-white"
            >
              {t.admin.discardChanges}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {validationErrors.length > 0 && (
              <div
                role="alert"
                className="rounded-[12px] border border-[#B42318]/30 bg-[#B42318]/5 p-3.5 text-sm text-[#B42318]"
              >
                <ul className="list-disc ps-5 space-y-1">
                  {validationErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {categories.length === 0 && (
              <div
                role="alert"
                className="rounded-[12px] border border-[#C9A44C]/55 bg-[#C9A44C]/12 p-3.5 text-sm text-[#120D0A]"
              >
                {lang === 'ar'
                  ? 'لا توجد تصنيفات بعد. يرجى إنشاء تصنيف أو تهيئة التصنيفات الأساسية من تبويب «التصنيفات» أولاً.'
                  : 'Aucune catégorie existante. Veuillez d’abord créer ou initialiser une catégorie dans l’onglet « Catégories ».'}
              </div>
            )}

            <p className="text-xs text-[#6B615A]">
              {lang === 'ar'
                ? 'العناوين والأوصاف والماركة والنوتات اختيارية؛ يمكنك إدخالها بالفرنسية أو العربية أو تركها فارغة.'
                : 'Les titres, descriptions, marque et notes sont optionnels — saisissez-les dans la langue de votre choix (FR et/ou AR).'}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                  {lang === 'ar' ? 'العنوان بالفرنسية (اختياري)' : 'Titre FR (optionnel)'}
                </label>
                <input
                  type="text"
                  value={nameFr}
                  onChange={(e) => {
                    setNameFr(e.target.value);
                    markDirty();
                  }}
                  className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                  {lang === 'ar' ? 'العنوان بالعربية (اختياري)' : 'Titre AR (optionnel)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={nameAr}
                  onChange={(e) => {
                    setNameAr(e.target.value);
                    markDirty();
                  }}
                  className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                  {lang === 'ar' ? 'التصنيف *' : 'Catégorie *'}
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    markDirty();
                  }}
                  className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-white px-3 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFr && c.nameAr
                        ? `${c.nameFr} / ${c.nameAr}`
                        : c.nameFr || c.nameAr || c.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                  {lang === 'ar' ? 'العلامة / الدار (اختياري)' : 'Marque / Maison (optionnel)'}
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    markDirty();
                  }}
                  className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                  {lang === 'ar' ? 'الوصف بالفرنسية (اختياري)' : 'Description FR (optionnel)'}
                </label>
                <textarea
                  rows={3}
                  value={descriptionFr}
                  onChange={(e) => {
                    setDescriptionFr(e.target.value);
                    markDirty();
                  }}
                  className="w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] p-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                  {lang === 'ar' ? 'الوصف بالعربية (اختياري)' : 'Description AR (optionnel)'}
                </label>
                <textarea
                  rows={3}
                  dir="rtl"
                  value={descriptionAr}
                  onChange={(e) => {
                    setDescriptionAr(e.target.value);
                    markDirty();
                  }}
                  className="w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] p-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#120D0A]">
                {lang === 'ar'
                  ? 'النوتات العطرية (اختياري — مفصولة بفاصلة)'
                  : 'Notes olfactives (optionnel, séparées par des virgules)'}
              </label>
              <input
                type="text"
                value={notesInput}
                onChange={(e) => {
                  setNotesInput(e.target.value);
                  markDirty();
                }}
                placeholder={
                  lang === 'ar'
                    ? 'عود، عنبر، مسك، ورد، زعفران، بخور'
                    : 'Oud, Ambre, Musc, Rose, Safran, Encens'
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
            </div>

            {/* Sizes Repeater */}
            <div className="rounded-[16px] border border-[rgba(18,13,10,0.12)] bg-[#F8F6F2] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#120D0A]">
                  {lang === 'ar' ? 'الأحجام والأسعار *' : 'Contenances & Prix *'}
                </p>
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
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-[10px] border border-[#120D0A] bg-white px-3 text-xs font-medium text-[#120D0A] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'إضافة' : 'Ajouter'}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {sizes.map((size, idx) => (
                  <div
                    key={size.id}
                    className="grid grid-cols-1 gap-2 rounded-[12px] border border-[rgba(18,13,10,0.10)] bg-white p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-3">
                      <label className="mb-0.5 block text-[11px] text-[#6B615A]">Format</label>
                      <input
                        type="text"
                        value={size.label}
                        placeholder="50 ml"
                        onChange={(e) => {
                          const val = e.target.value;
                          setSizes((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: val } : item)),
                          );
                          markDirty();
                        }}
                        className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-2.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-0.5 block text-[11px] text-[#6B615A]">Prix (MAD)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        dir="ltr"
                        value={size.price}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSizes((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, price: val } : item)),
                          );
                          markDirty();
                        }}
                        className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-2.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-0.5 block text-[11px] text-[#6B615A]">
                        Ancien prix (opt.)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        dir="ltr"
                        value={size.oldPrice}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSizes((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, oldPrice: val } : item,
                            ),
                          );
                          markDirty();
                        }}
                        className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-2.5 text-sm"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 sm:col-span-3 sm:pt-4">
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#120D0A]">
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
                        <span>En stock</span>
                      </label>
                      {sizes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSizes((prev) => prev.filter((_, i) => i !== idx));
                            markDirty();
                          }}
                          aria-label="Supprimer ce format"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[#B42318] hover:bg-[#B42318]/10"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Images Manager (max 4, <= 100 KB WebP) */}
            <div className="rounded-[16px] border border-[rgba(18,13,10,0.12)] bg-[#F8F6F2] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#120D0A]">
                  Images * ({images.length}/{MAX_PRODUCT_IMAGES} · WebP ≤ 100 Ko)
                </p>
                <label
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#120D0A] px-3.5 py-2 text-xs font-medium text-[#F8F6F2] ${
                    images.length >= MAX_PRODUCT_IMAGES || uploadingImages
                      ? 'cursor-not-allowed opacity-50'
                      : 'cursor-pointer hover:bg-[#1E1511]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingImages ? 'Compression...' : 'Importer images'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingImages || images.length >= MAX_PRODUCT_IMAGES}
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="h-10 flex-1 rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-white px-3 text-xs"
                />
                <button
                  type="button"
                  disabled={images.length >= MAX_PRODUCT_IMAGES}
                  onClick={handleAddImageUrl}
                  className="min-h-[40px] rounded-[10px] border border-[#120D0A] bg-white px-3 text-xs font-medium disabled:opacity-40"
                >
                  Ajouter URL
                </button>
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {images.map((img, idx) => (
                    <div
                      key={`${img}-${idx}`}
                      className="rounded-[12px] border border-[rgba(18,13,10,0.10)] bg-white p-1.5"
                    >
                      <div className="aspect-square w-full overflow-hidden rounded-[8px] bg-white">
                        <ProductImage
                          src={img}
                          alt={`Aperçu ${idx + 1}`}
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
                          aria-label="Déplacer avant"
                          className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-[#F8F6F2] disabled:opacity-30"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setImages((prev) => prev.filter((_, i) => i !== idx));
                            markDirty();
                          }}
                          aria-label="Retirer l’image"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#B42318] hover:bg-[#B42318]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, 1)}
                          aria-label="Déplacer après"
                          className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-[#F8F6F2] disabled:opacity-30"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#120D0A]">Ordre</label>
                <input
                  type="number"
                  dir="ltr"
                  value={order}
                  onChange={(e) => {
                    setOrder(e.target.value);
                    markDirty();
                  }}
                  className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-sm text-[#120D0A]">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => {
                    setFeatured(e.target.checked);
                    markDirty();
                  }}
                  className="h-4 w-4 accent-[#C9A44C]"
                />
                <span>Vedette</span>
              </label>
              <label className="flex items-center gap-2 pt-5 text-sm text-[#120D0A]">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => {
                    setActive(e.target.checked);
                    markDirty();
                  }}
                  className="h-4 w-4 accent-[#8A6A1F]"
                />
                <span>Actif</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[rgba(18,13,10,0.10)] bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[44px] rounded-[12px] border border-[rgba(18,13,10,0.16)] px-4 py-2 text-sm font-medium text-[#120D0A]"
            >
              {t.admin.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImages}
              className="min-h-[44px] rounded-[12px] bg-[#C9A44C] px-5 py-2 text-sm font-semibold text-[#120D0A] hover:bg-[#B8923A] disabled:opacity-50"
            >
              {saving ? t.admin.saving : t.admin.save}
            </button>
          </div>
        </form>
      )}
    </ModalFrame>
  );
}
