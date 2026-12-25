import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Megaphone,
  Palette,
  Plus,
  UserPlus,
  X,
  ArrowRight,
  Pin,
  Loader2,
} from 'lucide-react';
import { CreativeWork, Language, MemberProfile, NoticeItem, PageId } from '../types';
import { requestSmartTranslation, t } from '../utils/translations';

interface NotificationBellProps {
  lang: Language;
  isAdmin: boolean;
  notices: NoticeItem[];
  creativeWorks: CreativeWork[];
  pendingMembers: MemberProfile[];
  lastReadAt: number;
  onMarkAsRead: () => void;
  onNavigate: (page: PageId) => void;
  onGoToPendingApprovals: () => void;
  onAddNotice: (
    notice: Omit<NoticeItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onShowToast?: (msg: string) => void;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function localizeNumber(val: number | string, lang: Language): string {
  const s = String(val);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

function getTimestampMs(iso?: string, fallbackId?: string): number {
  if (iso) {
    const parsed = new Date(iso).getTime();
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  if (fallbackId) {
    const match = fallbackId.match(/(\d{13})$/);
    if (match) return Number(match[1]);
  }
  return 0;
}

function getCategoryLabel(cat: NoticeItem['category'], lang: Language): string {
  switch (cat) {
    case 'reunion':
      return t(lang, 'পুনর্মিলনী', 'Reunion');
    case 'welfare':
      return t(lang, 'কল্যাণ ও সেবা', 'Welfare');
    case 'memorial':
      return t(lang, 'স্মরণসভা', 'Memorial');
    default:
      return t(lang, 'সাধারণ নোটিশ', 'General Notice');
  }
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  lang,
  isAdmin,
  notices,
  creativeWorks,
  pendingMembers,
  lastReadAt,
  onMarkAsRead,
  onNavigate,
  onGoToPendingApprovals,
  onAddNotice,
  onShowToast,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);
  const [showPostModal, setShowPostModal] = useState(false);

  // Quick Post Notice form state
  const [titleBn, setTitleBn] = useState('');
  const [bodyBn, setBodyBn] = useState('');
  const [category, setCategory] = useState<NoticeItem['category']>('general');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Active notices only for feed/unread
  const activeNotices = useMemo(
    () => notices.filter((n) => n.active !== false),
    [notices]
  );

  // Build unified feed items sorted newest-first (notices + creative works)
  type FeedEntry =
    | { kind: 'notice'; id: string; timestamp: number; data: NoticeItem }
    | { kind: 'work'; id: string; timestamp: number; data: CreativeWork };

  const feedItems = useMemo<FeedEntry[]>(() => {
    const entries: FeedEntry[] = [];
    for (const n of activeNotices) {
      entries.push({
        kind: 'notice',
        id: `notice-${n.id}`,
        timestamp: getTimestampMs(n.createdAt, n.id),
        data: n,
      });
    }
    for (const w of creativeWorks) {
      entries.push({
        kind: 'work',
        id: `work-${w.id}`,
        timestamp: getTimestampMs(w.createdAt, w.id),
        data: w,
      });
    }
    entries.sort((a, b) => b.timestamp - a.timestamp);
    return entries.slice(0, 30);
  }, [activeNotices, creativeWorks]);

  // Compute unread count since lastReadAt
  const unreadCount = useMemo(() => {
    let count = 0;
    for (const item of feedItems) {
      if (item.timestamp > lastReadAt) count += 1;
    }
    if (isAdmin) {
      for (const m of pendingMembers) {
        const ts = getTimestampMs(m.createdAt, m.id);
        if (ts > lastReadAt || ts === 0) count += 1;
      }
    }
    return count;
  }, [feedItems, lastReadAt, isAdmin, pendingMembers]);

  // Close dropdown on outside click (desktop)
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const handleToggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) {
      onMarkAsRead();
    }
  };

  const translateWithTimeout = async (text: string, timeoutMs = 3500): Promise<string> => {
    try {
      const timeoutPromise = new Promise<string>((resolve) => {
        window.setTimeout(() => resolve(text), timeoutMs);
      });
      const result = await Promise.race([
        requestSmartTranslation(text, 'bn', 'en'),
        timeoutPromise,
      ]);
      return (result && result.trim()) ? result.trim() : text;
    } catch {
      return text;
    }
  };

  const handlePostNoticeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);
    const trimmedTitleBn = titleBn.trim();
    const trimmedBodyBn = bodyBn.trim();
    if (!trimmedTitleBn) {
      const msg = t(lang, 'অনুগ্রহ করে নোটিশের শিরোনাম লিখুন।', 'Please enter the notice title.');
      setFormError(msg);
      onShowToast?.(msg);
      return;
    }
    if (!trimmedBodyBn) {
      const msg = t(lang, 'অনুগ্রহ করে বার্তার বিস্তারিত লিখুন।', 'Please enter the message details.');
      setFormError(msg);
      onShowToast?.(msg);
      return;
    }
    setSaving(true);
    try {
      const [titleEn, bodyEn] = await Promise.all([
        translateWithTimeout(trimmedTitleBn, 3500),
        translateWithTimeout(trimmedBodyBn, 3500),
      ]);
      const today = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      await onAddNotice({
        titleBn: trimmedTitleBn,
        titleEn,
        bodyBn: trimmedBodyBn,
        bodyEn,
        category,
        dateLabel: today,
        pinned,
        active: true,
      });
      setTitleBn('');
      setBodyBn('');
      setCategory('general');
      setPinned(false);
      setFormError(null);
      setShowPostModal(false);
    } catch (err) {
      const fallbackMsg = t(
        lang,
        'নোটিশ প্রকাশ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
        'Could not publish notice. Please try again.'
      );
      const errMsg = err instanceof Error && err.message ? err.message : fallbackMsg;
      setFormError(errMsg);
      onShowToast?.(fallbackMsg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-label={t(lang, 'নোটিফিকেশন', 'Notifications')}
          className="relative p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F294A] transition-colors cursor-pointer"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center leading-none shadow-sm border-2 border-white tabular-nums">
              {unreadCount > 99 ? '99+' : localizeNumber(unreadCount, lang)}
            </span>
          )}
        </button>

