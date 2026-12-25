import React from 'react';
import {
  ArrowRight,
  ExternalLink,
  MessageCircle,
  BookOpen,
  Image as ImageIcon,
  Calendar,
  Users,
  UserCircle2,
  Clock,
  LogOut,
  BellRing,
} from 'lucide-react';
import {
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  NoticeItem,
  PageId,
  ProfessionOption,
  SiteConfig,
} from '../types';
import { HERITAGE_IMAGES } from '../data/seedData';
import { t } from '../utils/translations';
import { Coc86Crest } from '../components/Coc86Crest';
import { AuthPortalCard, EmailRegisterPayload } from '../components/AuthPortalCard';

interface HomePageProps {
  lang: Language;
  siteConfig: SiteConfig;
  notices: NoticeItem[];
  professions?: ProfessionOption[];
  customFields?: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  memberCount: number;
  albumCount: number;
  departedCount: number;
  worksCount: number;
  isSignedIn: boolean;
  isApproved: boolean;
  isAdmin: boolean;
  isSystemSuperAdmin?: boolean;
  userDisplayName?: string;
  pendingMembersCount?: number;
  onGoToPendingApprovals?: () => void;
  onNavigate: (page: PageId) => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  onEmailRegister: (payload: EmailRegisterPayload) => Promise<void>;
  onSignOut?: () => void;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function localizeNumber(val: number | string, lang: Language): string {
  const s = String(val);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export const HomePage: React.FC<HomePageProps> = ({
  lang,
  siteConfig,
  notices,
  professions,
  customFields,
  hiddenBuiltInFields,
  optionalFieldOrder,
  builtInFieldLabels,
  memberCount,
  albumCount,
  departedCount,
  worksCount,
  isSignedIn,
  isApproved,
  isAdmin,
  isSystemSuperAdmin = false,
  userDisplayName,
  pendingMembersCount = 0,
  onGoToPendingApprovals,
  onNavigate,
  onEmailSignIn,
  onGoogleSignIn,
  onPasswordReset,
  onEmailRegister,
  onSignOut,
}) => {
  const canViewDashboard = isSignedIn && (isApproved || isAdmin);
  const sortedNotices = [...notices].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="space-y-8 pb-16">
      {/* 0. High-Visibility Admin Pending Registrations Alert Banner */}
      {isSignedIn && isAdmin && pendingMembersCount > 0 && (
        <button
          type="button"
          onClick={() => (onGoToPendingApprovals ? onGoToPendingApprovals() : onNavigate('admin'))}
          className="w-full text-left rounded-2xl bg-gradient-to-r from-[#FFF7ED] via-[#FFEDD5] to-[#FEF3C7] border-2 border-[#D95D24] px-5 py-4 shadow-md hover:shadow-lg transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-full bg-[#D95D24] text-white flex items-center justify-center shrink-0 shadow-sm">
              <BellRing className="w-5 h-5 animate-pulse" />
            </span>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-bold text-[#7C2D12] leading-snug">
                {t(
                  lang,
                  `🔔 ${localizeNumber(pendingMembersCount, lang)}টি নতুন নিবন্ধন অনুমোদনের অপেক্ষায় আছে — অনুমোদন করুন`,
                  `🔔 ${pendingMembersCount} new registration${pendingMembersCount === 1 ? '' : 's'} awaiting approval — Approve Now`
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#9A3412] mt-0.5">
                {t(
                  lang,
                  'ক্লিক করে সরাসরি অ্যাডমিন প্যানেলের পেন্ডিং অনুমোদন তালিকায় যান।',
                  'Click to open the Pending Approvals list in the Admin Panel.'
                )}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#D95D24] group-hover:bg-[#B84919] text-white text-sm font-semibold transition-colors shrink-0 whitespace-nowrap">
            {t(lang, 'অনুমোদন করুন', 'Review Now')}
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* 1. Deep Collegiate Navy Blue Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F294A] via-[#153566] to-[#1E3A8A] text-white shadow-sm border border-[#0F294A]/20">
        {/* Lower-section campus photo anchored to bottom with seamless top fade into card background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] sm:h-[55%] md:h-[62%] bg-cover bg-no-repeat"
          style={{
            backgroundImage: "url('/sc-cam.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.35) 28%, rgba(0, 0, 0, 0.9) 62%, black 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.35) 28%, rgba(0, 0, 0, 0.9) 62%, black 100%)',
          }}
        >
          {/* Subtle dark blue readability tint over the lower image */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0F294A]/10 via-[#0F294A]/50 to-[#0F294A]/72" />
        </div>

        <div className="relative z-10 px-6 py-8 md:px-10 md:py-10">
          <div className="flex flex-col md:flex-row md:items-center gap-6 md:gap-8">
            {/* Crisp circular white-background COC 86 logo */}
            <div className="shrink-0 flex justify-center md:justify-start">
              <Coc86Crest logoUrl={siteConfig.logoUrl} size={118} glow />
            </div>

            <div className="text-center md:text-left min-w-0 flex-1 space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-[#F59E0B] tracking-wide">
                COC 86
              </h1>

              <p className="text-[16px] sm:text-[18px] font-medium text-[#FFFFFF] whitespace-nowrap">
                {t(
                  lang,
                  'ক্লাব অব চিটাগাং কলেজিয়েটস ৮৬',
                  'Club of Chittagong Collegiates 86'
                )}
              </p>

              <p className="text-[13px] sm:text-[15px] italic text-slate-200/90">
                Rhythm of Friendship · ESTD. 2011
              </p>

              <p className="pt-1 text-lg sm:text-xl font-semibold text-[#F59E0B]">
                {t(
                  lang,
                  'অ্যালামনাই পোর্টাল, ৮৬ ব্যাচ',
                  'Alumni Portal, Batch 86'
                )}
              </p>

              {canViewDashboard && (
                <div className="mt-5 flex flex-wrap items-center justify-center md:justify-start gap-3">
                  <button
                    onClick={() => onNavigate('directory')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D95D24] hover:bg-[#B84919] text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    {t(lang, 'বন্ধুদের ডিরেক্টরি', 'Friends Directory')}
                  </button>
                  {!isSystemSuperAdmin && (
                    <button
                      onClick={() => onNavigate('profile')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/25 text-sm sm:text-base font-medium transition-colors cursor-pointer"
                    >
                      <UserCircle2 className="w-4 h-4" />
                      {t(lang, 'আমার প্রোফাইল', 'My Profile')}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quick Stats Row inside Bottom of Hero Card */}
          <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-3 gap-4 sm:gap-8 text-center md:text-left">
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#FBBF24] tabular-nums leading-none">
                {localizeNumber(1986, lang)}
              </div>
              <div className="mt-1.5 text-xs sm:text-sm text-slate-200">
                {t(lang, 'এসএসসি ব্যাচ', 'SSC Batch')}
              </div>
            </div>

            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#FBBF24] tabular-nums leading-none">
                {localizeNumber(2011, lang)}
              </div>
              <div className="mt-1.5 text-xs sm:text-sm text-slate-200">
                {t(lang, 'প্রতিষ্ঠাকাল', 'Established')}
              </div>
            </div>

            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums leading-none">
                {localizeNumber(memberCount, lang)}
              </div>
              <div className="mt-1.5 text-xs sm:text-sm text-slate-200">
                {t(lang, 'সদস্য', 'Members')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Public Unauthenticated View: ONLY Login / Registration Card */}
      {!isSignedIn && (
        <AuthPortalCard
          lang={lang}
          professions={professions}
          customFields={customFields}
          hiddenBuiltInFields={hiddenBuiltInFields}
          optionalFieldOrder={optionalFieldOrder}
          builtInFieldLabels={builtInFieldLabels}
          onEmailSignIn={onEmailSignIn}
          onGoogleSignIn={onGoogleSignIn}
          onPasswordReset={onPasswordReset}
          onEmailRegister={onEmailRegister}
        />
      )}

      {/* 3. Signed-in but Pending Admin Approval View */}
      {isSignedIn && !canViewDashboard && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-[#B84919] shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F294A]">
                {t(
                  lang,
                  'আপনার অ্যাকাউন্টটি অ্যাডমিন অনুমোদনের অপেক্ষায় আছে।',
                  'Your account is awaiting Admin approval.'
                )}
              </h2>
              <p className="text-base text-slate-600 mt-1 leading-relaxed">
                {t(
                  lang,
                  'অ্যাডমিন যাচাই সম্পন্ন হলেই ড্যাশবোর্ড পরিসংখ্যান, নোটিশ বোর্ড, বন্ধুদের ডিরেক্টরি ও প্রাইভেট গ্যালারি স্বয়ংক্রিয়ভাবে উন্মুক্ত হবে।',
                  'Once an Admin verifies your batch membership, dashboard stats, the Notice Board, Friends Directory, and private galleries will unlock automatically.'
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[#B84919] text-sm font-semibold whitespace-nowrap">
              <Clock className="w-4 h-4" />
              <span>{t(lang, 'অনুমোদনের অপেক্ষায়', 'Pending Approval')}</span>
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 text-[#7A1C24]" />
                <span>{t(lang, 'লগআউট', 'Logout')}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* 4. Authenticated & Admin-Approved Member Dashboard ONLY */}
      {canViewDashboard && (
        <>
          <section className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#116530] shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-semibold text-base text-[#0F294A]">
                  {t(
                    lang,
                    `স্বাগতম${userDisplayName ? `, ${userDisplayName}` : ''}! আপনার সম্পূর্ণ প্রবেশাধিকার চালু আছে।`,
                    `Welcome back${userDisplayName ? `, ${userDisplayName}` : ''}! Full member access is active.`
                  )}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {t(
                    lang,
                    'বন্ধুদের ডিরেক্টরি, নোটিশ বোর্ড, ফটো ও ভিডিও গ্যালারি এবং আপনার ব্যক্তিগত প্রোফাইল ড্যাশবোর্ড এখন উন্মুক্ত।',
                    'Friends Directory, Notice Board, Photo & Video Galleries, and your personal Edit Profile dashboard are unlocked.'
                  )}
                </p>
              </div>
            </div>

            <button
              onClick={() => onNavigate('directory')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#0F294A] text-white text-sm font-semibold cursor-pointer shrink-0 whitespace-nowrap"
            >
              {t(lang, 'ডিরেক্টরি খুলুন', 'Open Directory')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>

          {/* Dashboard Summary Stats Grid (Hidden from public/unauthenticated view) */}
          <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rounded-2xl overflow-hidden">
            <button
              onClick={() => onNavigate('directory')}
              className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="text-2xl font-display font-bold text-[#0F294A] tabular-nums">
                {localizeNumber(memberCount, lang)}
              </div>
              <div className="mt-1 text-sm font-medium text-slate-600">
                {t(lang, 'নিবন্ধিত বন্ধু', 'Registered Batchmates')}
              </div>
            </button>

            <button
              onClick={() => onNavigate('photos')}
              className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="text-2xl font-display font-bold text-[#116530] tabular-nums">
                {localizeNumber(albumCount, lang)}
              </div>
              <div className="mt-1 text-sm font-medium text-slate-600">
                {t(lang, 'ফটো অ্যালবাম', 'Photo Albums')}
              </div>
            </button>

            <button
              onClick={() => onNavigate('creative')}
              className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="text-2xl font-display font-bold text-[#D95D24] tabular-nums">
                {localizeNumber(worksCount, lang)}
              </div>
              <div className="mt-1 text-sm font-medium text-slate-600">
                {t(lang, 'সৃজনশীল কাজ ও প্রকাশনা', 'Creative Works & Books')}
              </div>
            </button>

            <button
              onClick={() => onNavigate('memorial')}
              className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="text-2xl font-display font-bold text-[#7A1C24] tabular-nums">
                {localizeNumber(departedCount, lang)}
              </div>
              <div className="mt-1 text-sm font-medium text-slate-600">
                {t(lang, 'স্মরণে প্রিয় বন্ধু', 'Friends in Loving Memory')}
              </div>
            </button>
          </section>

          {/* Notice Board & Community Channels (Hidden from public/unauthenticated view) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <p className="text-xs font-semibold text-[#7A1C24] tracking-wide">
                  {t(lang, 'নোটিশ বোর্ড', 'Notice Board')}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#0F294A] mt-0.5">
                  {t(lang, 'সাম্প্রতিক ঘোষণা ও বার্তা', 'Recent Announcements')}
                </h2>
              </div>

              <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-2xl">
                {sortedNotices.length === 0 ? (
                  <div className="p-8 text-center text-slate-500">
                    {t(lang, 'বর্তমানে কোনো নোটিশ নেই।', 'No notices posted yet.')}
                  </div>
                ) : (
                  sortedNotices.map((notice) => (
                    <article key={notice.id} className="p-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#116530]">
                          <Calendar className="w-3.5 h-3.5" />
                          {notice.dateLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {notice.category === 'reunion'
                            ? t(lang, 'পুনর্মিলনী', 'Reunion')
                            : notice.category === 'welfare'
                              ? t(lang, 'কল্যাণ ও সেবা', 'Welfare')
                              : notice.category === 'memorial'
                                ? t(lang, 'স্মরণসভা', 'Memorial')
                                : t(lang, 'সাধারণ নোটিশ', 'General')}
                        </span>
                        {notice.pinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#D95D24] font-semibold">
                              {t(lang, 'গুরুত্বপূর্ণ', 'Pinned')}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-2 font-display text-xl font-semibold text-[#0F172A]">
                        {t(lang, notice.titleBn, notice.titleEn)}
                      </h3>
                      <p className="mt-2 text-base text-slate-600 leading-relaxed">
                        {t(lang, notice.bodyBn, notice.bodyEn)}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="relative h-48">
                  <img
                    src={HERITAGE_IMAGES.reunionBanner}
                    alt="COC 86 alumni smiling together during reunion"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F294A]/85 via-[#0F294A]/20 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 text-white">
                    <p className="text-xs text-[#FBBF24] font-semibold">
                      {t(lang, 'সৃষ্টির গল্প', 'Our Story')}
                    </p>
                    <h3 className="font-display text-xl font-semibold mt-0.5">
                      {t(lang, 'চার দশকের বন্ধুত্বের বন্ধন', 'Forty Years of Shared Journey')}
                    </h3>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  <p className="text-base text-slate-600 leading-relaxed">
                    {t(
                      lang,
                      'স্কুল প্রাঙ্গণ থেকে শুরু হওয়া এই যাত্রা আজ দেশ-বিদেশে ছড়িয়ে থাকা শতাধিক বন্ধুর এক বিশাল পরিবার।',
                      'From the sunlit corridors of 1986 to a worldwide brotherhood supporting one another across generations.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => onNavigate('history')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      {t(lang, 'ইতিহাস পড়ুন', 'Read History')}
                    </button>
                    <span className="text-slate-300" aria-hidden="true">|</span>
                    <button
                      onClick={() => onNavigate('photos')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#116530] hover:underline cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                      {t(lang, 'গ্যালারি দেখুন', 'View Gallery')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#0F294A]">
                  {t(lang, 'অফিশিয়াল যোগাযোগ ও গ্রুপ', 'Official Community Groups')}
                </h3>
                <p className="text-base text-slate-600">
                  {t(
                    lang,
                    'তাৎক্ষণিক আড্ডা, ছবি শেয়ার ও আপডেট পেতে আমাদের অফিশিয়াল গ্রুপগুলোতে যুক্ত হোন।',
                    'Stay connected with batchmates daily through our official COC 86 Facebook and WhatsApp groups.'
                  )}
                </p>
                <div className="space-y-2.5 pt-1">
                  <a
                    href={siteConfig.facebookGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#1E3A8A] text-white text-base font-medium hover:bg-[#0F294A] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      {t(lang, 'COC 86 ফেসবুক গ্রুপ', 'COC 86 Facebook Group')}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </a>

                  <a
                    href={siteConfig.whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#116530] text-white text-base font-medium hover:bg-[#0B4120] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      {t(lang, 'COC 86 হোয়াটসঅ্যাপ গ্রুপ', 'COC 86 WhatsApp Group')}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </a>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
