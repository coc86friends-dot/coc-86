import React, { useRef, useState } from 'react';
import {
  Mail,
  Lock,
  LogIn,
  UserPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import {
  BloodGroup,
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  MemberProfile,
  ProfessionOption,
} from '../types';
import { BLOOD_GROUPS, PROFESSION_OPTIONS, t } from '../utils/translations';
import {
  OptionalFieldsSection,
  OptionalFieldsState,
  resolveOptionalFieldsBeforeSave,
} from './OptionalFieldsSection';

export interface EmailRegisterPayload
  extends Omit<MemberProfile, 'id' | 'ownerUid' | 'approvalStatus' | 'role'> {
  password: string;
}

interface AuthPortalCardProps {
  lang: Language;
  defaultTab?: 'login' | 'register';
  professions?: ProfessionOption[];
  customFields?: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  onEmailRegister: (payload: EmailRegisterPayload) => Promise<void>;
}

export const AuthPortalCard: React.FC<AuthPortalCardProps> = ({
  lang,
  defaultTab = 'login',
  professions = PROFESSION_OPTIONS,
  customFields = [],
  hiddenBuiltInFields = [],
  optionalFieldOrder = [],
  builtInFieldLabels = {},
  onEmailSignIn,
  onGoogleSignIn,
  onPasswordReset,
  onEmailRegister,
}) => {
  const [tab, setTab] = useState<'login' | 'register'>(defaultTab);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // Register state (strictly mandatory * fields)
  const [fullNameBn, setFullNameBn] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [nickname, setNickname] = useState('');
  const [whatsapp, setWhatsapp] = useState('+880');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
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

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState(false);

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

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onEmailSignIn(loginEmail.trim(), loginPassword);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(lang, 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।', 'Invalid email or password.')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSent(false);
    if (!loginEmail.trim()) {
      setError(t(lang, 'অনুগ্রহ করে আপনার ইমেইল ঠিকানা লিখুন।', 'Please enter your email address.'));
      return;
    }
    setBusy(true);
    try {
      await onPasswordReset(loginEmail.trim());
      setResetSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(lang, 'রিসেট লিংক পাঠানো যায়নি।', 'Could not send password reset email.')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = async () => {
    setError(null);
    setBusy(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(lang, 'Google লগইন সম্পন্ন হয়নি।', 'Google sign-in failed.')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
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
    if (regPassword.length < 6) {
      setError(
        t(
          lang,
          'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
          'Password must be at least 6 characters.'
        )
      );
      return;
    }
    setBusy(true);
    try {
      const resolvedOptional = await resolveOptionalFieldsBeforeSave(
        translateCacheRef,
        optionalState,
        hiddenBuiltInFields,
        customFields
      );
      await onEmailRegister({
        fullNameBn: fullNameBn.trim(),
        fullNameEn: fullNameEn.trim(),
        nickname: nickname.trim(),
        whatsapp: whatsapp.trim(),
        email: regEmail.trim(),
        password: regPassword,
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
      });
      setRegSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(lang, 'নিবন্ধন সম্পন্ন হয়নি। আবার চেষ্টা করুন।', 'Could not complete registration.')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="portal-auth-card"
      className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Card Header */}
      <div className="px-6 pt-6 pb-4 md:px-8 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0F294A]">
              {t(lang, 'পোর্টালে লগইন করুন', 'Login to Portal')}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {t(
                lang,
                'বন্ধুদের ডিরেক্টরি, ফটো ও ভিডিও গ্যালারি দেখতে লগইন অথবা নতুন নিবন্ধন করুন।',
                'Sign in or register to unlock the Friends Directory and private batch archives.'
              )}
            </p>
          </div>

          {/* Two Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Portal authentication tabs"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setForgotMode(false);
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'text-slate-700 hover:text-[#0F294A]'
              }`}
            >
              <LogIn className="w-4 h-4" />
              {t(lang, 'লগইন', 'Login')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'text-slate-700 hover:text-[#0F294A]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              {t(lang, 'নিবন্ধন', 'Register')}
            </button>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-6 md:p-8">
        {error && (
          <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* TAB 1: LOGIN */}
        {tab === 'login' && !forgotMode && (
          <div className="max-w-lg mx-auto space-y-5">
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {t(lang, 'ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    {t(lang, 'পাসওয়ার্ড', 'Password')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError(null);
                      setResetSent(false);
                    }}
                    className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    {t(lang, 'পাসওয়ার্ড ভুলে গেছেন?', 'Forgot Password?')}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-[#1E3A8A] hover:bg-[#0F294A] text-white text-base font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-5 h-5" />
                {busy
                  ? t(lang, 'লগইন হচ্ছে...', 'Signing in...')
                  : t(lang, 'ইমেইল দিয়ে লগইন করুন', 'Sign in with Email')}
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>{t(lang, 'অথবা', 'OR')}</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleClick}
              className="w-full inline-flex items-center justify-center gap-3 py-3 px-6 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-base font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{t(lang, 'Google দিয়ে সাইন ইন', 'Sign in with Google')}</span>
            </button>
          </div>
        )}

        {/* FORGOT PASSWORD VIEW */}
        {tab === 'login' && forgotMode && (
          <div className="max-w-lg mx-auto space-y-5">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#0F294A]">
                {t(lang, 'পাসওয়ার্ড রিসেট করুন', 'Reset Your Password')}
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                {t(
                  lang,
                  'আপনার নিবন্ধিত ইমেইল ঠিকানা লিখুন। আমরা পাসওয়ার্ড পরিবর্তনের লিংক পাঠিয়ে দেব।',
                  'Enter your registered email address and we will send you a password reset link.'
                )}
              </p>
            </div>

            {resetSent ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#116530]" />
                <span>
                  {t(
                    lang,
                    'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার চেক করুন।',
                    'A password reset link has been sent to your email. Please check your inbox and spam folder.'
                  )}
                </span>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#0F294A] text-white text-base font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busy
                    ? t(lang, 'পাঠানো হচ্ছে...', 'Sending...')
                    : t(lang, 'রিসেট লিংক পাঠান', 'Send Reset Link')}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError(null);
              }}
              className="text-sm font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
            >
              ← {t(lang, 'লগইনে ফিরে যান', 'Back to Login')}
            </button>
          </div>
        )}

        {/* TAB 2: SIMPLIFIED REGISTRATION (ONLY REQUIRED * FIELDS) */}
        {tab === 'register' && (
          regSuccess ? (
            <div className="max-w-lg mx-auto py-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#116530] mx-auto" />
              <h3 className="font-display text-2xl font-bold text-[#0F294A]">
                {t(lang, 'নিবন্ধন সফলভাবে সম্পন্ন হয়েছে', 'Registration Submitted')}
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                {t(
                  lang,
                  'ধন্যবাদ বন্ধু! আপনার আবেদনটি অ্যাডমিন অনুমোদনের জন্য পাঠানো হয়েছে। অনুমোদিত হলেই বন্ধুদের লিস্ট ও গ্যালারি উন্মুক্ত হবে।',
                  'Thank you! Your registration is pending Admin approval. Once approved, the directory and private galleries will unlock.'
                )}
              </p>
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    পুরো নাম (বাংলায়) <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullNameBn}
                    onChange={(e) => setFullNameBn(e.target.value)}
                    placeholder="যেমন: মাহমুদুর রহমান সিদ্দিকী"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Full Name (English) <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullNameEn}
                    onChange={(e) => setFullNameEn(e.target.value)}
                    placeholder="e.g. Mahmudur Rahman Siddiqui"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'ডাকনাম / Nickname', 'Nickname / ডাকনাম')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={t(lang, 'যেমন: রনি / Rony', 'e.g. Rony')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'হোয়াটসঅ্যাপ নম্বর', 'WhatsApp Number')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+8801711000000"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'ইমেইল ঠিকানা', 'Email Address')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 chars)')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="w-full px-4 pr-11 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'রক্তের গ্রুপ', 'Blood Group')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <select
                    required
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'পেশা', 'Profession')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <select
                    required
                    value={profession}
                    onChange={(e) => setProfession(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  >
                    {professions.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.bn} ({p.en})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'বর্তমান জেলা / স্টেট', 'Current District / State')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={currentDistrict}
                    onChange={(e) => setCurrentDistrict(e.target.value)}
                    placeholder={t(lang, 'যেমন: চট্টগ্রাম / ঢাকা / Texas', 'e.g. Chattogram / Dhaka / Texas')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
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
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {t(lang, 'স্থায়ী জেলা / স্টেট', 'Permanent District / State')}{' '}
                    <span className="text-[#7A1C24]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={permanentDistrict}
                    onChange={(e) => setPermanentDistrict(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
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
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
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

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    'ব্যক্তিগত নাম স্বয়ংক্রিয়ভাবে অনুবাদ করা হয় না — বাংলা ও ইংরেজি উভয় বানান নিজে লিখুন।',
                    'Personal names are never auto-translated—please type both manually.'
                  )}
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-7 py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#0F294A] text-white text-base font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {busy
                    ? t(lang, 'নিবন্ধন হচ্ছে...', 'Registering...')
                    : t(lang, 'নিবন্ধন জমা দিন', 'Create Account & Register')}
                </button>
              </div>
            </form>
          )
        )}
      </div>
    </section>
  );
};
