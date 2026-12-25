import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Smartphone,
  BookMarked,
  BookOpen,
  Youtube,
  Globe,
  ExternalLink,
  Download,
  Share2,
  Plus,
  Trash2,
  X,
  Search,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ChevronUp,
  ChevronDown,
  Pencil,
  Users,
  User,
  Check,
  AlertTriangle,
} from 'lucide-react';
import {
  CreativeCategory,
  CreativeSubType,
  CreativeWork,
  Language,
  MemberProfile,
} from '../types';
import { isValidSafeUrl, requestSmartTranslation, t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

const DEFAULT_CATEGORY_ORDER: CreativeCategory[] = ['book', 'app', 'channel'];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function formatLocalizedDigits(val: string | number, lang: Language): string {
  const str = String(val);
  if (lang !== 'bn') return str;
  return str.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function getDriveFileId(rawUrl: string): string | null {
  if (!rawUrl || !rawUrl.includes('drive.google.com')) return null;
  const fileMatch = rawUrl.match(/\/(?:file\/)?d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  const openIdMatch = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch) return openIdMatch[1];
  return null;
}

function getBookPreviewUrl(rawUrl: string): string {
  const id = getDriveFileId(rawUrl);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return rawUrl;
}

function getBookDownloadUrl(rawUrl: string): string {
  const id = getDriveFileId(rawUrl);
  if (id) return `https://drive.google.com/uc?export=download&id=${id}`;
  return rawUrl;
}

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
  onShowToast?: (msg: string) => void;
}

const CATEGORY_META: Record<
  CreativeCategory,
  {
    bn: string;
    en: string;
    bnWithYoutube?: string;
    enWithYoutube?: string;
    shortBn: string;
    shortEn: string;
    icon: React.ReactNode;
  }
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
    bn: 'ওয়েবসাইট',
    en: 'Websites',
    bnWithYoutube: 'ওয়েবসাইট ও ইউটিউব',
    enWithYoutube: 'Websites & YouTube',
    shortBn: 'ওয়েবসাইট / ইউটিউব',
    shortEn: 'Website / YouTube',
    icon: <Globe className="w-4 h-4 shrink-0" />,
  },
};

function normalizeCategoryOrder(order?: CreativeCategory[]): CreativeCategory[] {
  const valid = (order || []).filter(
    (c): c is CreativeCategory => c === 'book' || c === 'app' || c === 'channel'
  );
  return Array.from(new Set([...valid, ...DEFAULT_CATEGORY_ORDER]));
}

interface ExpandableWorkDescriptionProps {
  text: string;
  lang: Language;
}

