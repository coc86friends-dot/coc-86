import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Phone,
  MessageCircle,
  MapPin,
  Droplets,
  Briefcase,
  Mail,
  X,
  Users,
  ShieldCheck,
  Plus,
  ZoomIn,
  Download,
  Lock,
  Pencil,
  UserSquare2,
} from 'lucide-react';
import { AdminMemberFormData, MemberFormModal } from '../components/MemberFormModal';
import { ChambersDisplayList, normalizeChambers } from '../components/ChambersEditor';
import {
  detectRepeatableChildKind,
  formatDisplayNameList,
} from '../components/RepeatableNameField';
import { downloadImageFile } from '../utils/downloadHelper';
import {
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  MemberProfile,
  ProfessionOption,
} from '../types';
import { isApprovedRegistration } from '../utils/memberStatus';
import {
  BLOOD_GROUPS,
  formatWhatsAppLink,
  getInitials,
  getLocalizedFieldValue,
  getOrderedOptionalFields,
  getProfessionLabel,
  getSafeAvatarSrc,
  PROFESSION_OPTIONS,
  t,
} from '../utils/translations';
import { PrivacyLockCard } from '../components/PrivacyLockCard';

interface DirectoryPageProps {
  lang: Language;
  members: MemberProfile[];
  professions?: ProfessionOption[];
  customFields?: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  canViewPrivate: boolean;
  isSignedIn: boolean;
  isAdmin?: boolean;
  isSystemSuperAdmin?: boolean;
  isRealSuperAdmin?: boolean;
  canManageMembers?: boolean;
  currentUid?: string;
  onGoToLogin: () => void;
  onOpenRegister: () => void;
  onOpenProfile: () => void;
  onEditOwnProfile?: () => void;
  onUpdateMemberByAdmin?: (id: string, data: AdminMemberFormData) => Promise<void>;
  onAddMyWork: () => void;
}

