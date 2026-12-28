import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  AtSign,
  Check,
  MessagesSquare,
  Pencil,
  Reply,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  ChatReactionKey,
  ChatReplyQuote,
  Language,
  MemberProfile,
} from '../types';
import { t } from '../utils/translations';

interface ChatBoxPageProps {
  lang: Language;
  messages: ChatMessage[];
  members: MemberProfile[];
  currentUid: string;
  currentUserNickname: string;
  currentUserFullName: string;
  canModerate: boolean;
  onAddMessage: (payload: {
    text: string;
    mentionedUserIds: string[];
    replyTo?: ChatReplyQuote;
  }) => Promise<void>;
  onUpdateMessage: (payload: {
    messageId: string;
    text: string;
    mentionedUserIds: string[];
  }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onToggleReaction: (messageId: string, key: ChatReactionKey) => Promise<void>;
}

const REACTION_META: Array<{ key: ChatReactionKey; emoji: string; labelBn: string; labelEn: string }> = [
  { key: 'like', emoji: '👍', labelBn: 'পছন্দ', labelEn: 'Like' },
  { key: 'love', emoji: '❤️', labelBn: 'ভালোবাসা', labelEn: 'Love' },
  { key: 'laugh', emoji: '😂', labelBn: 'হাসি', labelEn: 'Laugh' },
];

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

function formatDayKey(tsMs: number): string {
  if (!tsMs) return 'unknown';
  const d = new Date(tsMs);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(tsMs: number, lang: Language): string {
  if (!tsMs) return t(lang, 'আজ', 'Today');
  const d = new Date(tsMs);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return t(lang, 'আজ', 'Today');
  }
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return t(lang, 'গতকাল', 'Yesterday');
  }
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function formatTimeOnly(tsMs: number, lang: Language): string {
  if (!tsMs) return t(lang, 'এখনই', 'Just now');
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'C';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getMentionTagName(member: MemberProfile, lang: Language): string {
  return (
    member.nickname?.trim() ||
    (lang === 'bn' ? member.fullNameBn || member.fullNameEn : member.fullNameEn || member.fullNameBn) ||
    'Member'
  ).trim();
}

function getDisplayFullName(member: MemberProfile, lang: Language): string {
  return (
    (lang === 'bn'
      ? member.fullNameBn || member.fullNameEn
      : member.fullNameEn || member.fullNameBn) ||
    member.nickname ||
    'Member'
  ).trim();
}

function getMemberAvatarUrl(member?: MemberProfile): string {
  if (!member) return '';
  return member.singlePhotoUrl || member.photoUrl || '';
}

interface MentionToken {
  uid: string;
  tag: string; // without @
}

export const ChatBoxPage: React.FC<ChatBoxPageProps> = ({
  lang,
  messages,
  members,
  currentUid,
  currentUserNickname,
  currentUserFullName,
  canModerate,
  onAddMessage,
  onUpdateMessage,
  onDeleteMessage,
  onToggleReaction,
}) => {
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatReplyQuote | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [trackedMentions, setTrackedMentions] = useState<MentionToken[]>([]);
  const [sending, setSending] = useState(false);

  // Mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionTriggerIndex, setMentionTriggerIndex] = useState<number>(-1);
  const [mentionActiveIdx, setMentionActiveIdx] = useState(0);

  // Delete confirmation modal
  const [messageToDelete, setMessageToDelete] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Jump-to-bottom & highlight message state
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const initialScrollDoneRef = useRef(false);
  const prevMsgCountRef = useRef(0);
  const messageElRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Lookup map for live avatars & nicknames
  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberProfile>();
    for (const m of members) {
      if (m.ownerUid) map.set(m.ownerUid, m);
    }
    return map;
  }, [members]);

  // All approved members list (excluding self for mention convenience, or include all approved with self filtered out)
  const mentionableMembers = useMemo(() => {
    return members
      .filter((m) => m.ownerUid && m.ownerUid !== currentUid && !m.isSample)
      .sort((a, b) => {
        const nameA = getMentionTagName(a, lang);
        const nameB = getMentionTagName(b, lang);
        return nameA.localeCompare(nameB);
      });
  }, [members, currentUid, lang]);

