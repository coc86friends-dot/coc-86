import React, { useState } from 'react';
import { Pencil, Save, X } from 'lucide-react';
import { Language, SiteConfig } from '../types';
import { t } from '../utils/translations';
import { Coc86Crest } from '../components/Coc86Crest';
import { TranslateButton } from '../components/PWAInstallBanner';

interface LogoPageProps {
  lang: Language;
  siteConfig: SiteConfig;
  isAdmin: boolean;
  onSaveConfig: (updated: SiteConfig) => Promise<void>;
}

const KNOWN_HEADING_PREFIXES = [
  // English headings
  'structure of the symbol',
  'shape of the symbol',
  'shadow beneath the heart',
  'boys (not girls), more than two',
  'colors of the symbol',
  'colours of the symbol',
  'rhythm of friendship',
  // Bengali headings (nukta-normalized)
  'প্রতীকের গঠন',
  'লোগোর গঠন',
  'চিহ্নের গঠন',
  'প্রতীকটির গঠন',
  'লোগোটির গঠন',
  'প্রতীকের আকার',
  'লোগোর আকার',
  'প্রতীকের আকৃতি',
  'লোগোর আকৃতি',
  'প্রতীকটির আকার',
  'লোগোটির আকার',
  'প্রতীকটির আকৃতি',
  'লোগোটির আকৃতি',
  'চিহ্নের আকার',
  'চিহ্নের আকৃতি',
  'হৃদয়ের নিচে ছায়া',
  'হৃদয়ের নিচের ছায়া',
  'হার্টের নিচে ছায়া',
  'হার্টের নিচের ছায়া',
  'হৃদপিণ্ডের নিচে ছায়া',
  'হৃদপিণ্ডের নিচের ছায়া',
  'ভালোবাসার নিচে ছায়া',
  'ভালোবাসার নিচের ছায়া',
  'হৃদয়ের তলে ছায়া',
  'প্রতীকের রঙ',
  'প্রতীকের রং',
  'লোগোর রঙ',
  'লোগোর রং',
  'প্রতীকটির রঙ',
  'প্রতীকটির রং',
  'লোগোটির রঙ',
  'লোগোটির রং',
  'চিহ্নের রঙ',
  'চিহ্নের রং',
  'প্রতীকের বর্ণ',
  'লোগোর বর্ণ',
  'বন্ধুত্বের ছন্দ',
  'বন্ধুত্বের সুর',
  'রিদম অব ফ্রেন্ডশিপ',
];

const CREDIT_PREFIXES = [
  'created by',
  'designed by',
  'developed by',
  'নির্মাতা',
  'তৈরি করেছেন',
  'তৈরী করেছেন',
  'সৃষ্টিকর্তা',
  'ডিজাইন করেছেন',
  'নকশা করেছেন',
  'কৃতিত্বে',
  'রচয়িতা',
  'ধারণা ও নকশা',
  'নকশা ও নির্মাণ',
  'ডিজাইন ও নির্মাণ',
  'পরিকল্পনা ও নকশা',
  'প্রস্তুতকারক',
  'রূপকার',
  'ডেভেলপড বাই',
];

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\u200B|\u200C|\u200D/g, '')
    .replace(/\u09AF\u09BC/g, '\u09DF') // য + ় -> য়
    .replace(/\u09A1\u09BC/g, '\u09DC') // ড + ় -> ড়
    .replace(/\u09A2\u09BC/g, '\u09DD') // ঢ + ় -> ঢ়
    .replace(/ো/g, 'ো')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isBulletLine(line: string): boolean {
  return /^(\s*(--|[-–—•*·]))/.test(line);
}

function isCreditLine(line: string): boolean {
  const norm = normalizeForMatch(line);
  if (CREDIT_PREFIXES.some((prefix) => norm.startsWith(normalizeForMatch(prefix)))) {
    return true;
  }
  if (
    norm.length <= 120 &&
    (norm.includes('mostafizur rahman tuhin') ||
      norm.includes(normalizeForMatch('মোস্তাফিজুর রহমান তুহিন')))
  ) {
    return true;
  }
  return false;
}

function isKnownHeadingLine(trimmed: string): boolean {
  const norm = normalizeForMatch(trimmed);
  const withoutTrailingColon = norm.replace(/\s*[:ঃ]\s*$/, '').trim();
  if (
    KNOWN_HEADING_PREFIXES.some(
      (h) => withoutTrailingColon === normalizeForMatch(h)
    )
  ) {
    return true;
  }
  // Bengali "ছেলে (মেয়ে নয়), দুইয়ের বেশি:" variations
  if (
    norm.includes('ছেলে') &&
    (norm.includes(normalizeForMatch('মেয়ে নয়')) ||
      norm.includes(normalizeForMatch('দুইয়ের বেশি')) ||
      norm.includes(normalizeForMatch('দুয়ের বেশি')) ||
      norm.includes(normalizeForMatch('দুজনের বেশি')) ||
      norm.includes(normalizeForMatch("দু'জনের বেশি")) ||
      norm.includes(normalizeForMatch('দুইয়ের অধিক')) ||
      norm.includes(normalizeForMatch('দুয়ের অধিক')) ||
      norm.includes(normalizeForMatch('দুজনের অধিক')) ||
      norm.includes(normalizeForMatch('দুই জনের বেশি')))
  ) {
    return true;
  }
  // Standalone short heading label ending in colon (excluding notes/credits)
  if (
    /[:ঃ]\s*$/.test(trimmed) &&
    trimmed.length <= 70 &&
    !/^(note|বিঃদ্রঃ|বি\.দ্র\.|নোট)\s*[:ঃ]?/i.test(trimmed)
  ) {
    return true;
  }
  return false;
}

