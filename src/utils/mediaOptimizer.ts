import type { Language } from '../types';

export interface ProcessedImageResult {
  file: File;
  blob: Blob;
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
  mimeType: string;
  faceDetected?: boolean;
  skippedCompression?: boolean;
}

export interface GeneralImageOptions {
  maxDimension?: number;
  targetMinKB?: number;
  targetMaxKB?: number;
  skipBelowKB?: number;
  maxQuality?: number;
  strictMaxKB?: number;
}

export interface VideoOptimizationSuccess {
  ok: true;
  file: File;
  blob: Blob;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number;
  height: number;
  duration: number;
  compressed: boolean;
  mimeType: string;
}

export interface VideoOptimizationFailure {
  ok: false;
  reason: 'invalid_type' | 'decode_error' | 'exceeds_limit';
  originalSizeBytes: number;
  width?: number;
  height?: number;
  duration?: number;
  messageBn: string;
  messageEn: string;
}

export type VideoOptimizationResult = VideoOptimizationSuccess | VideoOptimizationFailure;

export const MAX_VIDEO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB strict cap
const MAX_VIDEO_COMPRESS_DURATION_SEC = 90;

export const VIDEO_LIMIT_MESSAGE_BN =
  'ভিডিওটির আকার ১৫ MB-এর বেশি। মোবাইল ব্রাউজার ধীর হওয়া ও স্টোরেজ সীমা রক্ষার জন্য অনুগ্রহ করে ১৫ MB-এর কম একটি ছোট ভিডিও আপলোড করুন অথবা Google Drive / YouTube ভিডিও লিংক পেস্ট করুন।';

export const VIDEO_LIMIT_MESSAGE_EN =
  'This video exceeds the 15 MB limit. To keep mobile browsers fast and protect storage, please upload a shorter clip under 15 MB or paste a Google Drive / YouTube video link instead.';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function formatBytesKB(bytes: number, lang: Language = 'en'): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  const str = String(kb);
  const localized = lang === 'bn' ? str.replace(/\d/g, (d) => BN_DIGITS[Number(d)]) : str;
  return `${localized} KB`;
}

export function formatBytesMB(bytes: number, lang: Language = 'en'): string {
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  const localized = lang === 'bn' ? mb.replace(/\d/g, (d) => BN_DIGITS[Number(d)]) : mb;
  return `${localized} MB`;
}