  // Filtered mention suggestions
  const filteredMentions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.trim().toLowerCase();
    if (!q) return mentionableMembers.slice(0, 8);
    return mentionableMembers
      .filter((m) => {
        const code = (m.memberCode || '').toLowerCase();
        const nick = (m.nickname || '').toLowerCase();
        const bn = (m.fullNameBn || '').toLowerCase();
        const en = (m.fullNameEn || '').toLowerCase();
        return code.includes(q) || nick.includes(q) || bn.includes(q) || en.includes(q);
      })
      .slice(0, 8);
  }, [mentionQuery, mentionableMembers]);

  // Build regex matcher for highlighting @mentions inside message bubbles
  const mentionRegex = useMemo(() => {
    const tags = new Set<string>();
    for (const m of members) {
      const nick = m.nickname?.trim();
      const bn = m.fullNameBn?.trim();
      const en = m.fullNameEn?.trim();
      if (nick) tags.add(nick);
      if (bn) tags.add(bn);
      if (en) tags.add(en);
    }
    if (currentUserNickname.trim()) tags.add(currentUserNickname.trim());
    if (currentUserFullName.trim()) tags.add(currentUserFullName.trim());

    const sortedTags = Array.from(tags)
      .filter((tStr) => tStr.length >= 1)
      .sort((a, b) => b.length - a.length)
      .slice(0, 200);

    if (sortedTags.length === 0) return /(@[^\s@.,!?;:()[\]{}]+)/g;
    const alt = sortedTags.map(escapeRegExp).join('|');
    return new RegExp(`(@(?:${alt})(?=$|[\\s.,!?;:()\\[\\]{}])|@[^\\s@.,!?;:()\\[\\]{}]+)`, 'g');
  }, [members, currentUserNickname, currentUserFullName]);

  // Sort messages ascending (oldest -> newest) for WhatsApp flow
  const sortedMessages = useMemo(() => {
    return [...messages].sort((a, b) => {
      const ta = getTimestampMs(a.createdAt, a.id);
      const tb = getTimestampMs(b.createdAt, b.id);
      if (ta !== tb) return ta - tb;
      return a.id.localeCompare(b.id);
    });
  }, [messages]);

  // Group by date for clean day separator pills
  const timelineItems = useMemo(() => {
    const items: Array<
      | { type: 'day'; key: string; label: string }
      | { type: 'message'; key: string; msg: ChatMessage; ts: number }
    > = [];
    let lastDayKey = '';
    for (const msg of sortedMessages) {
      const ts = getTimestampMs(msg.createdAt, msg.id);
      const dayKey = formatDayKey(ts);
      if (dayKey !== lastDayKey) {
        items.push({ type: 'day', key: `day-${dayKey}-${msg.id}`, label: formatDayLabel(ts, lang) });
        lastDayKey = dayKey;
      }
      items.push({ type: 'message', key: msg.id, msg, ts });
    }
    return items;
  }, [sortedMessages, lang]);

  // Auto-scroll helpers
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setShowJumpButton(false);
    setIsNearBottom(true);
  };

  useEffect(() => {
    if (!initialScrollDoneRef.current && sortedMessages.length > 0) {
      initialScrollDoneRef.current = true;
      prevMsgCountRef.current = sortedMessages.length;
      requestAnimationFrame(() => scrollToBottom('auto'));
      return;
    }
    if (sortedMessages.length > prevMsgCountRef.current) {
      const latest = sortedMessages[sortedMessages.length - 1];
      if (isNearBottom || latest?.authorUid === currentUid) {
        requestAnimationFrame(() => scrollToBottom('smooth'));
      } else {
        setShowJumpButton(true);
      }
    }
    prevMsgCountRef.current = sortedMessages.length;
  }, [sortedMessages, isNearBottom, currentUid]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 120;
    setIsNearBottom(near);
    if (near) setShowJumpButton(false);
  };

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 128)}px`;
  }, [inputText]);

  // Detect active @mention query near caret
  const updateMentionTrigger = (text: string, caretPos: number | null) => {
    const pos = caretPos ?? text.length;
    const beforeCaret = text.slice(0, pos);
    const match = beforeCaret.match(/(^|[\s\n])@([^\s@]*)$/);
    if (match) {
      const triggerIdx = beforeCaret.length - match[2].length - 1;
      setMentionTriggerIndex(triggerIdx);
      setMentionQuery(match[2]);
      setMentionActiveIdx(0);
    } else {
      setMentionQuery(null);
      setMentionTriggerIndex(-1);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputText(val);
    updateMentionTrigger(val, e.target.selectionStart);
  };

  const insertMention = (member: MemberProfile) => {
    const tag = getMentionTagName(member, lang);
    const ta = textareaRef.current;
    const caretPos = ta?.selectionStart ?? inputText.length;
    const startIdx = mentionTriggerIndex >= 0 ? mentionTriggerIndex : inputText.lastIndexOf('@', caretPos);
    if (startIdx < 0) return;

    const before = inputText.slice(0, startIdx);
    const after = inputText.slice(caretPos);
    const insertion = `@${tag} `;
    const nextText = `${before}${insertion}${after}`;

    setInputText(nextText);
    setTrackedMentions((prev) => {
      if (prev.some((item) => item.uid === member.ownerUid && item.tag === tag)) return prev;
      return [...prev, { uid: member.ownerUid, tag }];
    });
    setMentionQuery(null);
    setMentionTriggerIndex(-1);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const nextCursor = before.length + insertion.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  // Extract final mentionedUserIds from tracked tokens + direct exact nickname match fallback
  const resolveMentionedUserIds = (text: string): string[] => {
    const ids = new Set<string>();
    for (const token of trackedMentions) {
      if (text.includes(`@${token.tag}`)) {
        ids.add(token.uid);
      }
    }
    for (const m of mentionableMembers) {
      const nick = m.nickname?.trim();
      const bn = m.fullNameBn?.trim();
      const en = m.fullNameEn?.trim();
      if ((nick && text.includes(`@${nick}`)) || (bn && text.includes(`@${bn}`)) || (en && text.includes(`@${en}`))) {
        ids.add(m.ownerUid);
      }
    }
    return Array.from(ids).slice(0, 50);
  };

  const cancelComposerMode = () => {
    setReplyingTo(null);
    setEditingMsg(null);
    setInputText('');
    setTrackedMentions([]);
    setMentionQuery(null);
    setMentionTriggerIndex(-1);
  };

  const startReply = (msg: ChatMessage) => {
    setEditingMsg(null);
    const liveMember = memberByUid.get(msg.authorUid);
    const senderName =
      (liveMember && getMentionTagName(liveMember, lang)) ||
      msg.authorNickname ||
      msg.authorFullName ||
      t(lang, 'বন্ধু', 'Friend');
    setReplyingTo({
      messageId: msg.id,
      authorUid: msg.authorUid,
      authorNickname: senderName.slice(0, 120),
      textPreview: msg.text.replace(/\s+/g, ' ').trim().slice(0, 180),
    });
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const startEdit = (msg: ChatMessage) => {
    // Strict permission: only message author can edit own message
    if (msg.authorUid !== currentUid) return;
    setReplyingTo(null);
    setEditingMsg(msg);
    setInputText(msg.text);
    const preTracked: MentionToken[] = [];
    for (const uid of msg.mentionedUserIds || []) {
      const m = memberByUid.get(uid);
      if (m) preTracked.push({ uid, tag: getMentionTagName(m, lang) });
    }
    setTrackedMentions(preTracked);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const len = msg.text.length;
        textareaRef.current.setSelectionRange(len, len);
      }
    });
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanText = inputText.trim();
    if (!cleanText || sending) return;

    const mentionedUserIds = resolveMentionedUserIds(cleanText);
    setSending(true);
    try {
      if (editingMsg) {
        await onUpdateMessage({
          messageId: editingMsg.id,
          text: cleanText,
          mentionedUserIds,
        });
        setEditingMsg(null);
      } else {
        await onAddMessage({
          text: cleanText,
          mentionedUserIds,
          replyTo: replyingTo || undefined,
        });
        setReplyingTo(null);
        requestAnimationFrame(() => scrollToBottom('smooth'));
      }
      setInputText('');
      setTrackedMentions([]);
      setMentionQuery(null);
      setMentionTriggerIndex(-1);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery !== null && filteredMentions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionActiveIdx((prev) => (prev + 1) % filteredMentions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionActiveIdx((prev) => (prev - 1 + filteredMentions.length) % filteredMentions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertMention(filteredMentions[mentionActiveIdx]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }

    // Desktop shortcut: Enter sends, Shift+Enter adds newline
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      const isTouch =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(pointer: coarse)').matches;
      if (!isTouch) {
        e.preventDefault();
        void handleSubmit();
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!messageToDelete || deleting) return;
    setDeleting(true);
    try {
      await onDeleteMessage(messageToDelete.id);
      if (editingMsg?.id === messageToDelete.id) {
        cancelComposerMode();
      }
      setMessageToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const scrollToQuotedMessage = (targetId: string) => {
    const el = messageElRefs.current.get(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedId(targetId);
    setTimeout(() => {
      setHighlightedId((curr) => (curr === targetId ? null : curr));
    }, 1800);
  };

  const renderMessageText = (text: string) => {
    const parts = text.split(mentionRegex);
    return parts.map((part, idx) => {
      if (part.startsWith('@') && part.length > 1) {
        return (
          <span key={idx} className="font-bold text-[#1D4ED8]">
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Compact Page Header */}
      <div className="flex items-end justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-medium text-[#7A1C24]">
            {t(lang, 'সকল বন্ধুর রিয়েল-টাইম গ্রুপ চ্যাট', 'Real-Time Batchmate Group Chat')}
          </p>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#0F172A] flex items-center gap-2.5">
            <MessagesSquare className="w-6 h-6 sm:w-7 sm:h-7 text-[#116530] shrink-0" />
            <span>{t(lang, 'আড্ডা', 'Chat Box')}</span>
          </h1>
        </div>
        <div className="text-xs sm:text-sm font-medium text-slate-600 shrink-0 tabular-nums">
          {localizeNumber(sortedMessages.length, lang)}{' '}
          {t(lang, 'টি মেসেজ', sortedMessages.length === 1 ? 'message' : 'messages')}
        </div>
      </div>

      {/* WhatsApp-Style Chat Window */}
      <section className="relative flex flex-col h-[calc(100dvh-13.75rem)] min-h-[460px] max-h-[820px] rounded-2xl border border-slate-200 bg-[#EFEAE2]/80 shadow-sm overflow-hidden">
        {/* Scrollable Message Area */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-2.5"
        >
          {timelineItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-white/90 border border-slate-200 flex items-center justify-center text-[#116530] shadow-xs">
                <MessagesSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg font-bold text-[#0F294A]">
                  {t(lang, 'আড্ডা শুরু করুন!', 'Start the conversation!')}
                </p>
                <p className="text-sm text-slate-600 max-w-sm">
                  {t(
                    lang,
                    'প্রথম মেসেজটি পাঠিয়ে বন্ধুদের সাথে গল্প শুরু করুন। @ লিখে যেকোনো বন্ধুকে মেনশন করতে পারবেন।',
                    'Send the first message to kick off the chat. Use @ to mention any batchmate.'
                  )}
                </p>
              </div>
            </div>
          ) : (
            timelineItems.map((item) => {
              if (item.type === 'day') {
                return (
                  <div key={item.key} className="flex justify-center py-2">
                    <span className="px-3 py-1 rounded-full bg-white/90 border border-slate-200/80 text-[11px] font-semibold text-slate-600 shadow-xs">
                      {item.label}
                    </span>
                  </div>
                );
              }

              const { msg, ts } = item;
              const isOwn = msg.authorUid === currentUid;
              const canEdit = isOwn;
              const canDelete = isOwn || canModerate;
              const isMentioningMe =
                !isOwn && Array.isArray(msg.mentionedUserIds) && msg.mentionedUserIds.includes(currentUid);

              const liveMember = memberByUid.get(msg.authorUid);
              const senderNickname =
                (liveMember && getMentionTagName(liveMember, lang)) ||
                msg.authorNickname ||
                msg.authorFullName ||
                t(lang, 'বন্ধু', 'Friend');
              const senderAvatar = getMemberAvatarUrl(liveMember);
              const senderInitials = getInitials(senderNickname);
              const isHighlighted = highlightedId === msg.id;

              return (
                <div
                  key={item.key}
                  ref={(el) => {
                    if (el) messageElRefs.current.set(msg.id, el);
                    else messageElRefs.current.delete(msg.id);
                  }}
                  className={`flex items-end gap-2 ${isOwn ? 'justify-end' : 'justify-start'}`}
                >
                  {/* Incoming Avatar */}
                  {!isOwn && (
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-[#0F294A] text-white text-xs font-bold flex items-center justify-center shrink-0 mb-1 shadow-xs border border-white">
                      {senderAvatar ? (
                        <img
                          src={senderAvatar}
                          alt={senderNickname}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{senderInitials}</span>
                      )}
                    </div>
                  )}

                  <div
                    className={`flex flex-col max-w-[84%] sm:max-w-[72%] ${
                      isOwn ? 'items-end' : 'items-start'
                    }`}
                  >
                    {/* Chat Bubble */}
                    <div
                      className={`group relative rounded-2xl px-3.5 py-2.5 shadow-xs transition-all border ${
                        isOwn
                          ? 'bg-[#DCF8C6] border-[#C5E8AD] text-slate-900 rounded-tr-sm'
                          : isMentioningMe
                          ? 'bg-sky-50 border-sky-300 text-slate-900 rounded-tl-sm ring-1 ring-sky-200'
                          : 'bg-white border-slate-200/90 text-slate-900 rounded-tl-sm'
                      } ${isHighlighted ? 'ring-2 ring-[#D95D24] scale-[1.01]' : ''}`}
                    >
                      {/* Sender Name & Action Toolbar */}
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span
                          className={`text-xs font-bold leading-tight truncate ${
                            isOwn ? 'text-[#116530]' : 'text-[#0F294A]'
                          }`}
                        >
                          {isOwn ? t(lang, 'আপনি', 'You') : senderNickname}
                          {!isOwn && liveMember?.memberCode && (
                            <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                              {liveMember.memberCode}
                            </span>
                          )}
                        </span>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startReply(msg)}
                            title={t(lang, 'রিপ্লাই দিন', 'Reply')}
                            aria-label={t(lang, 'রিপ্লাই দিন', 'Reply')}
                            className="p-1 rounded-md text-slate-500 hover:text-[#116530] hover:bg-black/5 transition-colors cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => startEdit(msg)}
                              title={t(lang, 'সম্পাদনা করুন', 'Edit')}
                              aria-label={t(lang, 'সম্পাদনা করুন', 'Edit')}
                              className="p-1 rounded-md text-slate-500 hover:text-[#1E3A8A] hover:bg-black/5 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setMessageToDelete(msg)}
                              title={t(lang, 'মুছে ফেলুন', 'Delete')}
                              aria-label={t(lang, 'মুছে ফেলুন', 'Delete')}
                              className="p-1 rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Reply Quote inside Bubble */}
                      {msg.replyTo && (
                        <button
                          type="button"
                          onClick={() => scrollToQuotedMessage(msg.replyTo!.messageId)}
                          className={`w-full text-left mb-2 pl-2.5 pr-2 py-1.5 rounded-lg border-l-[3px] text-xs cursor-pointer transition-colors ${
                            isOwn
                              ? 'bg-[#C9EDB0]/70 border-[#116530] hover:bg-[#C9EDB0]'
                              : 'bg-slate-100/90 border-[#1E3A8A] hover:bg-slate-200/70'
                          }`}
                        >
                          <div className="font-bold text-[#0F294A] truncate">
                            {msg.replyTo.authorNickname}
                          </div>
                          <div className="text-slate-600 line-clamp-2 break-words">
                            {msg.replyTo.textPreview}
                          </div>
                        </button>
                      )}

                      {/* Message Text */}
                      <p className="text-[14.5px] sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                        {renderMessageText(msg.text)}
                      </p>

                      {/* Timestamp + Edited Badge */}
                      <div className="mt-1 flex items-center justify-end gap-1.5 text-[10.5px] text-slate-500">
                        {msg.editedAt && (
                          <span className="italic">
                            {t(lang, '(সম্পাদিত)', '(edited)')}
                          </span>
                        )}
                        <span className="tabular-nums">{formatTimeOnly(ts, lang)}</span>
                      </div>
                    </div>

                    {/* Emoji Reactions Bar */}
                    <div className="mt-1 flex flex-wrap items-center gap-1 px-1">
                      {REACTION_META.map((r) => {
                        const list = msg.reactions?.[r.key] || [];
                        const count = list.length;
                        const reacted = list.includes(currentUid);
                        return (
                          <button
                            key={r.key}
                            type="button"
                            onClick={() => void onToggleReaction(msg.id, r.key)}
                            aria-label={t(lang, r.labelBn, r.labelEn)}
                            title={t(lang, r.labelBn, r.labelEn)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors cursor-pointer ${
                              reacted
                                ? 'bg-[#116530]/12 border-[#116530]/40 text-[#0B4120] font-semibold'
                                : count > 0
                                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                : 'bg-white/60 border-slate-200/70 text-slate-500 hover:bg-white'
                            }`}
                          >
                            <span aria-hidden="true">{r.emoji}</span>
                            {count > 0 && (
                              <span className="tabular-nums text-[11px]">
                                {localizeNumber(count, lang)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Floating Jump-to-Bottom Button */}
        {showJumpButton && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="absolute right-4 bottom-24 z-10 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold shadow-lg cursor-pointer transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>{t(lang, 'নতুন মেসেজ', 'New messages')}</span>
          </button>
        )}

        {/* Sticky Bottom Input Area */}
        <div className="relative z-20 bg-[#F7F8FA] border-t border-slate-200 px-3 sm:px-4 py-2.5 shrink-0">
          {/* @Mention Autocomplete Popover */}
          {mentionQuery !== null && filteredMentions.length > 0 && (
            <div className="absolute left-3 right-3 sm:left-4 sm:right-4 bottom-full mb-2 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-64 overflow-y-auto z-30">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <AtSign className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>{t(lang, 'বন্ধু মেনশন করুন', 'Mention a friend')}</span>
              </div>
              <div className="divide-y divide-slate-100">
                {filteredMentions.map((m, idx) => {
                  const tag = getMentionTagName(m, lang);
                  const full = getDisplayFullName(m, lang);
                  const avatar = getMemberAvatarUrl(m);
                  const isActive = idx === mentionActiveIdx;
                  return (
                    <button
                      key={m.ownerUid}
                      type="button"
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        insertMention(m);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 transition-colors cursor-pointer ${
                        isActive ? 'bg-sky-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full overflow-hidden bg-[#0F294A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {avatar ? (
                          <img src={avatar} alt={tag} className="w-full h-full object-cover" />
                        ) : (
                          getInitials(tag)
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#0F172A] truncate">
                          {m.memberCode ? (
                            <span className="text-[#1D4ED8] font-bold mr-1.5">
                              [{m.memberCode}]
                            </span>
                          ) : null}
                          <span>{full}</span>
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          @{tag}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Reply Banner */}
          {replyingTo && (
            <div className="mb-2 flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 border-l-4 border-l-[#116530]">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-[#116530] flex items-center gap-1">
                  <Reply className="w-3 h-3" />
                  <span>
                    {t(
                      lang,
                      `${replyingTo.authorNickname}-এর মেসেজে রিপ্লাই`,
                      `Replying to ${replyingTo.authorNickname}`
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-600 truncate mt-0.5">
                  {replyingTo.textPreview}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label={t(lang, 'বাতিল করুন', 'Cancel')}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Active Edit Banner */}
          {editingMsg && (
            <div className="mb-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 border-l-4 border-l-[#D95D24]">
              <div className="min-w-0 flex-1 flex items-center gap-1.5 text-xs font-semibold text-[#9A3412]">
                <Pencil className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t(lang, 'নিজের মেসেজ সম্পাদনা করছেন...', 'Editing your message...')}
                </span>
              </div>
              <button
                type="button"
                onClick={cancelComposerMode}
                aria-label={t(lang, 'বাতিল করুন', 'Cancel')}
                className="p-1 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={1}
              maxLength={3000}
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onClick={(e) =>
                updateMentionTrigger(
                  e.currentTarget.value,
                  e.currentTarget.selectionStart
                )
              }
              placeholder={t(
                lang,
                'আড্ডায় লিখুন... (@ দিয়ে কাউকে মেনশন করুন)',
                'Type a message... (Use @ to mention)'
              )}
              className="flex-1 resize-none rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#116530] focus:border-[#116530] max-h-32 leading-snug"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sending}
              aria-label={editingMsg ? t(lang, 'আপডেট করুন', 'Update') : t(lang, 'পাঠান', 'Send')}
              className="w-11 h-11 rounded-full bg-[#116530] hover:bg-[#0B4120] disabled:bg-slate-300 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-sm"
            >
              {editingMsg ? <Check className="w-5 h-5" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        </div>
      </section>

      {/* In-App Delete Confirmation Modal */}
      {messageToDelete &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => {
              if (!deleting) setMessageToDelete(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-bold text-[#0F294A]">
                  {t(lang, 'মেসেজটি মুছে ফেলবেন?', 'Delete this message?')}
                </h2>
                <p className="text-sm text-slate-600 line-clamp-3 break-words">
                  “{messageToDelete.text}”
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setMessageToDelete(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                >
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {deleting
                    ? t(lang, 'মুছে ফেলা হচ্ছে...', 'Deleting...')
                    : t(lang, 'মুছে ফেলুন', 'Delete')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
