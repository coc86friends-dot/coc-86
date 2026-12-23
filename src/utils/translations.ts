import { Language, ProfessionKey } from '../types';

export const PROFESSION_OPTIONS: { value: ProfessionKey; en: string; bn: string }[] = [
  { value: 'Doctor', en: 'Doctor', bn: 'চিকিৎসক' },
  { value: 'Engineer', en: 'Engineer', bn: 'প্রকৌশলী' },
  { value: 'Businessman', en: 'Businessman', bn: 'ব্যবসায়ী' },
  { value: 'Service Holder', en: 'Service Holder', bn: 'চাকরিজীবী' },
  { value: 'Entrepreneur', en: 'Entrepreneur', bn: 'উদ্যোক্তা' },
  { value: 'Teacher', en: 'Teacher', bn: 'শিক্ষক' },
  { value: 'Others', en: 'Others', bn: 'অন্যান্য' },
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;

export function getProfessionLabel(prof: ProfessionKey, lang: Language): string {
  const found = PROFESSION_OPTIONS.find((p) => p.value === prof);
  return found ? (lang === 'bn' ? found.bn : found.en) : prof;
}

export function t(lang: Language, bn: string, en: string): string {
  return lang === 'bn' ? bn : en;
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

export function extractGoogleDriveEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const fileMatch = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) {
    return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
  }
  const openIdMatch = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch && rawUrl.includes('drive.google.com')) {
    return `https://drive.google.com/file/d/${openIdMatch[1]}/preview`;
  }
  const ytMatch = rawUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }
  return null;
}

export function formatWhatsAppLink(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  return `https://wa.me/${digits}`;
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

export async function requestSmartTranslation(
  text: string,
  sourceLang: Language,
  targetLang: Language
): Promise<string> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, sourceLang, targetLang }),
  });
  const data = await res.json();
  if (!res.ok || !data.translatedText) {
    throw new Error(data.error || 'Auto-translation failed.');
  }
  return data.translatedText;
}
