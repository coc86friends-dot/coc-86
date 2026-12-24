import React, { useState } from 'react';
import { Pencil, Save, X, Plus, Trash2 } from 'lucide-react';
import { Language, SiteConfig, TimelineEntry } from '../types';
import { requestSmartTranslation, t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';
import { HERITAGE_IMAGES } from '../data/seedData';

const BN_DIGIT_MAP: Record<string, string> = {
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

function parseMilestoneYear(rawYear: string): number {
  if (!rawYear) return Number.POSITIVE_INFINITY;
  const normalized = rawYear.replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
  const match = normalized.match(/\d{1,4}/);
  return match ? Number(match[0]) : Number.POSITIVE_INFINITY;
}

function sortMilestonesAsc(items: TimelineEntry[] = []): TimelineEntry[] {
  return [...items].sort((a, b) => parseMilestoneYear(a.year) - parseMilestoneYear(b.year));
}

interface HistoryPageProps {
  lang: Language;
  siteConfig: SiteConfig;
  isAdmin: boolean;
  onSaveConfig: (updated: SiteConfig) => Promise<void>;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  lang,
  siteConfig,
  isAdmin,
  onSaveConfig,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SiteConfig>(siteConfig);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [dirtyBnTitles, setDirtyBnTitles] = useState<Set<string>>(new Set());
  const [dirtyBnDescs, setDirtyBnDescs] = useState<Set<string>>(new Set());
  const [manualEnTitles, setManualEnTitles] = useState<Set<string>>(new Set());
  const [manualEnDescs, setManualEnDescs] = useState<Set<string>>(new Set());

  const openEdit = () => {
    setDraft({
      ...siteConfig,
      timelineItems: sortMilestonesAsc(siteConfig.timelineItems || []),
    });
    setDirtyBnTitles(new Set());
    setDirtyBnDescs(new Set());
    setManualEnTitles(new Set());
    setManualEnDescs(new Set());
    setSaveNotice(null);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveNotice(null);
    try {
      const originalMap = new Map(
        (siteConfig.timelineItems || []).map((item) => [item.id, item])
      );
      let translationFailed = false;

      const translatedItems = await Promise.all(
        (draft.timelineItems || []).map(async (item) => {
          const original = originalMap.get(item.id);
          let titleEn = item.titleEn;
          let descriptionEn = item.descriptionEn;

          const shouldTranslateTitle =
            item.titleBn.trim().length > 0 &&
            (!titleEn.trim() ||
              (dirtyBnTitles.has(item.id) &&
                !manualEnTitles.has(item.id) &&
                titleEn === (original?.titleEn ?? '')));

          const shouldTranslateDesc =
            item.descriptionBn.trim().length > 0 &&
            (!descriptionEn.trim() ||
              (dirtyBnDescs.has(item.id) &&
                !manualEnDescs.has(item.id) &&
                descriptionEn === (original?.descriptionEn ?? '')));

          if (shouldTranslateTitle) {
            try {
              titleEn = await requestSmartTranslation(item.titleBn, 'bn', 'en');
            } catch {
              translationFailed = true;
            }
          }

          if (shouldTranslateDesc) {
            try {
              descriptionEn = await requestSmartTranslation(item.descriptionBn, 'bn', 'en');
            } catch {
              translationFailed = true;
            }
          }

          return {
            ...item,
            titleEn,
            descriptionEn,
          };
        })
      );

      const updatedConfig: SiteConfig = {
        ...draft,
        timelineItems: sortMilestonesAsc(translatedItems),
      };

      await onSaveConfig(updatedConfig);
      setDraft(updatedConfig);
      setDirtyBnTitles(new Set());
      setDirtyBnDescs(new Set());
      setManualEnTitles(new Set());
      setManualEnDescs(new Set());
      if (translationFailed) {
        setSaveNotice(
          t(
            lang,
            'মাইলফলক সংরক্ষণ হয়েছে, তবে কিছু স্বয়ংক্রিয় ইংরেজি অনুবাদ সম্পন্ন হয়নি। পুনরায় অনুবাদ বাটন ব্যবহার করুন।',
            'Milestones saved, though some automatic English translations could not be completed. Please try the Auto-Translate button.'
          )
        );
      } else {
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const addTimeline = () => {
    const newItem: TimelineEntry = {
      id: `tl-${Date.now()}`,
      year: '2026',
      titleEn: '',
      titleBn: '',
      descriptionEn: '',
      descriptionBn: '',
    };
    setDraft((prev) => ({
      ...prev,
      timelineItems: [...(prev.timelineItems || []), newItem],
    }));
  };

  const updateTimeline = (
    id: string,
    patch: Partial<TimelineEntry>,
    meta?: { source?: 'bn' | 'en' | 'auto' }
  ) => {
    if ('titleBn' in patch) {
      setDirtyBnTitles((prev) => new Set(prev).add(id));
    }
    if ('descriptionBn' in patch) {
      setDirtyBnDescs((prev) => new Set(prev).add(id));
    }
    if ('titleEn' in patch && (meta?.source === 'en' || meta?.source === 'auto')) {
      setManualEnTitles((prev) => new Set(prev).add(id));
    }
    if ('descriptionEn' in patch && (meta?.source === 'en' || meta?.source === 'auto')) {
      setManualEnDescs((prev) => new Set(prev).add(id));
    }
    setDraft((prev) => ({
      ...prev,
      timelineItems: (prev.timelineItems || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeTimeline = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      timelineItems: (prev.timelineItems || []).filter((item) => item.id !== id),
    }));
  };

  const sortedMilestones = sortMilestonesAsc(siteConfig.timelineItems || []);
  const bodyText = lang === 'bn' ? siteConfig.historyBodyBn : siteConfig.historyBodyEn;
  const paragraphs = bodyText.split(/\n\n+/).filter(Boolean);

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'আমাদের ঐতিহ্য · চট্টগ্রাম কলেজিয়েট স্কুল', 'Our Heritage · Chattogram Collegiate School')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A] headline-balance">
            {t(lang, siteConfig.historyTitleBn, siteConfig.historyTitleEn)}
          </h1>
        </div>

        {isAdmin && !editing && (
          <button
            onClick={openEdit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] transition-colors cursor-pointer shrink-0"
          >
            <Pencil className="w-4 h-4" />
            {t(lang, 'ইতিহাস সম্পাদনা', 'Edit History')}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                শিরোনাম (বাংলা)
              </label>
              <input
                type="text"
                required
                value={draft.historyTitleBn}
                onChange={(e) => setDraft({ ...draft, historyTitleBn: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-700">
                  Title (English)
                </label>
                <TranslateButton
                  sourceText={draft.historyTitleBn}
                  sourceLang="bn"
                  targetLang="en"
                  onTranslated={(val) => setDraft({ ...draft, historyTitleEn: val })}
                />
              </div>
              <input
                type="text"
                required
                value={draft.historyTitleEn}
                onChange={(e) => setDraft({ ...draft, historyTitleEn: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-700">
                  বিস্তারিত ইতিহাস (বাংলা)
                </label>
                <TranslateButton
                  sourceText={draft.historyBodyEn}
                  sourceLang="en"
                  targetLang="bn"
                  onTranslated={(val) => setDraft({ ...draft, historyBodyBn: val })}
                />
              </div>
              <textarea
                rows={8}
                required
                value={draft.historyBodyBn}
                onChange={(e) => setDraft({ ...draft, historyBodyBn: e.target.value })}
                className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-700">
                  Full History Narrative (English)
                </label>
                <TranslateButton
                  sourceText={draft.historyBodyBn}
                  sourceLang="bn"
                  targetLang="en"
                  onTranslated={(val) => setDraft({ ...draft, historyBodyEn: val })}
                />
              </div>
              <textarea
                rows={8}
                required
                value={draft.historyBodyEn}
                onChange={(e) => setDraft({ ...draft, historyBodyEn: e.target.value })}
                className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                {t(lang, 'টাইমলাইন মাইলফলক', 'Timeline Milestones')}
              </h3>
              <button
                type="button"
                onClick={addTimeline}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {t(lang, 'নতুন বছর যোগ করুন', 'Add Milestone')}
              </button>
            </div>

            {(draft.timelineItems || []).map((item) => (
              <div key={item.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    placeholder="Year (e.g. 1986)"
                    value={item.year}
                    onChange={(e) => updateTimeline(item.id, { year: e.target.value })}
                    className="w-28 px-3 py-1.5 rounded border border-slate-300 bg-white text-sm font-semibold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => removeTimeline(item.id)}
                    className="text-rose-600 hover:text-rose-700 p-1.5 cursor-pointer"
                    aria-label="Remove milestone"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      শিরোনাম (বাংলা)
                    </label>
                    <input
                      type="text"
                      placeholder="শিরোনাম (বাংলা)"
                      value={item.titleBn}
                      onChange={(e) =>
                        updateTimeline(item.id, { titleBn: e.target.value }, { source: 'bn' })
                      }
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-slate-600">
                        Title (English)
                      </label>
                      <TranslateButton
                        sourceText={item.titleBn}
                        sourceLang="bn"
                        targetLang="en"
                        onTranslated={(val) =>
                          updateTimeline(item.id, { titleEn: val }, { source: 'auto' })
                        }
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Title (English — auto-translated on save if blank)"
                      value={item.titleEn}
                      onChange={(e) =>
                        updateTimeline(item.id, { titleEn: e.target.value }, { source: 'en' })
                      }
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      বিবরণ (বাংলা)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="বিবরণ (বাংলা)"
                      value={item.descriptionBn}
                      onChange={(e) =>
                        updateTimeline(item.id, { descriptionBn: e.target.value }, { source: 'bn' })
                      }
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-slate-600">
                        Description (English)
                      </label>
                      <TranslateButton
                        sourceText={item.descriptionBn}
                        sourceLang="bn"
                        targetLang="en"
                        onTranslated={(val) =>
                          updateTimeline(item.id, { descriptionEn: val }, { source: 'auto' })
                        }
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Description (English — auto-translated on save if blank)"
                      value={item.descriptionEn}
                      onChange={(e) =>
                        updateTimeline(item.id, { descriptionEn: e.target.value }, { source: 'en' })
                      }
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {saveNotice && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
              {saveNotice}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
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
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
            </button>
          </div>
        </form>
      ) : (
        <>
          <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <img
              src={HERITAGE_IMAGES.galleryVeranda}
              alt="Arched colonial brick corridor at Chattogram Collegiate School"
              referrerPolicy="no-referrer"
              className="w-full h-72 md:h-96 object-cover"
            />
            <figcaption className="px-5 py-3 text-sm text-slate-600 italic border-t border-slate-100">
              {t(
                lang,
                'চিত্র ১ — আমাদের কৈশোরের স্মৃতিবিজড়িত লাল ইটের বারান্দা ও শ্রেণিকক্ষের আবহ।',
                'Fig. 1 — Morning light along the nostalgic arched brick verandas and teakwood classrooms of our schooldays.'
              )}
            </figcaption>
          </figure>

          {/* Editorial Essay */}
          <article className="bg-white border border-slate-200 rounded-2xl p-8 md:p-12 space-y-5">
            {paragraphs.map((para, idx) => (
              <p
                key={idx}
                className={`text-[17px] text-slate-700 leading-[1.85] max-w-prose ${
                  idx === 0 && lang === 'en'
                    ? 'first-letter:text-5xl first-letter:font-display first-letter:font-bold first-letter:text-[#116530] first-letter:float-left first-letter:mr-3 first-letter:leading-none'
                    : ''
                }`}
              >
                {para}
              </p>
            ))}
          </article>

          {/* Timeline */}
          <section className="space-y-6">
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#0F172A]">
              {t(lang, 'উল্লেখযোগ্য মাইলফলক', 'Journey Milestones')}
            </h2>
            <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-2xl">
              {sortedMilestones.map((item) => (
                <div key={item.id} className="p-6 md:p-8 flex flex-col sm:flex-row gap-4 sm:gap-8">
                  <div className="font-display text-3xl font-bold text-[#D95D24] tabular-nums sm:w-28 shrink-0">
                    {item.year}
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#116530]">
                      {t(lang, item.titleBn, item.titleEn)}
                    </h3>
                    <p className="mt-2 text-base text-slate-600 leading-relaxed">
                      {t(lang, item.descriptionBn, item.descriptionEn)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
