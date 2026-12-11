import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Edit2, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { ensureAnonymousAdminAuth } from '../../firebaseAuth';
import { getDictionary } from '../../i18n';
import {
  deleteCategory,
  extractReadableErrorMessage,
  saveCategory,
} from '../../services/catalogService';
import { uploadProductImageWebP } from '../../services/imageService';
import type { Category, Language, Product } from '../../types/catalog';
import { parseLocalizedNumber } from '../../utils/format';
import { ModalFrame } from '../ModalFrame';
import { ProductImage } from '../ProductImage';

interface CategoriesManagerProps {
  categories: Category[];
  products: Product[];
  getOtherImageRefs: (excludeCategoryId?: string) => Set<string>;
  lang: Language;
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function CategoriesManager({
  categories,
  products,
  getOtherImageRefs,
  lang,
  onRefresh,
  onToast,
}: CategoriesManagerProps) {
  const t = getDictionary(lang);
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);
  const [nameFr, setNameFr] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [order, setOrder] = useState('0');
  const [active, setActive] = useState(true);
  const [coverImage, setCoverImage] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);

  const [confirmDeleteCat, setConfirmDeleteCat] = useState<Category | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  const existingIds = new Set(categories.map((c) => c.id));

  const openNew = () => {
    setEditing(null);
    setCreating(true);
    setNameFr('');
    setNameAr('');
    setOrder(String(categories.length + 1));
    setActive(true);
    setCoverImage('');
  };

  const openEdit = (cat: Category) => {
    setCreating(false);
    setEditing(cat);
    setNameFr(cat.nameFr);
    setNameAr(cat.nameAr);
    setOrder(String(cat.order));
    setActive(cat.active);
    setCoverImage(cat.coverImage ?? '');
  };

  const isAr = lang === 'ar';

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      await ensureAnonymousAdminAuth();
      const ref = await uploadProductImageWebP(file);
      setCoverImage(ref);
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر ضغط الصورة أو حفظها.' : 'Erreur image',
        ),
        'error',
      );
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanFr = nameFr.trim();
    const cleanAr = nameAr.trim();
    if (!cleanFr && !cleanAr) {
      onToast(
        isAr
          ? 'يرجى إدخال اسم التصنيف بالعربية أو الفرنسية.'
          : 'Veuillez saisir un nom de catégorie (FR ou AR).',
        'error',
      );
      return;
    }
    setSaving(true);
    try {
      await ensureAnonymousAdminAuth();
      const parsedOrder = parseLocalizedNumber(order);
      await saveCategory(
        {
          id: editing?.id ?? '',
          nameFr: cleanFr,
          nameAr: cleanAr,
          order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
          active,
          coverImage: coverImage.trim(),
        },
        creating,
        existingIds,
        editing?.coverImage,
        getOtherImageRefs(editing?.id),
      );
      setCreating(false);
      setEditing(null);
      onToast(isAr ? 'تم حفظ التصنيف' : 'Catégorie enregistrée');
      await onRefresh();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر حفظ التصنيف.' : 'Erreur lors de l’enregistrement.',
        ),
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const current = categories[index];
    const swapWith = categories[target];
    try {
      await ensureAnonymousAdminAuth();
      await Promise.all([
        saveCategory({ ...current, order: swapWith.order }, false, existingIds),
        saveCategory({ ...swapWith, order: current.order }, false, existingIds),
      ]);
      await onRefresh();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر تغيير الترتيب.' : 'Erreur lors du réordonnancement.',
        ),
        'error',
      );
    }
  };

  const handleToggleActive = async (cat: Category) => {
    try {
      await ensureAnonymousAdminAuth();
      await saveCategory({ ...cat, active: !cat.active }, false, existingIds);
      await onRefresh();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر تحديث التصنيف.' : 'Erreur lors de la mise à jour.',
        ),
        'error',
      );
    }
  };

  const attemptDelete = (cat: Category) => {
    const otherCats = categories.filter((c) => c.id !== cat.id);
    const affected = products.filter((p) => p.categoryId === cat.id);
    if (affected.length > 0 && otherCats.length === 0) {
      onToast(
        isAr
          ? 'لا يمكن حذف آخر تصنيف يحتوي على منتجات.'
          : 'Impossible de supprimer la dernière catégorie contenant des produits.',
        'error',
      );
      return;
    }
    setReassignTargetId(otherCats[0]?.id ?? '');
    setConfirmDeleteCat(cat);
  };

  const confirmDelete = async () => {
    if (!confirmDeleteCat) return;
    const affected = products.filter((p) => p.categoryId === confirmDeleteCat.id);
    if (affected.length > 0 && !reassignTargetId) {
      onToast(
        isAr
          ? 'يرجى اختيار تصنيف بديل لنقل المنتجات إليه.'
          : 'Veuillez choisir une catégorie de réaffectation.',
        'error',
      );
      return;
    }
    try {
      await ensureAnonymousAdminAuth();
      await deleteCategory(
        confirmDeleteCat,
        affected.length > 0 ? reassignTargetId : undefined,
        affected,
        getOtherImageRefs(confirmDeleteCat.id),
      );
      setConfirmDeleteCat(null);
      onToast(isAr ? 'تم حذف التصنيف' : 'Catégorie supprimée');
      await onRefresh();
    } catch (err) {
      onToast(
        extractReadableErrorMessage(
          err,
          isAr ? 'تعذر حذف التصنيف.' : 'Erreur lors de la suppression.',
        ),
        'error',
      );
    }
  };

  const affectedForModal = confirmDeleteCat
    ? products.filter((p) => p.categoryId === confirmDeleteCat.id)
    : [];
  const reassignOptions = confirmDeleteCat
    ? categories.filter((c) => c.id !== confirmDeleteCat.id)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-[#120D0A]">
          {t.admin.tabs.categories}
        </h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#C9A44C] px-4 py-2 text-sm font-semibold text-[#120D0A] hover:bg-[#B8923A]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'ar' ? 'تصنيف جديد' : 'Nouvelle catégorie'}</span>
        </button>
      </div>

      {(creating || editing) && (
        <form
          onSubmit={handleSave}
          className="rounded-[16px] border border-[rgba(18,13,10,0.12)] bg-white p-4 space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'ar' ? 'العنوان بالفرنسية (اختياري)' : 'Titre FR (optionnel)'}
              </label>
              <input
                type="text"
                value={nameFr}
                onChange={(e) => setNameFr(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'ar' ? 'العنوان بالعربية (اختياري)' : 'Titre AR (optionnel)'}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'ar' ? 'الترتيب' : 'Ordre'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="tabular-nums h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {coverImage && (
              <div className="h-12 w-12 overflow-hidden rounded-[10px] border border-[rgba(18,13,10,0.12)] bg-white">
                <ProductImage
                  src={coverImage}
                  alt=""
                  width={48}
                  height={48}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <input
              ref={coverFileInputRef}
              type="file"
              accept="image/*"
              disabled={uploadingCover}
              onChange={handleCoverUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverFileInputRef.current?.click()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-[rgba(18,13,10,0.16)] px-3 text-xs font-medium hover:bg-[#F8F6F2] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {uploadingCover
                  ? lang === 'ar'
                    ? 'جارٍ الضغط...'
                    : 'Compression...'
                  : lang === 'ar'
                    ? 'صورة الغلاف (اختياري)'
                    : 'Image de couverture (optionnel)'}
              </span>
            </button>
            {coverImage && (
              <button
                type="button"
                onClick={() => setCoverImage('')}
                className="text-xs text-[#B42318] hover:underline"
              >
                {lang === 'ar' ? 'إزالة الصورة' : 'Retirer l’image'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 accent-[#8A6A1F]"
              />
              <span>{lang === 'ar' ? 'ظاهر في المتجر' : 'Visible dans la boutique'}</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                className="min-h-[40px] rounded-[10px] border border-[rgba(18,13,10,0.16)] px-4 text-xs font-medium"
              >
                {t.admin.cancel}
              </button>
              <button
                type="submit"
                disabled={saving || uploadingCover}
                className="min-h-[40px] rounded-[10px] bg-[#C9A44C] px-4 text-xs font-semibold text-[#120D0A] disabled:opacity-50"
              >
                {saving ? t.admin.saving : t.admin.save}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="divide-y divide-[rgba(18,13,10,0.10)] rounded-[16px] border border-[rgba(18,13,10,0.10)] bg-white">
        {categories.map((cat, idx) => {
          const productCount = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div
              key={cat.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                {cat.coverImage && (
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[8px] border border-[rgba(18,13,10,0.10)]">
                    <ProductImage
                      src={cat.coverImage}
                      alt=""
                      width={40}
                      height={40}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div>
                  <p className="font-medium text-[#120D0A]">
                    {cat.nameFr && cat.nameAr ? (
                      <>
                        {cat.nameFr} <span className="text-[#6B615A]">·</span> {cat.nameAr}
                      </>
                    ) : (
                      cat.nameFr || cat.nameAr || cat.id
                    )}
                  </p>
                  <p className="tabular-nums text-xs text-[#6B615A]">
                    {isAr
                      ? `${productCount} منتج · الترتيب ${cat.order} · المعرف: ${cat.id}`
                      : `${productCount} produit(s) · Ordre ${cat.order} · slug : ${cat.id}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleReorder(idx, -1)}
                  aria-label={isAr ? 'تحريك للأعلى' : 'Monter'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F8F6F2] disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === categories.length - 1}
                  onClick={() => handleReorder(idx, 1)}
                  aria-label={isAr ? 'تحريك للأسفل' : 'Descendre'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F8F6F2] disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleActive(cat)}
                  aria-label={
                    cat.active
                      ? isAr
                        ? 'إخفاء'
                        : 'Masquer'
                      : isAr
                        ? 'إظهار'
                        : 'Afficher'
                  }
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F8F6F2]"
                >
                  {cat.active ? (
                    <Eye className="h-4 w-4 text-[#8A6A1F]" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-[#6B615A]" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  aria-label={isAr ? 'تعديل' : 'Modifier'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F8F6F2]"
                >
                  <Edit2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => attemptDelete(cat)}
                  aria-label={t.admin.delete}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#B42318] hover:bg-[#B42318]/10"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ModalFrame
        open={Boolean(confirmDeleteCat)}
        onClose={() => setConfirmDeleteCat(null)}
        labelledBy="confirm-del-cat-title"
        maxWidthClass="max-w-sm"
      >
        <div className="p-6 space-y-4">
          <h3 id="confirm-del-cat-title" className="font-display text-xl font-semibold">
            {t.admin.confirmDeleteTitle}
          </h3>
          {affectedForModal.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-[#6B615A]">
                {isAr
                  ? `يوجد ${affectedForModal.length} منتج مرتبط بهذا التصنيف. اختر تصنيفاً آخر لنقل المنتجات إليه قبل الحذف:`
                  : `${affectedForModal.length} produit(s) utilisent cette catégorie. Choisissez une catégorie vers laquelle les réaffecter avant de supprimer :`}
              </p>
              <select
                value={reassignTargetId}
                onChange={(e) => setReassignTargetId(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-[rgba(18,13,10,0.16)] bg-white px-3 text-sm"
              >
                {reassignOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFr && c.nameAr ? `${c.nameFr} / ${c.nameAr}` : c.nameFr || c.nameAr || c.id}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-sm text-[#6B615A]">{t.admin.confirmDeleteCategory}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteCat(null)}
              className="min-h-[44px] rounded-[12px] border border-[rgba(18,13,10,0.16)] px-4 text-sm font-medium"
            >
              {t.admin.cancel}
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="min-h-[44px] rounded-[12px] bg-[#B42318] px-4 text-sm font-medium text-white"
            >
              {affectedForModal.length > 0
                ? isAr
                  ? 'نقل المنتجات والحذف'
                  : 'Réaffecter et supprimer'
                : t.admin.delete}
            </button>
          </div>
        </div>
      </ModalFrame>
    </div>
  );
}