        {/* Responsive Dropdown (Desktop) / Modal Sheet (Mobile) */}
        {isOpen && (
          <>
            <div
              className="fixed inset-0 bg-slate-950/40 z-40 sm:hidden"
              onClick={() => setIsOpen(false)}
            />
            <div className="fixed inset-x-3 top-18 sm:inset-auto sm:right-0 sm:top-full sm:mt-2 z-50 sm:w-[410px] max-h-[78vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
              {/* Panel Header */}
              <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 text-[#116530] shrink-0" />
                  <h3 className="font-display text-base font-bold text-[#0F294A] truncate">
                    {t(lang, 'নোটিফিকেশন', 'Notifications')}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        setFormError(null);
                        setShowPostModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t(lang, 'নতুন নোটিশ দিন', 'Post Notice')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Notification List */}
              <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
                {/* 1. ADMIN ONLY: Pending Member Registrations (Highlighted at Top) */}
                {isAdmin && pendingMembers.length > 0 && (
                  <div className="bg-amber-50/70 divide-y divide-amber-200/70 border-b border-amber-200">
                    {pendingMembers.map((m) => {
                      const applicantName =
                        lang === 'bn'
                          ? m.fullNameBn || m.fullNameEn
                          : m.fullNameEn || m.fullNameBn;
                      return (
                        <button
                          key={`pending-${m.id}`}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onGoToPendingApprovals();
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-amber-100/80 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-[#D95D24] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                            <UserPlus className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#9A3412] flex items-center justify-between gap-2">
                              <span>{t(lang, 'নতুন নিবন্ধন (অনুমোদন বাকি)', 'Pending Approval')}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </div>
                            <p className="text-sm font-semibold text-[#7C2D12] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `${applicantName} নিবন্ধনের জন্য আবেদন করেছেন (অনুমোদন বাকি)`,
                                `${applicantName} submitted a registration request (pending approval)`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 2 & 3. Admin Notices & New Creative Works (Newest First) */}
                {feedItems.length === 0 && (!isAdmin || pendingMembers.length === 0) ? (
                  <div className="px-6 py-10 text-center space-y-2">
                    <Bell className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm text-slate-500">
                      {t(lang, 'এখনো কোনো নোটিফিকেশন নেই।', 'No notifications yet.')}
                    </p>
                  </div>
                ) : (
                  feedItems.map((entry) => {
                    if (entry.kind === 'notice') {
                      const n = entry.data;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            setSelectedNotice(n);
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-[#116530] flex items-center justify-center shrink-0 mt-0.5">
                            <Megaphone className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#116530] font-semibold">
                                {getCategoryLabel(n.category, lang)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{n.dateLabel}</span>
                              {n.pinned && <Pin className="w-3 h-3 text-[#D95D24]" />}
                            </div>
                            <div className="text-sm font-semibold text-[#0F172A] mt-0.5 line-clamp-1">
                              {t(lang, n.titleBn, n.titleEn)}
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug">
                              {t(lang, n.bodyBn, n.bodyEn)}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    const w = entry.data;
                    const creator = t(lang, w.creatorNameBn, w.creatorNameEn) || t(lang, 'একজন বন্ধু', 'A batchmate');
                    const workTitle = t(lang, w.titleBn, w.titleEn);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onNavigate('creative');
                        }}
                        className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                      >
                        <span className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-200 text-[#1E3A8A] flex items-center justify-center shrink-0 mt-0.5">
                          <Palette className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-[#1E3A8A]">
                            {t(lang, 'নতুন সৃজনশীল কাজ', 'New Creative Work')}
                          </div>
                          <p className="text-sm text-[#0F172A] mt-0.5 leading-snug">
                            {t(
                              lang,
                              `${creator} একটি নতুন সৃজনশীল কাজ যোগ করেছেন: ${workTitle}`,
                              `${creator} added a new creative work: ${workTitle}`
                            )}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Full Notice Detail Modal */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4 bg-black/60"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="w-full max-w-xl my-auto max-h-[85dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#116530] font-semibold">
                    <Megaphone className="w-3.5 h-3.5" />
                    {getCategoryLabel(selectedNotice.category, lang)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {selectedNotice.dateLabel}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F294A] mt-2 leading-snug">
                  {t(lang, selectedNotice.titleBn, selectedNotice.titleEn)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-base text-slate-700 leading-relaxed whitespace-pre-line break-words">
              {t(lang, selectedNotice.bodyBn, selectedNotice.bodyEn)}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer"
              >
                {t(lang, 'বন্ধ করুন', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Admin "Post New Notice" Modal */}
      {showPostModal && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4 bg-black/60"
          onClick={() => setShowPostModal(false)}
        >
          <div
            className="w-full max-w-md my-auto max-h-[85dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h2 className="font-display text-xl font-bold text-[#116530]">
                  {t(lang, 'নতুন নোটিশ পোস্ট করুন', 'Post New Notice')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    lang,
                    'বাংলায় লিখুন — সংরক্ষণের সময় ইংরেজিতে স্বয়ংক্রিয়ভাবে অনুবাদ হয়ে যাবে।',
                    'Write in Bengali — automatically translates to English when saved.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handlePostNoticeSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t(lang, 'শিরোনাম *', 'Title *')}
                </label>
                <input
                  required
                  value={titleBn}
                  onChange={(e) => {
                    setTitleBn(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={t(lang, 'যেমন: আগামী পুনর্মিলনীর তারিখ ঘোষণা', 'Enter notice title...')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t(lang, 'বার্তার বিস্তারিত *', 'Message Details *')}
                </label>
                <textarea
                  required
                  rows={4}
                  value={bodyBn}
                  onChange={(e) => {
                    setBodyBn(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={t(lang, 'একাধিক লাইনে বিস্তারিত লিখুন...', 'Write full message details...')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NoticeItem['category'])}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="general">{t(lang, 'সাধারণ নোটিশ', 'General')}</option>
                  <option value="reunion">{t(lang, 'পুনর্মিলনী', 'Reunion')}</option>
                  <option value="welfare">{t(lang, 'কল্যাণ ও সেবা', 'Welfare')}</option>
                  <option value="memorial">{t(lang, 'স্মরণসভা', 'Memorial')}</option>
                </select>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  {t(lang, 'উপরে পিন করুন', 'Pin to top')}
                </label>
              </div>

              {formError && (
                <p className="text-sm text-rose-600 font-medium">{formError}</p>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {saving ? t(lang, 'প্রকাশ হচ্ছে...', 'Publishing...') : t(lang, 'প্রকাশ করুন', 'Publish Notice')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