const ExpandableWorkDescription: React.FC<ExpandableWorkDescriptionProps> = ({ text, lang }) => {
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const pRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    const el = pRef.current;
    if (!el || expanded) return;
    const measure = () => {
      if (!pRef.current) return;
      setIsTruncated(pRef.current.scrollHeight > pRef.current.clientHeight + 2);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [text, expanded]);

  const showToggle = isTruncated || expanded || text.length > 140 || text.split('\n').length > 3;

  return (
    <div className="mt-3">
      <p
        ref={pRef}
        className={`text-[15px] text-slate-600 leading-relaxed whitespace-pre-line break-words ${
          expanded ? '' : 'line-clamp-3'
        }`}
      >
        {text}
      </p>
      {showToggle && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#116530] hover:text-[#0B4120] cursor-pointer"
        >
          <span>
            {expanded
              ? t(lang, 'সংক্ষিপ্ত করুন', 'Show less')
              : t(lang, 'বিস্তারিত পড়ুন', 'Read more')}
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </div>
  );
};

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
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
  onShowToast,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [editingWork, setEditingWork] = useState<CreativeWork | null>(null);
  const [previewWork, setPreviewWork] = useState<CreativeWork | null>(null);
  const [deletingWork, setDeletingWork] = useState<CreativeWork | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [authorFilter, setAuthorFilter] = useState<string>('ALL');
  const [reorderingBusy, setReorderingBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [localToast, setLocalToast] = useState<string | null>(null);

  useEffect(() => {
    if (!previewWork) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewWork(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewWork]);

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

  const translateCacheRef = useRef<Record<string, { source: string; promise: Promise<string> }>>(
    {}
  );

  const notify = (msg: string) => {
    if (onShowToast) {
      onShowToast(msg);
      return;
    }
    setLocalToast(msg);
    window.setTimeout(() => setLocalToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const translateCached = async (key: string, bnSource: string): Promise<string> => {
    const trimmed = bnSource.trim();
    if (!trimmed) return '';
    const cached = translateCacheRef.current[key];
    if (cached && cached.source === trimmed) return cached.promise;
    const promise = requestSmartTranslation(trimmed, 'bn', 'en').then((res) => res.trim());
    translateCacheRef.current[key] = { source: trimmed, promise };
    try {
      return await promise;
    } finally {
      if (translateCacheRef.current[key]?.promise === promise) {
        delete translateCacheRef.current[key];
      }
    }
  };

  const handleFieldBlurTranslate = async (
    key: string,
    bnVal: string,
    currentEnVal: string,
    setter: (val: string) => void
  ) => {
    if (!bnVal.trim() || currentEnVal.trim()) return;
    try {
      const translated = await translateCached(key, bnVal);
      if (translated) {
        setter(translated);
      }
    } catch {
      // Automatically retried on submit
    }
  };

  const orderedCategories = useMemo(
    () => normalizeCategoryOrder(categoryOrder),
    [categoryOrder]
  );

  const hasYoutubeItems = useMemo(
    () => works.some((w) => w.category === 'channel' && w.subType === 'youtube'),
    [works]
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
    translateCacheRef.current = {};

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
    translateCacheRef.current = {};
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
        map.set(key, {
          en: w.creatorNameEn || w.creatorNameBn,
          bn: w.creatorNameBn || w.creatorNameEn,
        });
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

  const handleShareLink = async (work: CreativeWork) => {
    const url = work.externalUrl?.trim();
    if (!url || !isValidSafeUrl(url)) {
      notify(t(lang, 'কোনো বৈধ লিংক পাওয়া যায়নি।', 'No valid link available to share.'));
      return;
    }
    const shareTitle = lang === 'bn' ? work.titleBn || work.titleEn : work.titleEn || work.titleBn;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, url });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        // Fall through to clipboard copy inside iframes/unsupported contexts
      }
    }

    const copied = await copyTextToClipboard(url);
    if (copied) {
      setCopiedId(work.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === work.id ? null : cur)), 2000);
      notify(t(lang, 'লিংক ক্লিপবোর্ডে কপি হয়েছে!', 'Link copied to clipboard!'));
    } else {
      notify(t(lang, 'লিংক কপি করা যায়নি।', 'Could not copy the link.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingWork) return;
    setDeleteBusy(true);
    try {
      await onDeleteWork(deletingWork.id);
      setDeletingWork(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const rawTitleBn = titleBn.trim();
    let rawTitleEn = titleEn.trim();
    const rawCreatorBn = creatorNameBn.trim();
    const rawCreatorEn = creatorNameEn.trim();
    const rawDescBn = descBn.trim();
    let rawDescEn = descEn.trim();
    const finalUrl = externalUrl.trim();

    if (!rawTitleBn && !rawTitleEn) {
      setFormError(t(lang, 'অনুগ্রহ করে কাজের শিরোনাম লিখুন।', 'Please enter a title.'));
      return;
    }
    if (!rawCreatorBn && !rawCreatorEn) {
      setFormError(
        t(lang, 'অনুগ্রহ করে লেখক / নির্মাতার নাম লিখুন।', 'Please enter the author / creator name.')
      );
      return;
    }
    if (!rawDescBn && !rawDescEn) {
      setFormError(t(lang, 'অনুগ্রহ করে সংক্ষিপ্ত বিবরণ লিখুন।', 'Please enter a short description.'));
      return;
    }
    if (category !== 'book' && !finalUrl) {
      setFormError(
        t(
          lang,
          'এই বিভাগের জন্য একটি বৈধ লিংক (URL) আবশ্যক।',
          'A valid URL link is required for this work type.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      // Automatically translate blank English Title / Description from Bengali on save
      const tasks: Promise<void>[] = [];
      if (rawTitleBn && !rawTitleEn) {
        tasks.push(
          translateCached('title', rawTitleBn)
            .then((res) => {
              if (res) {
                rawTitleEn = res;
                setTitleEn(res);
              }
            })
            .catch(() => {})
        );
      }
      if (rawDescBn && !rawDescEn) {
        tasks.push(
          translateCached('desc', rawDescBn)
            .then((res) => {
              if (res) {
                rawDescEn = res;
                setDescEn(res);
              }
            })
            .catch(() => {})
        );
      }
      await Promise.all(tasks);

      const finalTitleBn = rawTitleBn || rawTitleEn;
      const finalTitleEn = rawTitleEn || rawTitleBn;
      const finalCreatorBn = rawCreatorBn || rawCreatorEn;
      const finalCreatorEn = rawCreatorEn || rawCreatorBn;
      const finalDescBn = rawDescBn || rawDescEn;
      const finalDescEn = rawDescEn || rawDescBn;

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
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="border-b border-slate-200 pb-4">
        <p className="text-sm font-semibold text-[#7A1C24]">
          {t(lang, 'ব্যাচমেটদের গর্ব ও সৃষ্টি', 'Batchmate Achievements')}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'সৃজনশীল কাজ', 'Creative Works')}
          </h1>
          <p className="text-sm text-slate-500 tabular-nums">
            {lang === 'bn'
              ? `এই বিভাগে ${formatLocalizedDigits(filtered.length, lang)} টি (মোট ${formatLocalizedDigits(works.length, lang)} টি)`
              : `${filtered.length} in this category (${works.length} total)`}
          </p>
        </div>
      </div>

      {/* Full-Width Primary Action Button */}
      {(isAdmin || canSubmitWork) && (
        <button
          type="button"
          onClick={openAddModal}
          className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-base font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>
            {isSystemSuperAdmin
              ? t(lang, 'বন্ধুর কাজ যোগ করুন', "Add Friend's Work")
              : t(lang, 'আমার কাজ যোগ করুন', 'Add My Work')}
          </span>
        </button>
      )}

      {/* Category Filter Tabs with Dynamic Counts */}
      <div className="flex flex-wrap gap-2.5">
        {orderedCategories.map((catId, idx) => {
          const meta = CATEGORY_META[catId];
          const isActive = activeTab === catId;
          const count = works.filter((w) => w.category === catId).length;
          const tabLabel =
            catId === 'channel' && hasYoutubeItems
              ? t(lang, meta.bnWithYoutube || meta.bn, meta.enWithYoutube || meta.en)
              : t(lang, meta.bn, meta.en);

          return (
            <div
              key={catId}
              className={`inline-flex items-center rounded-full border transition-all ${
                isActive
                  ? 'bg-[#0F294A] border-[#0F294A] text-white shadow-sm'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-[#116530]/50 hover:text-[#116530]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onChangeTab(catId);
                  setAuthorFilter('ALL');
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap ${
                  isAdmin && onReorderCategories ? 'pr-2.5' : ''
                }`}
              >
                {meta.icon}
                <span>
                  {tabLabel} ({formatLocalizedDigits(count, lang)})
                </span>
              </button>

              {isAdmin && onReorderCategories && (
                <div
                  className={`flex flex-col pr-2 pl-1 border-l ${
                    isActive ? 'border-white/20' : 'border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    disabled={idx === 0 || reorderingBusy}
                    onClick={() => handleMoveCategory(idx, -1)}
                    aria-label={t(lang, 'বিভাগ আগে নিন', 'Move category earlier')}
                    title={t(lang, 'আগে নিন', 'Move earlier')}
                    className={`p-0.5 cursor-pointer disabled:opacity-25 ${
                      isActive ? 'text-white/80 hover:text-white' : 'text-slate-400 hover:text-[#0F294A]'
                    }`}
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedCategories.length - 1 || reorderingBusy}
                    onClick={() => handleMoveCategory(idx, 1)}
                    aria-label={t(lang, 'বিভাগ পরে নিন', 'Move category later')}
                    title={t(lang, 'পরে নিন', 'Move later')}
                    className={`p-0.5 cursor-pointer disabled:opacity-25 ${
                      isActive ? 'text-white/80 hover:text-white' : 'text-slate-400 hover:text-[#0F294A]'
                    }`}
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Search & Author Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-4 grid grid-cols-1 md:grid-cols-12 gap-3 shadow-xs">
        <div className="md:col-span-7 relative">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              lang,
              'শিরোনাম / বিবরণ খুঁজুন...',
              'Search title / description...'
            )}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          />
        </div>
        <div className="md:col-span-5">
          <select
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            aria-label={t(lang, 'লেখক / নির্মাতা সদস্য', 'Author / Creator Member')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          >
            <option value="ALL">
              {t(lang, 'লেখক / নির্মাতা সদস্য (সকল)', 'Author / Creator Member (All)')}
            </option>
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
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-slate-500 space-y-2">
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((work, idx) => {
            const canManage = isAdmin || (Boolean(currentUid) && work.authorUid === currentUid);
            const showReorderArrows = canManage && Boolean(onReorderWorks) && !isFiltered && filtered.length > 1;
            const hasSafeUrl = Boolean(work.externalUrl && isValidSafeUrl(work.externalUrl));

            const badgeIcon =
              work.category === 'book' ? (
                <BookMarked className="w-3.5 h-3.5 shrink-0" />
              ) : work.category === 'app' ? (
                work.subType === 'web' ? (
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                )
              ) : work.subType === 'youtube' ? (
                <Youtube className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Globe className="w-3.5 h-3.5 shrink-0" />
              );

            const badgeStyle =
              work.category === 'book'
                ? 'bg-emerald-50 text-[#116530] border-emerald-200'
                : work.category === 'app'
                  ? 'bg-[#0F294A]/5 text-[#0F294A] border-[#0F294A]/20'
                  : work.subType === 'youtube'
                    ? 'bg-rose-50 text-[#7A1C24] border-rose-200'
                    : 'bg-amber-50 text-[#B45309] border-amber-200';

            const badgeText =
              work.category === 'book'
                ? t(lang, 'বই', 'Book')
                : work.category === 'app'
                  ? `${t(lang, 'অ্যাপ', 'App')} • ${
                      work.subType === 'web'
                        ? 'Web App'
                        : work.subType === 'mobile'
                          ? 'Mobile App'
                          : work.platformLabel || 'App'
                    }`
                  : work.subType === 'youtube'
                    ? t(lang, 'ইউটিউব', 'YouTube')
                    : t(lang, 'ওয়েবসাইট', 'Website');

            const metaSubText =
              work.category === 'book' && work.platformLabel
                ? work.platformLabel
                : work.category === 'app' &&
                    work.platformLabel &&
                    work.platformLabel !== 'Web App' &&
                    work.platformLabel !== 'Mobile App'
                  ? work.platformLabel
                  : '';

            const displayTitle =
              lang === 'bn' ? work.titleBn || work.titleEn : work.titleEn || work.titleBn;
            const displayCreator =
              lang === 'bn'
                ? work.creatorNameBn || work.creatorNameEn
                : work.creatorNameEn || work.creatorNameBn;
            const displayDesc =
              lang === 'bn'
                ? work.descriptionBn || work.descriptionEn
                : work.descriptionEn || work.descriptionBn;

            return (
              <article
                key={work.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-xs hover:border-[#116530]/40 hover:shadow-md transition-all"
              >
                <div>
                  {/* Top Metadata Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${badgeStyle}`}
                      >
                        {badgeIcon}
                        <span>{badgeText}</span>
                      </span>
                      {metaSubText && (
                        <span className="text-xs font-medium text-slate-500">
                          • {metaSubText}
                        </span>
                      )}
                      {work.releaseYear && (
                        <span className="text-xs font-medium text-slate-500 tabular-nums">
                          • {formatLocalizedDigits(work.releaseYear, lang)}
                        </span>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {showReorderArrows && (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0 || reorderingBusy}
                              onClick={() => handleMoveWork(idx, -1)}
                              aria-label={t(lang, 'উপরে সরান', 'Move up')}
                              title={t(lang, 'উপরে সরান', 'Move up')}
                              className="p-1 rounded-md text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === filtered.length - 1 || reorderingBusy}
                              onClick={() => handleMoveWork(idx, 1)}
                              aria-label={t(lang, 'নিচে সরান', 'Move down')}
                              title={t(lang, 'নিচে সরান', 'Move down')}
                              className="p-1 rounded-md text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {onUpdateWork && (
                          <button
                            type="button"
                            onClick={() => openEditModal(work)}
                            aria-label={t(lang, 'এডিট করুন', 'Edit work')}
                            title={t(lang, 'এডিট করুন', 'Edit work')}
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeletingWork(work)}
                          aria-label={t(lang, 'মুছে ফেলুন', 'Delete work')}
                          title={t(lang, 'মুছে ফেলুন', 'Delete work')}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Title & Creator */}
                  <h2 className="mt-3 font-display text-xl font-bold text-[#0F172A] leading-snug break-words">
                    {displayTitle}
                  </h2>
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#116530]">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words">{displayCreator}</span>
                  </p>

                  {/* Expandable Description */}
                  <ExpandableWorkDescription text={displayDesc} lang={lang} />
                </div>

                {/* Category-Specific Bottom Action Buttons */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  {!hasSafeUrl ? (
                    <span className="inline-flex items-center text-xs font-medium text-slate-400">
                      {t(lang, 'কোনো লিংক যুক্ত করা হয়নি', 'No external link provided')}
                    </span>
                  ) : work.category === 'book' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPreviewWork(work)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 shrink-0" />
                        <span>{t(lang, 'প্রিভিউ / পড়ুন', 'Preview / Read')}</span>
                      </button>
                      <a
                        href={getBookDownloadUrl(work.externalUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#116530] text-[#116530] hover:bg-[#116530]/5 text-sm font-semibold transition-colors"
                      >
                        <Download className="w-4 h-4 shrink-0" />
                        <span>{t(lang, 'ডাউনলোড', 'Download')}</span>
                      </a>
                    </div>
                  ) : work.category === 'app' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={work.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold transition-colors"
                      >
                        <ExternalLink className="w-4 h-4 shrink-0" />
                        <span>
                          {work.subType === 'web'
                            ? t(lang, 'ওয়েব অ্যাপ দেখুন', 'View Web App')
                            : t(lang, 'অ্যাপ দেখুন', 'View App')}
                        </span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleShareLink(work)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#0F294A]/30 text-[#0F294A] hover:bg-slate-50 text-sm font-semibold transition-colors cursor-pointer"
                      >
                        {copiedId === work.id ? (
                          <Check className="w-4 h-4 shrink-0 text-[#116530]" />
                        ) : (
                          <Share2 className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {copiedId === work.id
                            ? t(lang, 'কপি হয়েছে!', 'Copied!')
                            : t(lang, 'অ্যাপ লিংক শেয়ার', 'Share App Link')}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <a
                        href={work.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg text-white text-sm font-semibold transition-colors ${
                          work.subType === 'youtube'
                            ? 'bg-[#7A1C24] hover:bg-[#5E151B]'
                            : 'bg-[#0F294A] hover:bg-[#1E3A8A]'
                        }`}
                      >
                        <ExternalLink className="w-4 h-4 shrink-0" />
                        <span>
                          {work.subType === 'youtube'
                            ? t(lang, 'চ্যানেল দেখুন', 'Visit Channel')
                            : t(lang, 'ওয়েবসাইট ভিজিট করুন', 'Visit Website')}
                        </span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleShareLink(work)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#0F294A]/30 text-[#0F294A] hover:bg-slate-50 text-sm font-semibold transition-colors cursor-pointer"
                      >
                        {copiedId === work.id ? (
                          <Check className="w-4 h-4 shrink-0 text-[#116530]" />
                        ) : (
                          <Share2 className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {copiedId === work.id
                            ? t(lang, 'কপি হয়েছে!', 'Copied!')
                            : work.subType === 'youtube'
                              ? t(lang, 'লিংক শেয়ার', 'Share Link')
                              : t(lang, 'ওয়েব লিংক শেয়ার', 'Share Web Link')}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Local fallback toast (used only if parent does not pass onShowToast) */}
      {localToast && (
        <div className="fixed bottom-5 right-5 z-[60] bg-[#0F294A] text-white px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium">
          {localToast}
        </div>
      )}

      {/* In-App Full-Screen PDF / Book Preview Modal */}
      {previewWork && (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-slate-950/90 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            lang === 'bn'
              ? previewWork.titleBn || previewWork.titleEn
              : previewWork.titleEn || previewWork.titleBn
          }
        >
          <div className="flex flex-col w-full h-full max-w-6xl mx-auto bg-white sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-200/20">
            <div className="px-4 sm:px-6 py-3.5 bg-[#0F294A] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                  {lang === 'bn'
                    ? previewWork.titleBn || previewWork.titleEn
                    : previewWork.titleEn || previewWork.titleBn}
                </h2>
                <p className="text-xs text-slate-200/90 truncate mt-0.5">
                  {lang === 'bn'
                    ? previewWork.creatorNameBn || previewWork.creatorNameEn
                    : previewWork.creatorNameEn || previewWork.creatorNameBn}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={getBookDownloadUrl(previewWork.externalUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t(lang, 'ডাউনলোড', 'Download')}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewWork(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D95D24] hover:bg-[#B84919] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'বন্ধ করুন', 'Close')}</span>
                </button>
              </div>
            </div>

            <div className="relative flex-1 w-full bg-slate-100 min-h-0">
              <iframe
                key={previewWork.id}
                src={getBookPreviewUrl(previewWork.externalUrl)}
                title={
                  lang === 'bn'
                    ? previewWork.titleBn || previewWork.titleEn
                    : previewWork.titleEn || previewWork.titleBn
                }
                className="w-full h-full border-0 bg-white"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingWork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  {t(lang, 'কাজটি মুছে ফেলার নিশ্চিতকরণ', 'Confirm Deletion')}
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {t(
                    lang,
                    'আপনি কি নিশ্চিতভাবে এই সৃজনশীল কাজটি মুছে ফেলতে চান?',
                    'Are you sure you want to remove this creative work?'
                  )}
                </p>
                <p className="text-sm font-semibold text-[#0F294A] mt-2">
                  {lang === 'bn'
                    ? deletingWork.titleBn || deletingWork.titleEn
                    : deletingWork.titleEn || deletingWork.titleBn}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingWork(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
              >
                {t(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deleteBusy
                  ? t(lang, 'মুছে ফেলা হচ্ছে...', 'Deleting...')
                  : t(lang, 'হ্যাঁ, মুছে ফেলুন', 'Yes, Delete')}
              </button>
            </div>
          </div>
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

              {/* Step 1: Select Work Type */}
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
                    <div className="flex items-end min-h-[28px] mb-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        {category === 'book'
                          ? t(lang, 'বইয়ের নাম (বাংলা) *', 'Book Title (Bengali) *')
                          : category === 'app'
                            ? t(lang, 'অ্যাপের নাম (বাংলা) *', 'App Name (Bengali) *')
                            : t(lang, 'শিরোনাম (বাংলা) *', 'Title (Bengali) *')}
                      </label>
                    </div>
                    <input
                      required={lang === 'bn' && !titleEn.trim()}
                      value={titleBn}
                      onChange={(e) => setTitleBn(e.target.value)}
                      onBlur={() => void handleFieldBlurTranslate('title', titleBn, titleEn, setTitleEn)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between min-h-[28px] mb-1 gap-2">
                      <label className="block text-sm font-semibold text-slate-700 truncate">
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
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      placeholder={t(
                        lang,
                        'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে',
                        'Leave blank to auto-translate'
                      )}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                </div>

                {/* Publisher / Year */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {category === 'book' && (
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
                  )}
                  <div className={category === 'book' ? '' : 'sm:col-span-1'}>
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
                    required={lang === 'bn' && !descEn.trim()}
                    rows={3}
                    value={descBn}
                    onChange={(e) => setDescBn(e.target.value)}
                    onBlur={() => void handleFieldBlurTranslate('desc', descBn, descEn, setDescEn)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#116530]"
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
                    rows={3}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    placeholder={t(
                      lang,
                      'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে ইংরেজিতে অনুবাদ হবে',
                      'Leave blank to auto-translate from Bengali'
                    )}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#116530]"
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