function splitInlineHeading(line: string): { label: string; rest: string } | null {
  const colonIdx = line.search(/[:ঃ]/);
  if (colonIdx === -1) return null;
  const labelPart = line.slice(0, colonIdx + 1);
  const restPart = line.slice(colonIdx + 1);
  if (!restPart.trim()) return null;

  const normLabel = normalizeForMatch(labelPart).replace(/\s*[:ঃ]\s*$/, '').trim();
  const matchesKnown = KNOWN_HEADING_PREFIXES.some(
    (h) => normLabel === normalizeForMatch(h)
  );
  if (matchesKnown) {
    return { label: labelPart, rest: restPart };
  }
  return null;
}

export const LogoPage: React.FC<LogoPageProps> = ({
  lang,
  siteConfig,
  isAdmin,
  onSaveConfig,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SiteConfig>(siteConfig);
  const [saving, setSaving] = useState(false);

  const openEdit = () => {
    setDraft(siteConfig);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const bodyText = lang === 'bn' ? siteConfig.logoBodyBn : siteConfig.logoBodyEn;
  const paragraphs = bodyText.split(/\n+/).filter(Boolean);

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'আমাদের পরিচয় ও প্রতীক', 'Emblem & Identity')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A] headline-balance">
            {t(lang, siteConfig.logoTitleBn, siteConfig.logoTitleEn)}
          </h1>
        </div>
        {isAdmin && !editing && (
          <button
            onClick={openEdit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] transition-colors cursor-pointer shrink-0"
          >
            <Pencil className="w-4 h-4" />
            {t(lang, 'লোগো ও ব্যাখ্যা সম্পাদনা', 'Edit Logo & Text')}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t(lang, 'অফিশিয়াল লোগো ছবির URL (ঐচ্ছিক)', 'Custom Official Logo Image URL (Optional)')}
            </label>
            <input
              type="url"
              placeholder="https://... (leave blank to use default COC 86 crest)"
              value={draft.logoUrl || ''}
              onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">শিরোনাম (বাংলা)</label>
              <input
                type="text"
                required
                value={draft.logoTitleBn}
                onChange={(e) => setDraft({ ...draft, logoTitleBn: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-700">Title (English)</label>
                <TranslateButton
                  sourceText={draft.logoTitleBn}
                  sourceLang="bn"
                  targetLang="en"
                  onTranslated={(val) => setDraft({ ...draft, logoTitleEn: val })}
                />
              </div>
              <input
                type="text"
                required
                value={draft.logoTitleEn}
                onChange={(e) => setDraft({ ...draft, logoTitleEn: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700">ব্যাখ্যা (বাংলা)</label>
              <TranslateButton
                sourceText={draft.logoBodyEn}
                sourceLang="en"
                targetLang="bn"
                onTranslated={(val) => setDraft({ ...draft, logoBodyBn: val })}
              />
            </div>
            <textarea
              rows={8}
              required
              value={draft.logoBodyBn}
              onChange={(e) => setDraft({ ...draft, logoBodyBn: e.target.value })}
              className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-base leading-relaxed"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700">Symbolism Text (English)</label>
              <TranslateButton
                sourceText={draft.logoBodyBn}
                sourceLang="bn"
                targetLang="en"
                onTranslated={(val) => setDraft({ ...draft, logoBodyEn: val })}
              />
            </div>
            <textarea
              rows={8}
              required
              value={draft.logoBodyEn}
              onChange={(e) => setDraft({ ...draft, logoBodyEn: e.target.value })}
              className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-base leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'সংরক্ষণ করুন', 'Save Changes')}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Large Crest Display */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-8 md:p-10 flex flex-col items-center text-center">
            <Coc86Crest logoUrl={siteConfig.logoUrl} size={248} />
            <h2 className="mt-6 font-display text-2xl font-bold text-[#116530]">
              COC 86
            </h2>
            <p className="text-base font-semibold text-slate-800 mt-1">
              Club of Chittagong Collegiates 86
            </p>
            <p className="text-sm text-[#7A1C24] italic font-medium mt-1">
              Rhythm of Friendship · ESTD 2011
            </p>

            {/* Palette Legend */}
            <div className="mt-7 w-full pt-6 border-t border-slate-200 flex flex-wrap items-center justify-center gap-4 text-xs font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-sm bg-[#116530]" />
                <span className="text-slate-700">#116530</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-sm bg-[#D95D24]" />
                <span className="text-slate-700">#D95D24</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-sm bg-[#7A1C24]" />
                <span className="text-slate-700">#7A1C24</span>
              </div>
            </div>
          </div>

          {/* Symbolism Narrative */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-8 md:p-10 space-y-4">
            {paragraphs.map((line, i) => {
              const trimmed = line.trim();

              if (isCreditLine(trimmed)) {
                return (
                  <p key={i} className="text-sm italic text-slate-500 leading-[1.8]">
                    {line}
                  </p>
                );
              }

              if (!isBulletLine(line)) {
                if (isKnownHeadingLine(trimmed)) {
                  return (
                    <p key={i} className="text-[17px] font-bold text-slate-900 leading-[1.8]">
                      {line}
                    </p>
                  );
                }

                const inlineHeading = splitInlineHeading(line);
                if (inlineHeading) {
                  return (
                    <p key={i} className="text-[17px] text-slate-700 leading-[1.8]">
                      <span className="font-bold text-slate-900">{inlineHeading.label}</span>
                      {inlineHeading.rest}
                    </p>
                  );
                }
              }

              return (
                <p key={i} className="text-[17px] text-slate-700 leading-[1.8]">
                  {line}
                </p>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
