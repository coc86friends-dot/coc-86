import React from 'react';
import { Building2, MapPin, Plus, Trash2 } from 'lucide-react';
import { Language, MemberChamber } from '../types';
import {
  getLocalizedFieldValue,
  t,
} from '../utils/translations';
import { TranslateButton } from './PWAInstallBanner';
import { TranslatePromiseCache, translateKeyIfBlank } from './OptionalFieldsSection';

const MAX_CHAMBERS = 20;
const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function toBanglaDigits(num: number): string {
  return String(num).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] || d);
}

export function isHighlightedChamberProfession(profession: string): boolean {
  const p = (profession || '').toLowerCase();
  if (!p) return false;
  return (
    p.includes('doctor') ||
    p.includes('physician') ||
    p.includes('surgeon') ||
    p.includes('dentist') ||
    p.includes('medical') ||
    p.includes('চিকিৎসক') ||
    p.includes('ডাক্তার') ||
    p.includes('lawyer') ||
    p.includes('advocate') ||
    p.includes('barrister') ||
    p.includes('attorney') ||
    p.includes('আইনজীবী') ||
    p.includes('অ্যাডভোকেট')
  );
}

export function normalizeChambers(raw?: MemberChamber[] | null): MemberChamber[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c) => c && typeof c === 'object')
    .map((c, idx) => ({
      id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `ch-${idx + 1}`,
      nameBn: typeof c.nameBn === 'string' ? c.nameBn : '',
      nameEn: typeof c.nameEn === 'string' ? c.nameEn : '',
      addressBn: typeof c.addressBn === 'string' ? c.addressBn : '',
      addressEn: typeof c.addressEn === 'string' ? c.addressEn : '',
    }));
}

export async function resolveChambersBeforeSave(
  cacheRef: TranslatePromiseCache,
  chambers: MemberChamber[]
): Promise<MemberChamber[]> {
  const nonEmpty = chambers.filter(
    (c) =>
      c.nameBn.trim() ||
      c.nameEn.trim() ||
      c.addressBn.trim() ||
      c.addressEn.trim()
  );

  return Promise.all(
    nonEmpty.map(async (c, idx) => {
      const nameBn = c.nameBn.trim();
      let nameEn = c.nameEn.trim();
      const addressBn = c.addressBn.trim();
      let addressEn = c.addressEn.trim();

      if (nameBn && !nameEn) {
        nameEn = (await translateKeyIfBlank(cacheRef, `chamber-${c.id}-name`, nameBn)) || nameBn;
      }
      if (addressBn && !addressEn) {
        addressEn =
          (await translateKeyIfBlank(cacheRef, `chamber-${c.id}-addr`, addressBn)) || addressBn;
      }

      return {
        id: c.id || `ch-${Date.now()}-${idx}`,
        nameBn,
        nameEn,
        addressBn,
        addressEn,
      };
    })
  );
}

interface ChambersEditorProps {
  lang: Language;
  profession: string;
  chambers: MemberChamber[];
  cacheRef: TranslatePromiseCache;
  onChange: React.Dispatch<React.SetStateAction<MemberChamber[]>>;
  labelBn?: string;
  labelEn?: string;
}

