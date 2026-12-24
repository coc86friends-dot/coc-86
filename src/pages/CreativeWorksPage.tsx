import React, { useEffect, useMemo, useState } from 'react';
import {
  Smartphone,
  BookMarked,
  Youtube,
  ExternalLink,
  Plus,
  Trash2,
  X,
  Search,
  Sparkles,
} from 'lucide-react';
import { CreativeCategory, CreativeWork, Language } from '../types';
import { t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

interface CreativeWorksPageProps {
  lang: Language;
  works: CreativeWork[];
  activeTab: CreativeCategory;
  isAdmin: boolean;
  isSystemSuperAdmin?: boolean;
  canSubmitWork?: boolean;
  currentUid?: string;
  defaultCreatorNameBn?: string;
  defaultCreatorNameEn?: string;
  autoOpenAdd?: boolean;
  onAutoOpenHandled?: () => void;
  onChangeTab: (tab: CreativeCategory) => void;
  onAddWork: (data: Omit<CreativeWork, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteWork: (id: string) => Promise<void>;
}

export const CreativeWorksPage: React.FC<CreativeWorksPageProps> = ({
  lang,
  works,
  activeTab,
  isAdmin,
  isSystemSuperAdmin = false,
  canSubmitWork = false,
  currentUid,
  defaultCreatorNameBn = '',
  defaultCreatorNameEn = '',
  autoOpenAdd = false,
  onAutoOpenHandled,
  onChangeTab,
  onAddWork,
  onDeleteWork,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [authorFilter, setAuthorFilter] = useState<string>('ALL');

  const [category, setCategory] = useState<CreativeCategory>(activeTab);
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [creatorNameBn, setCreatorNameBn] = useState(defaultCreatorNameBn);
  const [creatorNameEn, setCreatorNameEn] = useState(defaultCreatorNameEn);
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [releaseYear, setReleaseYear] = useState(String(new Date().getFullYear()));
  const [platformLabel, setPlatformLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const openModal = () => {
    setCategory(activeTab);
    setCreatorNameBn((prev) => prev || defaultCreatorNameBn);
    setCreatorNameEn((prev) => prev || defaultCreatorNameEn);
    setShowAdd(true);
  };

  useEffect(() => {
    if (autoOpenAdd && (isAdmin || canSubmitWork)) {
      openModal();
      onAutoOpenHandled?.();
    }
  }, [autoOpenAdd, isAdmin, canSubmitWork]);

  const tabs: { id: CreativeCategory; bn: string; en: string; icon: React.ReactNode }[] = [
    {
      id: 'app',
      bn: 'মোবাইল ও ওয়েব অ্যাপস',
      en: 'Mobile & Web Apps',
      icon: <Smartphone className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'book',
      bn: 'বই ও প্রকাশনা',
      en: 'Books & Publications',
      icon: <BookMarked className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'channel',
      bn: 'ওয়েবসাইট / ইউটিউব চ্যানেল',
      en: 'Websites / YouTube Channels',
      icon: <Youtube className="w-4 h-4 shrink-0" />,
    },
  ];

  const tabWorks = useMemo(
    () => works.filter((w) => w.category === activeTab),
    [works, activeTab]
  );

  const authors = useMemo(() => {
    const map = new Map<string, { en: string; bn: string }>();
    for (const w of tabWorks) {
      const key = w.creatorNameEn.trim().toLowerCase();
      if (key && !map.has(key)) {
        map.set(key, { en: w.creatorNameEn, bn: w.creatorNameBn });
      }
    }
    return Array.from(map.entries()).map(([key, names]) => ({ key, ...names }));
  }, [tabWorks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabWorks.filter((w) => {
      if (authorFilter !== 'ALL' && w.creatorNameEn.trim().toLowerCase() !== authorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        w.titleBn.toLowerCase().includes(q) ||
        w.titleEn.toLowerCase().includes(q) ||
        w.creatorNameBn.toLowerCase().includes(q) ||
        w.creatorNameEn.toLowerCase().includes(q) ||
        w.descriptionBn.toLowerCase().includes(q) ||
        w.descriptionEn.toLowerCase().includes(q) ||
        (w.platformLabel || '').toLowerCase().includes(q)
      );
    });
  }, [tabWorks, search, authorFilter]);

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
      setAuthorFilter('ALL');
      setSearch('');
      setTitleBn('');
      setTitleEn('');
      setDescBn('');
      setDescEn('');
      setExternalUrl('');
      setPlatformLabel('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'ব্যাচমেটদের গর্ব ও সৃষ্টি', 'Batchmate Achievements')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের সৃজনশীল কাজ', 'Creative Works')}
          </h1>
          <p className="mt-1 text-base text-slate-600 tabular-nums">
            {lang === 'bn'
              ? `এই বিভাগে ${filtered.length} টি কাজ (মোট ${works.length} টি)`
              : `Showing ${filtered.length} items in this category (${works.length} total)`}
          </p>
        </div>

        {(isAdmin || canSubmitWork) && (
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] text-white text-sm font-semibold hover:bg-[#0B4120] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {isSystemSuperAdmin
              ? t(lang, 'বন্ধুর কাজ যোগ করুন', "Add Friend's Work")
              : t(lang, 'আমার কাজ যোগ করুন', 'Add My Work')}
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 rounded-xl w-full sm:w-fit">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = works.filter((w) => w.category === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onChangeTab(tab.id);
                setAuthorFilter('ALL');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white text-[#116530] shadow-sm'
                  : 'text-slate-600 hover:text-[#116530]'
              }`}
            >
              {tab.icon}
              <span>{t(lang, tab.bn, tab.en)}</span>
              <span
                className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                  isActive ? 'bg-[#116530]/10 text-[#116530]' : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Author Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-8 relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              lang,
              'শিরোনাম, নির্মাতার নাম, প্ল্যাটফর্ম বা বিবরণ দিয়ে খুঁজুন...',
              'Search by title, creator, platform, or description...'
            )}
            className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            aria-label={t(lang, 'নির্মাতা / লেখক', 'Creator / Author')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          >
            <option value="ALL">{t(lang, 'সকল নির্মাতা / লেখক', 'All Creators / Authors')}</option>
            {authors.map((a) => (
              <option key={a.key} value={a.key}>
                {lang === 'bn' ? a.bn : a.en}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Showcase Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 space-y-2">
          <Sparkles className="w-10 h-10 mx-auto text-slate-300" />
          <p className="text-base">
            {t(
              lang,
              'এই অনুসন্ধানে কোনো সৃজনশীল কাজ পাওয়া যায়নি।',
              'No creative works match your current filter.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((work) => {
            const canDelete = isAdmin || (Boolean(currentUid) && work.authorUid === currentUid);
            return (
              <article
                key={work.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-[#116530]/40 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs font-medium text-[#7A1C24]">
                      {work.platformLabel ||
                        (work.category === 'app'
                          ? t(lang, 'অ্যাপ', 'App')
                          : work.category === 'book'
                            ? t(lang, 'প্রকাশনা', 'Publication')
                            : t(lang, 'চ্যানেল / সাইট', 'Channel / Site'))}
                      {work.releaseYear ? ` · ${work.releaseYear}` : ''}
                    </div>
                    {canDelete && (
                      <button
                        type="button"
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
            );
          })}
        </div>
      )}

      {/* Add Creative Work Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-8 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-[#116530]">
                {t(lang, 'আমার সৃজনশীল কাজ যোগ করুন', 'Add My Creative Work')}
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t(lang, 'বিভাগ (Category) *', 'Category *')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CreativeCategory)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="app">মোবাইল ও ওয়েব অ্যাপস (Mobile & Web Apps)</option>
                  <option value="book">বই ও প্রকাশনা (Books & Publications)</option>
                  <option value="channel">ওয়েবসাইট / ইউটিউব চ্যানেল (Websites / YouTube Channels)</option>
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
                  <input value={releaseYear} onChange={(e) => setReleaseYear(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 tabular-nums" />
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