// Ambient typing for the browser's experimental native FaceDetector API
interface DetectedFaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface DetectedFace {
  boundingBox: DetectedFaceBox;
}
interface NativeFaceDetector {
  detect: (source: ImageBitmapSource) => Promise<DetectedFace[]>;
}
type NativeFaceDetectorCtor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => NativeFaceDetector;

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    const cleanup = () => URL.revokeObjectURL(objectUrl);

    img.onload = () => resolve({ img, cleanup });
    img.onerror = () => {
      cleanup();
      // Fallback to FileReader for edge-case browser decoders
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected image.'));
      reader.onload = () => {
        const fallbackImg = new Image();
        fallbackImg.onload = () => resolve({ img: fallbackImg, cleanup: () => {} });
        fallbackImg.onerror = () => reject(new Error('Could not decode the selected image.'));
        fallbackImg.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to convert image blob to data URL.'));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function detectPrimaryFace(img: HTMLImageElement): Promise<DetectedFaceBox | null> {
  if (typeof window === 'undefined' || !('FaceDetector' in window)) {
    return null;
  }
  try {
    const Ctor = (window as unknown as { FaceDetector?: NativeFaceDetectorCtor }).FaceDetector;
    if (typeof Ctor !== 'function') return null;
    const detector = new Ctor({ fastMode: true, maxDetectedFaces: 3 });
    const faces = await detector.detect(img);
    if (!Array.isArray(faces) || faces.length === 0) return null;

    // Select the largest prominent face in frame
    let best = faces[0].boundingBox;
    let bestArea = best.width * best.height;
    for (let i = 1; i < faces.length; i++) {
      const box = faces[i].boundingBox;
      const area = box.width * box.height;
      if (area > bestArea) {
        best = box;
        bestArea = area;
      }
    }
    if (best.width <= 0 || best.height <= 0) return null;
    return best;
  } catch {
    // Some Chromium builds expose FaceDetector but throw NotSupportedError at runtime
    return null;
  }
}

function computePortraitCrop(
  imgWidth: number,
  imgHeight: number,
  faceBox: DetectedFaceBox | null
): { sx: number; sy: number; side: number } {
  const minDim = Math.min(imgWidth, imgHeight);

  if (faceBox) {
    // Add generous padding around head, hair, and shoulders
    const paddedSide = Math.max(faceBox.width, faceBox.height) * 2.35;
    const side = Math.min(minDim, Math.max(paddedSide, minDim * 0.45));
    const faceCenterX = faceBox.x + faceBox.width / 2;
    // Slight downward shift keeps hair headroom and upper shoulders balanced
    const faceCenterY = faceBox.y + faceBox.height * 0.58;

    let sx = faceCenterX - side / 2;
    let sy = faceCenterY - side / 2;
    sx = Math.max(0, Math.min(sx, imgWidth - side));
    sy = Math.max(0, Math.min(sy, imgHeight - side));
    return { sx, sy, side };
  }

  // Fallback: smart portrait-centered square crop biased toward upper-center
  const side = minDim;
  const sx = (imgWidth - side) / 2;
  const sy =
    imgHeight > imgWidth
      ? (imgHeight - side) * 0.22 // upper-center bias for vertical portraits
      : (imgHeight - side) / 2;
  return { sx, sy, side };
}

async function encodeCanvasToTargetRange(
  canvas: HTMLCanvasElement,
  targetMinBytes: number,
  targetMaxBytes: number,
  qualitySteps: number[],
  preferredMimeTypes: string[] = ['image/webp', 'image/jpeg']
): Promise<Blob> {
  let bestUnderMax: Blob | null = null;
  let smallestOverall: Blob | null = null;

  for (const mime of preferredMimeTypes) {
    let lastMime: string | null = null;
    for (const q of qualitySteps) {
      const blob = await canvasToBlob(canvas, mime, q);
      if (!blob) continue;

      // Skip duplicate MIME fallback if browser silently converted WebP -> PNG
      if (mime === 'image/webp' && blob.type !== 'image/webp') {
        break;
      }
      lastMime = blob.type;

      if (!smallestOverall || blob.size < smallestOverall.size) {
        smallestOverall = blob;
      }

      if (blob.size >= targetMinBytes && blob.size <= targetMaxBytes) {
        return blob;
      }

      if (blob.size <= targetMaxBytes) {
        // Keep the highest-quality (largest) blob still within the max cap
        if (!bestUnderMax || blob.size > bestUnderMax.size) {
          bestUnderMax = blob;
        }
        // If even at the highest quality step it's below targetMinBytes,
        // JPEG may hit a slightly higher/sharper size in the sweet spot—otherwise break early.
        if (q === qualitySteps[0]) {
          break;
        }
      }
    }
    if (bestUnderMax && lastMime === 'image/jpeg') {
      return bestUnderMax;
    }
  }

  if (bestUnderMax) return bestUnderMax;
  if (smallestOverall) return smallestOverall;
  throw new Error('Could not encode image.');
}

function replaceExtension(filename: string, mimeType: string): string {
  const base = filename.replace(/\.[^/.]+$/, '') || 'image';
  if (mimeType === 'image/webp') return `${base}.webp`;
  if (mimeType === 'image/png') return `${base}.png`;
  return `${base}.jpg`;
}

/**
 * Profile Photo Face-Detected Auto-Crop (400×400px, targeting 100–200 KB).
 * Uses native window.FaceDetector when available, with upper-center portrait fallback.
 */
export async function processProfileImage(file: File): Promise<ProcessedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }

  const TARGET_SIZE = 400;
  const TARGET_MIN_BYTES = 35 * 1024;
  const TARGET_MAX_BYTES = 140 * 1024;
  const QUALITY_STEPS = [0.72, 0.66, 0.6, 0.54, 0.48, 0.42];

  const { img, cleanup } = await loadImageFromFile(file);
  try {
    const faceBox = await detectPrimaryFace(img);
    const { sx, sy, side } = computePortraitCrop(img.naturalWidth || img.width, img.naturalHeight || img.height, faceBox);

    let outSize = TARGET_SIZE;
    let blob: Blob | null = null;

    for (let pass = 0; pass < 3; pass++) {
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable.');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outSize, outSize);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);

      blob = await encodeCanvasToTargetRange(
        canvas,
        pass === 0 ? TARGET_MIN_BYTES : 0,
        TARGET_MAX_BYTES,
        pass === 0 ? QUALITY_STEPS : [0.58, 0.5, 0.42, 0.35],
        ['image/jpeg', 'image/webp']
      );

      if (blob.size <= TARGET_MAX_BYTES) break;
      outSize = Math.max(200, Math.round(outSize * 0.8));
    }

    if (!blob) throw new Error('Could not encode profile image.');

    const dataUrl = await blobToDataUrl(blob);
    const processedFile = new File([blob], replaceExtension(file.name, blob.type), {
      type: blob.type || 'image/jpeg',
      lastModified: Date.now(),
    });

    return {
      file: processedFile,
      blob,
      dataUrl,
      sizeBytes: blob.size,
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      mimeType: blob.type || 'image/jpeg',
      faceDetected: Boolean(faceBox),
      skippedCompression: false,
    };
  } finally {
    cleanup();
  }
}

