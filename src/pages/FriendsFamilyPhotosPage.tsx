import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Search,
  Users,
  X,
} from 'lucide-react';
import { Language, MemberProfile } from '../types';
import { getSafeAvatarSrc, t } from '../utils/translations';
import { PrivacyLockCard } from '../components/PrivacyLockCard';
import { DriveBackupButton } from '../components/DriveBackupButton';
import { downloadImageFile } from '../utils/downloadHelper';

interface FriendsFamilyPhotosPageProps {
  lang: Language;
  members: MemberProfile[];
  allMembers?: MemberProfile[];
  canViewPrivate: boolean;
  isSignedIn: boolean;
  isAdmin?: boolean;
  onGoToLogin: () => void;
  onOpenRegister: () => void;
  onGoToMyProfile?: () => void;
}

const PAGE_SIZE = 20;
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function localizeNumber(val: number | string, lang: Language): string {
  const s = String(val);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export const FriendsFamilyPhotosPage: React.FC<FriendsFamilyPhotosPageProps> = ({
  lang,
  members,
  allMembers,
  canViewPrivate,
  isSignedIn,
  isAdmin = false,
  onGoToLogin,
  onOpenRegister,
  onGoToMyProfile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Gather approved members who have uploaded a valid family photo
  const photoEntries = useMemo(() => {
    return members
      .filter((m) => !m.isSample)
      .map((m) => ({
        member: m,
        src: getSafeAvatarSrc(m.familyPhotoUrl),
      }))
      .filter((entry): entry is { member: MemberProfile; src: string } => Boolean(entry.src));
  }, [members]);

  // Filter by name (BN/EN), nickname, or member code
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return photoEntries;
    return photoEntries.filter(({ member }) => {
      const hay = [
        member.fullNameBn,
        member.fullNameEn,
        member.nickname,
        member.memberCode,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [photoEntries, searchQuery]);

  // Reset pagination when search changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setLightboxIndex(null);
  }, [searchQuery]);

  const paginatedEntries = useMemo(
    () => filteredEntries.slice(0, visibleCount),
    [filteredEntries, visibleCount]
  );

  const remainingCount = Math.max(0, filteredEntries.length - paginatedEntries.length);

  // Keyboard navigation for full-screen lightbox
  useEffect(() => {
    if (lightboxIndex === null || filteredEntries.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? 0 : (prev + 1) % filteredEntries.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? 0
            : (prev - 1 + filteredEntries.length) % filteredEntries.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredEntries.length]);

  if (!canViewPrivate) {
    return (
      <div className="pb-16">
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'সদস্যদের পারিবারিক অ্যালবাম', "Batchmates' Family Album")}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের পারিবারিক ছবি', "Friends' Family Photos")}
          </h1>
        </div>
        <PrivacyLockCard
          lang={lang}
          titleBn="বন্ধুদের পারিবারিক ছবি সুরক্ষিত"
          titleEn="Friends' Family Photos Are Protected"
          descriptionBn="সদস্যদের পরিবারের গোপনীয়তা ও নিরাপত্তার জন্য এই গ্যালারিটি শুধুমাত্র অনুমোদিত বন্ধুদের জন্য উন্মুক্ত।"
          descriptionEn="To safeguard batchmates' families, family photos are visible only to approved members."
          isSignedIn={isSignedIn}
          onGoToLogin={onGoToLogin}
          onOpenRegister={onOpenRegister}
        />
      </div>
    );
  }

  const activeLightboxItem =
    lightboxIndex !== null ? filteredEntries[lightboxIndex] || null : null;

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24] flex items-center gap-1.5">
            <Users className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'সুরক্ষিত পারিবারিক গ্যালারি', 'Protected Family Gallery')}</span>
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের পারিবারিক ছবি', "Friends' Family Photos")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t(
              lang,
              `মোট ${localizeNumber(photoEntries.length, lang)} জন বন্ধুর পারিবারিক ছবি যুক্ত আছে`,
              `${photoEntries.length} friends' family photos available`
            )}
          </p>
        </div>

        {(isAdmin || onGoToMyProfile) && (
          <div className="flex flex-wrap items-start sm:items-end justify-start sm:justify-end gap-2.5 shrink-0">
            {isAdmin && (
              <DriveBackupButton
                lang={lang}
                members={allMembers ?? members}
                compact
              />
            )}
            {onGoToMyProfile && (
              <button
                type="button"
                onClick={onGoToMyProfile}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D95D24] hover:bg-[#B84919] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
              >
                <Camera className="w-4 h-4" />
                {t(lang, 'পারিবারিক ছবি আপলোড করুন', 'Upload Family Photo')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Privacy Notice Banner */}
      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-900">
        <Lock className="w-4 h-4 text-[#116530] shrink-0 mt-0.5" />
        <p className="leading-snug">
          {t(
            lang,
            'গোপনীয়তা সুরক্ষা: এই পাতার কোনো পারিবারিক ছবি সাধারণ সদস্যরা ডাউনলোড, সেভ বা শেয়ার করতে পারবেন না। শুধুমাত্র COC 86 পরিবারের অনুমোদিত বন্ধুদের দেখার জন্য এটি সংরক্ষিত।',
            'Privacy Protection: Family photos cannot be downloaded, saved, or shared by regular members. They are strictly for viewing by approved COC 86 batchmates.'
          )}
        </p>
      </div>

      {/* Search Box */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t(
            lang,
            'নাম বা ডাকনাম দিয়ে খুঁজুন...',
            'Search by name or nickname...'
          )}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
        />
      </div>

      {/* Grid */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 px-6 py-14 text-center space-y-3">
          <Users className="w-12 h-12 text-slate-300 mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {searchQuery.trim()
              ? t(lang, 'কোনো ছবি পাওয়া যায়নি', 'No matching photos found')
              : t(lang, 'এখনো কোনো পারিবারিক ছবি আপলোড হয়নি', 'No family photos uploaded yet')}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {searchQuery.trim()
              ? t(
                  lang,
                  'অন্য নাম বা ডাকনাম দিয়ে পুনরায় চেষ্টা করুন।',
                  'Try searching with another name or nickname.'
                )
              : t(
                  lang,
                  'আপনার প্রোফাইল এডিট করে "আমার পরিবার" ছবি আপলোড করলেই সেটি নিরাপদে এখানে দেখা যাবে।',
                  'Upload "My Family Photo" from Edit Profile and it will appear safely here.'
                )}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedEntries.map(({ member, src }, idx) => {
              const displayName =
                lang === 'bn'
                  ? member.fullNameBn || member.fullNameEn
                  : member.fullNameEn || member.fullNameBn;
              return (
                <button
                  key={member.id}
                  type="button"
                  onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                  onClick={() => setLightboxIndex(idx)}
                  className={`group bg-white rounded-2xl border border-slate-200 overflow-hidden text-left shadow-sm hover:shadow-md hover:border-[#D95D24]/60 transition-all cursor-pointer flex flex-col ${
                    !isAdmin ? 'select-none' : ''
                  }`}
                >
                  <div
                    className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden"
                    onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                  >
                    <img
                      src={src}
                      alt={displayName}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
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
                    {member.memberCode && (
                      <span className="absolute top-2.5 left-2.5 z-[2] px-2 py-0.5 rounded-md bg-[#0F294A]/80 text-[#F4A261] text-[10.5px] font-bold tabular-nums backdrop-blur-xs">
                        {member.memberCode}
                      </span>
                    )}
                    {!isAdmin && (
                      <span className="absolute top-2.5 right-2.5 z-[2] inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/60 text-white text-[10.5px] font-medium backdrop-blur-xs">
                        <Lock className="w-3 h-3" />
                        <span>{t(lang, 'সুরক্ষিত', 'Protected')}</span>
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 min-w-0">
                    <div className="text-sm sm:text-base font-semibold text-[#0F294A] truncate">
                      {displayName}
                    </div>
                    {member.nickname && (
                      <div className="text-xs font-medium text-[#116530] truncate mt-0.5">
                        {t(lang, 'ডাকনাম:', 'Nickname:')} {member.nickname}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Load More Pagination (20 photos per batch) */}
          {remainingCount > 0 && (
            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-emerald-50 border border-[#116530]/40 text-[#116530] text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                {t(
                  lang,
                  `আরও দেখুন (${localizeNumber(remainingCount, lang)}টি বাকি)`,
                  `Load More (${remainingCount} remaining)`
                )}
              </button>
            </div>
          )}
        </>
      )}

      {/* Full-Screen Protected Lightbox with Next / Previous Arrows */}
      {activeLightboxItem &&
        lightboxIndex !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/95 flex flex-col items-center justify-center p-4"
            onClick={() => setLightboxIndex(null)}
            onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
          >
            {/* Top Bar */}
            <div
              className="w-full max-w-5xl flex items-center justify-between gap-4 text-white pb-3 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <div className="text-base sm:text-lg font-bold truncate">
                  {lang === 'bn'
                    ? activeLightboxItem.member.fullNameBn || activeLightboxItem.member.fullNameEn
                    : activeLightboxItem.member.fullNameEn || activeLightboxItem.member.fullNameBn}
                </div>
                <div className="text-xs sm:text-sm text-[#F4A261] flex flex-wrap items-center gap-2 mt-0.5">
                  {activeLightboxItem.member.nickname && (
                    <span>
                      {t(lang, 'ডাকনাম:', 'Nickname:')} {activeLightboxItem.member.nickname}
                    </span>
                  )}
                  <span className="text-slate-300 tabular-nums">
                    ({localizeNumber(lightboxIndex + 1, lang)} / {localizeNumber(filteredEntries.length, lang)})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      void downloadImageFile(
                        activeLightboxItem.src,
                        `coc86-family-${activeLightboxItem.member.id}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t(lang, 'ডাউনলোড করুন', 'Download')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Image + Navigation */}
            <div
              className={`relative flex-1 w-full max-w-5xl flex items-center justify-center min-h-0 ${
                !isAdmin ? 'select-none' : ''
              }`}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
            >
              {filteredEntries.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + filteredEntries.length) % filteredEntries.length
                    )
                  }
                  aria-label={t(lang, 'আগের ছবি', 'Previous photo')}
                  className="absolute left-1 sm:left-3 z-10 p-2.5 sm:p-3 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}

              <div className="relative flex items-center justify-center max-h-[76vh] max-w-full">
                <img
                  src={activeLightboxItem.src}
                  alt={activeLightboxItem.member.fullNameEn}
                  referrerPolicy="no-referrer"
                  draggable={isAdmin ? undefined : false}
                  onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                  className={
                    isAdmin
                      ? 'max-h-[76vh] max-w-full rounded-xl object-contain shadow-2xl'
                      : 'max-h-[76vh] max-w-full rounded-xl object-contain shadow-2xl select-none pointer-events-none [-webkit-touch-callout:none]'
                  }
                />
                {!isAdmin && (
                  <div
                    className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                    onContextMenu={(e) => e.preventDefault()}
                    aria-hidden="true"
                  />
                )}
              </div>

              {filteredEntries.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % filteredEntries.length)
                  }
                  aria-label={t(lang, 'পরের ছবি', 'Next photo')}
                  className="absolute right-1 sm:right-3 z-10 p-2.5 sm:p-3 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {!isAdmin && (
              <p
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/80 text-center"
                onClick={(e) => e.stopPropagation()}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t(
                    lang,
                    'গোপনীয়তা সুরক্ষা: এই পারিবারিক ছবি ডাউনলোড বা শেয়ার করা যাবে না।',
                    'Privacy Protection: This family photo cannot be downloaded or shared.'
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
