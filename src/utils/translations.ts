import {
  BuiltInOptionalFieldKey,
  CustomFieldType,
  FormConfig,
  Language,
  ProfessionOption,
} from '../types';
import { processProfileImage } from './mediaOptimizer';

export const BUILT_IN_OPTIONAL_FIELDS: {
  key: BuiltInOptionalFieldKey;
  labelBn: string;
  labelEn: string;
  placeholderBn?: string;
  placeholderEn?: string;
  fullWidth?: boolean;
}[] = [
  {
    key: 'designation',
    labelBn: 'পদবী / প্রতিষ্ঠান',
    labelEn: 'Designation / Organization',
    placeholderBn: 'যেমন: অধ্যাপক, পরিচালক...',
    placeholderEn: 'e.g. Professor, Director...',
    fullWidth: true,
  },
  {
    key: 'chambers',
    labelBn: 'চেম্বার / অফিসের ঠিকানা',
    labelEn: 'Chamber / Office Locations',
    fullWidth: true,
  },
  {
    key: 'spouseName',
    labelBn: 'স্ত্রীর নাম',
    labelEn: "Spouse's Name",
  },
  {
    key: 'sonName',
    labelBn: 'ছেলের নাম',
    labelEn: "Son's Name",
  },
  {
    key: 'daughterName',
    labelBn: 'মেয়ের নাম',
    labelEn: "Daughter's Name",
  },
];

export const PROFESSION_OPTIONS: ProfessionOption[] = [
  { value: 'Doctor', en: 'Doctor', bn: 'চিকিৎসক' },
  { value: 'Engineer', en: 'Engineer', bn: 'প্রকৌশলী' },
  { value: 'Businessman', en: 'Businessman', bn: 'ব্যবসায়ী' },
  { value: 'Service Holder', en: 'Service Holder', bn: 'চাকরিজীবী' },
  { value: 'Entrepreneur', en: 'Entrepreneur', bn: 'উদ্যোক্তা' },
  { value: 'Teacher', en: 'Teacher', bn: 'শিক্ষক' },
  { value: 'Others', en: 'Others', bn: 'অন্যান্য' },
];

export const DEFAULT_FORM_CONFIG: FormConfig = {
  professions: PROFESSION_OPTIONS,
  customFields: [],
  hiddenBuiltInFields: [],
  optionalFieldOrder: [],
  builtInFieldLabels: {},
  creativeCategoryOrder: ['book', 'app', 'channel'],
};

export interface UnifiedOptionalField {
  id: string;
  isBuiltIn: boolean;
  builtInKey?: BuiltInOptionalFieldKey;
  labelBn: string;
  labelEn: string;
  type: CustomFieldType;
  placeholderBn?: string;
  placeholderEn?: string;
}

