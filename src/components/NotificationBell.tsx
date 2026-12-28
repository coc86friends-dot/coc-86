import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AtSign,
  Bell,
  Calendar,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Palette,
  Plus,
  UserPlus,
  X,
  ArrowRight,
  Pin,
  RefreshCw,
  ShieldCheck,
  Image as ImageIcon,
  Images,
  UserSquare2,
  Video,
  PartyPopper,
} from 'lucide-react';
import {
  AdminNotification,
  ChatMessage,
  CreativeWork,
  Language,
  MemberProfile,
  NoticeItem,
  OpinionMessage,
  OpinionTopic,
  PageId,
  PhotoAlbum,
  VideoItem,
} from '../types';
import {
  APP_UPDATE_MESSAGE_BN,
  APP_UPDATE_MESSAGE_EN,
  AppUpdateInfo,
} from '../utils/appUpdate';
import { syncAppBadge } from '../utils/pwaNotifications';
import { t } from '../utils/translations';

interface NotificationBellProps {
  lang: Language;
  isAdmin: boolean;
  canManageMembers?: boolean;
  currentUid: string;
  notices: NoticeItem[];
  photoAlbums?: PhotoAlbum[];
  videoItems?: VideoItem[];
  creativeWorks: CreativeWork[];
  opinionTopics: OpinionTopic[];
  opinionMessages: OpinionMessage[];
  chatMessages?: ChatMessage[];
  members: MemberProfile[];
  approvedMembers?: MemberProfile[];
  pendingMembers: MemberProfile[];
  adminNotifications?: AdminNotification[];
  appUpdate?: AppUpdateInfo | null;
  lastReadAt: number;
  clearedAt?: number;
  onMarkAsRead: () => void;
  onClearAll?: () => void;
  onClearCache?: () => void;
  onNavigate: (page: PageId) => void;
  onGoToPendingApprovals: () => void;
  onGoToAdminNotifications?: () => void;
  onGoToPostNotice: () => void;
  onGoToOpinionTopic: (topicId: string) => void;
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
    const match = fallbackId.match(/(\d{13})/);
    if (match) return Number(match[1]);
  }
  return 0;
}

