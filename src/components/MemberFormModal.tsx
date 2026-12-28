import React, { useRef, useState } from 'react';
import { Camera, Loader2, Save, Trash2, Upload, UserPlus, X } from 'lucide-react';
import {
  BloodGroup,
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  MemberChamber,
  MemberProfile,
  ProfessionOption,
} from '../types';
import {
  BLOOD_GROUPS,
  getInitials,
  getSafeAvatarSrc,
  t,
} from '../utils/translations';
import { formatBytesKB, processProfileImage } from '../utils/mediaOptimizer';
import {
  OptionalFieldsSection,
  OptionalFieldsState,
  resolveOptionalFieldsBeforeSave,
} from './OptionalFieldsSection';
import { PersonalFamilyPhotoFields } from './PersonalFamilyPhotoFields';
import {
  ChambersEditor,
  normalizeChambers,
  resolveChambersBeforeSave,
} from './ChambersEditor';

export type AdminMemberFormData = Omit<
  MemberProfile,
  'id' | 'ownerUid' | 'approvalStatus' | 'role' | 'isSample' | 'createdAt' | 'updatedAt'
>;

interface MemberFormModalProps {
  lang: Language;
  mode: 'create' | 'edit';
  member?: MemberProfile | null;
  professions: ProfessionOption[];
  customFields: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  onClose: () => void;
  onSave: (data: AdminMemberFormData) => Promise<void>;
}

