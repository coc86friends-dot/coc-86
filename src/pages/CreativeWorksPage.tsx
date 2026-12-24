import React, { useEffect, useMemo, useState } from 'react';
import {
  Smartphone,
  BookMarked,
  Youtube,
  Globe,
  ExternalLink,
  Plus,
  Trash2,
  X,
  Search,
  Sparkles,
  ChevronUp,
  ChevronDown,
  Pencil,
  Users,
} from 'lucide-react';
import {
  CreativeCategory,
  CreativeSubType,
  CreativeWork,
  Language,
  MemberProfile,
} from '../types';
import { t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

const DEFAULT_CATEGORY_ORDER: CreativeCategory[] = ['book', 'app', 'channel'];

export type CreativeWorkPayload = Omit<
  CreativeWork,
  'id' | 'authorUid' | 'createdAt' | 'updatedAt'
>;

interface CreativeWorksPageProps {
  lang: Language;
  works: CreativeWork[];
  members?: MemberProfile[];
  activeTab: CreativeCategory;
  categoryOrder?: CreativeCategory[];
  isAdmin: boolean;
  isSystemSuperAdmin?: boolean;
  canSubmitWork?: boolean;
  currentUid?: string;
  defaultCreatorNameBn?: string;
  defaultCreatorNameEn?: string;
  autoOpenAdd?: boolean;
  onAutoOpenHandled?: () => void;
  onChangeTab: (tab: CreativeCategory) => void;
  onAddWork: (data: CreativeWorkPayload) => Promise<void>;
  onUpdateWork?: (id: string, data: CreativeWorkPayload) => Promise<void>;
  onReorderWorks?: (updates: Array<{ id: string; order: number }>) => Promise<void>;
  onReorderCategories?: (nextOrder: CreativeCategory[]) => Promise<void>;
  onDeleteWork: (id: string) => Promise<void>;
}

const CATEGORY_META: Record<
  CreativeCategory,
  { bn: string; en: string; shortBn: string; shortEn: string; icon: React.ReactNode }
> = {
  book: {
    bn: 'বই ও প্রকাশনা',
    en: 'Books & Publications',
    shortBn: 'বই / প্রকাশনা',
    shortEn: 'Books / Pubs',
    icon: <BookMarked className="w-4 h-4 shrink-0" />,
  },
  app: {
    bn: 'মোবাইল ও ওয়েব অ্যাপস',
    en: 'Mobile & Web Apps',
    shortBn: 'অ্যাপস (Apps)',
    shortEn: 'Apps',
    icon: <Smartphone className="w-4 h-4 shrink-0" />,
  },
  channel: {
    bn: 'ওয়েবসাইট / ইউটিউব চ্যানেল',
    en: 'Websites / YouTube Channels',
    shortBn: 'ওয়েবসাইট / ইউটিউব',
    shortEn: 'Website / YouTube',
    icon: <Youtube className="w-4 h-4 shrink-0" />,
  },
};

function normalizeCategoryOrder(order?: CreativeCategory[]): CreativeCategory[] {
  const valid = (order || []).filter(
    (c): c is CreativeCategory => c === 'book' || c === 'app' || c === 'channel'
  );
  const unique = Array.from(new Set([...valid, ...DEFAULT_CATEGORY_ORDER]));
  return unique;
}

export const CreativeWorksPage: React.FC<CreativeWorksPageProps> = ({
  lang,
  works,
  members = [],
  activeTab,
  categoryOrder,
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
  onUpdateWork,
  onReorderWorks,
  onReorderCategories,
  onDeleteWork,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [editingWork, setEditingWork] = useState<CreativeWork | null>(null);
  const [search, setSearch] = useState('');
  const [authorFilter, setAuthorFilter] = useState<string>('ALL');
  const [reorderingBusy, setReorderingBusy] = useState(false);

  // Modal Form State
  const [category, setCategory] = useState<CreativeCategory>(activeTab);
  const [subType, setSubType] = useState<CreativeSubType>('mobile');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('__custom__');
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [creatorNameBn, setCreatorNameBn] = useState('');
  const [creatorNameEn, setCreatorNameEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [releaseYear, setReleaseYear] = useState(String(new Date().getFullYear()));
  const [platformLabel, setPlatformLabel] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const orderedCategories = useMemo(
    () => normalizeCategoryOrder(categoryOrder),
    [categoryOrder]
  );

  const approvedMembers = useMemo(
    () => members.filter((m) => m.approvalStatus === 'approved'),
    [members]
  );

  const defaultSubTypeForCategory = (cat: CreativeCategory): CreativeSubType => {
    if (cat === 'app') return 'mobile';
    if (cat === 'channel') return 'website';
    return '';
  };

  const openAddModal = () => {
    setEditingWork(null);
    setCategory(activeTab);
    setSubType(defaultSubTypeForCategory(activeTab));
    setFormError('');

    const myMember = !isSystemSuperAdmin
      ? approvedMembers.find((m) => m.ownerUid === currentUid)
      : undefined;

    if (myMember) {
      setSelectedMemberId(myMember.id);
      setCreatorNameBn(myMember.fullNameBn);
      setCreatorNameEn(myMember.fullNameEn);
    } else {
      setSelectedMemberId('__custom__');
      setCreatorNameBn(isSystemSuperAdmin ? '' : defaultCreatorNameBn);
      setCreatorNameEn(isSystemSuperAdmin ? '' : defaultCreatorNameEn);
    }

    setTitleBn('');
    setTitleEn('');
    setDescBn('');
    setDescEn('');
    setExternalUrl('');
    setReleaseYear(String(new Date().getFullYear()));
    setPlatformLabel('');
    setShowModal(true);
  };

  const openEditModal = (work: CreativeWork) => {
    setEditingWork(work);
    setCategory(work.category);
    setSubType(work.subType || defaultSubTypeForCategory(work.category));
    setSelectedMemberId(work.memberId || '__custom__');
    setTitleBn(work.titleBn || '');
    setTitleEn(work.titleEn || '');
    setCreatorNameBn(work.creatorNameBn || '');
    setCreatorNameEn(work.creatorNameEn || '');
    setDescBn(work.descriptionBn || '');
    setDescEn(work.descriptionEn || '');
    setExternalUrl(work.externalUrl || '');
    setReleaseYear(work.releaseYear || '');
    setPlatformLabel(work.platformLabel || '');
    setFormError('');
    setShowModal(true);
  };

  useEffect(() => {
    if (autoOpenAdd && (isAdmin || canSubmitWork)) {
      openAddModal();
      onAutoOpenHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAdd, isAdmin, canSubmitWork]);

  const handleSelectWorkType = (nextCat: CreativeCategory) => {
    setCategory(nextCat);
    setSubType(defaultSubTypeForCategory(nextCat));
  };

  const handleMemberLinkChange = (val: string) => {
    setSelectedMemberId(val);
    if (val === '__custom__') return;
    const found = approvedMembers.find((m) => m.id === val);
    if (found) {
      setCreatorNameBn(found.fullNameBn);
      setCreatorNameEn(found.fullNameEn);
    }
  };

  const handleMoveCategory = async (idx: number, direction: -1 | 1) => {
    if (!isAdmin || !onReorderCategories || reorderingBusy) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= orderedCategories.length) return;
    const nextOrder = [...orderedCategories];
    const tmp = nextOrder[idx];
    nextOrder[idx] = nextOrder[targetIdx];
    nextOrder[targetIdx] = tmp;
    setReorderingBusy(true);
    try {
      await onReorderCategories(nextOrder);
    } finally {
      setReorderingBusy(false);
    }
  };

  // Sort works within the active tab by explicit order index ascending
  const tabWorks = useMemo(() => {
    const list = works.filter((w) => w.category === activeTab);
    return [...list].sort((a, b) => {
      const oa = typeof a.order === 'number' ? a.order : 999999;
      const ob = typeof b.order === 'number' ? b.order : 999999;
      if (oa !== ob) return oa - ob;
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return ta - tb;
    });
  }, [works, activeTab]);

  const authors = useMemo(() => {
    const map = new Map<string, { en: string; bn: string }>();
    for (const w of tabWorks) {
      const key = (w.creatorNameEn || w.creatorNameBn).trim().toLowerCase();
      if (key && !map.has(key)) {
        map.set(key, { en: w.creatorNameEn || w.creatorNameBn, bn: w.creatorNameBn || w.creatorNameEn });
      }
    }
    return Array.from(map.entries()).map(([key, names]) => ({ key, ...names }));
  }, [tabWorks]);

  const isFiltered = search.trim().length > 0 || authorFilter !== 'ALL';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabWorks.filter((w) => {
      const authorKey = (w.creatorNameEn || w.creatorNameBn).trim().toLowerCase();
      if (authorFilter !== 'ALL' && authorKey !== authorFilter) {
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

  const handleMoveWork = async (idx: number, direction: -1 | 1) => {
    if (!onReorderWorks || isFiltered || reorderingBusy) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= tabWorks.length) return;
    const reordered = [...tabWorks];
    const tmp = reordered[idx];
    reordered[idx] = reordered[targetIdx];
    reordered[targetIdx] = tmp;

    const updates = reordered.map((item, i) => ({ id: item.id, order: i }));
    setReorderingBusy(true);
    try {
      await onReorderWorks(updates);
    } finally {
      setReorderingBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const finalTitleBn = titleBn.trim() || titleEn.trim();
    const finalTitleEn = titleEn.trim() || titleBn.trim();
    const finalCreatorBn = creatorNameBn.trim() || creatorNameEn.trim();
    const finalCreatorEn = creatorNameEn.trim() || creatorNameBn.trim();
    const finalDescBn = descBn.trim() || descEn.trim();
    const finalDescEn = descEn.trim() || descBn.trim();
    const finalUrl = externalUrl.trim();

    if (!finalTitleBn || !finalTitleEn) {
      setFormError(t(lang, 'অনুগ্রহ করে কাজের শিরোনাম লিখুন।', 'Please enter a title.'));
      return;
    }
    if (!finalCreatorBn || !finalCreatorEn) {
      setFormError(
        t(lang, 'অনুগ্রহ করে লেখক / নির্মাতার নাম লিখুন।', 'Please enter the author / creator name.')
      );
      return;
    }
    if (!finalDescBn || !finalDescEn) {
      setFormError(t(lang, 'অনুগ্রহ করে সংক্ষিপ্ত বিবরণ লিখুন।', 'Please enter a short description.'));
      return;
    }
    if (category !== 'book' && !finalUrl) {
      setFormError(
        t(lang, 'এই বিভাগের জন্য একটি বৈধ লিংক (URL) আবশ্যক।', 'A valid URL link is required for this work type.')
      );
      return;
    }

    let derivedPlatform = platformLabel.trim();
    if (!derivedPlatform) {
      if (category === 'app') {
        derivedPlatform = subType === 'web' ? 'Web App' : 'Mobile App';
      } else if (category === 'channel') {
        derivedPlatform = subType === 'youtube' ? 'YouTube' : 'Website';
      }
    }

    const existingOrder = editingWork?.order;
    const categoryCount = works.filter((w) => w.category === category).length;

    const payload: CreativeWorkPayload = {
      category,
      subType: category === 'book' ? '' : subType,
      memberId: selectedMemberId !== '__custom__' ? selectedMemberId : '',
      order: typeof existingOrder === 'number' ? existingOrder : categoryCount,
      titleBn: finalTitleBn,
      titleEn: finalTitleEn,
      creatorNameBn: finalCreatorBn,
      creatorNameEn: finalCreatorEn,
      descriptionBn: finalDescBn,
      descriptionEn: finalDescEn,
      externalUrl: finalUrl,
      releaseYear: releaseYear.trim(),
      platformLabel: derivedPlatform,
    };

    setSaving(true);
    try {
      if (editingWork && onUpdateWork) {
        await onUpdateWork(editingWork.id, payload);
      } else {
        await onAddWork(payload);
      }
      setShowModal(false);
      setEditingWork(null);
      onChangeTab(category);
      setAuthorFilter('ALL');
      setSearch('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t(lang, 'সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.')
      );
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
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] text-white text-sm font-semibold hover:bg-[#0B4120] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {isSystemSuperAdmin
              ? t(lang, 'বন্ধুর কাজ যোগ করুন', "Add Friend's Work")
              : t(lang, 'আমার কাজ যোগ করুন', 'Add My Work')}
          </button>
        )}
      </div>

      {/* Category Tabs with Admin Up/Down Reorder Arrows */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 rounded-xl w-full sm:w-fit">
        {orderedCategories.map((catId, idx) => {
          const meta = CATEGORY_META[catId];
          const isActive = activeTab === catId;
          const count = works.filter((w) => w.category === catId).length;
          return (
            <div
              key={catId}
              className={`inline-flex items-center rounded-lg transition-colors ${
                isActive ? 'bg-white shadow-sm' : 'hover:bg-white/60'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onChangeTab(catId);
                  setAuthorFilter('ALL');
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#116530]' : 'text-slate-600 hover:text-[#116530]'
                }`}
              >
                {meta.icon}
                <span>{t(lang, meta.bn, meta.en)}</span>
                <span
                  className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive ? 'bg-[#116530]/10 text-[#116530]' : 'bg-slate-200/70 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>

              {isAdmin && onReorderCategories && (
                <div className="flex flex-col pr-1.5 border-l border-slate-200/80 pl-0.5">
                  <button
                    type="button"
                    disabled={idx === 0 || reorderingBusy}
                    onClick={() => handleMoveCategory(idx, -1)}
                    aria-label={t(lang, 'বিভাগ উপরে নিন', 'Move category earlier')}
                    title={t(lang, 'আগে নিন', 'Move up / earlier')}
                    className="p-0.5 text-slate-400 hover:text-[#0F294A] disabled:opacity-25 cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedCategories.length - 1 || reorderingBusy}
                    onClick={() => handleMoveCategory(idx, 1)}
                    aria-label={t(lang, 'বিভাগ নিচে নিন', 'Move category later')}
                    title={t(lang, 'পরে নিন', 'Move down / later')}
                    className="p-0.5 text-slate-400 hover:text-[#0F294A] disabled:opacity-25 cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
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
          {filtered.map((work, idx) => {
            const canManage = isAdmin || (Boolean(currentUid) && work.authorUid === currentUid);
            const subBadge =
              work.subType === 'mobile'
                ? 'Mobile App'
                : work.subType === 'web'
                  ? 'Web App'
                  : work.subType === 'youtube'
                    ? t(lang, 'ইউটিউব (YouTube)', 'YouTube')
                    : work.subType === 'website'
                      ? t(lang, 'ওয়েবসাইট (Website)', 'Website')
                      : '';
            const labelText =
              work.platformLabel ||
              subBadge ||
              (work.category === 'app'
                ? t(lang, 'অ্যাপ', 'App')
                : work.category === 'book'
                  ? t(lang, 'প্রকাশনা', 'Publication')
                  : t(lang, 'চ্যানেল / সাইট', 'Channel / Site'));

            return (
              <article
                key={work.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-[#116530]/40 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-medium text-[#7A1C24] min-w-0">
                      <span>{labelText}</span>
                      {work.releaseYear ? ` · ${work.releaseYear}` : ''}
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {onReorderWorks && !isFiltered && (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0 || reorderingBusy}
                              onClick={() => handleMoveWork(idx, -1)}
                              aria-label={t(lang, 'উপরে সরান', 'Move up')}
                              title={t(lang, 'উপরে সরান', 'Move up')}
                              className="p-1 rounded text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 disabled:opacity-25 cursor-pointer"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === filtered.length - 1 || reorderingBusy}
                              onClick={() => handleMoveWork(idx, 1)}
                              aria-label={t(lang, 'নিচে সরান', 'Move down')}
                              title={t(lang, 'নিচে সরান', 'Move down')}
                              className="p-1 rounded text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 disabled:opacity-25 cursor-pointer"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {onUpdateWork && (
                          <button
                            type="button"
                            onClick={() => openEditModal(work)}
                            aria-label={t(lang, 'এডিট করুন', 'Edit work')}
                            title={t(lang, 'এডিট করুন', 'Edit work')}
                            className="p-1.5 rounded text-slate-400 hover:text-[#B84919] hover:bg-[#FFF4ED] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteWork(work.id)}
                          aria-label={t(lang, 'মুছে ফেলুন', 'Delete work')}
                          title={t(lang, 'মুছে ফেলুন', 'Delete work')}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
                  {work.externalUrl ? (
                    <a
                      href={work.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#116530] hover:text-[#D95D24] transition-colors"
                    >
                      {work.category === 'app'
                        ? t(lang, 'অ্যাপ / ওয়েবসাইট দেখুন', 'Visit App / Site')
                        : work.category === 'book'
                          ? t(lang, 'বইটির বিস্তারিত / PDF', 'View Book / PDF')
                          : t(lang, 'চ্যানেল / সাইট খুলুন', 'Open Channel / Site')}
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">
                      {t(lang, 'কোনো লিংক যুক্ত করা হয়নি', 'No external link provided')}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Structured Add / Edit Creative Work Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Institutional Header */}
            <div className="px-6 py-5 bg-[#0F294A] text-white flex items-start justify-between gap-4 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {editingWork
                    ? t(lang, 'সৃজনশীল কাজ এডিট করুন', 'Edit Creative Work')
                    : isSystemSuperAdmin
                      ? t(lang, 'বন্ধুর সৃজনশীল কাজ যোগ করুন', "Add Friend's Creative Work")
                      : t(lang, 'আমার সৃজনশীল কাজ যোগ করুন', 'Add My Creative Work')}
                </h2>
                <p className="text-sm text-slate-200/90 mt-1">
                  {t(
                    lang,
                    'সদস্যদের রচিত বই, মোবাইল/ওয়েব অ্যাপ অথবা ওয়েবসাইট ও ইউটিউব চ্যানেল পোর্টালে শেয়ার করুন।',
                    "Share members' published books, mobile/web apps, or websites and YouTube channels on the portal."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
                  {formError}
                </div>
              )}

              {/* Step 1: Select Work Type (3 Card/Pill Tabs) */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#0F294A]">
                  {t(lang, '১. কাজের ধরন নির্বাচন করুন *', '1. Select Work Type *')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['book', 'app', 'channel'] as CreativeCategory[]).map((cat) => {
                    const meta = CATEGORY_META[cat];
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleSelectWorkType(cat)}
                        className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'border-[#116530] bg-[#116530]/10 text-[#116530] shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {meta.icon}
                        <span>{t(lang, meta.shortBn, meta.shortEn)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Link to Member */}
              <div className="space-y-3 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
                <div>
                  <label className="text-sm font-bold text-[#0F294A] mb-1.5 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#116530]" />
                    {t(lang, '২. সদস্যের সাথে সংযুক্ত করুন', '2. Link to Member')}
                  </label>
                  <select
                    value={selectedMemberId}
                    onChange={(e) => handleMemberLinkChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  >
                    <option value="__custom__">
                      {t(lang, 'কাস্টম / নিজস্ব নাম', 'Custom / Manual Name')}
                    </option>
                    {approvedMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.memberCode ? `${m.memberCode} · ` : ''}
                        {m.fullNameBn} ({m.fullNameEn})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'লেখক / নির্মাতার নাম (বাংলা) *', 'Author / Creator Name (Bengali) *')}
                    </label>
                    <input
                      required={lang === 'bn'}
                      value={creatorNameBn}
                      onChange={(e) => setCreatorNameBn(e.target.value)}
                      placeholder={t(lang, 'যেমন: ড. মোঃ তুহিন', 'e.g. Dr. Md. Tuhin')}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'Author / Creator Name (English)', 'Author / Creator Name (English) *')}
                    </label>
                    <input
                      required={lang === 'en'}
                      value={creatorNameEn}
                      onChange={(e) => setCreatorNameEn(e.target.value)}
                      placeholder="e.g. Dr. Md. Tuhin"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Dynamic Sub-Type & Fields */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#0F294A]">
                  {t(lang, '৩. কাজের বিস্তারিত তথ্য', '3. Work Details')}
                </h3>

                {/* Sub-type toggle buttons for Apps */}
                {category === 'app' && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      {t(lang, 'অ্যাপ প্ল্যাটফর্ম *', 'App Platform *')}
                    </label>
                    <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-100 gap-1">
                      <button
                        type="button"
                        onClick={() => setSubType('mobile')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          subType === 'mobile'
                            ? 'bg-[#116530] text-white shadow-sm'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Smartphone className="w-4 h-4" />
                        Mobile App
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubType('web')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          subType === 'web'
                            ? 'bg-[#116530] text-white shadow-sm'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Globe className="w-4 h-4" />
                        Web App
                      </button>
                    </div>
                  </div>
                )}

                {/* Sub-type toggle buttons for Website / YouTube */}
                {category === 'channel' && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      {t(lang, 'প্ল্যাটফর্মের ধরন *', 'Platform Type *')}
                    </label>
                    <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-100 gap-1">
                      <button
                        type="button"
                        onClick={() => setSubType('website')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          subType === 'website'
                            ? 'bg-[#0F294A] text-white shadow-sm'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Globe className="w-4 h-4" />
                        {t(lang, 'ওয়েবসাইট (Website)', 'Website')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubType('youtube')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          subType === 'youtube'
                            ? 'bg-[#7A1C24] text-white shadow-sm'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Youtube className="w-4 h-4" />
                        {t(lang, 'ইউটিউব (YouTube)', 'YouTube')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Title (Bn + En) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {category === 'book'
                        ? t(lang, 'বইয়ের নাম (বাংলা) *', 'Book Title (Bengali) *')
                        : category === 'app'
                          ? t(lang, 'অ্যাপের নাম (বাংলা) *', 'App Name (Bengali) *')
                          : t(lang, 'শিরোনাম (বাংলা) *', 'Title (Bengali) *')}
                    </label>
                    <input
                      required={lang === 'bn'}
                      value={titleBn}
                      onChange={(e) => setTitleBn(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        {category === 'book'
                          ? 'Book Title (English)'
                          : category === 'app'
                            ? 'App Name (English)'
                            : 'Title (English)'}
                      </label>
                      <TranslateButton
                        sourceText={titleBn}
                        sourceLang="bn"
                        targetLang="en"
                        onTranslated={setTitleEn}
                      />
                    </div>
                    <input
                      required={lang === 'en'}
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                </div>

                {/* Publisher / Year for Books */}
                {category === 'book' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        {t(lang, 'প্রকাশনী (Publisher)', 'Publisher')}
                      </label>
                      <input
                        placeholder={t(lang, 'যেমন: অন্যপ্রকাশ / UPL', 'e.g. UPL, Prothoma')}
                        value={platformLabel}
                        onChange={(e) => setPlatformLabel(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        {t(lang, 'প্রকাশের সাল (Year)', 'Release Year')}
                      </label>
                      <input
                        value={releaseYear}
                        onChange={(e) => setReleaseYear(e.target.value)}
                        placeholder="2024"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {/* Link Field (Optional for Book, Required for App & Channel) */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {category === 'book'
                      ? t(
                          lang,
                          'বইয়ের লিংক / PDF Drive লিংক (ঐচ্ছিক)',
                          'Book Link / PDF Drive Link (Optional)'
                        )
                      : category === 'app'
                        ? t(
                            lang,
                            'ডাউনলোড / Google Drive APK / লাইভ ওয়েব লিংক *',
                            'Download / Google Drive APK / Live Web Link *'
                          )
                        : t(lang, 'URL লিংক *', 'URL Link *')}
                  </label>
                  <input
                    required={category !== 'book'}
                    type="url"
                    placeholder="https://..."
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                {/* Short Description (Bn + En) */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t(lang, 'সংক্ষিপ্ত বিবরণ (বাংলা) *', 'Short Description (Bengali) *')}
                  </label>
                  <textarea
                    required={lang === 'bn'}
                    rows={2}
                    value={descBn}
                    onChange={(e) => setDescBn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-semibold text-slate-700">
                      Short Description (English)
                    </label>
                    <TranslateButton
                      sourceText={descBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setDescEn}
                    />
                  </div>
                  <textarea
                    required={lang === 'en'}
                    rows={2}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2.5 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                >
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                    : editingWork
                      ? t(lang, 'পরিবর্তন সংরক্ষণ করুন', 'Save Changes')
                      : t(lang, 'সংরক্ষণ করুন', 'Save Work')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