export const DirectoryPage: React.FC<DirectoryPageProps> = ({
  lang,
  members,
  professions = PROFESSION_OPTIONS,
  customFields = [],
  hiddenBuiltInFields = [],
  optionalFieldOrder = [],
  builtInFieldLabels = {},
  canViewPrivate,
  isSignedIn,
  isAdmin = false,
  isSystemSuperAdmin = false,
  isRealSuperAdmin = false,
  canManageMembers = false,
  currentUid = '',
  onGoToLogin,
  onOpenRegister,
  onOpenProfile,
  onEditOwnProfile,
  onUpdateMemberByAdmin,
  onAddMyWork,
}) => {
  const [search, setSearch] = useState('');
  const [bloodFilter, setBloodFilter] = useState<string>('ALL');
  const [professionFilter, setProfessionFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<MemberProfile | null>(null);
  const [editingMember, setEditingMember] = useState<MemberProfile | null>(null);
  const [familyLightbox, setFamilyLightbox] = useState<{
    src: string;
    title: string;
    memberId?: string;
    isFamily: boolean;
  } | null>(null);

  useEffect(() => {
    if (!familyLightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFamilyLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [familyLightbox]);
  const hiddenSet = useMemo(() => new Set(hiddenBuiltInFields), [hiddenBuiltInFields]);

  const approvedMembers = useMemo(
    () => members.filter((m) => isApprovedRegistration(m)),
    [members]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvedMembers.filter((m) => {
      if (bloodFilter !== 'ALL' && m.bloodGroup !== bloodFilter) return false;
      if (professionFilter !== 'ALL' && m.profession !== professionFilter) return false;
      if (!q) return true;
      return (
        m.fullNameEn.toLowerCase().includes(q) ||
        m.fullNameBn.toLowerCase().includes(q) ||
        m.nickname.toLowerCase().includes(q) ||
        m.currentDistrict.toLowerCase().includes(q) ||
        m.currentCountry.toLowerCase().includes(q) ||
        (m.designation || '').toLowerCase().includes(q) ||
        (m.designationEn || '').toLowerCase().includes(q)
      );
    });
  }, [approvedMembers, search, bloodFilter, professionFilter]);

  if (!canViewPrivate) {
    return (
      <div className="pb-16">
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'বন্ধুদের যোগাযোগ তালিকা', 'Batchmate Directory')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের লিস্ট', 'Friends Directory')}
          </h1>
        </div>

        <PrivacyLockCard
          lang={lang}
          titleBn="বন্ধুদের ফোন নম্বর ও ব্যক্তিগত তথ্য সুরক্ষিত"
          titleEn="Directory Contact Details Are Protected"
          descriptionBn="সদস্যদের গোপনীয়তা রক্ষার্থে ফোন নম্বর, হোয়াটসঅ্যাপ লিংক, ইমেইল ও পারিবারিক তথ্য কেবলমাত্র অ্যাডমিন কর্তৃক অনুমোদিত বন্ধুদের জন্য উন্মুক্ত।"
          descriptionEn="To protect batchmates' privacy, phone numbers, WhatsApp links, emails, and family details are strictly hidden until you sign in and receive Admin approval."
          isSignedIn={isSignedIn}
          onGoToLogin={onGoToLogin}
          onOpenRegister={onOpenRegister}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'অনুমোদিত সদস্য ডিরেক্টরি', 'Verified Batch Directory')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের লিস্ট', 'Friends Directory')}
          </h1>
          <p className="mt-1 text-base text-slate-600 tabular-nums">
            {lang === 'bn'
              ? `মোট ${filtered.length} জন অনুমোদিত বন্ধু (মোট ${approvedMembers.length} জন)`
              : `Showing ${filtered.length} of ${approvedMembers.length} approved batchmates`}
          </p>
        </div>

        {!isSystemSuperAdmin && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenProfile}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FFF4ED] border border-[#FDBA8C] text-[#B84919] hover:bg-[#FFE9D9] text-sm font-semibold transition-colors cursor-pointer"
            >
              {t(lang, 'প্রোফাইল এডিট করুন', 'Edit Profile')}
            </button>
            <button
              type="button"
              onClick={onAddMyWork}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] text-white text-sm font-semibold hover:bg-[#0B4120] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t(lang, 'আমার কাজ যোগ করুন', 'Add My Work')}
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              lang,
              'নাম, ডাকনাম, জেলা বা দেশ দিয়ে খুঁজুন...',
              'Search by name, nickname, district, or country...'
            )}
            className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={bloodFilter}
            onChange={(e) => setBloodFilter(e.target.value)}
            aria-label={t(lang, 'রক্তের গ্রুপ', 'Blood Group')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          >
            <option value="ALL">{t(lang, 'সকল রক্তের গ্রুপ', 'All Blood Groups')}</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={professionFilter}
            onChange={(e) => setProfessionFilter(e.target.value)}
            aria-label={t(lang, 'পেশা', 'Profession')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          >
            <option value="ALL">{t(lang, 'সকল পেশা', 'All Professions')}</option>
            {professions.map((p) => (
              <option key={p.value} value={p.value}>
                {lang === 'bn' ? p.bn : p.en}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Member Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
          <Users className="w-10 h-10 mx-auto text-slate-300 mb-3" />
          <p className="text-base">
            {t(lang, 'এই অনুসন্ধানে কোনো বন্ধু পাওয়া যায়নি।', 'No batchmates match your filters.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((m) => (
            <article
              key={m.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-[#116530]/40 transition-colors"
            >
              <div>
                <div className="flex items-start gap-4">
                  {getSafeAvatarSrc(m.photoUrl) ? (
                    <img
                      src={getSafeAvatarSrc(m.photoUrl)!}
                      alt={m.fullNameEn}
                      referrerPolicy="no-referrer"
                      className="w-13 h-13 rounded-full object-cover border-2 border-[#D95D24] bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-13 h-13 rounded-full bg-[#116530] border-2 border-[#D95D24] text-[#FFE2CC] font-display text-lg font-bold flex items-center justify-center shrink-0">
                      {getInitials(m.fullNameEn)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    {/* Names are NEVER auto-translated; show user-entered primary name + secondary */}
                    <h3 className="text-lg font-semibold text-[#0F172A] leading-snug flex flex-wrap items-center gap-2">
                      <span>{lang === 'bn' ? m.fullNameBn : m.fullNameEn}</span>
                      {m.memberCode && (
                        <span className="text-[11px] font-bold tabular-nums px-2 py-0.5 rounded bg-[#0F294A]/10 text-[#0F294A] shrink-0">
                          {m.memberCode}
                        </span>
                      )}
                    </h3>
                    <p className="text-sm text-slate-500 truncate">
                      {lang === 'bn' ? m.fullNameEn : m.fullNameBn}
                    </p>
                    <p className="mt-1 text-sm text-[#B84919] font-medium">
                      {t(lang, 'ডাকনাম: ', 'Nickname: ')}
                      {m.nickname}
                      {(m.role === 'super_admin' || m.role === 'assistant_admin') && (
                        <>
                          <span className="text-slate-300 mx-1.5" aria-hidden="true">·</span>
                          <span className="text-[#116530] inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {m.role === 'super_admin'
                              ? t(lang, 'সুপার অ্যাডমিন', 'Super Admin')
                              : t(lang, 'সহকারী অ্যাডমিন', 'Asst. Admin')}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <dl className="mt-5 space-y-2 text-[15px] text-slate-700 border-t border-slate-100 pt-4">
                  <div className="flex items-start gap-2.5">
                    <Briefcase className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    <span className="whitespace-pre-line break-words">
                      {getProfessionLabel(m.profession, lang, professions)}
                      {(() => {
                        if (hiddenSet.has('designation')) return '';
                        const desig = getLocalizedFieldValue(lang, m.designation, m.designationEn);
                        return desig ? ` · ${desig}` : '';
                      })()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Droplets className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="font-semibold text-rose-700 tabular-nums">{m.bloodGroup}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {m.currentDistrict}, {m.currentCountry}
                    </span>
                  </div>
                </dl>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                <a
                  href={formatWhatsAppLink(m.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <a
                  href={`tel:${m.whatsapp}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  {t(lang, 'কল', 'Call')}
                </a>
                <button
                  onClick={() => setSelected(m)}
                  className="py-2.5 px-3 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                >
                  {t(lang, 'বিস্তারিত', 'Details')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="relative p-5 sm:p-6 bg-[#0B4120] text-white">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-start gap-4 pr-10">
                {getSafeAvatarSrc(selected.photoUrl) ? (
                  <img
                    src={getSafeAvatarSrc(selected.photoUrl)!}
                    alt={lang === 'bn' ? selected.fullNameBn || selected.fullNameEn : selected.fullNameEn || selected.fullNameBn}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#D95D24] bg-white shrink-0 mt-0.5"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#116530] border-2 border-[#D95D24] text-[#FFE2CC] font-display text-xl font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {getInitials(selected.fullNameEn || selected.fullNameBn)}
                  </div>
                )}
                <div className="min-w-0 flex-1 pb-2">
                  <h2 className="font-display text-lg sm:text-xl font-bold leading-snug break-words text-white">
                    {lang === 'bn'
                      ? selected.fullNameBn || selected.fullNameEn
                      : selected.fullNameEn || selected.fullNameBn}
                  </h2>
                  <div className="mt-1.5 flex flex-col items-start gap-1">
                    {selected.memberCode && (
                      <span className="inline-block text-xs font-bold tabular-nums px-2.5 py-0.5 rounded bg-[#F59E0B] text-[#0F294A]">
                        {selected.memberCode}
                      </span>
                    )}
                    {selected.nickname && (
                      <p className="text-sm text-slate-200 leading-snug break-words">
                        {t(lang, 'ডাকনাম:', 'Nickname:')} {selected.nickname}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {(() => {
                const isOwnProfile = Boolean(currentUid && selected.ownerUid === currentUid);
                const canAdminEdit =
                  canManageMembers &&
                  Boolean(onUpdateMemberByAdmin) &&
                  (isRealSuperAdmin || selected.role !== 'super_admin');
                if (!isOwnProfile && !canAdminEdit) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selected;
                      setSelected(null);
                      if (isOwnProfile && !isSystemSuperAdmin && onEditOwnProfile) {
                        onEditOwnProfile();
                      } else if (isOwnProfile && !isSystemSuperAdmin) {
                        onOpenProfile();
                      } else if (canAdminEdit) {
                        setEditingMember(target);
                      }
                    }}
                    aria-label={t(lang, 'প্রোফাইল এডিট করুন', 'Edit Profile')}
                    title={t(lang, 'প্রোফাইল এডিট করুন', 'Edit Profile')}
                    className="absolute bottom-3.5 right-3.5 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                );
              })()}
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-base">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t(lang, 'রক্তের গ্রুপ', 'Blood Group')}</dt>
                  <dd className="font-semibold text-rose-700 mt-0.5 tabular-nums">{selected.bloodGroup}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t(lang, 'পেশা', 'Profession')}</dt>
                  <dd className="text-slate-900 mt-0.5">
                    {getProfessionLabel(selected.profession, lang, professions)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t(lang, 'বর্তমান ঠিকানা', 'Current Address')}</dt>
                  <dd className="text-slate-900 mt-0.5">
                    {selected.currentDistrict}, {selected.currentCountry}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t(lang, 'স্থায়ী ঠিকানা', 'Permanent Address')}</dt>
                  <dd className="text-slate-900 mt-0.5">
                    {selected.permanentDistrict}, {selected.permanentCountry}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t(lang, 'হোয়াটসঅ্যাপ / ফোন', 'WhatsApp / Phone')}</dt>
                  <dd className="text-slate-900 mt-0.5 tabular-nums">{selected.whatsapp}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t(lang, 'ইমেইল', 'Email')}</dt>
                  <dd className="text-slate-900 mt-0.5 inline-flex items-center gap-1.5 break-all">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    {selected.email}
                  </dd>
                </div>
              </dl>

              {(() => {
                const orderedFields = getOrderedOptionalFields(
                  hiddenBuiltInFields,
                  customFields,
                  optionalFieldOrder,
                  builtInFieldLabels
                );
                const filledEntries = orderedFields
                  .map((field) => {
                    if (field.isBuiltIn && field.builtInKey === 'chambers') {
                      const hasChambers = normalizeChambers(selected.chambers).some(
                        (c) =>
                          c.nameBn.trim() ||
                          c.nameEn.trim() ||
                          c.addressBn.trim() ||
                          c.addressEn.trim()
                      );
                      return { field, value: '', isChambers: true, hasChambers };
                    }
                    let value = '';
                    if (field.isBuiltIn && field.builtInKey && field.builtInKey !== 'chambers') {
                      const textKey = field.builtInKey;
                      const bn = selected[textKey];
                      const en =
                        selected[
                          `${textKey}En` as
                            | 'designationEn'
                            | 'spouseNameEn'
                            | 'sonNameEn'
                            | 'daughterNameEn'
                        ];
                      value = detectRepeatableChildKind(field)
                        ? formatDisplayNameList(lang, bn, en)
                        : getLocalizedFieldValue(lang, bn, en);
                    } else {
                      value = detectRepeatableChildKind(field)
                        ? formatDisplayNameList(
                            lang,
                            selected.customFields?.[field.id],
                            selected.customFieldsEn?.[field.id]
                          )
                        : getLocalizedFieldValue(
                            lang,
                            selected.customFields?.[field.id],
                            selected.customFieldsEn?.[field.id]
                          );
                    }
                    return { field, value, isChambers: false, hasChambers: false };
                  })
                  .filter((item) => (item.isChambers ? item.hasChambers : item.value.length > 0));
                if (filledEntries.length === 0) return null;
                return (
                  <div className="pt-4 border-t border-slate-200">
                    <h3 className="text-sm font-semibold text-[#116530] mb-3">
                      {t(
                        lang,
                        'পদবী, পারিবারিক ও অতিরিক্ত তথ্য',
                        'Designation, Family & Additional Details'
                      )}
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      {filledEntries.map(({ field, value, isChambers }) =>
                        isChambers ? (
                          <div key={field.id} className="sm:col-span-2">
                            <ChambersDisplayList
                              lang={lang}
                              chambers={selected.chambers}
                              labelBn={field.labelBn}
                              labelEn={field.labelEn}
                              embedded
                            />
                          </div>
                        ) : (
                          <div
                            key={field.id}
                            className={
                              field.builtInKey === 'designation' ||
                              field.type === 'textarea' ||
                              value.includes('\n')
                                ? 'sm:col-span-2'
                                : undefined
                            }
                          >
                            <dt className="text-slate-500">
                              {t(lang, field.labelBn, field.labelEn)}
                            </dt>
                            <dd className="font-medium text-slate-900 mt-0.5 whitespace-pre-line break-words">
                              {value}
                            </dd>
                          </div>
                        )
                      )}
                    </dl>
                  </div>
                );
              })()}

              {/* Member's Single Photo (displayed above Family Photo) */}
              {getSafeAvatarSrc(selected.singlePhotoUrl) && (
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <h3 className="text-sm font-semibold text-[#116530] flex items-center gap-1.5">
                    <UserSquare2 className="w-4 h-4 text-[#116530]" />
                    <span>{t(lang, 'একক ছবি', 'Single Photo')}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setFamilyLightbox({
                        src: getSafeAvatarSrc(selected.singlePhotoUrl)!,
                        title: `${
                          lang === 'bn'
                            ? selected.fullNameBn || selected.fullNameEn
                            : selected.fullNameEn || selected.fullNameBn
                        } — ${t(lang, 'একক ছবি', 'Single Photo')}`,
                        memberId: selected.id,
                        isFamily: false,
                      })
                    }
                    className="group relative w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer block"
                  >
                    <img
                      src={getSafeAvatarSrc(selected.singlePhotoUrl)!}
                      alt={`${lang === 'bn' ? selected.fullNameBn || selected.fullNameEn : selected.fullNameEn || selected.fullNameBn} — ${t(lang, 'একক ছবি', 'Single Photo')}`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-80 object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/65 text-white text-xs font-medium backdrop-blur-xs">
                      <ZoomIn className="w-3.5 h-3.5" />
                      {t(lang, 'বড় করে দেখুন', 'Tap to enlarge')}
                    </span>
                  </button>
                </div>
              )}

              {/* Member's Family Photo with tap-to-enlarge lightbox & privacy protection */}
              {getSafeAvatarSrc(selected.familyPhotoUrl) && (
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#116530] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#D95D24]" />
                      <span>{t(lang, 'পারিবারিক ছবি', 'Family Photo')}</span>
                    </h3>
                    {!isAdmin && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                        <Lock className="w-3 h-3" />
                        <span>{t(lang, 'সুরক্ষিত', 'Protected')}</span>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                    onClick={() =>
                      setFamilyLightbox({
                        src: getSafeAvatarSrc(selected.familyPhotoUrl)!,
                        title: `${
                          lang === 'bn'
                            ? selected.fullNameBn || selected.fullNameEn
                            : selected.fullNameEn || selected.fullNameBn
                        } — ${t(lang, 'পারিবারিক ছবি', 'Family Photo')}`,
                        memberId: selected.id,
                        isFamily: true,
                      })
                    }
                    className={`group relative w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer block ${
                      !isAdmin ? 'select-none' : ''
                    }`}
                  >
                    <img
                      src={getSafeAvatarSrc(selected.familyPhotoUrl)!}
                      alt={`${selected.fullNameEn} family`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      draggable={isAdmin ? undefined : false}
                      onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                      className={
                        isAdmin
                          ? 'w-full max-h-64 object-cover group-hover:scale-[1.02] transition-transform duration-300'
                          : 'w-full max-h-64 object-cover group-hover:scale-[1.02] transition-transform duration-300 select-none pointer-events-none [-webkit-touch-callout:none]'
                      }
                    />
                    {!isAdmin && (
                      <div
                        className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                        onContextMenu={(e) => e.preventDefault()}
                        aria-hidden="true"
                      />
                    )}
                    <span className="absolute bottom-2.5 right-2.5 z-[2] inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/65 text-white text-xs font-medium backdrop-blur-xs">
                      <ZoomIn className="w-3.5 h-3.5" />
                      {t(lang, 'বড় করে দেখুন', 'Tap to enlarge')}
                    </span>
                  </button>
                </div>
              )}

              <div className="pt-4 flex gap-3">
                <a
                  href={formatWhatsAppLink(selected.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
                >
                  <MessageCircle className="w-5 h-5" />
                  WhatsApp
                </a>
                <a
                  href={`tel:${selected.whatsapp}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white font-medium"
                >
                  <Phone className="w-5 h-5" />
                  {t(lang, 'সরাসরি কল', 'Call Now')}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {familyLightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/95 flex flex-col items-center justify-center p-4"
            onClick={() => setFamilyLightbox(null)}
          >
            <div
              className="w-full max-w-4xl flex items-center justify-between gap-3 text-white pb-3"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-base font-semibold truncate">{familyLightbox.title}</span>
              <div className="flex items-center gap-2 shrink-0">
                {familyLightbox.isFamily && isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      void downloadImageFile(
                        familyLightbox.src,
                        `coc86-family-${familyLightbox.memberId || 'member'}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t(lang, 'ডাউনলোড করুন', 'Download')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFamilyLightbox(null)}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div
              className={`relative flex items-center justify-center max-h-[82vh] max-w-full ${
                familyLightbox.isFamily && !isAdmin ? 'select-none' : ''
              }`}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={familyLightbox.isFamily && !isAdmin ? (e) => e.preventDefault() : undefined}
            >
              <img
                src={familyLightbox.src}
                alt={familyLightbox.title}
                referrerPolicy="no-referrer"
                draggable={familyLightbox.isFamily && !isAdmin ? false : undefined}
                onContextMenu={familyLightbox.isFamily && !isAdmin ? (e) => e.preventDefault() : undefined}
                className={
                  familyLightbox.isFamily && !isAdmin
                    ? 'max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl select-none pointer-events-none [-webkit-touch-callout:none]'
                    : 'max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl'
                }
              />
              {familyLightbox.isFamily && !isAdmin && (
                <div
                  className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                  onContextMenu={(e) => e.preventDefault()}
                  aria-hidden="true"
                />
              )}
            </div>
            {familyLightbox.isFamily && !isAdmin && (
              <p
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/80 text-center"
                onClick={(e) => e.stopPropagation()}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t(
                    lang,
                    'গোপনীয়তা সুরক্ষা: কোনো পারিবারিক ছবি সাধারণ সদস্যদের ডাউনলোড, সেভ বা শেয়ার করার অপশন নেই, তাই নিশ্চিন্তে আপলোড করতে পারেন।',
                    'Privacy Protection: Regular members have no option to download, save, or share any family photo, so you can upload with peace of mind.'
                  )}
                </span>
              </p>
            )}
          </div>,
          document.body
        )}

      {editingMember && onUpdateMemberByAdmin && (
        <MemberFormModal
          lang={lang}
          mode="edit"
          member={editingMember}
          professions={professions}
          customFields={customFields}
          hiddenBuiltInFields={hiddenBuiltInFields}
          optionalFieldOrder={optionalFieldOrder}
          builtInFieldLabels={builtInFieldLabels}
          onClose={() => setEditingMember(null)}
          onSave={async (data) => {
            await onUpdateMemberByAdmin(editingMember.id, data);
            setEditingMember(null);
          }}
        />
      )}
    </div>
  );
};