function formatNotificationTime(tsMs: number, lang: Language): string {
  if (!tsMs) return t(lang, 'এখনই', 'Just now');
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const timeStr = d.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (sameDay) {
    return `${t(lang, 'আজ', 'Today')}, ${timeStr}`;
  }
  const dateStr = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr}, ${timeStr}`;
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
  canManageMembers = false,
  currentUid,
  notices,
  photoAlbums = [],
  videoItems = [],
  creativeWorks,
  opinionTopics,
  opinionMessages,
  chatMessages = [],
  members,
  approvedMembers = [],
  pendingMembers,
  adminNotifications = [],
  appUpdate = null,
  lastReadAt,
  clearedAt = 0,
  onMarkAsRead,
  onClearAll,
  onClearCache,
  onNavigate,
  onGoToPendingApprovals,
  onGoToAdminNotifications,
  onGoToPostNotice,
  onGoToOpinionTopic,
}) => {
  const showPendingAlerts = isAdmin && canManageMembers;
  const [isOpen, setIsOpen] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Active notices only for feed/unread
  const activeNotices = useMemo(
    () => notices.filter((n) => n.active !== false),
    [notices]
  );

  // Fast topic & live nickname lookup maps for Opinion notifications
  const topicById = useMemo(() => {
    const map = new Map<string, OpinionTopic>();
    for (const tp of opinionTopics) {
      map.set(tp.id, tp);
    }
    return map;
  }, [opinionTopics]);

  const memberNicknameByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      const display =
        m.nickname?.trim() ||
        (lang === 'bn' ? m.fullNameBn || m.fullNameEn : m.fullNameEn || m.fullNameBn) ||
        '';
      if (m.ownerUid && display) {
        map.set(m.ownerUid, display);
      }
    }
    return map;
  }, [members, lang]);

  // Build unified feed items sorted newest-first (ALL approved members including Admins & Assistant Admins)
  type FeedEntry =
    | { kind: 'notice'; id: string; timestamp: number; data: NoticeItem }
    | { kind: 'album'; id: string; timestamp: number; data: PhotoAlbum }
    | { kind: 'video'; id: string; timestamp: number; data: VideoItem }
    | { kind: 'work'; id: string; timestamp: number; data: CreativeWork }
    | { kind: 'new_member'; id: string; timestamp: number; data: MemberProfile }
    | { kind: 'single_photo'; id: string; timestamp: number; data: MemberProfile }
    | { kind: 'family_photo'; id: string; timestamp: number; data: MemberProfile }
    | { kind: 'opinion_topic'; id: string; timestamp: number; data: OpinionTopic }
    | { kind: 'opinion_message'; id: string; timestamp: number; data: OpinionMessage; topic: OpinionTopic }
    | { kind: 'chat_mention'; id: string; timestamp: number; data: ChatMessage }
    | { kind: 'chat_message'; id: string; timestamp: number; data: ChatMessage };

  const allFeedItems = useMemo<FeedEntry[]>(() => {
    const entries: FeedEntry[] = [];
    for (const n of activeNotices) {
      entries.push({
        kind: 'notice',
        id: `notice-${n.id}`,
        timestamp: getTimestampMs(n.createdAt, n.id),
        data: n,
      });
    }
    for (const a of photoAlbums) {
      if (a.authorUid === 'seed-admin') continue;
      const albumTs = getTimestampMs(a.createdAt, a.id);
      if (!albumTs) continue;
      entries.push({
        kind: 'album',
        id: `album-${a.id}`,
        timestamp: albumTs,
        data: a,
      });
    }
    for (const v of videoItems) {
      if (v.authorUid === 'seed-admin') continue;
      const videoTs = getTimestampMs(v.createdAt, v.id);
      if (!videoTs) continue;
      entries.push({
        kind: 'video',
        id: `video-${v.id}`,
        timestamp: videoTs,
        data: v,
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
    for (const m of approvedMembers) {
      if (m.isSample || (currentUid && m.ownerUid === currentUid)) continue;
      // Strictly use approvedAt (set only on Admin approval) or fallback to createdAt — NEVER updatedAt
      const approvedTs = getTimestampMs(m.approvedAt || m.createdAt, m.id);
      if (approvedTs) {
        entries.push({
          kind: 'new_member',
          id: `welcome-${m.id}`,
          timestamp: approvedTs,
          data: m,
        });
      }
      if (m.singlePhotoUrl && m.singlePhotoUpdatedAt) {
        const singleTs = getTimestampMs(m.singlePhotoUpdatedAt);
        if (singleTs) {
          entries.push({
            kind: 'single_photo',
            id: `single-photo-${m.id}-${singleTs}`,
            timestamp: singleTs,
            data: m,
          });
        }
      }
      if (m.familyPhotoUrl && m.familyPhotoUpdatedAt) {
        const familyTs = getTimestampMs(m.familyPhotoUpdatedAt);
        if (familyTs) {
          entries.push({
            kind: 'family_photo',
            id: `family-photo-${m.id}-${familyTs}`,
            timestamp: familyTs,
            data: m,
          });
        }
      }
    }
    for (const tp of opinionTopics) {
      if (currentUid && tp.authorUid === currentUid) continue;
      entries.push({
        kind: 'opinion_topic',
        id: `opinion-topic-${tp.id}`,
        timestamp: getTimestampMs(tp.createdAt, tp.id),
        data: tp,
      });
    }
    for (const msg of opinionMessages) {
      if (currentUid && msg.authorUid === currentUid) continue;
      const parentTopic = topicById.get(msg.topicId);
      if (!parentTopic) continue;
      entries.push({
        kind: 'opinion_message',
        id: `opinion-msg-${msg.id}`,
        timestamp: getTimestampMs(msg.createdAt, msg.id),
        data: msg,
        topic: parentTopic,
      });
    }
    for (const cm of chatMessages) {
      if (currentUid && cm.authorUid === currentUid) continue;
      const isMentioned =
        Boolean(currentUid) &&
        Array.isArray(cm.mentionedUserIds) &&
        cm.mentionedUserIds.includes(currentUid);
      entries.push({
        kind: isMentioned ? 'chat_mention' : 'chat_message',
        id: `${isMentioned ? 'chat-mention' : 'chat-msg'}-${cm.id}`,
        timestamp: getTimestampMs(cm.createdAt, cm.id),
        data: cm,
      });
    }
    entries.sort((a, b) => b.timestamp - a.timestamp);
    return entries.filter((item) => item.timestamp > clearedAt);
  }, [
    activeNotices,
    photoAlbums,
    videoItems,
    creativeWorks,
    approvedMembers,
    opinionTopics,
    opinionMessages,
    chatMessages,
    topicById,
    currentUid,
    clearedAt,
  ]);

  // Internal Admin / Assistant Admin role & authority change alerts (never visible to regular members)
  const adminRoleNotifications = useMemo(() => {
    if (!isAdmin) return [];
    return adminNotifications.filter(
      (n) =>
        n.type === 'admin_role_change' &&
        getTimestampMs(n.createdAt, n.id) > clearedAt
    );
  }, [isAdmin, adminNotifications, clearedAt]);

  // Limit displayed notifications to at most 20 items, keeping Pending Member Approvals pinned at top
  const pinnedPendingCount = showPendingAlerts ? pendingMembers.length : 0;
  const visibleAdminRoleItems = useMemo(
    () =>
      adminRoleNotifications.slice(
        0,
        Math.max(0, Math.min(10, 20 - pinnedPendingCount))
      ),
    [adminRoleNotifications, pinnedPendingCount]
  );
  const remainingFeedSlots = Math.max(
    0,
    20 - pinnedPendingCount - visibleAdminRoleItems.length - (appUpdate ? 1 : 0)
  );
  const feedItems = useMemo(
    () => allFeedItems.slice(0, remainingFeedSlots),
    [allFeedItems, remainingFeedSlots]
  );

  const hasClearableNotifications =
    feedItems.length > 0 || visibleAdminRoleItems.length > 0;

  const unreadAdminRoleCount = useMemo(
    () => adminRoleNotifications.filter((n) => !n.read).length,
    [adminRoleNotifications]
  );

  // Compute unread count (pending approvals only for Main Admin & permitted Assistant Admins)
  const unreadCount = useMemo(() => {
    let count = 0;
    const effectiveReadCutoff = Math.max(lastReadAt, clearedAt);
    for (const item of allFeedItems) {
      if (item.timestamp > effectiveReadCutoff) count += 1;
    }
    if (appUpdate) {
      count += 1;
    }
    if (showPendingAlerts) {
      count += pendingMembers.length;
    }
    if (isAdmin) {
      count += unreadAdminRoleCount;
    }
    return count;
  }, [
    allFeedItems,
    lastReadAt,
    clearedAt,
    appUpdate,
    showPendingAlerts,
    isAdmin,
    pendingMembers.length,
    unreadAdminRoleCount,
  ]);

  // Sync PWA App Icon Badge with live unread count
  useEffect(() => {
    syncAppBadge(unreadCount);
  }, [unreadCount]);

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

  // Close Notice Detail Modal on Escape
  useEffect(() => {
    if (!selectedNotice) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedNotice(null);
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [selectedNotice]);

  const handleToggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) {
      onMarkAsRead();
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
                  {hasClearableNotifications && onClearAll && (
                    <button
                      type="button"
                      onClick={() => onClearAll()}
                      className="px-2 py-1.5 rounded-lg text-[11.5px] font-semibold text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t(lang, 'সব মুছুন', 'Clear All')}
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onGoToPostNotice();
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
                {/* 1. MAIN ADMIN & PERMITTED ASSISTANT ADMIN ONLY: Pending Member Registrations */}
                {showPendingAlerts && pendingMembers.length > 0 && (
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
                              <span>{t(lang, 'অনুমোদনের অপেক্ষায়', 'Pending Approval')}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </div>
                            <p className="text-sm font-semibold text-[#7C2D12] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `অনুমোদনের অপেক্ষায়: ${applicantName} সদস্য পদের জন্য আবেদন করেছেন`,
                                `Pending Approval: ${applicantName} applied for membership`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 1b. ADMIN & ASSISTANT ADMIN ONLY: Internal Admin Role / Permission Changes */}
                {isAdmin && visibleAdminRoleItems.length > 0 && (
                  <div className="bg-indigo-50/75 divide-y divide-indigo-200/70 border-b border-indigo-200">
                    {visibleAdminRoleItems.map((n) => {
                      const timeStr = formatNotificationTime(
                        getTimestampMs(n.createdAt, n.id),
                        lang
                      );
                      return (
                        <button
                          key={`admin-role-${n.id}`}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onGoToAdminNotifications?.();
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-indigo-100/75 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-[#0F294A] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                            <ShieldCheck className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#1E3A8A]">
                              <span className="inline-flex items-center gap-1.5">
                                <span>
                                  {t(
                                    lang,
                                    'অ্যাডমিন ক্ষমতা পরিবর্তন',
                                    'Admin Role Update'
                                  )}
                                </span>
                                {!n.read && (
                                  <span className="w-2 h-2 rounded-full bg-[#D95D24]" aria-hidden="true" />
                                )}
                              </span>
                              <span className="font-medium text-indigo-900/70">
                                {timeStr}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(lang, n.titleBn, n.titleEn)}
                            </div>
                            {(n.messageBn || n.messageEn) && (
                              <p className="text-xs text-slate-700 mt-0.5 leading-snug">
                                {t(lang, n.messageBn || n.messageEn || '', n.messageEn || n.messageBn || '')}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* App Update Alert for ALL members (stays pinned until cache is cleared) */}
                {appUpdate && (
                  <div className="bg-amber-50 border-b border-amber-200">
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onClearCache?.();
                      }}
                      className="w-full text-left px-4 py-3.5 hover:bg-amber-100/80 transition-colors cursor-pointer flex items-start gap-3"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#7A1C24] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                        <RefreshCw className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#7A1C24]">
                          <span>{t(lang, 'অ্যাপ আপডেট', 'App Update')}</span>
                          <span className="font-medium text-amber-800/80">
                            {formatNotificationTime(appUpdate.detectedAt, lang)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                          {t(lang, APP_UPDATE_MESSAGE_BN, APP_UPDATE_MESSAGE_EN)}
                        </p>
                      </div>
                    </button>
                  </div>
                )}

                {/* 2 & 3. Unified Feed for ALL Approved Members (Newest First) */}
                {feedItems.length === 0 &&
                !appUpdate &&
                (!showPendingAlerts || pendingMembers.length === 0) &&
                (!isAdmin || visibleAdminRoleItems.length === 0) ? (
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
                              {t(
                                lang,
                                `নতুন নোটিশ: ${t(lang, n.titleBn, n.titleEn)}`,
                                `New Notice: ${t(lang, n.titleBn, n.titleEn)}`
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug">
                              {t(lang, n.bodyBn, n.bodyEn)}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'album') {
                      const a = entry.data;
                      const albumTitle = t(lang, a.titleBn || a.titleEn, a.titleEn || a.titleBn);
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('photos');
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-amber-50 border border-amber-200 text-[#B45309] flex items-center justify-center shrink-0 mt-0.5">
                            <ImageIcon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#B45309] font-semibold">
                                {t(lang, 'ছবির গ্যালারি', 'Photo Gallery')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `ফটো গ্যালারিতে নতুন ছবি আপলোড হয়েছে: ${albumTitle}`,
                                `New photos uploaded to the Photo Gallery: ${albumTitle}`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'video') {
                      const v = entry.data;
                      const videoTitle = t(lang, v.titleBn || v.titleEn, v.titleEn || v.titleBn);
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('videos');
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-rose-50 border border-rose-200 text-[#7A1C24] flex items-center justify-center shrink-0 mt-0.5">
                            <Video className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#7A1C24] font-semibold">
                                {t(lang, 'ভিডিও গ্যালারি', 'Video Gallery')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `ভিডিও গ্যালারিতে নতুন ভিডিও আপলোড হয়েছে: ${videoTitle}`,
                                `New video uploaded to the Video Gallery: ${videoTitle}`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'new_member') {
                      const m = entry.data;
                      const memberName =
                        lang === 'bn'
                          ? m.fullNameBn || m.fullNameEn
                          : m.fullNameEn || m.fullNameBn;
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('directory');
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-[#116530] flex items-center justify-center shrink-0 mt-0.5">
                            <PartyPopper className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#116530] font-semibold">
                                {t(lang, 'নতুন বন্ধু', 'New Member')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `নতুন বন্ধু ${memberName} COC 86 পরিবারে যুক্ত হয়েছেন!`,
                                `New friend ${memberName} joined the COC 86 family!`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'single_photo') {
                      const m = entry.data;
                      const memberName =
                        lang === 'bn'
                          ? m.fullNameBn || m.fullNameEn
                          : m.fullNameEn || m.fullNameBn;
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('singlePhotos');
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-[#116530] flex items-center justify-center shrink-0 mt-0.5">
                            <UserSquare2 className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#116530] font-semibold">
                                {t(lang, 'একক ছবি', 'Single Photo')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `বন্ধু ${memberName} তার একক ছবি আপলোড করেছেন।`,
                                `Friend ${memberName} uploaded their single photo.`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'family_photo') {
                      const m = entry.data;
                      const memberName =
                        lang === 'bn'
                          ? m.fullNameBn || m.fullNameEn
                          : m.fullNameEn || m.fullNameBn;
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('familyPhotos');
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-orange-50 border border-orange-200 text-[#D95D24] flex items-center justify-center shrink-0 mt-0.5">
                            <Images className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#D95D24] font-semibold">
                                {t(lang, 'পারিবারিক ছবি', 'Family Photo')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `বন্ধু ${memberName} তার পরিবারের ছবি আপলোড করেছেন।`,
                                `Friend ${memberName} uploaded their family photo.`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'opinion_message') {
                      const msg = entry.data;
                      const tp = entry.topic;
                      const authorName =
                        memberNicknameByUid.get(msg.authorUid) ||
                        msg.authorNickname ||
                        msg.authorFullName ||
                        t(lang, 'একজন বন্ধু', 'A batchmate');
                      const topicTitle = t(lang, tp.titleBn, tp.titleEn);
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onGoToOpinionTopic(tp.id);
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-sky-50 border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0 mt-0.5">
                            <MessageSquare className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#0369A1] font-semibold">
                                {t(lang, 'বিষয়ভিত্তিক মতামত', 'Topic Opinions')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `${authorName} '${topicTitle}' বিষয়ে একটি মতামত দিয়েছেন`,
                                `${authorName} shared an opinion on '${topicTitle}'`
                              )}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug break-words">
                              {msg.text}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'chat_mention') {
                      const cm = entry.data;
                      const authorName =
                        memberNicknameByUid.get(cm.authorUid) ||
                        cm.authorNickname ||
                        cm.authorFullName ||
                        t(lang, 'একজন বন্ধু', 'A batchmate');
                      const preview = cm.text.replace(/\s+/g, ' ').trim().slice(0, 120);
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('chat');
                          }}
                          className="w-full text-left px-4 py-3.5 bg-sky-50/90 hover:bg-sky-100/80 border-l-4 border-l-[#1D4ED8] transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                            <AtSign className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-900/70">
                              <span className="text-[#1D4ED8] font-bold">
                                {t(lang, 'আড্ডায় মেনশন', 'Mentioned in Chat')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-bold text-[#0F294A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `${authorName} আড্ডায় আপনাকে মেনশন করেছেন`,
                                `${authorName} mentioned you in Chat Box`
                              )}
                            </p>
                            <p className="text-xs text-slate-700 mt-0.5 line-clamp-2 leading-snug break-words">
                              “{preview}{cm.text.length > 120 ? '...' : ''}”
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'chat_message') {
                      const cm = entry.data;
                      const authorName =
                        memberNicknameByUid.get(cm.authorUid) ||
                        cm.authorNickname ||
                        cm.authorFullName ||
                        t(lang, 'একজন বন্ধু', 'A batchmate');
                      const rawTrimmed = cm.text.replace(/\s+/g, ' ').trim();
                      const preview =
                        rawTrimmed.length > 70
                          ? `${rawTrimmed.slice(0, 70)}...`
                          : rawTrimmed;
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('chat');
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-[#116530] flex items-center justify-center shrink-0 mt-0.5">
                            <MessagesSquare className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#116530] font-semibold">
                                {t(lang, 'আড্ডা', 'Chat Box')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug break-words">
                              {t(
                                lang,
                                `${authorName} আড্ডায় একটি মেসেজ দিয়েছেন: '${preview}'`,
                                `${authorName} sent a message in Chat Box: '${preview}'`
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    }

                    if (entry.kind === 'opinion_topic') {
                      const tp = entry.data;
                      const authorName =
                        memberNicknameByUid.get(tp.authorUid) ||
                        tp.authorName ||
                        t(lang, 'একজন বন্ধু', 'A batchmate');
                      const topicTitle = t(lang, tp.titleBn, tp.titleEn);
                      const descPreview = t(lang, tp.descriptionBn || '', tp.descriptionEn || '');
                      const timeStr = formatNotificationTime(entry.timestamp, lang);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onGoToOpinionTopic(tp.id);
                          }}
                          className="w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3"
                        >
                          <span className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
                            <MessageSquare className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span className="text-[#0F766E] font-semibold">
                                {t(lang, 'নতুন আলোচনার বিষয়', 'New Topic')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timeStr}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0F172A] mt-0.5 leading-snug">
                              {t(
                                lang,
                                `${authorName} নতুন আলোচনার বিষয় যোগ করেছেন: '${topicTitle}'`,
                                `${authorName} added a new discussion topic: '${topicTitle}'`
                              )}
                            </p>
                            {descPreview && (
                              <p className="text-xs text-slate-600 mt-0.5 line-clamp-1 leading-snug">
                                {descPreview}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    }

                    const w = entry.data;
                    const creator =
                      t(lang, w.creatorNameBn, w.creatorNameEn) ||
                      t(lang, 'একজন বন্ধু', 'A batchmate');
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

      {/* Full Notice Detail Modal rendered via Portal at document.body */}
      {selectedNotice &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setSelectedNotice(null)}
          >
            <div
              className="relative w-full max-w-lg max-h-[85dvh] overflow-y-auto bg-white rounded-2xl shadow-2xl p-6 space-y-4 border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#116530] font-semibold">
                      <Megaphone className="w-3.5 h-3.5" />
                      {selectedNotice.pinned
                        ? t(lang, 'জরুরি নোটিশ', 'Urgent Notice')
                        : getCategoryLabel(selectedNotice.category, lang)}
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
          </div>,
          document.body
        )}
    </>
  );
};
