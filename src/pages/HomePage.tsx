import React, { useEffect, useMemo, useState } from 'react';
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
  Camera,
  CheckCircle2,
  Link2,
  AlertCircle,
  X,
  RotateCcw,
  Upload,
  Loader2,
  Plus,
} from 'lucide-react';
import {
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  NoticeItem,
  PageId,
  PhotoAlbum,
  ProfessionOption,
  SiteConfig,
} from '../types';
import { isValidSafeUrl, t } from '../utils/translations';
import { compressGeneralImage, formatBytesKB } from '../utils/mediaOptimizer';
import { Coc86Crest } from '../components/Coc86Crest';
import { AuthPortalCard, EmailRegisterPayload } from '../components/AuthPortalCard';

function extractDriveFileId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || /\/folders\//.test(trimmed) || /folderview/.test(trimmed)) return null;
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) return fileMatch[1];
  const lh3Match = trimmed.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
  if (lh3Match) return lh3Match[1];
  const idMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/
  );
  if (idMatch) return idMatch[1];
  return null;
}

interface ResolvedImage {
  primaryUrl: string;
  fallbackUrl?: string;
  fileId?: string;
}

function resolveStoryImage(url: string): ResolvedImage | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) {
    return { primaryUrl: trimmed };
  }
  if (!isValidSafeUrl(trimmed)) return null;
  const fileId = extractDriveFileId(trimmed);
  if (fileId) {
    return {
      fileId,
      primaryUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
      fallbackUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    };
  }
  return { primaryUrl: trimmed };
}

