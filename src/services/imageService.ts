import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

const PRODUCT_MAX_DIMENSION = 1000;
const PRODUCT_MAX_BYTES = 100 * 1024; // <= 100 KB per product image

const HERO_MAX_DIMENSION = 1600;
const HERO_MAX_BYTES = 250 * 1024; // <= 250 KB for hero background image

const FIRESTORE_IMAGE_PREFIX = 'firestore-img://';

const imageCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<string | null>>();

export function isFirestoreImageRef(src: string): boolean {
  return src.startsWith(FIRESTORE_IMAGE_PREFIX);
}

export function extractImageId(src: string): string {
  return src.slice(FIRESTORE_IMAGE_PREFIX.length);
}

async function decodeImageSource(
  file: File,
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        close: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement decoding below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Impossible de lire ce fichier image.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

async function compressToWebP(
  file: File,
  maxDimension: number,
  maxBytes: number,
  backgroundFill?: string,
): Promise<string> {
  const source = await decodeImageSource(file);
  try {
    let targetW = Math.max(1, source.width);
    let targetH = Math.max(1, source.height);
    if (targetW > maxDimension || targetH > maxDimension) {
      const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    let scale = 1;
    let dataUrl = '';
    for (let attempt = 0; attempt < 7; attempt++) {
      canvas.width = Math.max(1, Math.round(targetW * scale));
      canvas.height = Math.max(1, Math.round(targetH * scale));
      if (backgroundFill) {
        ctx.fillStyle = backgroundFill;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      source.draw(ctx, canvas.width, canvas.height);

      for (let q = 0.86; q >= 0.26; q -= 0.1) {
        dataUrl = canvas.toDataURL('image/webp', q);
        if (!dataUrl.startsWith('data:image/webp;base64,')) {
          throw new Error('Votre navigateur ne prend pas en charge l’encodage WebP.');
        }
        if (dataUrl.length <= maxBytes) {
          return dataUrl;
        }
      }
      scale *= 0.76;
    }

    if (dataUrl.length > maxBytes) {
      throw new Error(
        `Image exceeds ${Math.round(maxBytes / 1024)} KB after WebP compression. Please choose a smaller image.`,
      );
    }
    return dataUrl;
  } finally {
    source.close();
  }
}

export async function compressImageToWebP(file: File): Promise<string> {
  return compressToWebP(file, PRODUCT_MAX_DIMENSION, PRODUCT_MAX_BYTES, '#FFFFFF');
}

async function storeCompressedWebP(prefix: 'img' | 'hero', dataUrl: string): Promise<string> {
  const imageId = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `product_images/${imageId}`;
  try {
    await setDoc(doc(db, 'product_images', imageId), {
      dataUrl,
      mimeType: 'image/webp',
      sizeBytes: dataUrl.length,
      createdAt: serverTimestamp(),
    });
    imageCache.set(imageId, dataUrl);
    return `${FIRESTORE_IMAGE_PREFIX}${imageId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Compress & upload product/category image (max 1000px, <= 100 KB WebP).
 */
export async function uploadProductImageWebP(file: File): Promise<string> {
  const dataUrl = await compressToWebP(file, PRODUCT_MAX_DIMENSION, PRODUCT_MAX_BYTES, '#FFFFFF');
  return storeCompressedWebP('img', dataUrl);
}

/**
 * Compress & upload hero background image (max 1600px, <= 250 KB WebP).
 */
export async function uploadHeroImageWebP(file: File): Promise<string> {
  const dataUrl = await compressToWebP(file, HERO_MAX_DIMENSION, HERO_MAX_BYTES, '#120D0A');
  return storeCompressedWebP('hero', dataUrl);
}

/**
 * Deletes an uploaded Firestore image record if no other references remain.
 */
export async function deleteStoredImageByRef(src: string): Promise<void> {
  if (!isFirestoreImageRef(src)) return;
  const id = extractImageId(src);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return;
  try {
    await deleteDoc(doc(db, 'product_images', id));
    imageCache.delete(id);
  } catch (error) {
    console.warn(`Failed to clean up orphaned image ${id}:`, error);
  }
}

export async function cleanupOrphanedImages(
  candidateRefs: string[],
  stillReferencedRefs: Set<string>,
): Promise<void> {
  const uniqueRemoved = Array.from(new Set(candidateRefs)).filter(
    (ref) => isFirestoreImageRef(ref) && !stillReferencedRefs.has(ref),
  );
  await Promise.all(uniqueRemoved.map((ref) => deleteStoredImageByRef(ref)));
}

/**
 * Lazily resolve a `firestore-img://` reference from `product_images` with in-memory caching.
 */
export async function resolveImageUrl(src: string): Promise<string | null> {
  if (!src) return null;
  if (!isFirestoreImageRef(src)) return src;

  const id = extractImageId(src);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;

  const cached = imageCache.get(id);
  if (cached) return cached;

  const existingPromise = inflightRequests.get(id);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    try {
      const snap = await getDoc(doc(db, 'product_images', id));
      if (!snap.exists()) return null;
      const data = snap.data() as { dataUrl?: string };
      if (typeof data.dataUrl === 'string' && data.dataUrl.startsWith('data:image/')) {
        imageCache.set(id, data.dataUrl);
        return data.dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(id);
    }
  })();

  inflightRequests.set(id, promise);
  return promise;
}