/**
 * Global Image Auto-Compression for Gallery, Story Banner, Thumbnails, etc.
 * Max dimension 1280px, targeting 100–200 KB. Preserves originals already under 150 KB
 * (if standard web format and within maxDimension).
 */
export async function compressGeneralImage(
  file: File,
  options: GeneralImageOptions = {}
): Promise<ProcessedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }

  const maxDimension = options.maxDimension ?? 1280;
  const targetMinBytes = (options.targetMinKB ?? 60) * 1024;
  const targetMaxBytes = (options.targetMaxKB ?? 145) * 1024;
  const strictMaxBytes = (options.strictMaxKB ?? options.targetMaxKB ?? 145) * 1024;
  const skipBelowBytes = (options.skipBelowKB ?? 110) * 1024;
  const maxQuality = options.maxQuality ?? 0.72;
  const standardWebType =
    file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp';

  const { img, cleanup } = await loadImageFromFile(file);
  try {
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    const longestSide = Math.max(origW, origH);

    // Preserve already-small standard images without unnecessary degradation
    if (
      standardWebType &&
      file.size < Math.min(skipBelowBytes, strictMaxBytes) &&
      longestSide <= maxDimension
    ) {
      const dataUrl = await blobToDataUrl(file);
      return {
        file,
        blob: file,
        dataUrl,
        sizeBytes: file.size,
        width: origW,
        height: origH,
        mimeType: file.type,
        skippedCompression: true,
      };
    }

    const initialScale = longestSide > maxDimension ? maxDimension / longestSide : 1;
    let width = Math.max(1, Math.round(origW * initialScale));
    let height = Math.max(1, Math.round(origH * initialScale));

    const QUALITY_STEPS = [0.82, 0.76, 0.72, 0.66, 0.6, 0.54, 0.48, 0.42].filter(
      (q) => q <= maxQuality + 0.001
    );
    if (QUALITY_STEPS.length === 0) QUALITY_STEPS.push(0.72, 0.62, 0.52, 0.42);
    let finalBlob: Blob | null = null;

    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable.');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      const candidate = await encodeCanvasToTargetRange(
        canvas,
        attempt === 0 ? targetMinBytes : 0,
        targetMaxBytes,
        attempt < 2 ? QUALITY_STEPS : [0.58, 0.5, 0.42, 0.35],
        ['image/jpeg', 'image/webp']
      );
      finalBlob = candidate;

      if (candidate.size <= strictMaxBytes) {
        break;
      }

      // Gently scale down if still above strict cap
      width = Math.max(240, Math.round(width * 0.8));
      height = Math.max(180, Math.round(height * 0.8));
    }

    if (!finalBlob) {
      throw new Error('Could not compress image.');
    }

    const dataUrl = await blobToDataUrl(finalBlob);
    const processedFile = new File([finalBlob], replaceExtension(file.name, finalBlob.type), {
      type: finalBlob.type || 'image/jpeg',
      lastModified: Date.now(),
    });

    return {
      file: processedFile,
      blob: finalBlob,
      dataUrl,
      sizeBytes: finalBlob.size,
      width,
      height,
      mimeType: finalBlob.type || 'image/jpeg',
      skippedCompression: false,
    };
  } finally {
    cleanup();
  }
}