export const MemberFormModal: React.FC<MemberFormModalProps> = ({
  lang,
  mode,
  member,
  professions,
  customFields,
  hiddenBuiltInFields = [],
  optionalFieldOrder = [],
  builtInFieldLabels = {},
  onClose,
  onSave,
}) => {
  const defaultProf = professions[0]?.value || 'Service Holder';

  const [fullNameBn, setFullNameBn] = useState(member?.fullNameBn || '');
  const [fullNameEn, setFullNameEn] = useState(member?.fullNameEn || '');
  const [nickname, setNickname] = useState(member?.nickname || '');
  const [whatsapp, setWhatsapp] = useState(member?.whatsapp || '+880');
  const [email, setEmail] = useState(member?.email || '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(member?.bloodGroup || 'O+');
  const [currentDistrict, setCurrentDistrict] = useState(member?.currentDistrict || '');
  const [currentCountry, setCurrentCountry] = useState(member?.currentCountry || 'Bangladesh');
  const [permanentDistrict, setPermanentDistrict] = useState(
    member?.permanentDistrict || 'Chattogram'
  );
  const [permanentCountry, setPermanentCountry] = useState(
    member?.permanentCountry || 'Bangladesh'
  );
  const [profession, setProfession] = useState<string>(member?.profession || defaultProf);
  const [photoUrl, setPhotoUrl] = useState(member?.photoUrl || '');
  const [singlePhotoUrl, setSinglePhotoUrl] = useState(member?.singlePhotoUrl || '');
  const [familyPhotoUrl, setFamilyPhotoUrl] = useState(member?.familyPhotoUrl || '');
  const [extraPhotosBusy, setExtraPhotosBusy] = useState(false);
  const [chambers, setChambers] = useState<MemberChamber[]>(() =>
    normalizeChambers(member?.chambers)
  );
  const [optionalState, setOptionalState] = useState<OptionalFieldsState>(() => ({
    designation: member?.designation || '',
    designationEn: member?.designationEn || '',
    spouseName: member?.spouseName || '',
    spouseNameEn: member?.spouseNameEn || '',
    sonName: member?.sonName || '',
    sonNameEn: member?.sonNameEn || '',
    daughterName: member?.daughterName || '',
    daughterNameEn: member?.daughterNameEn || '',
    customValues: { ...(member?.customFields || {}) },
    customValuesEn: { ...(member?.customFieldsEn || {}) },
  }));

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoMeta, setPhotoMeta] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const translateCacheRef = useRef<Record<string, { source: string; promise: Promise<string> }>>({});

  const handleChangeBuiltIn = (
    key: BuiltInOptionalFieldKey,
    langKey: 'bn' | 'en',
    val: string,
    onlyIfEmpty?: boolean
  ) => {
    const fieldProp =
      langKey === 'bn'
        ? key
        : (`${key}En` as 'designationEn' | 'spouseNameEn' | 'sonNameEn' | 'daughterNameEn');
    setOptionalState((prev) => {
      if (onlyIfEmpty && prev[fieldProp].trim()) return prev;
      return { ...prev, [fieldProp]: val };
    });
  };

  const handleChangeCustom = (
    fieldId: string,
    langKey: 'bn' | 'en',
    val: string,
    onlyIfEmpty?: boolean
  ) => {
    const mapKey = langKey === 'bn' ? 'customValues' : 'customValuesEn';
    setOptionalState((prev) => {
      if (onlyIfEmpty && (prev[mapKey][fieldId] || '').trim()) return prev;
      return { ...prev, [mapKey]: { ...prev[mapKey], [fieldId]: val } };
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setPhotoMeta('');
    setPhotoBusy(true);
    try {
      const processed = await processProfileImage(file);
      setPhotoUrl(processed.dataUrl);
      const sizeText = formatBytesKB(processed.sizeBytes, lang);
      const faceHint = processed.faceDetected
        ? t(lang, ' · মুখ শনাক্ত হয়েছে', ' · Face centered')
        : '';
      setPhotoMeta(`${t(lang, '৪০০×৪০০px', '400×400px')} · ${sizeText}${faceHint}`);
    } catch {
      setPhotoError(
        t(
          lang,
          'ছবিটি প্রক্রিয়াকরণ করা যায়নি। অনুগ্রহ করে অন্য একটি JPG/PNG ছবি নির্বাচন করুন।',
          'Could not process this image. Please select another JPG or PNG photo.'
        )
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (fullNameBn.trim().length < 2 || fullNameEn.trim().length < 2 || !nickname.trim()) {
      setFormError(
        t(
          lang,
          'অনুগ্রহ করে বাংলা নাম, ইংরেজি নাম ও ডাকনাম সঠিকভাবে লিখুন।',
          'Please enter Bengali name, English name, and nickname.'
        )
      );
      return;
    }
    if (whatsapp.trim().length < 6) {
      setFormError(
        t(lang, 'সঠিক হোয়াটসঅ্যাপ / ফোন নম্বর লিখুন।', 'Please enter a valid WhatsApp / phone number.')
      );
      return;
    }
    if (!email.trim().includes('@')) {
      setFormError(t(lang, 'সঠিক ইমেইল ঠিকানা লিখুন।', 'Please enter a valid email address.'));
      return;
    }

    setSaving(true);
    try {
      const [resolvedOptional, resolvedChambers] = await Promise.all([
        resolveOptionalFieldsBeforeSave(
          translateCacheRef,
          optionalState,
          hiddenBuiltInFields,
          customFields
        ),
        resolveChambersBeforeSave(translateCacheRef, chambers),
      ]);
      await onSave({
        fullNameBn: fullNameBn.trim(),
        fullNameEn: fullNameEn.trim(),
        nickname: nickname.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        bloodGroup,
        currentDistrict: currentDistrict.trim(),
        currentCountry: currentCountry.trim(),
        permanentDistrict: permanentDistrict.trim(),
        permanentCountry: permanentCountry.trim(),
        profession: profession.trim() || defaultProf,
        designation: resolvedOptional.designation,
        designationEn: resolvedOptional.designationEn,
        spouseName: resolvedOptional.spouseName,
        spouseNameEn: resolvedOptional.spouseNameEn,
        sonName: resolvedOptional.sonName,
        sonNameEn: resolvedOptional.sonNameEn,
        daughterName: resolvedOptional.daughterName,
        daughterNameEn: resolvedOptional.daughterNameEn,
        photoUrl: photoUrl.trim(),
        singlePhotoUrl: singlePhotoUrl.trim(),
        familyPhotoUrl: familyPhotoUrl.trim(),
        chambers: resolvedChambers,
        customFields: resolvedOptional.customFields,
        customFieldsEn: resolvedOptional.customFieldsEn,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t(lang, 'তথ্য সংরক্ষণ করা যায়নি।', 'Could not save member details.')
      );
    } finally {
      setSaving(false);
    }
  };

  const previewSrc = getSafeAvatarSrc(photoUrl);
  const professionList = professions.some((p) => p.value === profession)
    ? professions
    : profession
      ? [{ value: profession, en: profession, bn: profession }, ...professions]
      : professions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {mode === 'create' ? (
              <UserPlus className="w-5 h-5 text-[#FBBF24] shrink-0" />
            ) : (
              <Save className="w-5 h-5 text-[#FBBF24] shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold truncate">
                {mode === 'create'
                  ? t(lang, 'নতুন সদস্য যোগ করুন', 'Add New Member')
                  : t(lang, 'সদস্যের প্রোফাইল এডিট করুন', 'Edit Member Profile')}
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {mode === 'create'
                  ? t(
                      lang,
                      'সরাসরি অনুমোদিত সদস্য হিসেবে পরবর্তী সিরিয়াল আইডিসহ যুক্ত হবে',
                      'Automatically approved and assigned the next sequential COC ID'
                    )
                  : member?.memberCode
                    ? `${member.memberCode} · ${member.fullNameEn}`
                    : member?.fullNameEn || ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {formError}
            </div>
          )}

          {/* Photo Upload Block */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative shrink-0 mx-auto sm:mx-0">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={fullNameEn || 'Member'}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-full object-cover border-[3px] border-[#D97706] bg-white"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-[#116530] border-[3px] border-[#D97706] text-[#FFE2CC] font-display text-2xl font-bold flex items-center justify-center">
                  {getInitials(fullNameEn || '86')}
                </div>
              )}
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white border-2 border-white flex items-center justify-center cursor-pointer"
                aria-label="Upload photo"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {photoBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {photoBusy
                    ? t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing photo...')
                    : t(lang, 'গ্যালারি থেকে ছবি আপলোড', 'Upload Photo')}
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl('');
                      setPhotoMeta('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-rose-700 text-xs font-medium cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t(lang, 'ছবি মুছুন', 'Remove')}
                  </button>
                )}
              </div>
              {photoMeta && !photoBusy && (
                <p className="text-[11px] font-medium text-[#116530]">{photoMeta}</p>
              )}
              <input
                type="url"
                value={photoUrl.startsWith('data:') ? '' : photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder={t(lang, 'অথবা ছবির লিংক দিন (https://...)', 'Or paste photo URL (https://...)')}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
              {photoError && <p className="text-xs text-rose-700">{photoError}</p>}
            </div>
          </div>

          {/* My Single Photo & My Family Upload Section */}
          <PersonalFamilyPhotoFields
            lang={lang}
            memberId={member?.id}
            isAdmin={true}
            singlePhotoUrl={singlePhotoUrl}
            familyPhotoUrl={familyPhotoUrl}
            onChangeSinglePhoto={setSinglePhotoUrl}
            onChangeFamilyPhoto={setFamilyPhotoUrl}
            onBusyChange={setExtraPhotosBusy}
          />

          {/* Core Required Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                পুরো নাম (বাংলায়) <span className="text-[#7A1C24]">*</span>
              </label>
              <input
                required
                value={fullNameBn}
                onChange={(e) => setFullNameBn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Full Name (English) <span className="text-[#7A1C24]">*</span>
              </label>
              <input
                required
                value={fullNameEn}
                onChange={(e) => setFullNameEn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'ডাকনাম *', 'Nickname *')}
              </label>
              <input
                required
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'রক্তের গ্রুপ *', 'Blood Group *')}
              </label>
              <select
                required
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'হোয়াটসঅ্যাপ / ফোন নম্বর *', 'WhatsApp / Phone *')}
              </label>
              <input
                required
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'ইমেইল *', 'Email *')}
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'বর্তমান জেলা / স্টেট *', 'Current District / State *')}
              </label>
              <input
                required
                value={currentDistrict}
                onChange={(e) => setCurrentDistrict(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'বর্তমান দেশ *', 'Current Country *')}
              </label>
              <input
                required
                value={currentCountry}
                onChange={(e) => setCurrentCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'স্থায়ী জেলা / স্টেট *', 'Permanent District / State *')}
              </label>
              <input
                required
                value={permanentDistrict}
                onChange={(e) => setPermanentDistrict(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'স্থায়ী দেশ *', 'Permanent Country *')}
              </label>
              <input
                required
                value={permanentCountry}
                onChange={(e) => setPermanentCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'পেশা *', 'Profession *')}
              </label>
              <select
                required
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                className="w-full md:w-1/2 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
              >
                {professionList.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.bn} ({p.en})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Details (Built-in & Custom Paired Bengali/English Inputs) */}
          <OptionalFieldsSection
            lang={lang}
            hiddenBuiltInFields={hiddenBuiltInFields}
            customFields={customFields}
            optionalFieldOrder={optionalFieldOrder}
            builtInFieldLabels={builtInFieldLabels}
            values={optionalState}
            cacheRef={translateCacheRef}
            onChangeBuiltIn={handleChangeBuiltIn}
            onChangeCustom={handleChangeCustom}
          />

          {/* Dynamic Repeatable Chambers / Office Locations */}
          <ChambersEditor
            lang={lang}
            profession={profession}
            chambers={chambers}
            cacheRef={translateCacheRef}
            onChange={setChambers}
          />

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
            >
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving || photoBusy || extraPhotosBusy}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving
                ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                : mode === 'create'
                  ? t(lang, 'সদস্য যোগ ও অনুমোদন করুন', 'Add & Approve Member')
                  : t(lang, 'পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