export function getOrderedOptionalFields(
  hiddenBuiltInFields: BuiltInOptionalFieldKey[] = [],
  customFields: FormConfig['customFields'] = [],
  optionalFieldOrder: string[] = [],
  builtInFieldLabels: Record<string, { labelBn: string; labelEn: string }> = {}
): UnifiedOptionalField[] {
  const hiddenSet = new Set(hiddenBuiltInFields);

  const builtIns: UnifiedOptionalField[] = BUILT_IN_OPTIONAL_FIELDS
    .filter((b) => !hiddenSet.has(b.key))
    .map((b) => ({
      id: b.key,
      isBuiltIn: true,
      builtInKey: b.key,
      labelBn: builtInFieldLabels[b.key]?.labelBn?.trim() || b.labelBn,
      labelEn: builtInFieldLabels[b.key]?.labelEn?.trim() || b.labelEn,
      type: 'text',
      placeholderBn: b.placeholderBn,
      placeholderEn: b.placeholderEn,
    }));

  const customs: UnifiedOptionalField[] = customFields.map((c) => ({
    id: c.id,
    isBuiltIn: false,
    labelBn: c.labelBn,
    labelEn: c.labelEn,
    type: c.type,
  }));

  const byId = new Map<string, UnifiedOptionalField>();
  for (const item of [...builtIns, ...customs]) {
    byId.set(item.id, item);
  }

  const ordered: UnifiedOptionalField[] = [];
  for (const id of optionalFieldOrder) {
    const match = byId.get(id);
    if (match) {
      ordered.push(match);
      byId.delete(id);
    }
  }
  // If 'chambers' is active and wasn't part of a previously saved order,
  // place it by default right after 'designation' (before custom/other fields).
  const remainingChambers = byId.get('chambers');
  if (remainingChambers && optionalFieldOrder.length > 0 && !optionalFieldOrder.includes('chambers')) {
    const desigIdx = ordered.findIndex((item) => item.id === 'designation');
    if (desigIdx >= 0) {
      ordered.splice(desigIdx + 1, 0, remainingChambers);
    } else {
      ordered.unshift(remainingChambers);
    }
    byId.delete('chambers');
  }
  for (const remaining of byId.values()) {
    ordered.push(remaining);
  }
  return ordered;
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;

export function getProfessionLabel(
  prof: string,
  lang: Language,
  options: ProfessionOption[] = PROFESSION_OPTIONS
): string {
  const found = options.find(
    (p) =>
      p.value.toLowerCase() === prof.toLowerCase() ||
      p.en.toLowerCase() === prof.toLowerCase() ||
      p.bn === prof
  );
  return found ? (lang === 'bn' ? found.bn : found.en) : prof;
}

export function t(lang: Language, bn: string, en: string): string {
  return lang === 'bn' ? bn : en;
}

export function getLocalizedFieldValue(
  lang: Language,
  bnVal?: string,
  enVal?: string
): string {
  const bn = (bnVal || '').trim();
  const en = (enVal || '').trim();
  if (lang === 'en') return en || bn;
  return bn || en;
}

export function isValidSafeUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{6,})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{6,})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{6,})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,})/,
    /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{6,})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const looseFileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (looseFileMatch?.[1] && trimmed.includes('google.com')) return looseFileMatch[1];
  const openIdMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (
    openIdMatch?.[1] &&
    (trimmed.includes('drive.google.com') || trimmed.includes('drive.usercontent.google.com'))
  ) {
    return openIdMatch[1];
  }
  return null;
}

export function getVideoAutoThumbnailUrl(rawUrl: string): string | null {
  if (!rawUrl || rawUrl.includes('Sample') || rawUrl.includes('COC86')) return null;
  const ytId = extractYouTubeVideoId(rawUrl);
  if (ytId) return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  const driveId = extractGoogleDriveFileId(rawUrl);
  if (driveId) return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1000`;
  return null;
}

export function getVideoPlayerEmbedUrl(
  rawUrl: string,
  storedEmbedUrl?: string
): string | null {
  const ytId = extractYouTubeVideoId(rawUrl);
  if (ytId && !ytId.includes('Sample') && !ytId.includes('COC86')) {
    return `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`;
  }
  const driveId = extractGoogleDriveFileId(rawUrl);
  if (driveId && !driveId.includes('Sample') && !driveId.includes('COC86')) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }
  if (
    storedEmbedUrl &&
    storedEmbedUrl.startsWith('https://') &&
    !storedEmbedUrl.includes('Sample') &&
    !storedEmbedUrl.includes('COC86')
  ) {
    const storedYt = extractYouTubeVideoId(storedEmbedUrl);
    if (storedYt) {
      return `https://www.youtube.com/embed/${storedYt}?autoplay=1&rel=0`;
    }
    return storedEmbedUrl;
  }
  return null;
}

export function extractGoogleDriveEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const driveId = extractGoogleDriveFileId(rawUrl);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }
  const ytId = extractYouTubeVideoId(rawUrl);
  if (ytId) {
    return `https://www.youtube.com/embed/${ytId}`;
  }
  return null;
}

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export const APPROVAL_WHATSAPP_MESSAGE =
  'অভিনন্দন! তুমি নিবন্ধিত হয়েছো। এখন লগইন করে পোর্টালে প্রবেশ করো এবং নিজের প্রোফাইল আরো আপডেট করো।\n* এডমিন';