export const ChambersEditor: React.FC<ChambersEditorProps> = ({
  lang,
  profession,
  chambers,
  cacheRef,
  onChange,
  labelBn = 'চেম্বার / অফিসের ঠিকানা',
  labelEn = 'Chamber / Office Locations',
}) => {
  const highlighted = isHighlightedChamberProfession(profession);

  const handleAddChamber = () => {
    const nextItem: MemberChamber = {
      id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nameBn: '',
      nameEn: '',
      addressBn: '',
      addressEn: '',
    };
    onChange((prev) => (prev.length >= MAX_CHAMBERS ? prev : [...prev, nextItem]));
  };

  const handleRemoveChamber = (id: string) => {
    onChange((prev) => prev.filter((c) => c.id !== id));
  };

  const updateChamberField = (
    id: string,
    field: 'nameBn' | 'nameEn' | 'addressBn' | 'addressEn',
    value: string,
    onlyIfEmpty = false
  ) => {
    onChange((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        if (onlyIfEmpty && c[field].trim()) return c;
        return { ...c, [field]: value };
      })
    );
  };

  const handleAutoTranslateOnBlur = async (
    id: string,
    bnVal: string,
    enField: 'nameEn' | 'addressEn',
    currentEn: string
  ) => {
    if (!bnVal.trim() || currentEn.trim()) return;
    const translated = await translateKeyIfBlank(
      cacheRef,
      `chamber-${id}-${enField}`,
      bnVal
    );
    if (translated && translated.trim()) {
      updateChamberField(id, enField, translated.trim(), true);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
        highlighted
          ? 'bg-emerald-50/70 border-[#116530]/35'
          : 'bg-slate-50/70 border-slate-200'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[#116530] flex items-center gap-2">
            <Building2 className="w-4 h-4 shrink-0" />
            <span>
              {t(lang, `${labelBn} (ঐচ্ছিক)`, `${labelEn} (Optional)`)}
            </span>
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            {highlighted
              ? t(
                  lang,
                  'চিকিৎসক ও আইনজীবীরা তাঁদের এক বা একাধিক চেম্বার, ক্লিনিক বা অফিসের ঠিকানা ও রোগী/সাক্ষাতের সময়সূচী যুক্ত করতে পারবেন।',
                  'Doctors and Lawyers can list one or more chambers, clinics, or offices with visiting hours.'
                )
              : t(
                  lang,
                  'প্রয়োজনে এক বা একাধিক চেম্বার বা অফিসের ঠিকানা ও সময়সূচী যুক্ত করতে পারেন।',
                  'Optionally add one or more chamber or office locations with visiting hours.'
                )}
          </p>
        </div>
        {chambers.length === 0 && (
          <button
            type="button"
            onClick={handleAddChamber}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-xs sm:text-sm font-semibold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'চেম্বার যোগ করুন', 'Add Chamber')}</span>
          </button>
        )}
      </div>

      {chambers.length > 0 && (
        <div className="space-y-4">
          {chambers.map((chamber, idx) => (
            <div
              key={chamber.id}
              className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-[#0F294A] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D95D24]" />
                  {t(
                    lang,
                    `চেম্বার ${toBanglaDigits(idx + 1)}`,
                    `Chamber ${idx + 1}`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveChamber(chamber.id)}
                  aria-label={t(
                    lang,
                    `চেম্বার ${toBanglaDigits(idx + 1)} মুছুন`,
                    `Remove Chamber ${idx + 1}`
                  )}
                  title={t(lang, 'মুছুন', 'Remove')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'মুছুন', 'Remove')}</span>
                </button>
              </div>

              {/* Chamber / Institution Name (BN + EN) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(
                      lang,
                      'চেম্বার / প্রতিষ্ঠানের নাম (বাংলা)',
                      'Chamber / Clinic / Hospital Name (Bengali)'
                    )}
                  </label>
                  <input
                    type="text"
                    value={chamber.nameBn}
                    onChange={(e) => updateChamberField(chamber.id, 'nameBn', e.target.value)}
                    onBlur={() =>
                      void handleAutoTranslateOnBlur(
                        chamber.id,
                        chamber.nameBn,
                        'nameEn',
                        chamber.nameEn
                      )
                    }
                    placeholder={t(
                      lang,
                      'যেমন: শেভরন ক্লিনিক্যাল ল্যাবরেটরি',
                      'e.g. Chevron Clinical Laboratory'
                    )}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Chamber / Hospital Name (English)
                    </label>
                    <TranslateButton
                      sourceText={chamber.nameBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={(val) =>
                        updateChamberField(chamber.id, 'nameEn', val)
                      }
                    />
                  </div>
                  <input
                    type="text"
                    value={chamber.nameEn}
                    onChange={(e) => updateChamberField(chamber.id, 'nameEn', e.target.value)}
                    placeholder={t(
                      lang,
                      'ফাঁকা রাখলে স্বয়ংক্রিয় অনুবাদ হবে',
                      'Auto-translated if left blank'
                    )}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>
              </div>

              {/* Address & Visiting Hours (BN + EN Multi-line) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(
                      lang,
                      'ঠিকানা ও সময়সূচী (বাংলা)',
                      'Address & Visiting Hours (Bengali)'
                    )}
                  </label>
                  <textarea
                    rows={3}
                    value={chamber.addressBn}
                    onChange={(e) =>
                      updateChamberField(chamber.id, 'addressBn', e.target.value)
                    }
                    onBlur={() => {
                      if (!chamber.addressBn.trim() || chamber.addressEn.trim()) return;
                      void translateKeyIfBlank(
                        cacheRef,
                        `chamber-${chamber.id}-addr`,
                        chamber.addressBn
                      ).then((res) => {
                        if (res) updateChamberField(chamber.id, 'addressEn', res, true);
                      });
                    }}
                    placeholder={t(
                      lang,
                      'রুম নং, রোড, এলাকা\nসময়: শনি–বৃহস্পতি বিকাল ৫টা–রাত ৯টা',
                      'Room No., Road, Area\nHours: Sat–Thu, 5:00 PM – 9:00 PM'
                    )}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Address &amp; Visiting Hours (English)
                    </label>
                    <TranslateButton
                      sourceText={chamber.addressBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={(val) =>
                        updateChamberField(chamber.id, 'addressEn', val)
                      }
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={chamber.addressEn}
                    onChange={(e) =>
                      updateChamberField(chamber.id, 'addressEn', e.target.value)
                    }
                    placeholder={t(
                      lang,
                      'ফাঁকা রাখলে স্বয়ংক্রিয় অনুবাদ হবে',
                      'Auto-translated if left blank'
                    )}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>
              </div>
            </div>
          ))}

          {chambers.length < MAX_CHAMBERS && (
            <button
              type="button"
              onClick={handleAddChamber}
              className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2.5 rounded-lg border border-dashed border-[#116530] bg-white hover:bg-emerald-50 text-[#116530] text-sm font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {t(lang, 'আরও একটি চেম্বার যোগ করুন', 'Add Another Chamber')}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface ChambersDisplayListProps {
  lang: Language;
  chambers?: MemberChamber[];
  labelBn?: string;
  labelEn?: string;
  embedded?: boolean;
}

export const ChambersDisplayList: React.FC<ChambersDisplayListProps> = ({
  lang,
  chambers,
  labelBn = 'চেম্বার / অফিসের ঠিকানা',
  labelEn = 'Chamber / Office Locations',
  embedded = false,
}) => {
  const valid = normalizeChambers(chambers).filter(
    (c) =>
      c.nameBn.trim() ||
      c.nameEn.trim() ||
      c.addressBn.trim() ||
      c.addressEn.trim()
  );
  if (valid.length === 0) return null;

  return (
    <div className={embedded ? 'space-y-2.5' : 'pt-4 border-t border-slate-200 space-y-3'}>
      <h3 className={embedded ? 'text-slate-500 text-sm flex items-center gap-1.5' : 'text-sm font-semibold text-[#116530] flex items-center gap-1.5'}>
        <Building2 className={embedded ? 'w-3.5 h-3.5 text-[#116530]' : 'w-4 h-4 text-[#116530]'} />
        <span>{t(lang, labelBn, labelEn)}</span>
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {valid.map((chamber, idx) => {
          const name = getLocalizedFieldValue(lang, chamber.nameBn, chamber.nameEn);
          const address = getLocalizedFieldValue(
            lang,
            chamber.addressBn,
            chamber.addressEn
          );
          return (
            <div
              key={chamber.id}
              className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-sm text-[#0F294A] leading-snug">
                  {name ||
                    t(
                      lang,
                      `চেম্বার ${toBanglaDigits(idx + 1)}`,
                      `Chamber ${idx + 1}`
                    )}
                </p>
                {valid.length > 1 && (
                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-semibold text-[#116530] tabular-nums">
                    {t(
                      lang,
                      `চেম্বার ${toBanglaDigits(idx + 1)}`,
                      `#${idx + 1}`
                    )}
                  </span>
                )}
              </div>
              {address && (
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                  {address}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
