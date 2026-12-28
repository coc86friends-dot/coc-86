import React, { useEffect, useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Language } from '../types';
import { getLocalizedFieldValue, t } from '../utils/translations';
import { TranslateButton } from './PWAInstallBanner';
import type { TranslatePromiseCache } from './OptionalFieldsSection';
import { translateKeyIfBlank } from './OptionalFieldsSection';

const MAX_ITEMS = 50;
const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaNumber(num: number): string {
  return String(num).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] || d);
}

export type RepeatableChildKind = 'son' | 'daughter' | null;

/**
 * Detects whether a built-in or custom optional profile field represents
 * Son (পুত্র / ছেলে / Son) or Daughter (কন্যা / মেয়ে / Daughter).
 */
export function detectRepeatableChildKind(field: {
  id?: string;
  builtInKey?: string;
  labelBn?: string;
  labelEn?: string;
}): RepeatableChildKind {
  const key = (field.builtInKey || '').toLowerCase();
  if (key === 'sonname') return 'son';
  if (key === 'daughtername') return 'daughter';

  const id = (field.id || '').toLowerCase();
  const bn = (field.labelBn || '').toLowerCase();
  const en = (field.labelEn || '').toLowerCase();

  if (
    id === 'sonname' ||
    bn.includes('পুত্র') ||
    bn.includes('ছেলে') ||
    /\bson('?s)?\b/i.test(en)
  ) {
    return 'son';
  }
  if (
    id === 'daughtername' ||
    bn.includes('কন্যা') ||
    bn.includes('মেয়ে') ||
    bn.includes('মেয়ে') ||
    /\bdaughter('?s)?\b/i.test(en)
  ) {
    return 'daughter';
  }
  return null;
}

export interface NameEntryPair {
  bn: string;
  en: string;
}

/**
 * Splits newline-delimited Bengali & English strings into aligned entry pairs.
 * Always preserves trailing empty rows if present during editing, and returns
 * at least 1 blank row so the form shows 1 paired input by default.
 */
export function splitNameEntries(bnRaw?: string, enRaw?: string): NameEntryPair[] {
  const bnLines = (bnRaw || '').split(/\r?\n/);
  const enLines = (enRaw || '').split(/\r?\n/);
  const count = Math.max(bnLines.length, enLines.length, 1);
  const rows: NameEntryPair[] = [];
  for (let i = 0; i < count; i++) {
    rows.push({
      bn: bnLines[i] ?? '',
      en: enLines[i] ?? '',
    });
  }
  return rows;
}

export function joinNameEntries(entries: NameEntryPair[]): { bn: string; en: string } {
  return {
    bn: entries.map((e) => e.bn).join('\n'),
    en: entries.map((e) => e.en).join('\n'),
  };
}

/**
 * Returns non-empty localized names for display on Profile / Directory cards.
 * Works identically for legacy single-string records and multi-line records.
 */
export function getLocalizedNameEntries(
  lang: Language,
  bnRaw?: string,
  enRaw?: string
): string[] {
  return splitNameEntries(bnRaw, enRaw)
    .map((pair) => getLocalizedFieldValue(lang, pair.bn, pair.en).trim())
    .filter((name) => name.length > 0);
}

/**
 * Formats multiple names as numbered lines (১. ..., ২. ... in BN; 1. ..., 2. ... in EN)
 * or returns the single name cleanly when there is only 1 entry.
 */
export function formatDisplayNameList(
  lang: Language,
  bnRaw?: string,
  enRaw?: string
): string {
  const list = getLocalizedNameEntries(lang, bnRaw, enRaw);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  return list
    .map((name, idx) =>
      lang === 'bn' ? `${toBanglaNumber(idx + 1)}. ${name}` : `${idx + 1}. ${name}`
    )
    .join('\n');
}

/**
 * Strips completely empty rows and auto-translates each BN-only row to EN before saving.
 */
export async function resolveRepeatableNamePair(
  cacheRef: TranslatePromiseCache,
  cachePrefix: string,
  bnRaw: string,
  enRaw: string
): Promise<{ bn: string; en: string }> {
  const nonEmpty = splitNameEntries(bnRaw, enRaw)
    .map((row) => ({ bn: row.bn.trim(), en: row.en.trim() }))
    .filter((row) => row.bn.length > 0 || row.en.length > 0);

  if (nonEmpty.length === 0) {
    return { bn: '', en: '' };
  }

  await Promise.all(
    nonEmpty.map(async (row, idx) => {
      if (row.bn && !row.en) {
        try {
          row.en = await translateKeyIfBlank(cacheRef, `${cachePrefix}:${idx}`, row.bn);
        } catch {
          // Keep English empty rather than blocking save
        }
      }
    })
  );

  return {
    bn: nonEmpty.map((r) => r.bn).join('\n'),
    en: nonEmpty.map((r) => r.en).join('\n'),
  };
}

interface RepeatableNameFieldProps {
  lang: Language;
  labelBn: string;
  labelEn: string;
  itemLabelBn: string;
  itemLabelEn: string;
  addLabelBn: string;
  addLabelEn: string;
  valueBn: string;
  valueEn: string;
  placeholderBn?: string;
  placeholderEn?: string;
  inputClassName?: string;
  cacheRef: TranslatePromiseCache;
  cacheKeyPrefix: string;
  onChangeBn: (nextBn: string) => void;
  onChangeEn: (nextEn: string) => void;
}

export const RepeatableNameField: React.FC<RepeatableNameFieldProps> = ({
  lang,
  labelBn,
  labelEn,
  itemLabelBn,
  itemLabelEn,
  addLabelBn,
  addLabelEn,
  valueBn,
  valueEn,
  placeholderBn,
  placeholderEn,
  inputClassName = 'w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]',
  cacheRef,
  cacheKeyPrefix,
  onChangeBn,
  onChangeEn,
}) => {
  const entries = splitNameEntries(valueBn, valueEn);
  const latestRef = useRef({ valueBn, valueEn });
  useEffect(() => {
    latestRef.current = { valueBn, valueEn };
  }, [valueBn, valueEn]);

  const updateRow = (idx: number, langKey: 'bn' | 'en', val: string, onlyIfEmpty = false) => {
    const cleanVal = val.replace(/\r?\n/g, ' ');
    const current = splitNameEntries(latestRef.current.valueBn, latestRef.current.valueEn);
    while (current.length <= idx) {
      current.push({ bn: '', en: '' });
    }
    if (onlyIfEmpty && current[idx][langKey].trim()) return;
    current[idx] = { ...current[idx], [langKey]: cleanVal };
    const joined = joinNameEntries(current);
    latestRef.current = { valueBn: joined.bn, valueEn: joined.en };
    if (langKey === 'bn') onChangeBn(joined.bn);
    else onChangeEn(joined.en);
  };

  const handleAddRow = () => {
    const current = splitNameEntries(latestRef.current.valueBn, latestRef.current.valueEn);
    if (current.length >= MAX_ITEMS) return;
    const next = [...current, { bn: '', en: '' }];
    const joined = joinNameEntries(next);
    latestRef.current = { valueBn: joined.bn, valueEn: joined.en };
    onChangeBn(joined.bn);
    onChangeEn(joined.en);
  };

  const handleRemoveRow = (idx: number) => {
    const current = splitNameEntries(latestRef.current.valueBn, latestRef.current.valueEn);
    if (current.length <= 1) return;
    const next = current.filter((_, i) => i !== idx);
    const joined = joinNameEntries(next);
    latestRef.current = { valueBn: joined.bn, valueEn: joined.en };
    onChangeBn(joined.bn);
    onChangeEn(joined.en);
  };

  const handleBlurRow = async (idx: number, bnVal: string) => {
    const trimmed = bnVal.trim();
    if (!trimmed) return;
    const current = splitNameEntries(latestRef.current.valueBn, latestRef.current.valueEn);
    if ((current[idx]?.en || '').trim()) return;
    try {
      const translated = await translateKeyIfBlank(cacheRef, `${cacheKeyPrefix}:${idx}`, trimmed);
      if (translated) {
        updateRow(idx, 'en', translated, true);
      }
    } catch {
      // Handled gracefully on submit if user clicks Save
    }
  };

  return (
    <div className="space-y-2.5">
      {entries.map((entry, idx) => {
        const showNumber = entries.length > 1;
        const bnHeading = showNumber
          ? `${itemLabelBn} ${toBanglaNumber(idx + 1)} (বাংলা)`
          : `${labelBn} (বাংলা)`;
        const enHeading = showNumber
          ? `${itemLabelEn} ${idx + 1} (English)`
          : `${labelEn} (English)`;

        return (
          <div key={idx} className="space-y-1.5">
            {showNumber && idx > 0 && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  aria-label={t(
                    lang,
                    `${itemLabelBn} ${toBanglaNumber(idx + 1)} মুছুন`,
                    `Remove ${itemLabelEn} ${idx + 1}`
                  )}
                  title={t(lang, 'মুছুন', 'Remove')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-rose-600 hover:bg-rose-50 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'মুছুন', 'Remove')}</span>
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-200/80">
              <div>
                <div className="flex items-end min-h-[28px] mb-1">
                  <label className="block text-xs font-semibold text-slate-700 leading-snug">
                    {bnHeading}
                  </label>
                </div>
                <input
                  type="text"
                  value={entry.bn}
                  onChange={(e) => updateRow(idx, 'bn', e.target.value)}
                  onBlur={() => void handleBlurRow(idx, entry.bn)}
                  placeholder={placeholderBn || 'বাংলায় লিখুন'}
                  className={inputClassName}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 min-h-[28px] mb-1">
                  <label className="block text-xs font-semibold text-slate-700 leading-snug">
                    {enHeading}
                  </label>
                  <TranslateButton
                    sourceText={entry.bn}
                    sourceLang="bn"
                    targetLang="en"
                    onTranslated={(translated) => updateRow(idx, 'en', translated)}
                  />
                </div>
                <input
                  type="text"
                  value={entry.en}
                  onChange={(e) => updateRow(idx, 'en', e.target.value)}
                  placeholder={placeholderEn || 'Auto-translated if left blank'}
                  className={inputClassName}
                />
              </div>
            </div>
          </div>
        );
      })}

      {entries.length < MAX_ITEMS && (
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-dashed border-[#116530] bg-white hover:bg-emerald-50 text-[#116530] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t(lang, addLabelBn, addLabelEn)}</span>
        </button>
      )}
    </div>
  );
};
