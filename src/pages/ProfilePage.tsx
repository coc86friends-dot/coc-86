import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Pencil,
  Save,
  X,
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  Droplets,
  Briefcase,
  ShieldCheck,
  Users,
  Camera,
  UserPlus,
  Upload,
  Trash2,
  Loader2,
  ZoomIn,
  Download,
  Lock,
  AlertCircle,
} from 'lucide-react';
import { downloadImageFile } from '../utils/downloadHelper';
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
  formatWhatsAppLink,
  getInitials,
  getLocalizedFieldValue,
  getOrderedOptionalFields,
  getProfessionLabel,
  getSafeAvatarSrc,
  PROFESSION_OPTIONS,
  t,
} from '../utils/translations';
import { formatBytesKB, processProfileImage } from '../utils/mediaOptimizer';
import {
  OptionalFieldsSection,
  OptionalFieldsState,
  resolveOptionalFieldsBeforeSave,
} from '../components/OptionalFieldsSection';
import { PersonalFamilyPhotoFields } from '../components/PersonalFamilyPhotoFields';
import {
  ChambersDisplayList,
  normalizeChambers,
  resolveChambersBeforeSave,
} from '../components/ChambersEditor';
import {
  detectRepeatableChildKind,
  formatDisplayNameList,
} from '../components/RepeatableNameField';

