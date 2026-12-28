import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageSquare,
  Plus,
  Send,
  Pencil,
  Trash2,
  X,
  AlertCircle,
  Clock,
  MessagesSquare,
} from 'lucide-react';
import {
  Language,
  MemberProfile,
  OpinionMessage,
  OpinionTopic,
} from '../types';
import { requestSmartTranslation, t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

interface OpinionPageProps {
  lang: Language;
  topics: OpinionTopic[];
  messages: OpinionMessage[];
  members: MemberProfile[];
  currentUid: string;
  currentUserNickname: string;
  currentUserFullName: string;
  isAdmin: boolean;
  onAddTopic: (data: {
    titleBn: string;
    titleEn: string;
    descriptionBn?: string;
    descriptionEn?: string;
  }) => Promise<string>;
  onUpdateTopic: (
    id: string,
    data: {
      titleBn: string;
      titleEn: string;
      descriptionBn?: string;
      descriptionEn?: string;
    }
  ) => Promise<void>;
  onDeleteTopic: (id: string) => Promise<void>;
  onAddMessage: (topicId: string, text: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  focusTopicId?: string | null;
  focusTopicToken?: number;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function localizeNumber(val: number | string, lang: Language): string {
  const s = String(val);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

function getTimestampMs(iso?: string): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function formatMessageTime(iso: string | undefined, lang: Language): string {
  if (!iso) return t(lang, 'এখনই', 'Just now');
  const d = new Date(iso);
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

export const OpinionPage: React.FC<OpinionPageProps> = ({
  lang,
  topics,
  messages,
  members,
  currentUid,
  currentUserNickname,
  currentUserFullName,
  isAdmin,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onAddMessage,
  onDeleteMessage,
  focusTopicId,
  focusTopicToken,
}) => {
  // Sort topics newest first so the latest topic appears first & auto-selects
  const sortedTopics = useMemo(
    () =>
      [...topics].sort(
        (a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt)
      ),
    [topics]
  );

  const [selectedTopicId, setSelectedTopicId] = useState<string>(() => focusTopicId || '');
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Topic Create / Edit modal state
  const [showTopicModal, setShowTopicModal] = useState(false);
  const [editingTopic, setEditingTopic] = useState<OpinionTopic | null>(null);
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [topicError, setTopicError] = useState<string | null>(null);
  const [savingTopic, setSavingTopic] = useState(false);

  // Delete confirmation states (no window.confirm)
  const [topicToDelete, setTopicToDelete] = useState<OpinionTopic | null>(null);
  const [deletingTopic, setDeletingTopic] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState<OpinionMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const titleTranslateRef = useRef<{ source: string; promise: Promise<string> } | null>(null);
  const lastHandledFocusTokenRef = useRef<number>(0);

  // Jump directly to a topic when opened from a notification bell item
  useEffect(() => {
    if (!focusTopicId || !focusTopicToken) return;
    if (focusTopicToken === lastHandledFocusTokenRef.current) return;
    const exists = sortedTopics.some((tp) => tp.id === focusTopicId);
    if (exists) {
      setSelectedTopicId(focusTopicId);
      lastHandledFocusTokenRef.current = focusTopicToken;
    }
  }, [focusTopicId, focusTopicToken, sortedTopics]);

  // Auto-select latest topic by default, or recover if selected topic was deleted
  useEffect(() => {
    if (sortedTopics.length === 0) {
      setSelectedTopicId('');
      return;
    }
    const stillExists = sortedTopics.some((tp) => tp.id === selectedTopicId);
    if (!stillExists) {
      setSelectedTopicId(sortedTopics[0].id);
    }
  }, [sortedTopics, selectedTopicId]);

  const selectedTopic = useMemo(
    () => sortedTopics.find((tp) => tp.id === selectedTopicId) || null,
    [sortedTopics, selectedTopicId]
  );

  // Pre-compute comment counts per topic in one O(n) pass
  const commentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const msg of messages) {
      map.set(msg.topicId, (map.get(msg.topicId) || 0) + 1);
    }
    return map;
  }, [messages]);

  // Lookup live member nicknames by ownerUid so profile updates reflect immediately
  const memberNicknameByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      const display =
        m.nickname?.trim() ||
        (lang === 'bn' ? m.fullNameBn : m.fullNameEn) ||
        m.fullNameEn ||
        m.fullNameBn;
      if (m.ownerUid && display) {
        map.set(m.ownerUid, display);
      }
    }
    return map;
  }, [members, lang]);

  // Chronological messages for the selected topic (oldest top -> newest bottom)
  const activeMessages = useMemo(() => {
    if (!selectedTopicId) return [];
    return messages
      .filter((msg) => msg.topicId === selectedTopicId)
      .sort((a, b) => getTimestampMs(a.createdAt) - getTimestampMs(b.createdAt));
  }, [messages, selectedTopicId]);

  // Auto-scroll chat feed to bottom when switching topic or receiving/posting a new message
  useEffect(() => {
    if (!selectedTopicId) return;
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [selectedTopicId, activeMessages.length]);

  const openCreateTopicModal = () => {
    setEditingTopic(null);
    setTitleBn('');
    setTitleEn('');
    setDescBn('');
    setDescEn('');
    setTopicError(null);
    setShowTopicModal(true);
  };

  const openEditTopicModal = (topic: OpinionTopic) => {
    setEditingTopic(topic);
    setTitleBn(topic.titleBn || '');
    setTitleEn(topic.titleEn || '');
    setDescBn(topic.descriptionBn || '');
    setDescEn(topic.descriptionEn || '');
    setTopicError(null);
    setShowTopicModal(true);
  };

  const translateTitleIfBlank = async (source: string): Promise<string> => {
    const trimmed = source.trim();
    if (!trimmed) return '';
    if (titleTranslateRef.current?.source === trimmed) {
      return titleTranslateRef.current.promise;
    }
    const promise = requestSmartTranslation(trimmed, 'bn', 'en');
    titleTranslateRef.current = { source: trimmed, promise };
    try {
      const res = await promise;
      return res.trim();
    } finally {
      if (titleTranslateRef.current?.promise === promise) {
        titleTranslateRef.current = null;
      }
    }
  };

  const handleTitleBnBlur = async () => {
    const src = titleBn.trim();
    if (!src || titleEn.trim()) return;
    try {
      const translated = await translateTitleIfBlank(src);
      if (translated) {
        setTitleEn((prev) => (prev.trim() ? prev : translated));
      }
    } catch {
      // handled gracefully on submit
    }
  };

  const handleSaveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopicError(null);
    const trimmedTitleBn = titleBn.trim();
    if (!trimmedTitleBn) {
      setTopicError(
        t(
          lang,
          'অনুগ্রহ করে বিষয়ের শিরোনাম লিখুন।',
          'Please enter a topic title.'
        )
      );
      return;
    }

    setSavingTopic(true);
    try {
      let finalTitleEn = titleEn.trim();
      if (!finalTitleEn) {
        try {
          finalTitleEn = (await translateTitleIfBlank(trimmedTitleBn)) || trimmedTitleBn;
        } catch {
          finalTitleEn = trimmedTitleBn;
        }
      }

      const trimmedDescBn = descBn.trim();
      let finalDescEn = descEn.trim();
      if (trimmedDescBn && !finalDescEn) {
        try {
          finalDescEn =
            (await requestSmartTranslation(trimmedDescBn, 'bn', 'en')).trim() ||
            trimmedDescBn;
        } catch {
          finalDescEn = trimmedDescBn;
        }
      }

      const payload = {
        titleBn: trimmedTitleBn,
        titleEn: finalTitleEn,
        descriptionBn: trimmedDescBn,
        descriptionEn: finalDescEn,
      };

      if (editingTopic) {
        await onUpdateTopic(editingTopic.id, payload);
      } else {
        const newId = await onAddTopic(payload);
        if (newId) setSelectedTopicId(newId);
      }
      setShowTopicModal(false);
    } catch (err) {
      setTopicError(
        err instanceof Error
          ? err.message
          : t(lang, 'সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save topic. Please try again.')
      );
    } finally {
      setSavingTopic(false);
    }
  };

  const handleConfirmDeleteTopic = async () => {
    if (!topicToDelete) return;
    setDeletingTopic(true);
    try {
      await onDeleteTopic(topicToDelete.id);
      setTopicToDelete(null);
    } finally {
      setDeletingTopic(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = messageText.trim();
    if (!selectedTopic || !text || sendingMsg) return;

    setSendingMsg(true);
    try {
      await onAddMessage(selectedTopic.id, text);
      setMessageText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } finally {
      setSendingMsg(false);
    }
  };

  const handleConfirmDeleteMessage = async () => {
    if (!messageToDelete) return;
    setDeletingMessage(true);
    try {
      await onDeleteMessage(messageToDelete.id);
      setMessageToDelete(null);
    } finally {
      setDeletingMessage(false);
    }
  };

  const resolveSenderDisplay = (msg: OpinionMessage): string => {
    if (msg.authorUid === currentUid) {
      return currentUserNickname || msg.authorNickname || currentUserFullName || msg.authorFullName;
    }
    return (
      memberNicknameByUid.get(msg.authorUid) ||
      msg.authorNickname?.trim() ||
      msg.authorFullName?.trim() ||
      t(lang, 'একজন বন্ধু', 'Batchmate')
    );
  };

  const canManageSelectedTopic =
    Boolean(selectedTopic) &&
    (isAdmin || selectedTopic?.authorUid === currentUid);

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'আলোচনা ও বন্ধুদের মতামত', 'Batch Discussions & Feedback')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A] flex items-center gap-2.5">
            <MessageSquare className="w-7 h-7 md:w-8 md:h-8 text-[#116530] shrink-0" />
            <span>{t(lang, 'বিষয়ভিত্তিক মতামত', 'Topic Opinions')}</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreateTopicModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'নতুন বিষয় যোগ করুন', 'Add New Topic')}</span>
        </button>
      </div>

      {/* Topic Selector Menu (Horizontal Scrollable Tabs) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-600">
            {t(lang, 'আলোচনার বিষয়সমূহ', 'Discussion Topics')} ({localizeNumber(sortedTopics.length, lang)})
          </h2>
        </div>

        {sortedTopics.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <MessagesSquare className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-base font-semibold text-[#0F294A]">
              {t(lang, 'এখনো কোনো আলোচনার বিষয় তৈরি হয়নি।', 'No discussion topics yet.')}
            </p>
            <p className="text-sm text-slate-500">
              {t(
                lang,
                'প্রথম বিষয়টি যোগ করে বন্ধুদের সাথে আলোচনা শুরু করুন।',
                'Start a conversation by creating the first topic.'
              )}
            </p>
            <button
              type="button"
              onClick={openCreateTopicModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t(lang, 'নতুন বিষয় যোগ করুন', 'Add New Topic')}
            </button>
          </div>
        ) : (
          <div
            role="tablist"
            aria-label={t(lang, 'মতামতের বিষয় তালিকা', 'Opinion topics list')}
            className="flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1"
          >
            {sortedTopics.map((topic) => {
              const isSelected = topic.id === selectedTopicId;
              const count = commentCounts.get(topic.id) || 0;
              return (
                <button
                  key={topic.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedTopicId(topic.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 border max-w-[280px] ${
                    isSelected
                      ? 'bg-[#116530] text-white border-[#116530] shadow-sm'
                      : 'bg-white text-[#0F294A] border-slate-200 hover:border-[#116530]/40 hover:bg-emerald-50/40'
                  }`}
                >
                  <span className="truncate">
                    {t(lang, topic.titleBn, topic.titleEn)}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-xs font-bold tabular-nums shrink-0 ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {localizeNumber(count, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Topic Discussion Card (Chat-Style Thread) */}
      {selectedTopic && (
        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          {/* Selected Topic Header */}
          <div className="px-5 py-4 md:px-6 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h2 className="font-display text-xl md:text-2xl font-bold text-[#0F294A] leading-snug break-words">
                {t(lang, selectedTopic.titleBn, selectedTopic.titleEn)}
              </h2>
              {(selectedTopic.descriptionBn || selectedTopic.descriptionEn) && (
                <p className="text-sm md:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line break-words">
                  {t(
                    lang,
                    selectedTopic.descriptionBn || selectedTopic.descriptionEn || '',
                    selectedTopic.descriptionEn || selectedTopic.descriptionBn || ''
                  )}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-slate-500">
                <span>
                  {t(lang, 'শুরু করেছেন:', 'Started by:')}{' '}
                  <strong className="text-slate-700 font-semibold">
                    {memberNicknameByUid.get(selectedTopic.authorUid) || selectedTopic.authorName}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {formatMessageTime(selectedTopic.createdAt, lang)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-medium text-[#116530]">
                  {localizeNumber(activeMessages.length, lang)}{' '}
                  {t(lang, 'টি মতামত', activeMessages.length === 1 ? 'opinion' : 'opinions')}
                </span>
              </div>
            </div>

            {canManageSelectedTopic && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditTopicModal(selectedTopic)}
                  aria-label={t(lang, 'বিষয় এডিট করুন', 'Edit topic')}
                  title={t(lang, 'বিষয় এডিট করুন', 'Edit topic')}
                  className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#116530] hover:border-[#116530]/40 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTopicToDelete(selectedTopic)}
                  aria-label={t(lang, 'বিষয় মুছুন', 'Delete topic')}
                  title={t(lang, 'বিষয় মুছুন', 'Delete topic')}
                  className="p-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Chat Messages Feed */}
          <div className="flex-1 min-h-[300px] max-h-[56dvh] overflow-y-auto px-4 py-5 md:px-6 space-y-3.5 bg-[#F8FAFC]">
            {activeMessages.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center space-y-2 py-8">
                <MessageSquare className="w-9 h-9 text-slate-300" />
                <p className="text-sm font-medium text-slate-500">
                  {t(
                    lang,
                    'এই বিষয়ে এখনো কোনো মতামত দেওয়া হয়নি। নিচে আপনার মতামত লিখে প্রথম মন্তব্য করুন!',
                    'No opinions on this topic yet. Be the first to share your thoughts below!'
                  )}
                </p>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isOwn = msg.authorUid === currentUid;
                const canDeleteMsg = isOwn || isAdmin;
                const senderName = resolveSenderDisplay(msg);

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`group relative max-w-[88%] sm:max-w-[75%] rounded-2xl px-4 py-3 shadow-xs ${
                        isOwn
                          ? 'bg-[#116530] text-white rounded-br-sm'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <span
                          className={`text-xs font-bold tracking-wide ${
                            isOwn ? 'text-emerald-200' : 'text-[#0F294A]'
                          }`}
                        >
                          {senderName}
                          {isOwn ? ` (${t(lang, 'আপনি', 'You')})` : ''}
                        </span>
                        {canDeleteMsg && (
                          <button
                            type="button"
                            onClick={() => setMessageToDelete(msg)}
                            aria-label={t(lang, 'মতামত মুছুন', 'Delete message')}
                            title={t(lang, 'মতামত মুছুন', 'Delete message')}
                            className={`p-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                              isOwn
                                ? 'text-emerald-100/80 hover:text-white hover:bg-white/15'
                                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[15px] leading-relaxed whitespace-pre-line break-words">
                        {msg.text}
                      </p>
                      <div
                        className={`mt-1.5 text-[11px] tabular-nums text-right ${
                          isOwn ? 'text-emerald-100/80' : 'text-slate-400'
                        }`}
                      >
                        {formatMessageTime(msg.createdAt, lang)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Sticky Bottom Message Composer */}
          <form
            onSubmit={handleSendMessage}
            className="sticky bottom-0 p-3.5 md:p-4 bg-white border-t border-slate-200 flex items-end gap-2.5"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              maxLength={3000}
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendMessage();
                }
              }}
              placeholder={t(
                lang,
                'আপনার মতামত লিখুন...',
                'Write your opinion...'
              )}
              className="flex-1 resize-none rounded-xl border border-slate-300 px-4 py-2.5 text-[15px] leading-snug text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#116530] focus:border-[#116530] max-h-32 overflow-y-auto"
            />
            <button
              type="submit"
              disabled={!messageText.trim() || sendingMsg}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 h-[44px]"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>
                {sendingMsg
                  ? t(lang, 'পাঠানো হচ্ছে...', 'Sending...')
                  : t(lang, 'পাঠান', 'Send')}
              </span>
            </button>
          </form>
        </section>
      )}

      {/* Create / Edit Topic Modal (Rendered via Portal so never clipped) */}
      {showTopicModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-start sm:items-center justify-center overflow-y-auto p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowTopicModal(false)}
          >
            <div
              className="relative w-full max-w-lg my-auto max-h-[85dvh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <h2 className="font-display text-xl font-bold text-[#0F294A]">
                  {editingTopic
                    ? t(lang, 'আলোচনার বিষয় এডিট করুন', 'Edit Discussion Topic')
                    : t(lang, 'নতুন বিষয় যোগ করুন', 'Add New Discussion Topic')}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowTopicModal(false)}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {topicError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{topicError}</span>
                </div>
              )}

              <form onSubmit={handleSaveTopic} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'বিষয়ের শিরোনাম (বাংলা)', 'Topic Title (Bengali)')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={titleBn}
                    onChange={(e) => setTitleBn(e.target.value)}
                    onBlur={handleTitleBnBlur}
                    placeholder={t(
                      lang,
                      'যেমন: আসন্ন পুনর্মিলনী আয়োজন নিয়ে মতামত',
                      'e.g. Thoughts on the upcoming reunion'
                    )}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-sm font-semibold text-slate-800">
                      {t(lang, 'বিষয়ের শিরোনাম (ইংরেজি)', 'Topic Title (English)')}
                    </label>
                    <TranslateButton
                      sourceText={titleBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setTitleEn}
                    />
                  </div>
                  <input
                    type="text"
                    maxLength={200}
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder={t(
                      lang,
                      'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে',
                      'Auto-translated if left blank'
                    )}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'বিষয়ের বিবরণ (ঐচ্ছিক - বাংলা)', 'Topic Description (Optional - Bengali)')}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={descBn}
                    onChange={(e) => setDescBn(e.target.value)}
                    placeholder={t(
                      lang,
                      'আলোচনার প্রেক্ষাপট বা প্রশ্ন সংক্ষেপে লিখুন...',
                      'Briefly share context or questions for discussion...'
                    )}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-sm font-semibold text-slate-800">
                      {t(lang, 'বিষয়ের বিবরণ (ঐচ্ছিক - ইংরেজি)', 'Topic Description (Optional - English)')}
                    </label>
                    <TranslateButton
                      sourceText={descBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setDescEn}
                    />
                  </div>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    placeholder={t(
                      lang,
                      'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে',
                      'Auto-translated if left blank'
                    )}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowTopicModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                  >
                    {t(lang, 'বাতিল', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={savingTopic}
                    className="px-6 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingTopic
                      ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                      : editingTopic
                        ? t(lang, 'আপডেট করুন', 'Update Topic')
                        : t(lang, 'বিষয় প্রকাশ করুন', 'Create Topic')}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Topic Confirm Modal */}
      {topicToDelete &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setTopicToDelete(null)}
          >
            <div
              className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-lg font-bold text-[#0F294A]">
                {t(lang, 'বিষয়টি মুছে ফেলবেন?', 'Delete this topic?')}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t(
                  lang,
                  `"${topicToDelete.titleBn}" বিষয়টি ও এর সব মতামত স্থায়ীভাবে মুছে যাবে।`,
                  `"${topicToDelete.titleEn}" and all its messages will be permanently deleted.`
                )}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTopicToDelete(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
                >
                  {t(lang, 'না', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={deletingTopic}
                  onClick={() => void handleConfirmDeleteTopic()}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {deletingTopic
                    ? t(lang, 'মুছে ফেলা হচ্ছে...', 'Deleting...')
                    : t(lang, 'মুছে ফেলুন', 'Delete')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Message Confirm Modal */}
      {messageToDelete &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setMessageToDelete(null)}
          >
            <div
              className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-lg font-bold text-[#0F294A]">
                {t(lang, 'মতামতটি মুছে ফেলবেন?', 'Delete this opinion?')}
              </h3>
              <p className="text-sm text-slate-600 line-clamp-3">
                "{messageToDelete.text}"
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMessageToDelete(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
                >
                  {t(lang, 'না', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={deletingMessage}
                  onClick={() => void handleConfirmDeleteMessage()}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {deletingMessage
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
