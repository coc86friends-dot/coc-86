import React, { useRef, useState } from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import {
  BloodGroup,
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  MemberProfile,
  ProfessionOption,
} from '../types';
import { BLOOD_GROUPS, PROFESSION_OPTIONS, t } from '../utils/translations';
import { EmailRegisterPayload } from '../components/AuthPortalCard';
import {
  OptionalFieldsSection,
  OptionalFieldsState,
  resolveOptionalFieldsBeforeSave,
} from '../components/OptionalFieldsSection';

interface RegisterPageProps {
  lang: Language;
  defaultEmail?: string;
  isSignedIn: boolean;
  professions?: ProfessionOption[];
  customFields?: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  onSubmitProfile: (
    data: Omit<MemberProfile, 'id' | 'ownerUid' | 'approvalStatus' | 'role'>
  ) => Promise<void>;
  onEmailRegister: (payload: EmailRegisterPayload) => Promise<void>;
  onGoToProfile: () => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  lang,
  defaultEmail = '',
  isSignedIn,
  professions = PROFESSION_OPTIONS,
  customFields = [],
  hiddenBuiltInFields = [],
  optionalFieldOrder = [],
  builtInFieldLabels = {},
  onSubmitProfile,
  onEmailRegister,
  onGoToProfile,
}) => {
  const [fullNameBn, setFullNameBn] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [nickname, setNickname] = useState('');
  const [whatsapp, setWhatsapp] = useState('+880');
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [currentDistrict, setCurrentDistrict] = useState('');
  const [currentCountry, setCurrentCountry] = useState('Bangladesh');
  const [permanentDistrict, setPermanentDistrict] = useState('Chattogram');
  const [permanentCountry, setPermanentCountry] = useState('Bangladesh');
  const [profession, setProfession] = useState<string>(professions[0]?.value || 'Service Holder');
  const [optionalState, setOptionalState] = useState<OptionalFieldsState>({
    designation: '',
    designationEn: '',
    spouseName: '',
    spouseNameEn: '',
    sonName: '',
    sonNameEn: '',
    daughterName: '',
    daughterNameEn: '',
    customValues: {},
    customValuesEn: {},
  });
  const translateCacheRef = useRef<Record<string, { source: string; promise: Promise<string> }>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullNameBn.trim() || !fullNameEn.trim() || !nickname.trim()) {
      setError(
        t(
          lang,
          'অনুগ্রহ করে বাংলা নাম, ইংরেজি নাম ও ডাকনাম পূরণ করুন।',
          'Please enter your Bengali name, English name, and nickname.'
        )
      );
      return;
    }
    if (!isSignedIn && password.length < 6) {
      setError(
        t(
          lang,
          'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
          'Password must be at least 6 characters.'
        )
      );
      return;
    }
    setSubmitting(true);
    try {
      const resolvedOptional = await resolveOptionalFieldsBeforeSave(
        translateCacheRef,
        optionalState,
        hiddenBuiltInFields,
        customFields
      );
      const baseData = {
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
        customFields: resolvedOptional.customFields,
        customFieldsEn: resolvedOptional.customFieldsEn,
      };
      if (!isSignedIn) {
        await onEmailRegister({ ...baseData, password });
      } else {
        await onSubmitProfile(baseData);
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-xl mx-auto my-10 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-[#116530] mx-auto" />
        <h2 className="font-display text-2xl font-bold text-[#0F172A]">
          {t(lang, 'নিবন্ধন সফলভাবে সম্পন্ন হয়েছে', 'Registration Submitted')}
        </h2>
        <p className="text-base text-slate-600 leading-relaxed">
          {t(
            lang,
            'ধন্যবাদ বন্ধু! অ্যাডমিন অনুমোদন করলে ডিরেক্টরি ও গ্যালারি উন্মুক্ত হবে। পরে আপনার প্রোফাইল ড্যাশবোর্ড থেকে পদবী, পারিবারিক তথ্য ও ছবি যুক্ত করতে পারবেন।',
            'Thank you! Once approved by an Admin, the full directory and galleries unlock. You can later add Designation, Family Info, and your Photo from your Edit Profile dashboard.'
          )}
        </p>
        <button
          onClick={onGoToProfile}
          className="px-6 py-3 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-base font-semibold cursor-pointer"
        >
          {t(lang, 'আমার প্রোফাইল দেখুন', 'Go to My Profile')}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-7 pb-16">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-sm font-semibold text-[#D95D24]">
          {t(lang, 'দ্রুত সদস্য নিবন্ধন (শুধু আবশ্যিক তথ্য)', 'Quick Member Registration (Required Fields Only)')}
        </p>
        <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
          {t(lang, 'সদস্য নিবন্ধন ফর্ম', 'Member Registration')}
        </h1>
        <div className="mt-3 flex items-start gap-2.5 text-sm text-slate-700 bg-[#FFF4ED] border border-[#FDBA8C] rounded-xl p-3.5">
          <Info className="w-5 h-5 text-[#D95D24] shrink-0 mt-0.5" />
          <p>
            {t(
              lang,
              'ব্যক্তিগত নাম স্বয়ংক্রিয়ভাবে অনুবাদ করা হয় না। অনুগ্রহ করে বাংলা ও ইংরেজিতে সঠিক বানানে লিখুন। অনুমোদনের পর "প্রোফাইল এডিট করুন" থেকে ছবি, পদবী ও পারিবারিক তথ্য যুক্ত করতে পারবেন।',
              'Personal names are never auto-translated—please type both manually. After approval, you can add your Photo, Designation, and Family Info anytime under Edit Profile.'
            )}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6">
        {error && (
          <div className="p-3.5 rounded-lg bg-[#FDF2F3] border border-[#E5B5B9] text-[#7A1C24] text-sm font-medium">
            {error}
          </div>
        )}

        {/* 1. Full Name Bn & En * */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              ১. পুরো নাম (বাংলায়) <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={fullNameBn}
              onChange={(e) => setFullNameBn(e.target.value)}
              placeholder="যেমন: মাহমুদুর রহমান সিদ্দিকী"
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              1. Full Name (English) <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={fullNameEn}
              onChange={(e) => setFullNameEn(e.target.value)}
              placeholder="e.g. Mahmudur Rahman Siddiqui"
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          {/* 2. Nickname * */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, '২. ডাকনাম / Nickname', '2. Nickname / ডাকনাম')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={t(lang, 'যেমন: রনি / Rony', 'e.g. Rony')}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          {/* 3. WhatsApp Number * */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, '৩. হোয়াটসঅ্যাপ নম্বর / WhatsApp', '3. WhatsApp Number')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+8801711000000"
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          {/* 4. Email * */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, '৪. ইমেইল / Email Address', '4. Email Address')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          {!isSignedIn && (
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t(lang, 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 chars)')}{' '}
                <span className="text-[#7A1C24]">*</span>
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
              />
            </div>
          )}

          {/* 5. Blood Group * */}
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, '৫. রক্তের গ্রুপ / Blood Group', '5. Blood Group')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <select
              required
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 6 & 7. Addresses * */}
        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, '৬. বর্তমান জেলা / স্টেট', '6. Current District / State')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={currentDistrict}
              onChange={(e) => setCurrentDistrict(e.target.value)}
              placeholder={t(lang, 'যেমন: চট্টগ্রাম / ঢাকা / Texas', 'e.g. Chattogram / Dhaka / Texas')}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, 'বর্তমান দেশ', 'Current Country')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={currentCountry}
              onChange={(e) => setCurrentCountry(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, '৭. স্থায়ী জেলা / স্টেট', '7. Permanent District / State')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={permanentDistrict}
              onChange={(e) => setPermanentDistrict(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t(lang, 'স্থায়ী দেশ', 'Permanent Country')}{' '}
              <span className="text-[#7A1C24]">*</span>
            </label>
            <input
              type="text"
              required
              value={permanentCountry}
              onChange={(e) => setPermanentCountry(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
            />
          </div>
        </div>

        {/* 8. Profession * */}
        <div className="pt-4 border-t border-slate-200">
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">
            {t(lang, '৮. পেশা / Profession', '8. Profession')}{' '}
            <span className="text-[#7A1C24]">*</span>
          </label>
          <select
            required
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            className="w-full md:w-1/2 px-4 py-3 rounded-lg border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#116530]"
          >
            {professions.map((p) => (
              <option key={p.value} value={p.value}>
                {p.bn} ({p.en})
              </option>
            ))}
          </select>
        </div>

        {/* Optional Fields (Built-in & Custom Paired Bengali/English Inputs) */}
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

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-base font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? t(lang, 'জমা দেওয়া হচ্ছে...', 'Submitting...')
              : t(lang, 'নিবন্ধন জমা দিন', 'Submit Registration')}
          </button>
        </div>
      </form>
    </div>
  );
};
