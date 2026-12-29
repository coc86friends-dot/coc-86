import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import { ProcessedImageResult } from './mediaOptimizer';

export type MemberPhotoKind = 'single' | 'family';

function getPhotoStoragePath(memberId: string, kind: MemberPhotoKind): string {
  const safeId = memberId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const folder = kind === 'single' ? 'singlePhotos' : 'familyPhotos';
  return `${folder}/${safeId}.jpg`;
}

export interface UploadMemberPhotoResult {
  url: string;
  storageBacked: boolean;
}

/**
 * Uploads a compressed member photo (single or family) to Firebase Storage
 * at singlePhotos/{memberId}.jpg or familyPhotos/{memberId}.jpg.
 * If Storage is not yet enabled/authorized in the Firebase project, gracefully
 * falls back to the compressed 100–200 KB image data URL so saving still succeeds.
 */
export async function uploadMemberPhoto(
  memberId: string | undefined,
  kind: MemberPhotoKind,
  processed: ProcessedImageResult
): Promise<UploadMemberPhotoResult> {
  if (!memberId) {
    return { url: processed.dataUrl, storageBacked: false };
  }

  const path = getPhotoStoragePath(memberId, kind);
  const storageRef = ref(storage, path);

  try {
    const uploadTask = (async () => {
      await uploadBytes(storageRef, processed.blob, {
        contentType: processed.mimeType || 'image/jpeg',
        cacheControl: 'public, max-age=31536000',
      });
      return await getDownloadURL(storageRef);
    })();
    const timeoutTask = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Storage upload timed out')), 6000)
    );
    const url = await Promise.race([uploadTask, timeoutTask]);
    return { url, storageBacked: true };
  } catch (err) {
    console.warn(`Firebase Storage upload failed for ${path}, using compressed fallback:`, err);
    return { url: processed.dataUrl, storageBacked: false };
  }
}

/**
 * Removes a member's single or family photo from Firebase Storage if present.
 */
export async function deleteMemberPhoto(
  memberId: string | undefined,
  kind: MemberPhotoKind,
  currentUrl?: string
): Promise<void> {
  if (!memberId) return;
  if (!currentUrl || !currentUrl.includes('firebasestorage.googleapis.com')) return;
  const path = getPhotoStoragePath(memberId, kind);
  try {
    await deleteObject(ref(storage, path));
  } catch {
    // Ignore object-not-found or permission errors gracefully
  }
}
