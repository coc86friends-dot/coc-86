import React, { useState } from 'react';
import {
  Smartphone,
  BookMarked,
  Youtube,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CreativeCategory, CreativeWork, Language } from '../types';
import { t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

interface CreativeWorksPageProps {
  lang: Language;
  works: CreativeWork[];
  activeTab: CreativeCategory;
  isAdmin: boolean;
  onChangeTab: (tab: CreativeCategory) => void;
  onAddWork: (data: Omit<CreativeWork, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteWork: (id: string) => Promise<void>;
}

export const CreativeWorksPage: React.FC<CreativeWorksPageProps> = ({
  lang,
  works,
  activeTab,
  isAdmin,
  onChangeTab,
  onAddWork,
  onDeleteWork,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [category, setCategory] = useState<CreativeCategory>(activeTab);
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [creatorNameBn, setCreatorNameBn] = useState('');
  const [creatorNameEn, setCreatorNameEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [releaseYear, setReleaseYear] = useState('2026');
  const [platformLabel, setPlatformLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const tabs: { id: CreativeCategory; bn: string; en: string; icon: React.ReactNode }[] = [
    {
      id: 'app',
      bn: 'মোবাইল/ওয়েব অ্যাপ',
      en: 'Mobile/Web Apps',
      icon: <Smartphone className="w-4 h-4" />,
    },
    {
      id: 'book',
      bn: 'বই ও প্রকাশনা',
      en: 'Books & Publications',
      icon: <BookMarked className="w-4 h-4" />,
    },
    {
      id: 'channel',
      bn: 'ওয়েবসাইট/ইউটিউব চ্যানেল',
      en: 'Websites/YouTube Channels',
      icon: <Youtube className="w-4 h-4" />,
    },
  ];

  const filtered = works.filter((w) => w.category === activeTab);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onAddWork({
        category,
        titleBn: titleBn.trim(),
        titleEn: titleEn.trim(),
        creatorNameBn: creatorNameBn.trim(),
        creatorNameEn: creatorNameEn.trim(),
        descriptionBn: descBn.trim(),
        descriptionEn: descEn.trim(),
        externalUrl: externalUrl.trim(),
        releaseYear: releaseYear.trim(),
        platformLabel: platformLabel.trim(),
      });
      setShowAdd(false);
      onChangeTab(category);
      setTitleBn('');
      setTitleEn('');
      setCreatorNameBn('');
      setCreatorNameEn('');
      setDescBn('');
      setDescEn('');
      setExternalUrl('');
      setPlatformLabel('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'ব্যাচমেটদের গর্ব ও সৃষ্টি', 'Batchmate Achievements')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের সৃজনশীল কাজ', 'Creative Works')}
          </h1>
        </div>
        {isAdmin && (
          <button
            onClick={() => {
              setCategory(activeTab);
              setShowAdd(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'নতুন কাজ যোগ করুন', 'Add Creative Work')}
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 rounded-xl w-fit">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white text-[#116530] shadow-sm'
                  : 'text-slate-600 hover:text-[#116530]'
              }`}
            >
              {tab.icon}
              {t(lang, tab.bn, tab.en)}
            </button>
          );
        })}
      </div>

      {/* Showcase Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filtered.map((work) => (
          <article
            key={work.id}
            className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-[#116530]/40 transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs font-medium text-[#7A1C24]">
                  {work.platformLabel || (work.category === 'app' ? 'App' : work.category === 'book' ? 'Publication' : 'Channel')}
                  {work.releaseYear ? ` · ${work.releaseYear}` : ''}
                </div>
                {isAdmin && (
                  <button
                    onClick={() => onDeleteWork(work.id)}
                    aria-label="Delete work"
                    className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <h2 className="mt-2 font-display text-xl font-semibold text-[#0F172A] leading-snug">
                {t(lang, work.titleBn, work.titleEn)}
              </h2>
              <p className="mt-1 text-sm font-medium text-[#116530]">
                {lang === 'bn' ? work.creatorNameBn : work.creatorNameEn}
              </p>

              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                {t(lang, work.descriptionBn, work.descriptionEn)}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100">
              <a
                href={work.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#116530] hover:text-[#D95D24] transition-colors"
              >
                {work.category === 'app'
                  ? t(lang, 'অ্যাপ / ওয়েবসাইট দেখুন', 'Visit App / Site')
                  : work.category === 'book'
                    ? t(lang, 'বইটির বিস্তারিত', 'View Publication')
                    : t(lang, 'চ্যানেল / সাইট খুলুন', 'Open Channel / Site')}
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </article>
        ))}
      </div>

      {/* Add Creative Work Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-8 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-[#116530]">
                {t(lang, 'নতুন সৃজনশীল কাজ যোগ করুন', 'Add Creative Work')}
              </h2>
              <button onClick={() => setShowAdd(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Category *</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as CreativeCategory)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white">
                  <option value="app">মোবাইল/ওয়েব অ্যাপ (Mobile/Web Apps)</option>
                  <option value="book">বই ও প্রকাশনা (Books & Publications)</option>
                  <option value="channel">ওয়েবসাইট/ইউটিউব চ্যানেল (Websites/YouTube Channels)</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">শিরোনাম (বাংলা) *</label>
                  <input required value={titleBn} onChange={(e) => setTitleBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-semibold text-slate-700">Title (English) *</label>
                    <TranslateButton sourceText={titleBn} sourceLang="bn" targetLang="en" onTranslated={setTitleEn} />
                  </div>
                  <input required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">লেখক / নির্মাতার নাম (বাংলা) *</label>
                  <input required value={creatorNameBn} onChange={(e) => setCreatorNameBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Creator Name (English) *</label>
                  <input required value={creatorNameEn} onChange={(e) => setCreatorNameEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Platform / Publisher</label>
                  <input placeholder="e.g. Android, UPL, YouTube" value={platformLabel} onChange={(e) => setPlatformLabel(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Release Year</label>
                  <input value={releaseYear} onChange={(e) => setReleaseYear(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">External Link *</label>
                <input required type="url" placeholder="https://..." value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">বিবরণ (বাংলা) *</label>
                <textarea required rows={2} value={descBn} onChange={(e) => setDescBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-slate-700">Description (English) *</label>
                  <TranslateButton sourceText={descBn} sourceLang="bn" targetLang="en" onTranslated={setDescEn} />
                </div>
                <textarea required rows={2} value={descEn} onChange={(e) => setDescEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white font-medium cursor-pointer">
                  {saving ? '...' : t(lang, 'সংরক্ষণ করুন', 'Save Work')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
