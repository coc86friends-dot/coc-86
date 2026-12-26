import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, X, Trash2, Check, Loader2 } from 'lucide-react';
import { AdminPermissions, Language, MemberProfile } from '../types';
import {
  ADMIN_PERMISSION_LIST,
  DEFAULT_ASSISTANT_ADMIN_PERMISSIONS,
} from '../utils/adminPermissions';
import { t } from '../utils/translations';

interface AssistantAdminPermissionsModalProps {
  lang: Language;
  isOpen: boolean;
  mode: 'appoint' | 'edit';
  member: MemberProfile | null;
  candidateMembers?: MemberProfile[];
  initialPermissions?: AdminPermissions;
  onClose: () => void;
  onSave: (member: MemberProfile, permissions: AdminPermissions) => Promise<void>;
  onRevoke?: (member: MemberProfile) => Promise<void>;
}

export const AssistantAdminPermissionsModal: React.FC<AssistantAdminPermissionsModalProps> = ({
  lang,
  isOpen,
  mode,
  member,
  candidateMembers = [],
  initialPermissions,
  onClose,
  onSave,
  onRevoke,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [permissions, setPermissions] = useState<AdminPermissions>(
    DEFAULT_ASSISTANT_ADMIN_PERMISSIONS
  );
  const [saving, setSaving] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setConfirmRevoke(false);
    setSaving(false);
    setPermissions(
      initialPermissions
        ? { ...DEFAULT_ASSISTANT_ADMIN_PERMISSIONS, ...initialPermissions }
        : { ...DEFAULT_ASSISTANT_ADMIN_PERMISSIONS }
    );
    setSelectedMemberId(member?.id || candidateMembers[0]?.id || '');
  }, [isOpen, member, initialPermissions, candidateMembers]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const targetMember =
    member || candidateMembers.find((m) => m.id === selectedMemberId) || null;

  const toggle = (key: keyof AdminPermissions) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetMember) {
      setError(
        t(
          lang,
          'অনুগ্রহ করে একজন অনুমোদিত সদস্য নির্বাচন করুন।',
          'Please select an approved member.'
        )
      );
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave(targetMember, permissions);
      onClose();
    } catch {
      setError(
        t(
          lang,
          'সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
          'Could not save permissions. Please try again.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    if (!member || !onRevoke) return;
    setError('');
    setSaving(true);
    try {
      await onRevoke(member);
      onClose();
    } catch {
      setError(
        t(
          lang,
          'সহকারী অ্যাডমিন পদ বাতিল করা যায়নি।',
          'Could not remove Assistant Admin role.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-xl max-h-[88dvh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#0F294A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#0F294A] truncate">
                {mode === 'edit'
                  ? t(lang, 'সহকারী অ্যাডমিনের অনুমতি পরিবর্তন', 'Edit Assistant Admin Permissions')
                  : t(lang, 'নতুন সহকারী অ্যাডমিন নিয়োগ', 'Appoint Assistant Admin')}
              </h2>
              {member && (
                <p className="text-xs text-slate-500 truncate">
                  {member.fullNameBn} ({member.fullNameEn}) · {member.email}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={t(lang, 'বন্ধ করুন', 'Close')}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {!member && (
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-[#0F294A]">
                {t(lang, 'সদস্য নির্বাচন করুন *', 'Select Approved Member *')}
              </label>
              {candidateMembers.length === 0 ? (
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  {t(
                    lang,
                    'নিয়োগ দেওয়ার মতো কোনো সাধারণ অনুমোদিত সদস্য পাওয়া যায়নি।',
                    'No eligible regular approved members found.'
                  )}
                </p>
              ) : (
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#116530]"
                >
                  {candidateMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.memberCode ? `[${m.memberCode}] ` : ''}
                      {lang === 'bn'
                        ? `${m.fullNameBn || m.fullNameEn} (${m.nickname})`
                        : `${m.fullNameEn || m.fullNameBn} (${m.nickname})`}{' '}
                      — {m.email}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F294A]">
                {t(lang, 'মডিউলভিত্তিক অনুমতি (Permissions)', 'Module Permissions')}
              </h3>
              <span className="text-[11px] font-medium text-slate-500">
                {t(lang, 'প্রথম ৪টি ডিফল্টভাবে চালু থাকে', 'First 4 enabled by default')}
              </span>
            </div>

            <div className="space-y-2">
              {ADMIN_PERMISSION_LIST.map((item) => {
                const checked = permissions[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(item.key)}
                      className="mt-0.5 w-4 h-4 accent-[#116530] rounded shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {t(lang, item.labelBn, item.labelEn)}
                        </span>
                        {item.defaultEnabled && (
                          <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {t(lang, 'ডিফল্ট', 'Default')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {t(lang, item.descBn, item.descEn)}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <p className="text-[11.5px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
            {t(
              lang,
              '🔒 নিরাপত্তা: সহকারী অ্যাডমিন কখনোই প্রধান/সুপার অ্যাডমিনকে ডিলিট বা পরিবর্তন করতে পারবেন না এবং অন্য অ্যাডমিনের ভূমিকা পরিবর্তন করতে পারবেন না।',
              '🔒 Security: Assistant Admins can never delete or modify the Main/Super Admin or change other admins’ roles.'
            )}
          </p>

          {error && (
            <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
              {error}
            </p>
          )}

          {mode === 'edit' && member && onRevoke && confirmRevoke && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
              <p className="text-sm font-semibold text-rose-900">
                {t(
                  lang,
                  `আপনি কি নিশ্চিত ${member.fullNameBn || member.fullNameEn}-এর সহকারী অ্যাডমিন পদ বাতিল করে সাধারণ সদস্য করতে চান?`,
                  `Remove Assistant Admin role from ${member.fullNameEn || member.fullNameBn} and revert them to a regular member?`
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleRevoke()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  {t(lang, 'হ্যাঁ, পদ বাতিল করুন', 'Yes, Remove Role')}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmRevoke(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {t(lang, 'না, বাতিল করুন', 'Cancel')}
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            {mode === 'edit' && member && onRevoke && !confirmRevoke ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmRevoke(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {t(lang, 'পদ বাতিল / ডিলিট করুন', 'Remove Assistant Admin')}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {t(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving || !targetMember}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {mode === 'edit'
                  ? t(lang, 'অনুমতি সংরক্ষণ করুন', 'Save Permissions')
                  : t(lang, 'সহকারী অ্যাডমিন নিয়োগ দিন', 'Appoint Admin')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
