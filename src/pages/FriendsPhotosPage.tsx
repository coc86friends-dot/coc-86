import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Search,
  UserSquare2,
  X,
} from 'lucide-react';
import { Language, MemberProfile } from '../types';
import { getSafeAvatarSrc, t } from '../utils/translations';
import { PrivacyLockCard } from '../components/PrivacyLockCard';
import { DriveBackupButton } from '../components/DriveBackupButton';

interface FriendsPhotosPageProps {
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

export const FriendsPhotosPage: React.FC<FriendsPhotosPageProps> = ({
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

  // Gather approved members who have uploaded a valid single photo
  const photoEntries = useMemo(() => {
    return members
      .filter((m) => !m.isSample)
      .map((m) => ({
        member: m,
        src: getSafeAvatarSrc(m.singlePhotoUrl),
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
            {t(lang, 'সদস্যদের ব্যক্তিগত পোর্ট্রেট সংগ্রহ', 'Batchmates Portrait Collection')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের একক ছবি', "Friends' Single Photos")}
          </h1>
        </div>
        <PrivacyLockCard
          lang={lang}
          titleBn="বন্ধুদের একক ছবি সুরক্ষিত"
          titleEn="Friends' Single Photos Are Protected"
          descriptionBn="সদস্যদের ব্যক্তিগত ছবির নিরাপত্তার জন্য এই গ্যালারিটি শুধুমাত্র অনুমোদিত বন্ধুদের জন্য উন্মুক্ত।"
          descriptionEn="To safeguard batchmates' privacy, single portrait photos are visible only to approved members."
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
            <UserSquare2 className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'সদস্যদের পোর্ট্রেট গ্যালারি', 'Member Portrait Gallery')}</span>
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'বন্ধুদের একক ছবি', "Friends' Single Photos")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t(
              lang,
              `মোট ${localizeNumber(photoEntries.length, lang)} জন বন্ধুর একক ছবি যুক্ত আছে`,
              `${photoEntries.length} friends' single photos available`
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
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
              >
                <Camera className="w-4 h-4" />
                {t(lang, 'আমার ছবি আপলোড করুন', 'Upload My Photo')}
              </button>
            )}
          </div>
        )}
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
          <UserSquare2 className="w-12 h-12 text-slate-300 mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {searchQuery.trim()
              ? t(lang, 'কোনো ছবি পাওয়া যায়নি', 'No matching photos found')
              : t(lang, 'এখনো কোনো একক ছবি আপলোড হয়নি', 'No single photos uploaded yet')}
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
                  'আপনার প্রোফাইল এডিট করে "আমার একক ছবি" আপলোড করলেই সেটি এখানে স্বয়ংক্রিয়ভাবে দেখা যাবে।',
                  'Upload "My Single Photo" from Edit Profile and it will automatically appear here.'
                )}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-5">
            {paginatedEntries.map(({ member, src }, idx) => {
              const displayName =
                lang === 'bn'
                  ? member.fullNameBn || member.fullNameEn
                  : member.fullNameEn || member.fullNameBn;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group bg-white rounded-2xl border border-slate-200 overflow-hidden text-left shadow-sm hover:shadow-md hover:border-[#116530]/60 transition-all cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[4/5] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={src}
                      alt={displayName}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                    {member.memberCode && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#0F294A]/80 text-[#F4A261] text-[10.5px] font-bold tabular-nums backdrop-blur-xs">
                        {member.memberCode}
                      </span>
                    )}
                  </div>
                  <div className="p-3 min-w-0">
                    <div className="text-sm font-semibold text-[#0F294A] truncate">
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

      {/* Full-Screen Lightbox with Next / Previous Arrows */}
      {activeLightboxItem &&
        lightboxIndex !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/95 flex flex-col items-center justify-center p-4"
            onClick={() => setLightboxIndex(null)}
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
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image + Navigation */}
            <div
              className="relative flex-1 w-full max-w-5xl flex items-center justify-center min-h-0"
              onClick={(e) => e.stopPropagation()}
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

              <img
                src={activeLightboxItem.src}
                alt={activeLightboxItem.member.fullNameEn}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] max-w-full rounded-xl object-contain shadow-2xl"
              />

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
          </div>,
          document.body
        )}
    </div>
  );
};