export function normalizeWhatsAppDigits(phone: string): string {
  const ascii = phone.replace(/[০-৯]/g, (d) => BENGALI_TO_ASCII_DIGITS[d] ?? d);
  let digits = ascii.replace(/[^0-9]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `88${digits}`;
  } else if (digits.length === 10 && digits.startsWith('1')) {
    digits = `880${digits}`;
  }
  return digits;
}

export function formatWhatsAppLink(phone: string, text?: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const base = `https://wa.me/${digits}`;
  if (text && text.length > 0) {
    return `${base}?text=${encodeURIComponent(text)}`;
  }
  return base;
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Engr\.|Prof\.|Late|Syed)\s+/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '86';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

async function safeReadJson(res: Response): Promise<unknown> {
  const raw = await res.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function splitIntoChunks(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf('\n', maxLen);
    if (splitIdx < maxLen * 0.4) {
      splitIdx = remaining.lastIndexOf(' ', maxLen);
    }
    if (splitIdx <= 0) {
      splitIdx = maxLen;
    }
    chunks.push(remaining.slice(0, splitIdx));
    remaining = remaining.slice(splitIdx).replace(/^ /, '');
  }
  if (remaining.length > 0) {
    chunks.push(remaining);
  }
  return chunks;
}

async function translateViaGooglePublic(
  text: string,
  sourceLang: Language,
  targetLang: Language
): Promise<string> {
  const chunks = splitIntoChunks(text, 1400);
  const translatedParts: string[] = [];

  for (const chunk of chunks) {
    if (!chunk.trim()) {
      translatedParts.push(chunk);
      continue;
    }
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sourceLang
    )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(chunk)}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Google Translate HTTP ${res.status}`);
    }
    const data = await safeReadJson(res);
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Unexpected Google Translate response');
    }
    const part = data[0]
      .map((entry: unknown) => (Array.isArray(entry) && typeof entry[0] === 'string' ? entry[0] : ''))
      .join('');
    if (!part) {
      throw new Error('Empty Google Translate result');
    }
    translatedParts.push(part);
  }

  return translatedParts.join('');
}

async function translateViaMyMemory(
  text: string,
  sourceLang: Language,
  targetLang: Language
): Promise<string> {
  const lines = text.split('\n');
  const translatedLines: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      translatedLines.push(line);
      continue;
    }
    const chunks = splitIntoChunks(line, 420);
    const translatedChunks: string[] = [];

    for (const chunk of chunks) {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        chunk
      )}&langpair=${encodeURIComponent(`${sourceLang}|${targetLang}`)}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`MyMemory HTTP ${res.status}`);
      }
      const data = (await safeReadJson(res)) as {
        responseStatus?: number | string;
        responseData?: { translatedText?: string };
      } | null;
      const candidate = data?.responseData?.translatedText;
      if (
        !candidate ||
        typeof candidate !== 'string' ||
        Number(data?.responseStatus) >= 400 ||
        candidate.toUpperCase().startsWith('MYMEMORY WARNING') ||
        candidate.toUpperCase().startsWith('QUERY LENGTH LIMIT')
      ) {
        throw new Error('Invalid MyMemory response');
      }
      translatedChunks.push(candidate);
    }

    translatedLines.push(translatedChunks.join(' '));
  }

  return translatedLines.join('\n');
}

export async function requestSmartTranslation(
  text: string,
  sourceLang: Language,
  targetLang: Language
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (sourceLang === targetLang) return text;

  try {
    return await translateViaGooglePublic(text, sourceLang, targetLang);
  } catch {
    try {
      return await translateViaMyMemory(text, sourceLang, targetLang);
    } catch {
      throw new Error('Auto-translation is temporarily unavailable. Please try again.');
    }
  }
}

export function getSafeAvatarSrc(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (isValidSafeUrl(trimmed)) {
    return trimmed;
  }
  return null;
}

export async function compressImageToDataUrl(
  file: File,
  _maxSize = 400
): Promise<string> {
  const result = await processProfileImage(file);
  return result.dataUrl;
}
