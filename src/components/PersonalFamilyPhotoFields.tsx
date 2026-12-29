import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  Users,
  X,
  ZoomIn,
  CheckCircle2,
  AlertCircle,
  Download,
  Lock,
} from 'lucide-react';
import { Language } from '../types';
import { getSafeAvatarSrc, t } from '../utils/translations';
import { compressGeneralImage, formatBytesKB } from '../utils/mediaOptimizer';
import { deleteMemberPhoto, uploadMemberPhoto } from '../utils/memberStorage';
import { downloadImageFile } from '../utils/downloadHelper';
import { rememberPhotoBase64 } from '../utils/driveBackup';

interface PersonalFamilyPhotoFieldsProps {
  lang: Language;
  memberId?: string;
  isAdmin?: boolean;
  singlePhotoUrl: string;
  familyPhotoUrl: string;
  onChangeSinglePhoto: (url: string) => void;
  onChangeFamilyPhoto: (url: string) => void;
  onBusyChange?: (busy: boolean) => void;
}

export const PersonalFamilyPhotoFields: React.FC<PersonalFamilyPhotoFieldsProps> = ({
  lang,
  memberId,
  isAdmin = false,
  singlePhotoUrl,
  familyPhotoUrl,
  onChangeSinglePhoto,
  onChangeFamilyPhoto,
  onBusyChange,
}) => {
  const [singleBusy, setSingleBusy] = useState(false);
  const [familyBusy, setFamilyBusy] = useState(false);
  const [singleMeta, setSingleMeta] = useState('');
  const [familyMeta, setFamilyMeta] = useState('');
  const [singleError, setSingleError] = useState('');
  const [familyError, setFamilyError] = useState('');
  const [lightbox, setLightbox] = useState<{ src: string; title: string; isFamily?: boolean } | null>(null);

  useEffect(() => {
    onBusyChange?.(singleBusy || familyBusy);
  }, [singleBusy, familyBusy, onBusyChange]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const handleUpload = async (
    kind: 'single' | 'family',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isSingle = kind === 'single';
    const setBusy = isSingle ? setSingleBusy : setFamilyBusy;
    const setMeta = isSingle ? setSingleMeta : setFamilyMeta;
    const setError = isSingle ? setSingleError : setFamilyError;
    const onChange = isSingle ? onChangeSinglePhoto : onChangeFamilyPhoto;

    setError('');
    setMeta('');
    setBusy(true);
    try {
      const processed = await compressGeneralImage(file, {
        maxDimension: 800,
        targetMinKB: 40,
        targetMaxKB: 140,
        strictMaxKB: 145,
        skipBelowKB: 110,
        maxQuality: 0.72,
      });

      const uploaded = await uploadMemberPhoto(memberId, kind, processed);
      rememberPhotoBase64(uploaded.url, processed.dataUrl);
      onChange(uploaded.url);
      const sizeText = formatBytesKB(processed.sizeBytes, lang);
      const dimText = `${processed.width}×${processed.height}px`;
      setMeta(`${dimText} · ${sizeText}`);
    } catch {
      setError(
        t(
          lang,
          'ছবিটি অপ্টিমাইজ বা আপলোড করা যায়নি। অন্য একটি JPG/PNG/WebP ছবি নির্বাচন করুন।',
          'Could not optimize or upload this photo. Please try another JPG, PNG, or WebP image.'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (kind: 'single' | 'family') => {
    const isSingle = kind === 'single';
    const currentUrl = isSingle ? singlePhotoUrl : familyPhotoUrl;
    const onChange = isSingle ? onChangeSinglePhoto : onChangeFamilyPhoto;
    const setMeta = isSingle ? setSingleMeta : setFamilyMeta;
    const setError = isSingle ? setSingleError : setFamilyError;

    setError('');
    setMeta('');
    onChange('');
    await deleteMemberPhoto(memberId, kind, currentUrl);
  };

  const singleSrc = getSafeAvatarSrc(singlePhotoUrl);
  const familySrc = getSafeAvatarSrc(familyPhotoUrl);

  return (
    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="text-base font-bold text-[#0F294A] flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-[#116530] shrink-0" />
          <span>{t(lang, 'আমার একক ছবি ও আমার পরিবার', 'My Single Photo & My Family')}</span>
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          {t(
            lang,
            'আপনার এবং আপনার পরিবারের একটি করে সেরা ছবি আপলোড করুন।',
            'Upload one best photo of yourself and one of your family.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Slot 1: My Single Photo */}
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#0F294A] truncate">
                {t(lang, 'আমার একক ছবি', 'My Single Photo')}
              </div>
              <div className="text-[11px] text-slate-500">
                {t(
                  lang,
                  'বন্ধুদের একক ছবি গ্যালারিতে দেখা যাবে (সর্বোচ্চ ১টি)',
                  "Shown in Friends' Single Photos (max 1)"
                )}
              </div>
            </div>
          </div>

          {singleSrc ? (
            <div className="relative group aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
              <img
                src={singleSrc}
                alt={t(lang, 'আমার একক ছবি', 'My Single Photo')}
                loading="lazy"
                className="w-full h-full object-cover object-top"
              />
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: singleSrc,
                    title: t(lang, 'আমার একক ছবি', 'My Single Photo'),
                  })
                }
                aria-label={t(lang, 'বড় করে দেখুন', 'Enlarge photo')}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-950/60 hover:bg-slate-950/80 text-white cursor-pointer transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="aspect-[4/3] rounded-lg border-2 border-dashed border-slate-300 hover:border-[#116530] bg-slate-50/70 flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                disabled={singleBusy}
                onChange={(e) => void handleUpload('single', e)}
                className="hidden"
              />
              {singleBusy ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin text-[#116530]" />
                  <span className="text-xs font-semibold text-[#116530]">
                    {t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing photo...')}
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-[#116530]" />
                  <span className="text-xs font-semibold text-[#0F294A]">
                    {t(lang, 'একক ছবি নির্বাচন করুন', 'Choose Single Photo')}
                  </span>
                  <span className="text-[10.5px] text-slate-500">
                    {t(lang, '১০০০px · ১০০–২০০ KB', '1000px · 100–200 KB')}
                  </span>
                </>
              )}
            </label>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-xs font-semibold cursor-pointer transition-colors">
              {singleBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {singleBusy
                  ? t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing...')
                  : singleSrc
                  ? t(lang, 'পরিবর্তন করুন', 'Replace')
                  : t(lang, 'আপলোড করুন', 'Upload')}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={singleBusy}
                onChange={(e) => void handleUpload('single', e)}
                className="hidden"
              />
            </label>
            {singleSrc && (
              <button
                type="button"
                disabled={singleBusy}
                onClick={() => void handleDelete('single')}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t(lang, 'মুছুন', 'Delete')}
              </button>
            )}
          </div>

          {singleMeta && !singleBusy && (
            <p className="text-[11px] font-medium text-[#116530] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{singleMeta}</span>
            </p>
          )}
          {singleError && (
            <p className="text-[11px] text-rose-700 flex items-start gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{singleError}</span>
            </p>
          )}
        </div>

        {/* Slot 2: My Family Photo */}
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#0F294A] truncate flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#D95D24] shrink-0" />
                <span>{t(lang, 'আমার পরিবার', 'My Family Photo')}</span>
              </div>
              <div className="text-[11px] text-slate-500">
                {t(
                  lang,
                  'আপনার প্রোফাইল কার্ডে প্রদর্শিত হবে (সর্বোচ্চ ১টি)',
                  'Displayed in your member profile (max 1)'
                )}
              </div>
            </div>
          </div>

          {familySrc ? (
            <div
              className="relative group aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 select-none"
              onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
            >
              <img
                src={familySrc}
                alt={t(lang, 'আমার পরিবার', 'My Family Photo')}
                loading="lazy"
                draggable={isAdmin ? undefined : false}
                onContextMenu={!isAdmin ? (e) => e.preventDefault() : undefined}
                className={
                  isAdmin
                    ? 'w-full h-full object-cover'
                    : 'w-full h-full object-cover select-none pointer-events-none [-webkit-touch-callout:none]'
                }
              />
              {!isAdmin && (
                <div
                  className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                  onContextMenu={(e) => e.preventDefault()}
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: familySrc,
                    title: t(lang, 'আমার পরিবার', 'My Family Photo'),
                    isFamily: true,
                  })
                }
                aria-label={t(lang, 'বড় করে দেখুন', 'Enlarge photo')}
                className="absolute top-2 right-2 z-[2] p-1.5 rounded-full bg-slate-950/60 hover:bg-slate-950/80 text-white cursor-pointer transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="aspect-[4/3] rounded-lg border-2 border-dashed border-slate-300 hover:border-[#D95D24] bg-slate-50/70 flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                disabled={familyBusy}
                onChange={(e) => void handleUpload('family', e)}
                className="hidden"
              />
              {familyBusy ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin text-[#D95D24]" />
                  <span className="text-xs font-semibold text-[#D95D24]">
                    {t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing photo...')}
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-[#D95D24]" />
                  <span className="text-xs font-semibold text-[#0F294A]">
                    {t(lang, 'পরিবারের ছবি নির্বাচন করুন', 'Choose Family Photo')}
                  </span>
                  <span className="text-[10.5px] text-slate-500">
                    {t(lang, '১২০০px · ১০০–২০০ KB', '1200px · 100–200 KB')}
                  </span>
                </>
              )}
            </label>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D95D24] hover:bg-[#B84919] text-white text-xs font-semibold cursor-pointer transition-colors">
              {familyBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {familyBusy
                  ? t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing...')
                  : familySrc
                  ? t(lang, 'পরিবর্তন করুন', 'Replace')
                  : t(lang, 'আপলোড করুন', 'Upload')}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={familyBusy}
                onChange={(e) => void handleUpload('family', e)}
                className="hidden"
              />
            </label>
            {familySrc && (
              <button
                type="button"
                disabled={familyBusy}
                onClick={() => void handleDelete('family')}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t(lang, 'মুছুন', 'Delete')}
              </button>
            )}
          </div>

          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11.5px] font-medium text-emerald-900 leading-snug">
            {t(
              lang,
              '🔒 গোপনীয়তা সুরক্ষা: কোনো পারিবারিক ছবি সাধারণ সদস্যদের ডাউনলোড, সেভ বা শেয়ার করার অপশন নেই, তাই নিশ্চিন্তে আপলোড করতে পারেন।',
              '🔒 Privacy Protection: Regular members have no option to download, save, or share any family photo, so you can upload with peace of mind.'
            )}
          </div>

          {familyMeta && !familyBusy && (
            <p className="text-[11px] font-medium text-[#116530] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{familyMeta}</span>
            </p>
          )}
          {familyError && (
            <p className="text-[11px] text-rose-700 flex items-start gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{familyError}</span>
            </p>
          )}
        </div>
      </div>

      {/* Preview Lightbox */}
      {lightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/90 flex flex-col items-center justify-center p-4"
            onClick={() => setLightbox(null)}
          >
            <div
              className="w-full max-w-4xl flex items-center justify-between gap-3 text-white pb-3"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-base font-semibold truncate">{lightbox.title}</span>
              <div className="flex items-center gap-2 shrink-0">
                {lightbox.isFamily && isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      void downloadImageFile(
                        lightbox.src,
                        `coc86-family-${memberId || 'member'}`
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
                  onClick={() => setLightbox(null)}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div
              className={`relative flex items-center justify-center max-h-[80vh] max-w-full ${
                lightbox.isFamily && !isAdmin ? 'select-none' : ''
              }`}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={
                lightbox.isFamily && !isAdmin ? (e) => e.preventDefault() : undefined
              }
            >
              <img
                src={lightbox.src}
                alt={lightbox.title}
                draggable={lightbox.isFamily && !isAdmin ? false : undefined}
                onContextMenu={
                  lightbox.isFamily && !isAdmin ? (e) => e.preventDefault() : undefined
                }
                className={
                  lightbox.isFamily && !isAdmin
                    ? 'max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl select-none pointer-events-none [-webkit-touch-callout:none]'
                    : 'max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl'
                }
              />
              {lightbox.isFamily && !isAdmin && (
                <div
                  className="absolute inset-0 z-[1] bg-transparent select-none [-webkit-touch-callout:none]"
                  onContextMenu={(e) => e.preventDefault()}
                  aria-hidden="true"
                />
              )}
            </div>
            {lightbox.isFamily && !isAdmin && (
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
