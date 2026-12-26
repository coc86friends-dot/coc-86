import { MemberProfile } from '../types';
import { getSafeAvatarSrc } from './translations';

export const DRIVE_BACKUP_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwSPFdg_ZEjlQhJ9MfWV-FfaYgSlgbdaPAf-guMi9jkRwm6PHwwMxY-1R3SR5QN5jLGeg/exec';

export type DrivePhotoType = 'single' | 'family';

export interface DriveBackupPayload {
  memberId: string;
  memberName: string;
  photoType: DrivePhotoType;
  imageBase64: string;
}

export interface DriveBackupTask {
  memberId: string;
  memberName: string;
  photoType: DrivePhotoType;
  photoUrl: string;
}

export interface DriveBackupProgress {
  current: number;
  total: number;
  synced: number;
  skipped: number;
  memberName: string;
  photoType: DrivePhotoType;
}

export interface DriveBackupSummary {
  total: number;
  synced: number;
  skipped: number;
  singleSynced: number;
  familySynced: number;
}

// General cache of compressed data URLs keyed by their stored URL (avoids re-downloading on backup)
const photoBase64Cache = new Map<string, string>();
// Tracks URLs that were freshly uploaded during this session so replacements always trigger Drive sync
const freshUploadUrls = new Set<string>();

export function rememberPhotoBase64(url: string, dataUrl: string): void {
  const cleanUrl = (url || '').trim();
  const cleanData = (dataUrl || '').trim();
  if (!cleanUrl || !cleanData.startsWith('data:image/')) return;
  photoBase64Cache.set(cleanUrl, cleanData);
  freshUploadUrls.add(cleanUrl);
}

export function isFreshPhotoUpload(url: string): boolean {
  const cleanUrl = (url || '').trim();
  return Boolean(cleanUrl && freshUploadUrls.has(cleanUrl));
}

export function clearFreshPhotoUpload(url: string): void {
  const cleanUrl = (url || '').trim();
  if (cleanUrl) freshUploadUrls.delete(cleanUrl);
}

export function getDriveMemberName(member: {
  fullNameEn?: string;
  fullNameBn?: string;
  nickname?: string;
}): string {
  const preferred = (
    member.fullNameEn ||
    member.fullNameBn ||
    member.nickname ||
    'Member'
  ).trim();
  return preferred.slice(0, 120) || 'Member';
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        resolve(result.startsWith('data:image/') ? result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

function imageElementToDataUrl(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx || canvas.width === 0 || canvas.height === 0) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl.startsWith('data:image/') ? dataUrl : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function resolvePhotoBase64(src: string): Promise<string | null> {
  const safeSrc = getSafeAvatarSrc(src);
  if (!safeSrc) return null;

  if (safeSrc.startsWith('data:image/')) {
    return safeSrc;
  }

  const cached = photoBase64Cache.get(safeSrc);
  if (cached) return cached;

  try {
    const res = await fetch(safeSrc, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      if (dataUrl) {
        photoBase64Cache.set(safeSrc, dataUrl);
        return dataUrl;
      }
    }
  } catch {
    // Fallback to crossOrigin canvas loader below
  }

  const canvasDataUrl = await imageElementToDataUrl(safeSrc);
  if (canvasDataUrl) {
    photoBase64Cache.set(safeSrc, canvasDataUrl);
    return canvasDataUrl;
  }

  return null;
}

export async function sendPhotoToDrive(payload: DriveBackupPayload): Promise<void> {
  await fetch(DRIVE_BACKUP_SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: {
      'Content-Type': 'text/plain',
    },
    body: JSON.stringify(payload),
  });
}

/**
 * Non-blocking background backup for a single or family photo.
 * Never throws so Firebase saves always succeed cleanly.
 */
export async function backupMemberPhotoToDrive(params: {
  memberId: string;
  memberName: string;
  photoType: DrivePhotoType;
  photoUrl: string;
}): Promise<boolean> {
  const cleanUrl = (params.photoUrl || '').trim();
  if (!cleanUrl || !params.memberId) return false;

  try {
    const imageBase64 = await resolvePhotoBase64(cleanUrl);
    if (!imageBase64) {
      console.warn(
        `Skipped Google Drive backup for ${params.photoType} photo (${params.memberId}): image data unavailable.`
      );
      return false;
    }

    await sendPhotoToDrive({
      memberId: params.memberId,
      memberName: params.memberName || 'Member',
      photoType: params.photoType,
      imageBase64,
    });
    clearFreshPhotoUpload(cleanUrl);
    return true;
  } catch (err) {
    console.warn(
      `Google Drive backup failed for ${params.photoType} photo (${params.memberId}):`,
      err
    );
    return false;
  }
}

export function collectDriveBackupTasks(members: MemberProfile[]): DriveBackupTask[] {
  const tasks: DriveBackupTask[] = [];
  for (const member of members) {
    if (member.isSample) continue;
    const memberName = getDriveMemberName(member);

    const singleSrc = getSafeAvatarSrc(member.singlePhotoUrl);
    if (singleSrc) {
      tasks.push({
        memberId: member.id,
        memberName,
        photoType: 'single',
        photoUrl: singleSrc,
      });
    }

    const familySrc = getSafeAvatarSrc(member.familyPhotoUrl);
    if (familySrc) {
      tasks.push({
        memberId: member.id,
        memberName,
        photoType: 'family',
        photoUrl: familySrc,
      });
    }
  }
  return tasks;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sequentially backs up all existing single & family photos to Google Drive
 * via the deployed Google Apps Script Web App with live progress updates.
 */
export async function backupAllMemberPhotosToDrive(
  members: MemberProfile[],
  onProgress?: (progress: DriveBackupProgress) => void
): Promise<DriveBackupSummary> {
  const tasks = collectDriveBackupTasks(members);
  const total = tasks.length;
  let synced = 0;
  let skipped = 0;
  let singleSynced = 0;
  let familySynced = 0;

  for (let i = 0; i < total; i++) {
    const task = tasks[i];
    onProgress?.({
      current: i + 1,
      total,
      synced,
      skipped,
      memberName: task.memberName,
      photoType: task.photoType,
    });

    const ok = await backupMemberPhotoToDrive({
      memberId: task.memberId,
      memberName: task.memberName,
      photoType: task.photoType,
      photoUrl: task.photoUrl,
    });

    if (ok) {
      synced += 1;
      if (task.photoType === 'single') singleSynced += 1;
      else familySynced += 1;
    } else {
      skipped += 1;
    }

    if (i < total - 1) {
      await sleep(320);
    }
  }

  return { total, synced, skipped, singleSynced, familySynced };
}