const StoryThumbImage: React.FC<{
  primaryUrl: string;
  fallbackUrl?: string;
  alt: string;
  className?: string;
}> = ({ primaryUrl, fallbackUrl, alt, className }) => {
  const [src, setSrc] = useState(primaryUrl);
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setSrc(primaryUrl);
    setTriedFallback(false);
  }, [primaryUrl]);

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      className={className}
      onError={() => {
        if (!triedFallback && fallbackUrl && src !== fallbackUrl) {
          setTriedFallback(true);
          setSrc(fallbackUrl);
        }
      }}
    />
  );
};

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
  canPostNotice?: boolean;
  canEditSite?: boolean;
  isSystemSuperAdmin?: boolean;
  userDisplayName?: string;
  pendingMembersCount?: number;
  photoAlbums?: PhotoAlbum[];
  onSaveConfig?: (config: SiteConfig) => Promise<void>;
  onGoToPendingApprovals?: () => void;
  onGoToPostNotice?: () => void;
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
  canPostNotice = false,
  canEditSite,
  isSystemSuperAdmin = false,
  userDisplayName,
  pendingMembersCount = 0,
  photoAlbums = [],
  onSaveConfig,
  onGoToPendingApprovals,
  onGoToPostNotice,
  onNavigate,
  onEmailSignIn,
  onGoogleSignIn,
  onPasswordReset,
  onEmailRegister,
  onSignOut,
}) => {
  const canViewDashboard = isSignedIn && (isApproved || isAdmin);
  const effectiveCanEditSite = typeof canEditSite === 'boolean' ? canEditSite : isAdmin;
  const sortedNotices = [...notices]
    .filter((n) => n.active !== false)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const [showBannerModal, setShowBannerModal] = useState(false);
  const [bannerModalTab, setBannerModalTab] = useState<'gallery' | 'upload' | 'url'>('gallery');
  const [customBannerInput, setCustomBannerInput] = useState('');
  const [uploadedBannerDataUrl, setUploadedBannerDataUrl] = useState('');
  const [uploadedBannerMeta, setUploadedBannerMeta] = useState('');
  const [optimizingBanner, setOptimizingBanner] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerCandidateIdx, setBannerCandidateIdx] = useState(0);

  // Collect valid unique images from Photo Gallery albums
  const galleryPhotoOptions = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{ id: string; primaryUrl: string; fallbackUrl?: string; albumTitle: string }> = [];
    for (const album of photoAlbums) {
      const albumTitle = t(lang, album.titleBn, album.titleEn);
      const urls = [...(album.photoUrls || [])];
      if (album.coverImage && !album.coverImage.startsWith('/')) {
        urls.push(album.coverImage);
      }
      for (const raw of urls) {
        const resolved = resolveStoryImage(raw);
        if (!resolved) continue;
        const key = resolved.fileId ? `gdrive:${resolved.fileId}` : resolved.primaryUrl;
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({
          id: key,
          primaryUrl: resolved.primaryUrl,
          fallbackUrl: resolved.fallbackUrl,
          albumTitle,
        });
      }
    }
    return items;
  }, [photoAlbums, lang]);

  // Build resilient ordered image fallback list: saved custom URL -> first gallery photo -> gradient banner
  const bannerCandidates = useMemo(() => {
    const list: string[] = [];
    if (siteConfig.storyBannerUrl) {
      const custom = resolveStoryImage(siteConfig.storyBannerUrl);
      if (custom) {
        list.push(custom.primaryUrl);
        if (custom.fallbackUrl) list.push(custom.fallbackUrl);
      }
    }
    if (galleryPhotoOptions.length > 0) {
      const first = galleryPhotoOptions[0];
      if (!list.includes(first.primaryUrl)) list.push(first.primaryUrl);
      if (first.fallbackUrl && !list.includes(first.fallbackUrl)) list.push(first.fallbackUrl);
    }
    return list;
  }, [siteConfig.storyBannerUrl, galleryPhotoOptions]);

  useEffect(() => {
    setBannerCandidateIdx(0);
  }, [siteConfig.storyBannerUrl, galleryPhotoOptions.length]);

  const activeBannerSrc = bannerCandidates[bannerCandidateIdx] || null;
  const previewCustomResolved = useMemo(
    () => resolveStoryImage(customBannerInput),
    [customBannerInput]
  );

  const openStoryBannerModal = () => {
    setCustomBannerInput(
      siteConfig.storyBannerUrl && !siteConfig.storyBannerUrl.startsWith('data:image/')
        ? siteConfig.storyBannerUrl
        : ''
    );
    setUploadedBannerDataUrl('');
    setUploadedBannerMeta('');
    setBannerError(null);
    setBannerModalTab(galleryPhotoOptions.length > 0 ? 'gallery' : 'upload');
    setShowBannerModal(true);
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBannerError(null);
    setUploadedBannerMeta('');
    setOptimizingBanner(true);
    try {
      const processed = await compressGeneralImage(file, { maxDimension: 1280 });
      setUploadedBannerDataUrl(processed.dataUrl);
      const sizeStr = formatBytesKB(processed.sizeBytes, lang);
      const preserved = processed.skippedCompression
        ? t(lang, ' · মূল মান সংরক্ষিত', ' · Original quality preserved')
        : '';
      setUploadedBannerMeta(`${processed.width}×${processed.height}px · ${sizeStr}${preserved}`);
    } catch {
      setBannerError(
        t(
          lang,
          'ছবিটি অপ্টিমাইজ করা যায়নি। অনুগ্রহ করে অন্য একটি JPG/PNG/WebP ছবি নির্বাচন করুন।',
          'Could not optimize this image. Please choose another JPG, PNG, or WebP photo.'
        )
      );
    } finally {
      setOptimizingBanner(false);
    }
  };

  const handleSaveStoryBanner = async (rawUrl: string) => {
    if (!onSaveConfig) return;
    setBannerError(null);
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setBannerError(
        t(lang, 'অনুগ্রহ করে একটি ছবির লিংক দিন।', 'Please provide an image URL.')
      );
      return;
    }
    const resolved = resolveStoryImage(trimmed);
    if (!resolved) {
      setBannerError(
        t(
          lang,
          'সঠিক Google Drive ছবির লিংক বা সরাসরি ইমেজ URL দিন।',
          'Please enter a valid Google Drive image link or direct image URL.'
        )
      );
      return;
    }
    setSavingBanner(true);
    try {
      await onSaveConfig({
        ...siteConfig,
        storyBannerUrl: resolved.primaryUrl,
      });
      setShowBannerModal(false);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleResetStoryBanner = async () => {
    if (!onSaveConfig) return;
    setSavingBanner(true);
    try {
      const next: SiteConfig = { ...siteConfig, storyBannerUrl: '' };
      await onSaveConfig(next);
      setShowBannerModal(false);
    } finally {
      setSavingBanner(false);
    }
  };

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

            <div className="w-full sm:w-64 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('directory')}
                className="w-full py-3 px-5 rounded-xl bg-[#1E3A8A] hover:bg-[#0F294A] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{t(lang, 'ডিরেক্টরি খুলুন', 'Open Directory')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              {canPostNotice && onGoToPostNotice && (
                <button
                  type="button"
                  onClick={onGoToPostNotice}
                  className="w-full mt-3 py-3 px-5 rounded-xl bg-[#1B6B3A] hover:bg-[#14532D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'নতুন নোটিশ দিন', 'Post Notice')}</span>
                </button>
              )}
            </div>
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
                      <p className="mt-2 text-base text-slate-600 leading-relaxed whitespace-pre-line break-words">
                        {t(lang, notice.bodyBn, notice.bodyEn)}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="relative h-48 overflow-hidden bg-gradient-to-br from-[#0F294A] via-[#153566] to-[#116530]">
                  {activeBannerSrc ? (
                    <img
                      src={activeBannerSrc}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={() => setBannerCandidateIdx((prev) => prev + 1)}
                    />
                  ) : (
                    <div
                      className="absolute inset-0 flex items-center justify-center opacity-20"
                      aria-hidden="true"
                    >
                      <BookOpen className="w-20 h-20 text-white" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F294A]/90 via-[#0F294A]/30 to-transparent" />
                  {isSignedIn && effectiveCanEditSite && onSaveConfig && (
                    <button
                      type="button"
                      onClick={openStoryBannerModal}
                      className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/65 hover:bg-slate-950/85 text-white border border-white/25 text-xs font-semibold backdrop-blur-sm transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {t(lang, 'ছবি পরিবর্তন করুন', 'Change Photo')}
                    </button>
                  )}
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

      {/* Admin Modal: Set / Change Origin Story Banner Image */}
      {showBannerModal && isSignedIn && effectiveCanEditSite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          onClick={() => setShowBannerModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F294A]">
                  {t(lang, 'সৃষ্টির গল্পের ছবি পরিবর্তন করুন', 'Change Story Card Banner')}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {t(
                    lang,
                    'ফটো গ্যালারি থেকে একটি ছবি বাছুন অথবা Google Drive / সরাসরি ছবির লিংক দিন।',
                    'Choose a photo from the Photo Gallery or paste a Google Drive / direct image link.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBannerModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Option Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setBannerModalTab('gallery');
                  setBannerError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  bannerModalTab === 'gallery'
                    ? 'bg-white text-[#116530] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {t(lang, 'গ্যালারি', 'Gallery')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBannerModalTab('upload');
                  setBannerError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  bannerModalTab === 'upload'
                    ? 'bg-white text-[#116530] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {t(lang, 'আপলোড করুন', 'Upload Photo')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBannerModalTab('url');
                  setBannerError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  bannerModalTab === 'url'
                    ? 'bg-white text-[#116530] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                <Link2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {t(lang, 'Drive / লিংক', 'Drive / Link')}
                </span>
              </button>
            </div>

            {/* Tab: Direct Device Upload with Auto-Compression (100-200 KB) */}
            {bannerModalTab === 'upload' && (
              <div className="space-y-4">
                <label className="block rounded-xl border-2 border-dashed border-slate-300 hover:border-[#116530] bg-slate-50/70 p-6 text-center cursor-pointer transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    disabled={optimizingBanner || savingBanner}
                    onChange={handleBannerFileChange}
                    className="hidden"
                  />
                  {optimizingBanner ? (
                    <div className="flex flex-col items-center gap-2 text-[#116530]">
                      <Loader2 className="w-7 h-7 animate-spin" />
                      <span className="text-sm font-semibold">
                        {t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing photo...')}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <Upload className="w-7 h-7 text-[#116530]" />
                      <span className="text-sm font-semibold text-[#0F294A]">
                        {t(lang, 'ডিভাইস থেকে ব্যানার ছবি নির্বাচন করুন', 'Select a banner photo from your device')}
                      </span>
                      <span className="text-xs text-slate-500">
                        {t(
                          lang,
                          'স্বয়ংক্রিয়ভাবে ১২৮০px এবং ১০০–২০০ KB-এ অপ্টিমাইজ করা হবে।',
                          'Automatically resized to 1280px max and compressed to 100–200 KB.'
                        )}
                      </span>
                    </div>
                  )}
                </label>

                {uploadedBannerDataUrl && (
                  <div className="space-y-2">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-44">
                      <img
                        src={uploadedBannerDataUrl}
                        alt="Uploaded banner preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {uploadedBannerMeta && (
                      <p className="text-xs font-medium text-[#116530] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{uploadedBannerMeta}</span>
                      </p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingBanner || optimizingBanner}
                        onClick={() => void handleSaveStoryBanner(uploadedBannerDataUrl)}
                        className="px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {savingBanner
                          ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                          : t(lang, 'এই ছবি সংরক্ষণ করুন', 'Save Banner Photo')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 1: Pick from Photo Gallery */}
            {bannerModalTab === 'gallery' && (
              <div className="space-y-3">
                {galleryPhotoOptions.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2">
                    <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm text-slate-600">
                      {t(
                        lang,
                        'ফটো গ্যালারিতে এখনো কোনো ছবি পাওয়া যায়নি। পাশের ট্যাব থেকে Google Drive বা সরাসরি ছবির লিংক দিন।',
                        'No photos found in the Photo Gallery yet. Switch to the Drive / Image Link tab to paste a URL.'
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => setBannerModalTab('url')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#116530] hover:underline cursor-pointer"
                    >
                      <Link2 className="w-4 h-4" />
                      {t(lang, 'লিংক পেস্ট করুন', 'Paste a Link')}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[50vh] overflow-y-auto pr-1">
                    {galleryPhotoOptions.map((photo) => {
                      const isSelected = siteConfig.storyBannerUrl === photo.primaryUrl;
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          disabled={savingBanner}
                          onClick={() => void handleSaveStoryBanner(photo.primaryUrl)}
                          className={`group relative aspect-video rounded-xl overflow-hidden border-2 text-left cursor-pointer transition-all disabled:opacity-60 ${
                            isSelected
                              ? 'border-[#116530] ring-2 ring-[#116530]/30'
                              : 'border-slate-200 hover:border-[#116530]'
                          }`}
                        >
                          <StoryThumbImage
                            primaryUrl={photo.primaryUrl}
                            fallbackUrl={photo.fallbackUrl}
                            alt={photo.albumTitle}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                          <span className="absolute bottom-1.5 left-2 right-2 text-[11px] font-medium text-white truncate">
                            {photo.albumTitle}
                          </span>
                          {isSelected && (
                            <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#116530] text-white flex items-center justify-center shadow">
                              <CheckCircle2 className="w-4 h-4" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Paste Google Drive or Direct Image URL */}
            {bannerModalTab === 'url' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {t(
                      lang,
                      'Google Drive বা ছবির লিংক দিন',
                      'Paste Google Drive or Direct Image URL'
                    )}
                  </label>
                  <input
                    type="url"
                    value={customBannerInput}
                    onChange={(e) => {
                      setCustomBannerInput(e.target.value);
                      setBannerError(null);
                    }}
                    placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                  />
                  {previewCustomResolved?.fileId && (
                    <p className="mt-1.5 text-xs font-medium text-[#116530] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      {t(
                        lang,
                        'Google Drive FILE_ID শনাক্ত হয়েছে এবং সরাসরি লোড লিংকে রূপান্তর করা হয়েছে।',
                        'Google Drive FILE_ID detected and converted to a direct reliable image link.'
                      )}
                    </p>
                  )}
                </div>

                {previewCustomResolved && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-44">
                    <StoryThumbImage
                      primaryUrl={previewCustomResolved.primaryUrl}
                      fallbackUrl={previewCustomResolved.fallbackUrl}
                      alt="Banner preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={savingBanner}
                    onClick={() => void handleSaveStoryBanner(customBannerInput)}
                    className="px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingBanner
                      ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                      : t(lang, 'সংরক্ষণ করুন', 'Save Photo')}
                  </button>
                </div>
              </div>
            )}

            {bannerError && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bannerError}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
              {siteConfig.storyBannerUrl ? (
                <button
                  type="button"
                  disabled={savingBanner}
                  onClick={() => void handleResetStoryBanner()}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-rose-700 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t(lang, 'ডিফল্টে ফিরিয়ে নিন', 'Reset to default')}
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setShowBannerModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                {t(lang, 'বন্ধ করুন', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
