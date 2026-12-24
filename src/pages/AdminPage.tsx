import React, { useState } from 'react';
import {
  Check,
  X,
  ShieldCheck,
  Trash2,
  Plus,
  Database,
  Bell,
  Users,
  Settings,
  CheckCheck,
} from 'lucide-react';
import { AdminNotification, Language, MemberProfile, NoticeItem, SiteConfig } from '../types';
import { t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

interface AdminPageProps {
  lang: Language;
  members: MemberProfile[];
  notifications: AdminNotification[];
  notices: NoticeItem[];
  siteConfig: SiteConfig;
  isRealSuperAdmin: boolean;
  onApproveMember: (id: string) => Promise<void>;
  onRejectMember: (id: string) => Promise<void>;
  onToggleAssistantAdmin: (member: MemberProfile) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
  onAddNotice: (notice: Omit<NoticeItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteNotice: (id: string) => Promise<void>;
  onSaveConfig: (config: SiteConfig) => Promise<void>;
  onSeedToFirestore?: () => Promise<void>;
}

type AdminTab = 'members' | 'notifications' | 'notices' | 'settings';

export const AdminPage: React.FC<AdminPageProps> = ({
  lang,
  members,
  notifications,
  notices,
  siteConfig,
  isRealSuperAdmin,
  onApproveMember,
  onRejectMember,
  onToggleAssistantAdmin,
  onDeleteMember,
  onMarkAllNotificationsRead,
  onDeleteNotification,
  onAddNotice,
  onDeleteNotice,
  onSaveConfig,
  onSeedToFirestore,
}) => {
  const [tab, setTab] = useState<AdminTab>('members');
  const [noticeTitleBn, setNoticeTitleBn] = useState('');
  const [noticeTitleEn, setNoticeTitleEn] = useState('');
  const [noticeBodyBn, setNoticeBodyBn] = useState('');
  const [noticeBodyEn, setNoticeBodyEn] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeItem['category']>('general');
  const [noticePinned, setNoticePinned] = useState(false);

  const [fbUrl, setFbUrl] = useState(siteConfig.facebookGroupUrl);
  const [waUrl, setWaUrl] = useState(siteConfig.whatsappGroupUrl);
  const [logoUrl, setLogoUrl] = useState(siteConfig.logoUrl || '');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pending = members.filter((m) => m.approvalStatus === 'pending');
  const approved = members.filter((m) => m.approvalStatus === 'approved');
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const handleNoticeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const today = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      await onAddNotice({
        titleBn: noticeTitleBn.trim(),
        titleEn: noticeTitleEn.trim(),
        bodyBn: noticeBodyBn.trim(),
        bodyEn: noticeBodyEn.trim(),
        category: noticeCategory,
        dateLabel: today,
        pinned: noticePinned,
      });
      setNoticeTitleBn('');
      setNoticeTitleEn('');
      setNoticeBodyBn('');
      setNoticeBodyEn('');
      setNoticePinned(false);
      setStatusMsg(t(lang, 'নতুন নোটিশ প্রকাশ করা হয়েছে।', 'Notice published successfully.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSaveConfig({
        ...siteConfig,
        facebookGroupUrl: fbUrl.trim(),
        whatsappGroupUrl: waUrl.trim(),
        logoUrl: logoUrl.trim(),
      });
      setStatusMsg(t(lang, 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে।', 'Settings saved successfully.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-sm font-medium text-[#7A1C24]">
          {t(lang, 'ব্যবস্থাপনা ও নিয়ন্ত্রণ', 'Management Console')}
        </p>
        <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
          {t(lang, 'অ্যাডমিন প্যানেল', 'Admin Panel')}
        </h1>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 rounded-xl w-fit">
        <button
          onClick={() => setTab('members')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'members' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
          }`}
        >
          <Users className="w-4 h-4" />
          {t(lang, 'সদস্য ও অনুমোদন', 'Members & Approvals')}
          {pending.length > 0 && (
            <span className="ml-1 px-2 py-0.5 rounded bg-[#D95D24] text-white text-xs tabular-nums">
              {pending.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setTab('notifications')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'notifications' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
          }`}
        >
          <Bell className="w-4 h-4" />
          {t(lang, 'নোটিফিকেশন', 'Notifications')}
          {unreadNotifs > 0 && (
            <span className="ml-1 px-2 py-0.5 rounded bg-[#D95D24] text-white text-xs tabular-nums">
              {unreadNotifs}
            </span>
          )}
        </button>

        <button
          onClick={() => setTab('notices')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'notices' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
          }`}
        >
          <Bell className="w-4 h-4" />
          {t(lang, 'নোটিশ ব্যবস্থাপনা', 'Notices')}
        </button>

        <button
          onClick={() => setTab('settings')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'settings' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
          }`}
        >
          <Settings className="w-4 h-4" />
          {t(lang, 'লোগো ও গ্রুপ লিংক', 'Logo & Group Links')}
        </button>
      </div>

      {/* MEMBERS TAB */}
      {tab === 'members' && (
        <div className="space-y-8">
          {/* Pending Approvals */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t(lang, 'অনুমোদনের অপেক্ষায়', 'Pending Approvals')} ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-slate-500">
                {t(lang, 'কোনো অপেক্ষমান নিবন্ধন নেই।', 'All registrations have been reviewed.')}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                {pending.map((m) => (
                  <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-base text-[#0F172A]">
                        {m.fullNameEn} · {m.fullNameBn}
                      </div>
                      <div className="text-sm text-slate-600 mt-0.5 tabular-nums">
                        {m.nickname} · {m.bloodGroup} · {m.currentDistrict}, {m.currentCountry} · {m.whatsapp}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => onApproveMember(m.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        {t(lang, 'অনুমোদন', 'Approve')}
                      </button>
                      <button
                        onClick={() => onRejectMember(m.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        {t(lang, 'বাতিল', 'Reject')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Approved Roster & Assistant Admin Promotion */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t(lang, 'অনুমোদিত সদস্য ও সহকারী অ্যাডমিন নিয়োগ', 'Approved Members & Roles')} ({approved.length})
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
                    <th className="py-3.5 px-5">{t(lang, 'আইডি', 'Member ID')}</th>
                    <th className="py-3.5 px-5">{t(lang, 'নাম', 'Name')}</th>
                    <th className="py-3.5 px-5">{t(lang, 'রক্ত / শহর', 'Blood / City')}</th>
                    <th className="py-3.5 px-5">{t(lang, 'পদমর্যাদা', 'Role')}</th>
                    <th className="py-3.5 px-5 text-right">{t(lang, 'অ্যাকশন', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {approved.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="inline-flex px-2.5 py-1 rounded bg-[#0F294A]/10 text-[#0F294A] text-xs font-bold tabular-nums">
                          {m.memberCode || '—'}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-semibold text-[#0F172A]">{m.fullNameEn}</div>
                        <div className="text-slate-500">{m.fullNameBn} ({m.nickname})</div>
                      </td>
                      <td className="py-4 px-5 tabular-nums text-slate-700">
                        <span className="font-semibold text-rose-700">{m.bloodGroup}</span> · {m.currentDistrict}
                      </td>
                      <td className="py-4 px-5 text-slate-700 font-medium">
                        {m.role === 'super_admin'
                          ? t(lang, 'সুপার অ্যাডমিন', 'Super Admin')
                          : m.role === 'assistant_admin'
                            ? t(lang, 'সহকারী অ্যাডমিন', 'Assistant Admin')
                            : t(lang, 'সদস্য', 'Member')}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                        {m.role !== 'super_admin' && (
                          <button
                            onClick={() => onToggleAssistantAdmin(m)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-medium cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-[#116530]" />
                            {m.role === 'assistant_admin'
                              ? t(lang, 'অ্যাডমিন সরান', 'Revoke Admin')
                              : t(lang, 'সহকারী অ্যাডমিন বানান', 'Make Asst. Admin')}
                          </button>
                        )}
                        {m.role !== 'super_admin' && (
                          <button
                            onClick={() => onDeleteMember(m.id)}
                            aria-label="Delete member"
                            className="inline-flex items-center p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t(lang, 'নতুন নিবন্ধন নোটিফিকেশন', 'Registration Notifications')} ({unreadNotifs})
            </h2>
            {unreadNotifs > 0 && (
              <button
                type="button"
                onClick={onMarkAllNotificationsRead}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                {t(lang, 'সব পঠিত করুন', 'Mark All Read')}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-slate-500">
              {t(lang, 'কোনো নতুন নোটিফিকেশন নেই।', 'No notifications yet.')}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    n.read ? 'bg-white' : 'bg-amber-50/60'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-base text-[#0F172A] flex items-center gap-2">
                      <span>{t(lang, n.titleBn, n.titleEn)}</span>
                      {!n.read && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#D95D24] text-white">
                          {t(lang, 'নতুন', 'New')}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-slate-700 mt-1">
                      {n.applicantNameBn} ({n.applicantNameEn}) · {n.applicantEmail}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTab('members')}
                      className="px-3.5 py-2 rounded-lg bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer"
                    >
                      {t(lang, 'অনুমোদন পাতায় যান', 'Review')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNotification(n.id)}
                      aria-label="Delete notification"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* NOTICES TAB */}
      {tab === 'notices' && (
        <div className="space-y-8">
          <form onSubmit={handleNoticeSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#116530]">
              {t(lang, 'নতুন নোটিশ প্রকাশ করুন', 'Publish New Notice')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">শিরোনাম (বাংলা) *</label>
                <input required value={noticeTitleBn} onChange={(e) => setNoticeTitleBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-slate-700">Title (English) *</label>
                  <TranslateButton sourceText={noticeTitleBn} sourceLang="bn" targetLang="en" onTranslated={setNoticeTitleEn} />
                </div>
                <input required value={noticeTitleEn} onChange={(e) => setNoticeTitleEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">বিস্তারিত (বাংলা) *</label>
              <textarea required rows={3} value={noticeBodyBn} onChange={(e) => setNoticeBodyBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-semibold text-slate-700">Body (English) *</label>
                <TranslateButton sourceText={noticeBodyBn} sourceLang="bn" targetLang="en" onTranslated={setNoticeBodyEn} />
              </div>
              <textarea required rows={3} value={noticeBodyEn} onChange={(e) => setNoticeBodyEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-4">
                <select value={noticeCategory} onChange={(e) => setNoticeCategory(e.target.value as NoticeItem['category'])} className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  <option value="general">General / সাধারণ</option>
                  <option value="reunion">Reunion / পুনর্মিলনী</option>
                  <option value="welfare">Welfare / কল্যাণ</option>
                  <option value="memorial">Memorial / স্মরণসভা</option>
                </select>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={noticePinned} onChange={(e) => setNoticePinned(e.target.checked)} className="w-4 h-4 rounded" />
                  {t(lang, 'উপরে পিন করুন', 'Pin to top')}
                </label>
              </div>
              <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer">
                <Plus className="w-4 h-4" />
                {t(lang, 'প্রকাশ করুন', 'Publish Notice')}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {notices.map((n) => (
              <div key={n.id} className="p-5 flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">{n.dateLabel} · {n.category}</div>
                  <div className="font-semibold text-base text-[#0F172A] mt-0.5">{t(lang, n.titleBn, n.titleEn)}</div>
                </div>
                <button onClick={() => onDeleteNotice(n.id)} aria-label="Delete notice" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#116530]">
              {t(lang, 'অফিশিয়াল লোগো ও সামাজিক গ্রুপ লিংক', 'Official Logo & Social Group Links')}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Custom COC 86 Logo URL (optional)</label>
              <input type="url" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Official Facebook Group URL</label>
              <input type="url" required value={fbUrl} onChange={(e) => setFbUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Official WhatsApp Group URL</label>
              <input type="url" required value={waUrl} onChange={(e) => setWaUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
            </div>
            <button type="submit" disabled={busy} className="px-6 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer">
              {t(lang, 'সেটিংস সংরক্ষণ করুন', 'Save Settings')}
            </button>
          </form>

          {isRealSuperAdmin && onSeedToFirestore && (
            <div className="bg-[#FFF4ED] border border-[#FDBA8C] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-[#7A1C24] flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  {t(lang, 'নমুনা তথ্য ক্লাউডে সংরক্ষণ করুন', 'Seed Sample Archive to Cloud Database')}
                </h3>
                <p className="text-sm text-[#7A1C24]/80 mt-1">
                  {t(
                    lang,
                    'প্রথমবার ফায়ারবেস ডাটাবেস চালুর সময় প্রাথমিক ইতিহাস, নোটিশ, গ্যালারি ও নমুনা তথ্য এক ক্লিকে সংরক্ষণ করুন।',
                    'One-time action to write the initial COC 86 history, notices, tributes, albums, and creative works to Firestore.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onSeedToFirestore();
                  setStatusMsg(t(lang, 'নমুনা তথ্য ক্লাউডে সফলভাবে সংরক্ষিত হয়েছে।', 'Initial archive seeded to Firestore.'));
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D95D24] hover:bg-[#B84919] text-white text-sm font-semibold shrink-0 cursor-pointer"
              >
                {t(lang, 'ক্লাউডে সংরক্ষণ করুন', 'Seed Archive')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