function readVideoMetadata(
  file: File
): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      const info = {
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
        duration: Number.isFinite(video.duration) ? video.duration : 0,
      };
      cleanup();
      resolve(info);
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('Could not read video metadata.'));
    };
    video.src = objectUrl;
  });
}

function pickSupportedRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

async function transcodeVideoInBrowser(
  file: File,
  targetHeight: number,
  targetBitrate: number,
  duration: number,
  onProgress?: (percent: number) => void
): Promise<Blob | null> {
  const mimeType = pickSupportedRecorderMime();
  if (!mimeType || typeof HTMLCanvasElement === 'undefined') return null;

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = objectUrl;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Failed to load video.'));
    });

    const srcW = video.videoWidth || 640;
    const srcH = video.videoHeight || 360;
    const scale = srcH > targetHeight ? targetHeight / srcH : 1;
    const outW = Math.max(2, Math.round((srcW * scale) / 2) * 2);
    const outH = Math.max(2, Math.round((srcH * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') return null;

    const stream = canvas.captureStream(24);
    // Attach audio track when browser supports captureStream on <video>
    try {
      const videoStream = (
        video as unknown as { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }
      ).captureStream?.();
      if (videoStream) {
        videoStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
    } catch {
      // Proceed silently without audio if blocked by browser
    }

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: targetBitrate,
      audioBitsPerSecond: 96_000,
    });

    const chunks: BlobPart[] = [];
    let totalBytes = 0;
    let abortedForSize = false;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
        totalBytes += e.data.size;
        if (totalBytes > MAX_VIDEO_SIZE_BYTES * 1.1) {
          abortedForSize = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          video.pause();
        }
      }
    };

    const donePromise = new Promise<Blob | null>((resolve) => {
      recorder.onstop = () => {
        if (abortedForSize || chunks.length === 0) {
          resolve(null);
          return;
        }
        resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
      };
      recorder.onerror = () => resolve(null);
    });

    let rafId = 0;
    const drawFrame = () => {
      if (video.paused || video.ended || abortedForSize) return;
      ctx.drawImage(video, 0, 0, outW, outH);
      if (onProgress && duration > 0) {
        const pct = Math.min(99, Math.round((video.currentTime / duration) * 100));
        onProgress(pct);
      }
      rafId = requestAnimationFrame(drawFrame);
    };

    recorder.start(500);
    await video.play();
    drawFrame();

    await new Promise<void>((resolve) => {
      video.onended = () => resolve();
      video.onerror = () => resolve();
      video.onpause = () => {
        if (abortedForSize) resolve();
      };
    });

    cancelAnimationFrame(rafId);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    const resultBlob = await donePromise;
    onProgress?.(100);
    return resultBlob;
  } catch {
    return null;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Validates video file size/resolution and attempts lightweight client-side
 * optimization (720p/480p @ ~1.2 Mbps) for short clips while enforcing a strict 15 MB cap.
 */
export async function optimizeVideoFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<VideoOptimizationResult> {
  if (!file.type.startsWith('video/')) {
    return {
      ok: false,
      reason: 'invalid_type',
      originalSizeBytes: file.size,
      messageBn: 'অনুগ্রহ করে একটি সঠিক ভিডিও ফাইল (MP4, WebM, MOV) নির্বাচন করুন।',
      messageEn: 'Please select a valid video file (MP4, WebM, or MOV).',
    };
  }

  let meta: { width: number; height: number; duration: number };
  try {
    meta = await readVideoMetadata(file);
  } catch {
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      return {
        ok: false,
        reason: 'exceeds_limit',
        originalSizeBytes: file.size,
        messageBn: VIDEO_LIMIT_MESSAGE_BN,
        messageEn: VIDEO_LIMIT_MESSAGE_EN,
      };
    }
    return {
      ok: false,
      reason: 'decode_error',
      originalSizeBytes: file.size,
      messageBn: 'ভিডিওটি পড়া যায়নি। অনুগ্রহ করে অন্য একটি MP4 ভিডিও অথবা Google Drive / YouTube লিংক দিন।',
      messageEn: 'Could not read this video file. Please try another MP4 clip or paste a Google Drive / YouTube link.',
    };
  }

  // Already within 15 MB and reasonable resolution
  if (file.size <= MAX_VIDEO_SIZE_BYTES && meta.height <= 720) {
    return {
      ok: true,
      file,
      blob: file,
      sizeBytes: file.size,
      originalSizeBytes: file.size,
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
      compressed: false,
      mimeType: file.type,
    };
  }

  // If clip is too long for safe mobile browser transcoding, fail fast with clear advice
  if (meta.duration > MAX_VIDEO_COMPRESS_DURATION_SEC && file.size > MAX_VIDEO_SIZE_BYTES) {
    return {
      ok: false,
      reason: 'exceeds_limit',
      originalSizeBytes: file.size,
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
      messageBn: VIDEO_LIMIT_MESSAGE_BN,
      messageEn: VIDEO_LIMIT_MESSAGE_EN,
    };
  }

  // Attempt client-side compression targeting 720p (or 480p if source > 25 MB) at ~1.2 Mbps
  const targetHeight = file.size > 25 * 1024 * 1024 ? 480 : 720;
  const targetBitrate = file.size > 25 * 1024 * 1024 ? 1_000_000 : 1_300_000;
  const compressedBlob = await transcodeVideoInBrowser(
    file,
    targetHeight,
    targetBitrate,
    meta.duration,
    onProgress
  );

  if (compressedBlob && compressedBlob.size > 0 && compressedBlob.size <= MAX_VIDEO_SIZE_BYTES) {
    const ext = compressedBlob.type.includes('mp4') ? 'mp4' : 'webm';
    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'video';
    const optimizedFile = new File([compressedBlob], `${baseName}_optimized.${ext}`, {
      type: compressedBlob.type || 'video/webm',
      lastModified: Date.now(),
    });
    const scale = meta.height > targetHeight ? targetHeight / meta.height : 1;
    return {
      ok: true,
      file: optimizedFile,
      blob: compressedBlob,
      sizeBytes: compressedBlob.size,
      originalSizeBytes: file.size,
      width: Math.round(meta.width * scale),
      height: Math.round(meta.height * scale),
      duration: meta.duration,
      compressed: true,
      mimeType: optimizedFile.type,
    };
  }

  // If original was already <= 15 MB (just > 720p), fall back cleanly to original
  if (file.size <= MAX_VIDEO_SIZE_BYTES) {
    return {
      ok: true,
      file,
      blob: file,
      sizeBytes: file.size,
      originalSizeBytes: file.size,
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
      compressed: false,
      mimeType: file.type,
    };
  }

  return {
    ok: false,
    reason: 'exceeds_limit',
    originalSizeBytes: file.size,
    width: meta.width,
    height: meta.height,
    duration: meta.duration,
    messageBn: VIDEO_LIMIT_MESSAGE_BN,
    messageEn: VIDEO_LIMIT_MESSAGE_EN,
  };
}