interface ProfilePageProps {
  lang: Language;
  profile: MemberProfile | null;
  isAdmin?: boolean;
  professions?: ProfessionOption[];
  customFields?: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  onUpdateProfile: (
    updated: Omit<MemberProfile, 'id' | 'ownerUid' | 'approvalStatus' | 'role'>
  ) => Promise<void>;
  onOpenRegister: () => void;
  openEditToken?: number;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  lang,
  profile,
  isAdmin = false,
  professions = PROFESSION_OPTIONS,
  customFields = [],
  hiddenBuiltInFields = [],
  optionalFieldOrder = [],
  builtInFieldLabels = {},
  onUpdateProfile,
  onOpenRegister,
  openEditToken = 0,
}) => {
  const [editing, setEditing] = useState(false);
  const lastEditTokenRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const [fullNameBn, setFullNameBn] = useState(profile?.fullNameBn || '');
  const [fullNameEn, setFullNameEn] = useState(profile?.fullNameEn || '');
  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [whatsapp, setWhatsapp] = useState(profile?.whatsapp || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(profile?.bloodGroup || 'O+');
  const [currentDistrict, setCurrentDistrict] = useState(profile?.currentDistrict || '');
  const [currentCountry, setCurrentCountry] = useState(profile?.currentCountry || 'Bangladesh');
  const [permanentDistrict, setPermanentDistrict] = useState(profile?.permanentDistrict || 'Chattogram');
  const [permanentCountry, setPermanentCountry] = useState(profile?.permanentCountry || 'Bangladesh');
  const [profession, setProfession] = useState<string>(profile?.profession || professions[0]?.value || 'Service Holder');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || '');
  const [singlePhotoUrl, setSinglePhotoUrl] = useState(profile?.singlePhotoUrl || '');
  const [familyPhotoUrl, setFamilyPhotoUrl] = useState(profile?.familyPhotoUrl || '');
  const [chambers, setChambers] = useState<MemberChamber[]>(() =>
    normalizeChambers(profile?.chambers)
  );
  const [extraPhotosBusy, setExtraPhotosBusy] = useState(false);
  const [viewLightbox, setViewLightbox] = useState<{
    src: string;
    title: string;
    isFamily?: boolean;
  } | null>(null);
  const [optionalState, setOptionalState] = useState<OptionalFieldsState>(() => ({
    designation: profile?.designation || '',
    designationEn: profile?.designationEn || '',
    spouseName: profile?.spouseName || '',
    spouseNameEn: profile?.spouseNameEn || '',
    sonName: profile?.sonName || '',
    sonNameEn: profile?.sonNameEn || '',
    daughterName: profile?.daughterName || '',
    daughterNameEn: profile?.daughterNameEn || '',
    customValues: { ...(profile?.customFields || {}) },
    customValuesEn: { ...(profile?.customFieldsEn || {}) },
  }));
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoMeta, setPhotoMeta] = useState<string>('');
  const [saveError, setSaveError] = useState<string>('');
  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const viewFileInputRef = useRef<HTMLInputElement | null>(null);
  const translateCacheRef = useRef<Record<string, { source: string; promise: Promise<string> }>>({});

  useEffect(() => {
    if (!viewLightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewLightbox]);

  const handleChangeBuiltIn = (
    key: BuiltInOptionalFieldKey,
    langKey: 'bn' | 'en',
    val: string,
    onlyIfEmpty?: boolean
  ) => {
    if (key === 'chambers') return;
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

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    saveImmediately: boolean
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setPhotoMeta('');
    setSaveError('');
    setPhotoBusy(true);
    let processedDataUrl = '';
    try {
      const processed = await processProfileImage(file);
      processedDataUrl = processed.dataUrl;
      setPhotoUrl(processedDataUrl);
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
          'Could not process this image. Please choose another JPG or PNG photo.'
        )
      );
      setPhotoBusy(false);
      return;
    }

    if (saveImmediately && profile) {
      try {
        await onUpdateProfile({
          fullNameBn: profile.fullNameBn,
          fullNameEn: profile.fullNameEn,
          nickname: profile.nickname,
          whatsapp: profile.whatsapp,
          email: profile.email,
          bloodGroup: profile.bloodGroup,
          currentDistrict: profile.currentDistrict,
          currentCountry: profile.currentCountry,
          permanentDistrict: profile.permanentDistrict,
          permanentCountry: profile.permanentCountry,
          profession: profile.profession,
          designation: profile.designation || '',
          designationEn: profile.designationEn || '',
          spouseName: profile.spouseName || '',
          spouseNameEn: profile.spouseNameEn || '',
          sonName: profile.sonName || '',
          sonNameEn: profile.sonNameEn || '',
          daughterName: profile.daughterName || '',
          daughterNameEn: profile.daughterNameEn || '',
          photoUrl: processedDataUrl,
          singlePhotoUrl: profile.singlePhotoUrl || '',
          familyPhotoUrl: profile.familyPhotoUrl || '',
          chambers: profile.chambers || [],
          customFields: profile.customFields || {},
          customFieldsEn: profile.customFieldsEn || {},
        });
        setSavedMsg(true);
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : t(
                lang,
                'প্রোফাইল ছবি সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
                'Could not save your profile photo. Please try again.'
              );
        setPhotoError(msg);
        setSaveError(msg);
      } finally {
        setPhotoBusy(false);
      }
      return;
    }

    setPhotoBusy(false);
  };

  const startEdit = () => {
    if (!profile) return;
    setFullNameBn(profile.fullNameBn);
    setFullNameEn(profile.fullNameEn);
    setNickname(profile.nickname);
    setWhatsapp(profile.whatsapp);
    setEmail(profile.email);
    setBloodGroup(profile.bloodGroup);
    setCurrentDistrict(profile.currentDistrict);
    setCurrentCountry(profile.currentCountry);
    setPermanentDistrict(profile.permanentDistrict);
    setPermanentCountry(profile.permanentCountry);
    setProfession(profile.profession);
    setPhotoUrl(profile.photoUrl || '');
    setSinglePhotoUrl(profile.singlePhotoUrl || '');
    setFamilyPhotoUrl(profile.familyPhotoUrl || '');
    setChambers(normalizeChambers(profile.chambers));
    setOptionalState({
      designation: profile.designation || '',
      designationEn: profile.designationEn || '',
      spouseName: profile.spouseName || '',
      spouseNameEn: profile.spouseNameEn || '',
      sonName: profile.sonName || '',
      sonNameEn: profile.sonNameEn || '',
      daughterName: profile.daughterName || '',
      daughterNameEn: profile.daughterNameEn || '',
      customValues: { ...(profile.customFields || {}) },
      customValuesEn: { ...(profile.customFieldsEn || {}) },
    });
    setSavedMsg(false);
    setSaveError('');
    setPhotoError('');
    setEditing(true);
  };

  useEffect(() => {
    if (openEditToken > 0 && openEditToken !== lastEditTokenRef.current && profile) {
      lastEditTokenRef.current = openEditToken;
      startEdit();
    }
  }, [openEditToken, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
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
      await onUpdateProfile({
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
        profession,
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
      setEditing(false);
      setSavedMsg(true);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t(
              lang,
              'প্রোফাইল ও ছবি সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
              'Could not save profile and photos. Please try again.'
            );
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto my-8 bg-white border border-slate-200 rounded-2xl p-8 md:p-10 text-center space-y-4">
        <Users className="w-12 h-12 text-[#116530] mx-auto" />
        <h2 className="font-display text-2xl font-bold text-[#0F172A]">
          {t(lang, 'এখনো কোনো প্রোফাইল তৈরি হয়নি', 'No Member Profile Yet')}
        </h2>
        <p className="text-base text-slate-600 max-w-md mx-auto">
          {t(
            lang,
            'মাত্র ১ মিনিটে আবশ্যিক তথ্য দিয়ে নিবন্ধন সম্পন্ন করুন। পরে এখানে এসে ছবি, পদবী ও পারিবারিক তথ্য যুক্ত করতে পারবেন।',
            'Complete quick registration with only required fields first. Afterwards you can manage your photo, designation, and family details here.'
          )}
        </p>
        <button
          onClick={onOpenRegister}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-base font-semibold cursor-pointer"
        >
          <UserPlus className="w-5 h-5" />
          {t(lang, 'সদস্য নিবন্ধন করুন', 'Register Now')}
        </button>
      </div>
    );
  }

  const avatarSrc = getSafeAvatarSrc(profile.photoUrl);
  const editPreviewSrc = getSafeAvatarSrc(photoUrl);

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-semibold text-[#D95D24]">
            {t(lang, 'ব্যক্তিগত সদস্য ড্যাশবোর্ড', 'Personal Member Dashboard')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'আমার প্রোফাইল', 'My Profile')}
          </h1>
        </div>

        {!editing && (
          <button
            onClick={startEdit}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Pencil className="w-4 h-4" />
            {t(lang, 'প্রোফাইল এডিট করুন', 'Edit Profile')}
          </button>
        )}
      </div>

      {savedMsg && !saveError && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#116530] text-sm font-medium">
          {t(lang, 'আপনার প্রোফাইল সফলভাবে হালনাগাদ হয়েছে।', 'Your profile has been updated.')}
        </div>
      )}

      {saveError && !editing && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <span>{saveError}</span>
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-8">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h2 className="font-display text-2xl font-bold text-[#116530]">
              {t(lang, 'প্রোফাইল এডিট করুন (Edit Profile)', 'Edit Profile')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setSaveError('');
                setEditing(false);
              }}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Cancel editing"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {saveError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Profile Photo Upload Card */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0 mx-auto sm:mx-0">
              {editPreviewSrc ? (
                <img
                  src={editPreviewSrc}
                  alt={fullNameEn || profile.fullNameEn}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 rounded-full object-cover border-[3px] border-[#D97706] bg-white"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#116530] border-[3px] border-[#D97706] text-[#FFE2CC] font-display text-3xl font-bold flex items-center justify-center">
                  {getInitials(fullNameEn || profile.fullNameEn)}
                </div>
              )}
              <button
                type="button"
                onClick={() => editFileInputRef.current?.click()}
                disabled={photoBusy}
                aria-label={t(lang, 'ছবি নির্বাচন করুন', 'Choose photo')}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white border-2 border-white flex items-center justify-center cursor-pointer shadow-sm"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={editFileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoFileChange(e, false)}
                className="hidden"
              />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <h3 className="text-base font-semibold text-[#0F294A]">
                {t(lang, 'প্রোফাইল ছবি আপলোড করুন', 'Profile Photo Upload')}
              </h3>
              <p className="text-sm text-slate-600">
                {t(
                  lang,
                  'ফোন বা কম্পিউটার গ্যালারি থেকে ছবি নির্বাচন করুন। ছবিটি স্বয়ংক্রিয়ভাবে বৃত্তাকারে রিসাইজ ও কমপ্রেস হয়ে বন্ধুদের তালিকায় দেখানো হবে।',
                  'Pick a photo from your phone or computer gallery. It is automatically resized and compressed to appear in your Friends Directory card.'
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => editFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {photoBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-sm font-medium cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t(lang, 'ছবি মুছুন', 'Remove')}
                  </button>
                )}
              </div>
              {photoMeta && !photoBusy && (
                <p className="text-xs font-medium text-[#116530]">{photoMeta}</p>
              )}
              {photoError && <p className="text-sm text-rose-700">{photoError}</p>}
            </div>
          </div>

          {/* My Single Photo & My Family Upload Section */}
          <PersonalFamilyPhotoFields
            lang={lang}
            memberId={profile.id}
            isAdmin={isAdmin}
            singlePhotoUrl={singlePhotoUrl}
            familyPhotoUrl={familyPhotoUrl}
            onChangeSinglePhoto={setSinglePhotoUrl}
            onChangeFamilyPhoto={setFamilyPhotoUrl}
            onBusyChange={setExtraPhotosBusy}
          />

          {/* Section 1: Core Info */}
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-[#7A1C24]">
              {t(lang, 'প্রাথমিক ও আবশ্যিক তথ্য', 'Core Registration Information')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">পুরো নাম (বাংলায়) *</label>
                <input required value={fullNameBn} onChange={(e) => setFullNameBn(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name (English) *</label>
                <input required value={fullNameEn} onChange={(e) => setFullNameEn(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'ডাকনাম / Nickname *', 'Nickname *')}</label>
                <input required value={nickname} onChange={(e) => setNickname(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'রক্তের গ্রুপ *', 'Blood Group *')}</label>
                <select required value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-base">
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'হোয়াটসঅ্যাপ নম্বর *', 'WhatsApp Number *')}</label>
                <input required type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base tabular-nums" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'ইমেইল *', 'Email *')}</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'বর্তমান জেলা/স্টেট *', 'Current District/State *')}</label>
                <input required value={currentDistrict} onChange={(e) => setCurrentDistrict(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'বর্তমান দেশ *', 'Current Country *')}</label>
                <input required value={currentCountry} onChange={(e) => setCurrentCountry(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'স্থায়ী জেলা/স্টেট *', 'Permanent District/State *')}</label>
                <input required value={permanentDistrict} onChange={(e) => setPermanentDistrict(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'স্থায়ী দেশ *', 'Permanent Country *')}</label>
                <input required value={permanentCountry} onChange={(e) => setPermanentCountry(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t(lang, 'পেশা *', 'Profession *')}</label>
                <select required value={profession} onChange={(e) => setProfession(e.target.value)} className="w-full md:w-1/2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-base">
                  {(professions.some((p) => p.value === profession)
                    ? professions
                    : [{ value: profession, en: profession, bn: profession }, ...professions]
                  ).map((p) => (
                    <option key={p.value} value={p.value}>{p.bn} ({p.en})</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Extended Optional Profile Details */}
          <div className="pt-6 border-t border-slate-200 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#116530]" />
                {t(lang, 'অথবা ছবির সরাসরি লিংক দিন (ঐচ্ছিক)', 'Or Paste a Photo URL (Optional)')}
              </label>
              <input
                type="url"
                value={photoUrl.startsWith('data:') ? '' : photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-base"
              />
              {photoUrl.startsWith('data:') && (
                <p className="text-xs text-[#116530] mt-1">
                  {t(lang, 'গ্যালারি থেকে আপলোড করা ছবি সংরক্ষণের জন্য প্রস্তুত।', 'Uploaded gallery photo is ready to save.')}
                </p>
              )}
            </div>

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
              profession={profession}
              chambers={chambers}
              onChangeChambers={setChambers}
              inputClassName="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          {saveError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setSaveError('');
                setEditing(false);
              }}
              className="px-5 py-2.5 rounded-full border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving || photoBusy || extraPhotosBusy}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'পরিবর্তন সংরক্ষণ করুন', 'Save Profile')}
            </button>
          </div>
        </form>
      ) : (
        /* Member Dashboard Summary Card */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="bg-[#0B4120] text-white p-7 md:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0 self-start sm:self-center">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={profile.fullNameEn}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 rounded-full object-cover border-[3px] border-[#D97706] bg-white"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#116530] border-[3px] border-[#D97706] text-[#FFE2CC] font-display text-3xl font-bold flex items-center justify-center">
                  {getInitials(profile.fullNameEn)}
                </div>
              )}
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => viewFileInputRef.current?.click()}
                title={t(lang, 'প্রোফাইল ছবি আপলোড / পরিবর্তন করুন', 'Upload / Change Profile Photo')}
                aria-label={t(lang, 'প্রোফাইল ছবি আপলোড করুন', 'Upload profile photo')}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#D97706] hover:bg-[#B45309] text-white border-2 border-white flex items-center justify-center cursor-pointer shadow-md disabled:opacity-60"
              >
                {photoBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </button>
              <input
                ref={viewFileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoFileChange(e, true)}
                className="hidden"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#F4A261] font-medium">
                {profile.memberCode && (
                  <span className="px-2 py-0.5 rounded bg-[#F59E0B] text-[#0F294A] font-bold tabular-nums">
                    {profile.memberCode}
                  </span>
                )}
                <span>
                  {profile.approvalStatus === 'approved'
                    ? t(lang, 'অনুমোদিত সদস্য', 'Approved Member')
                    : t(lang, 'অনুমোদনের অপেক্ষায়', 'Pending Approval')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {profile.role === 'super_admin'
                    ? t(lang, 'সুপার অ্যাডমিন', 'Super Admin')
                    : profile.role === 'assistant_admin'
                      ? t(lang, 'সহকারী অ্যাডমিন', 'Assistant Admin')
                      : t(lang, 'সদস্য', 'Member')}
                </span>
              </div>
              <h2 className="mt-1 font-display text-2xl md:text-3xl font-bold">
                {lang === 'bn' ? profile.fullNameBn : profile.fullNameEn}
              </h2>
              <p className="text-base text-slate-200">
                {lang === 'bn' ? profile.fullNameEn : profile.fullNameBn} · {t(lang, 'ডাকনাম:', 'Nickname:')} {profile.nickname}
              </p>
            </div>
          </div>

          <div className="p-7 md:p-8 space-y-6">
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-base">
              <div>
                <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-[#7A1C24]" />
                  {t(lang, 'রক্তের গ্রুপ', 'Blood Group')}
                </dt>
                <dd className="mt-1 font-bold text-[#7A1C24] tabular-nums">{profile.bloodGroup}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#116530]" />
                  {t(lang, 'পেশা', 'Profession')}
                </dt>
                <dd className="mt-1 text-slate-900 font-medium">
                  {getProfessionLabel(profile.profession, lang, professions)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#116530]" />
                  {t(lang, 'হোয়াটসঅ্যাপ / ফোন', 'WhatsApp / Phone')}
                </dt>
                <dd className="mt-1 text-slate-900 tabular-nums">{profile.whatsapp}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#116530]" />
                  {t(lang, 'ইমেইল', 'Email')}
                </dt>
                <dd className="mt-1 text-slate-900 break-all">{profile.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D95D24]" />
                  {t(lang, 'বর্তমান ঠিকানা', 'Current Location')}
                </dt>
                <dd className="mt-1 text-slate-900">{profile.currentDistrict}, {profile.currentCountry}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#116530]" />
                  {t(lang, 'স্থায়ী ঠিকানা', 'Permanent Location')}
                </dt>
                <dd className="mt-1 text-slate-900">{profile.permanentDistrict}, {profile.permanentCountry}</dd>
              </div>
            </dl>

            <div className="pt-6 border-t border-slate-200">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h3 className="text-base font-semibold text-[#116530]">
                  {t(lang, 'পদবী ও পারিবারিক তথ্য', 'Designation & Family Details')}
                </h3>
                <button
                  onClick={startEdit}
                  className="text-sm font-semibold text-[#D95D24] hover:underline cursor-pointer"
                >
                  {t(lang, 'তথ্য যোগ / পরিবর্তন করুন', 'Add / Update Details')}
                </button>
              </div>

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
                      const hasChambers = normalizeChambers(profile.chambers).some(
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
                      const bn = profile[textKey];
                      const en =
                        profile[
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
                            profile.customFields?.[field.id],
                            profile.customFieldsEn?.[field.id]
                          )
                        : getLocalizedFieldValue(
                            lang,
                            profile.customFields?.[field.id],
                            profile.customFieldsEn?.[field.id]
                          );
                    }
                    return { field, value, isChambers: false, hasChambers: false };
                  })
                  .filter((item) => (item.isChambers ? item.hasChambers : item.value.length > 0));

                return filledEntries.length > 0 ? (
                  <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
                    {filledEntries.map(({ field, value, isChambers }) =>
                      isChambers ? (
                        <div key={field.id} className="sm:col-span-2 lg:col-span-3">
                          <ChambersDisplayList
                            lang={lang}
                            chambers={profile.chambers}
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
                              ? 'sm:col-span-2 lg:col-span-3'
                              : undefined
                          }
                        >
                          <dt className="text-slate-500">
                            {t(lang, field.labelBn, field.labelEn)}
                          </dt>
                          <dd className="mt-0.5 text-base font-medium text-slate-900 whitespace-pre-line break-words">
                            {value}
                          </dd>
                        </div>
                      )
                    )}
                  </dl>
                ) : (
                  <p className="text-sm text-slate-500">
                    {t(
                      lang,
                      'এখনো কোনো অতিরিক্ত তথ্য যুক্ত করা হয়নি। প্রোফাইল এডিট করে পদবী, ছবি ও পারিবারিক তথ্য যুক্ত করতে পারেন।',
                      'No extended details added yet. Click Edit Profile to add your Photo, Designation, and Family Info.'
                    )}
                  </p>
                );
              })()}
            </div>

            {/* Uploaded My Single Photo & Family Photo Preview Cards */}
            {(getSafeAvatarSrc(profile.singlePhotoUrl) || getSafeAvatarSrc(profile.familyPhotoUrl)) && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-semibold text-[#116530]">
                  {t(lang, 'আমার একক ছবি ও আমার পরিবার', 'My Single Photo & My Family')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {getSafeAvatarSrc(profile.singlePhotoUrl) && (
                    <button
                      type="button"
                      onClick={() =>
                        setViewLightbox({
                          src: getSafeAvatarSrc(profile.singlePhotoUrl)!,
                          title: t(lang, 'আমার একক ছবি', 'My Single Photo'),
                        })
                      }
                      className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3] text-left cursor-pointer"
                    >
                      <img
                        src={getSafeAvatarSrc(profile.singlePhotoUrl)!}
                        alt={t(lang, 'আমার একক ছবি', 'My Single Photo')}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent px-3 py-2 flex items-center justify-between text-white text-xs font-semibold">
                        <span>{t(lang, 'আমার একক ছবি', 'My Single Photo')}</span>
                        <ZoomIn className="w-4 h-4" />
                      </div>
                    </button>
                  )}
                  {getSafeAvatarSrc(profile.familyPhotoUrl) && (
                    <button
                      type="button"
                      onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                      onClick={() =>
                        setViewLightbox({
                          src: getSafeAvatarSrc(profile.familyPhotoUrl)!,
                          title: t(lang, 'আমার পরিবার', 'My Family Photo'),
                          isFamily: true,
                        })
                      }
                      className={`group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3] text-left cursor-pointer ${
                        !isAdmin ? 'select-none' : ''
                      }`}
                    >
                      <img
                        src={getSafeAvatarSrc(profile.familyPhotoUrl)!}
                        alt={t(lang, 'আমার পরিবার', 'My Family Photo')}
                        loading="lazy"
                        draggable={isAdmin ? undefined : false}
                        onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                        className={
                          isAdmin
                            ? 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300'
                            : 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 select-none pointer-events-none [-webkit-touch-callout:none]'
                        }
                      />
                      {!isAdmin && (
                        <div
                          className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                          onContextMenu={(e) => e.preventDefault()}
                          aria-hidden="true"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent px-3 py-2 flex items-center justify-between text-white text-xs font-semibold">
                        <span className="inline-flex items-center gap-1">
                          {!isAdmin && <Lock className="w-3 h-3" />}
                          <span>{t(lang, 'আমার পরিবার', 'My Family Photo')}</span>
                        </span>
                        <ZoomIn className="w-4 h-4" />
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3">
              <a
                href={formatWhatsAppLink(profile.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                {t(lang, 'নিজের হোয়াটসঅ্যাপ লিংক', 'Test WhatsApp Link')}
              </a>
              <button
                onClick={startEdit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFF4ED] border border-[#FDBA8C] text-[#B84919] hover:bg-[#FFE9D9] text-sm font-semibold cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                {t(lang, 'প্রোফাইল এডিট করুন', 'Edit Profile')}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewLightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/90 flex flex-col items-center justify-center p-4"
            onClick={() => setViewLightbox(null)}
          >
            <div
              className="w-full max-w-4xl flex items-center justify-between gap-3 text-white pb-3"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-base font-semibold truncate">{viewLightbox.title}</span>
              <div className="flex items-center gap-2 shrink-0">
                {viewLightbox.isFamily && isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      void downloadImageFile(
                        viewLightbox.src,
                        `coc86-family-${profile?.id || 'member'}`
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
                  onClick={() => setViewLightbox(null)}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div
              className={`relative flex items-center justify-center max-h-[80vh] max-w-full ${
                viewLightbox.isFamily && !isAdmin ? 'select-none' : ''
              }`}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={
                viewLightbox.isFamily && !isAdmin ? (e) => e.preventDefault() : undefined
              }
            >
              <img
                src={viewLightbox.src}
                alt={viewLightbox.title}
                draggable={viewLightbox.isFamily && !isAdmin ? false : undefined}
                onContextMenu={
                  viewLightbox.isFamily && !isAdmin ? (e) => e.preventDefault() : undefined
                }
                className={
                  viewLightbox.isFamily && !isAdmin
                    ? 'max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl select-none pointer-events-none [-webkit-touch-callout:none]'
                    : 'max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl'
                }
              />
              {viewLightbox.isFamily && !isAdmin && (
                <div
                  className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                  onContextMenu={(e) => e.preventDefault()}
                  aria-hidden="true"
                />
              )}
            </div>
            {viewLightbox.isFamily && !isAdmin && (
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
    </div>
  );
};
