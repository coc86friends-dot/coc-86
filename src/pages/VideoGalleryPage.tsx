import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Plus,
  Trash2,
  X,
  Film,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Share2,
  Pencil,
  ImagePlus,
  ExternalLink,
} from 'lucide-react';
import { Language, VideoItem } from '../types';
import {
  extractGoogleDriveEmbedUrl,
  extractGoogleDriveFileId,
  extractYouTubeVideoId,
  getSafeAvatarSrc,
  getVideoAutoThumbnailUrl,
  getVideoPlayerEmbedUrl,
  requestSmartTranslation,
  t,
} from '../utils/translations';
import {
  compressGeneralImage,
  formatBytesKB,
  formatBytesMB,
  optimizeVideoFile,
} from '../utils/mediaOptimizer';
import { PrivacyLockCard } from '../components/PrivacyLockCard';
import { TranslateButton } from '../components/PWAInstallBanner';

interface VideoGalleryPageProps {
  lang: Language;
  videos: VideoItem[];
  canViewPrivate: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  currentUid?: string;
  onGoToLogin: () => void;
  onOpenRegister: () => void;
  onAddVideo: (data: Omit<VideoItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateVideo: (
    id: string,
    data: Omit<VideoItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteVideo: (id: string) => Promise<void>;
  onShowToast?: (message: string) => void;
}

export const VideoGalleryPage: React.FC<VideoGalleryPageProps> = ({
  lang,
  videos,
  canViewPrivate,
  isAdmin,
  isSignedIn,
  currentUid = '',
  onGoToLogin,
  onOpenRegister,
  onAddVideo,
  onUpdateVideo,
  onDeleteVideo,
  onShowToast,
}) => {
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [driveNativeFailed, setDriveNativeFailed] = useState(false);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [showForm, setShowForm] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);

  useEffect(() => {
    setDriveNativeFailed(false);
  }, [activeVideo?.id]);

  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [year, setYear] = useState('2026');
  const [duration, setDuration] = useState('06:00');
  const [driveUrl, setDriveUrl] = useState('');
  const [externalDriveUrl, setExternalDriveUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbBusy, setThumbBusy] = useState(false);
  const [thumbInfo, setThumbInfo] = useState('');
  const [thumbError, setThumbError] = useState('');
  const [saving, setSaving] = useState(false);

  const [videoOptBusy, setVideoOptBusy] = useState(false);
  const [videoOptProgress, setVideoOptProgress] = useState(0);
  const [videoOptError, setVideoOptError] = useState('');
  const [videoOptInfo, setVideoOptInfo] = useState('');
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  useEffect(() => {
    if (!activeVideo && !showForm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeVideo) setActiveVideo(null);
        else if (showForm) closeForm();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeVideo, showForm]);

  const resetFormFields = () => {
    setEditingVideo(null);
    setTitleBn('');
    setTitleEn('');
    setDescBn('');
    setDescEn('');
    setYear('2026');
    setDuration('06:00');
    setDriveUrl('');
    setExternalDriveUrl('');
    setThumbnailUrl('');
    setThumbInfo('');
    setThumbError('');
    setVideoOptError('');
    setVideoOptInfo('');
    if (videoPreviewUrl) {
      URL.revokeObjectURL(videoPreviewUrl);
      setVideoPreviewUrl('');
    }
  };

  const openAddForm = () => {
    resetFormFields();
    setShowForm(true);
  };

  const openEditForm = (video: VideoItem) => {
    resetFormFields();
    setEditingVideo(video);
    setTitleBn(video.titleBn || '');
    setTitleEn(video.titleEn || '');
    setDescBn(video.descriptionBn || '');
    setDescEn(video.descriptionEn || '');
    setYear(video.year || '2026');
    setDuration(video.duration || '');
    setDriveUrl(video.driveUrl || '');
    setExternalDriveUrl(video.externalDriveUrl || '');
    setThumbnailUrl(video.thumbnailUrl || '');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    resetFormFields();
  };

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setThumbError('');
    setThumbInfo('');
    setThumbBusy(true);
    try {
      const compressed = await compressGeneralImage(file, {
        maxDimension: 1000,
        targetMinKB: 100,
        targetMaxKB: 200,
        skipBelowKB: 150,
      });
      setThumbnailUrl(compressed.dataUrl);
      setThumbInfo(
        `${compressed.width}×${compressed.height} · ${formatBytesKB(compressed.sizeBytes, lang)}`
      );
    } catch {
      setThumbError(
        t(
          lang,
          'থাম্বনেইল ছবি প্রক্রিয়াকরণ করা যায়নি। অনুগ্রহ করে অন্য একটি JPG/PNG ছবি দিন।',
          'Could not process this thumbnail image. Please choose another JPG/PNG image.'
        )
      );
    } finally {
      setThumbBusy(false);
    }
  };

  const handleVideoFileCheck = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVideoOptError('');
    setVideoOptInfo('');
    if (videoPreviewUrl) {
      URL.revokeObjectURL(videoPreviewUrl);
      setVideoPreviewUrl('');
    }
    setVideoOptBusy(true);
    setVideoOptProgress(0);
    try {
      const result = await optimizeVideoFile(file, (pct) => setVideoOptProgress(pct));
      if (!result.ok) {
        setVideoOptError(lang === 'bn' ? result.messageBn : result.messageEn);
        return;
      }
      const nextPreview = URL.createObjectURL(result.blob);
      setVideoPreviewUrl(nextPreview);
      const sizeStr = formatBytesMB(result.sizeBytes, lang);
      const resStr = result.width && result.height ? `${result.width}×${result.height}` : '';
      const optNote = result.compressed
        ? t(lang, ' · স্বয়ংক্রিয়ভাবে অপ্টিমাইজ হয়েছে', ' · Optimized automatically')
        : t(lang, ' · ১৫ MB সীমার মধ্যে রয়েছে', ' · Within 15 MB limit');
      setVideoOptInfo([resStr, sizeStr].filter(Boolean).join(' · ') + optNote);
    } finally {
      setVideoOptBusy(false);
    }
  };

  const handleShareVideo = async (video: VideoItem) => {
    const shareUrl = (video.driveUrl || '').trim();
    if (!shareUrl) return;
    const shareTitle = t(lang, video.titleBn || video.titleEn, video.titleEn || video.titleBn);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      } catch (err) {
        // Ignore user cancel
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      onShowToast?.(t(lang, 'ভিডিও লিংক কপি করা হয়েছে!', 'Video link copied!'));
    } catch {
      try {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        input.setAttribute('readonly', 'true');
        input.className = 'fixed -left-[9999px] opacity-0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        onShowToast?.(t(lang, 'ভিডিও লিংক কপি করা হয়েছে!', 'Video link copied!'));
      } catch {
        onShowToast?.(t(lang, 'লিংক কপি করা যায়নি।', 'Could not copy link.'));
      }
    }
  };

  if (!canViewPrivate) {
    return (
      <div className="pb-16">
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ ও ইউটিউব ভিডিও আর্কাইভ', 'Video Archive')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ভিডিও গ্যালারি', 'Video Gallery')}
          </h1>
        </div>
        <PrivacyLockCard
          lang={lang}
          titleBn="প্রাইভেট ভিডিও গ্যালারি সুরক্ষিত"
          titleEn="Private Video Gallery Is Protected"
          descriptionBn="পুনর্মিলনী ও স্মৃতিচারণমূলক ভিডিওগুলো শুধুমাত্র অনুমোদিত বন্ধুদের জন্য সংরক্ষিত।"
          descriptionEn="Reunion recordings and batch documentary videos are accessible only to approved batchmates."
          isSignedIn={isSignedIn}
          onGoToLogin={onGoToLogin}
          onOpenRegister={onOpenRegister}
        />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanUrl = driveUrl.trim();
      const embedUrl = extractGoogleDriveEmbedUrl(cleanUrl) || '';
      const cleanTitleBn = titleBn.trim();
      let cleanTitleEn = titleEn.trim();
      const cleanDescBn = descBn.trim();
      let cleanDescEn = descEn.trim();

      if (cleanTitleBn && !cleanTitleEn) {
        const translated = await requestSmartTranslation(cleanTitleBn, 'bn', 'en');
        cleanTitleEn = (translated || cleanTitleBn).trim();
      }
      if (cleanDescBn && !cleanDescEn) {
        const translated = await requestSmartTranslation(cleanDescBn, 'bn', 'en');
        cleanDescEn = (translated || cleanDescBn).trim();
      }

      const payload: Omit<VideoItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'> = {
        titleBn: cleanTitleBn || cleanTitleEn,
        titleEn: cleanTitleEn || cleanTitleBn,
        descriptionBn: cleanDescBn,
        descriptionEn: cleanDescEn,
        year: year.trim(),
        duration: duration.trim(),
        driveUrl: cleanUrl,
        embedUrl,
        externalDriveUrl: externalDriveUrl.trim(),
        thumbnailUrl: thumbnailUrl.trim(),
      };

      if (editingVideo) {
        await onUpdateVideo(editingVideo.id, payload);
      } else {
        await onAddVideo(payload);
      }
      closeForm();
    } finally {
      setSaving(false);
    }
  };

  const formAutoThumb = getVideoAutoThumbnailUrl(driveUrl);
  const formPreviewThumb = getSafeAvatarSrc(thumbnailUrl) || formAutoThumb;
  const activeEmbedUrl = activeVideo
    ? getVideoPlayerEmbedUrl(activeVideo.driveUrl, activeVideo.embedUrl)
    : null;

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'ইউটিউব ও গুগল ড্রাইভ ভিডিও সংগ্রহ', 'YouTube & Google Drive Videos')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ভিডিও গ্যালারি', 'Video Gallery')}
          </h1>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'নতুন ভিডিও লিংক যোগ করুন', 'Add Video')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {videos.map((video) => {
          const customThumb = getSafeAvatarSrc(video.thumbnailUrl);
          const autoThumb = getVideoAutoThumbnailUrl(video.driveUrl);
          const thumbSrc = customThumb || autoThumb;
          const thumbKey = `${video.id}::${thumbSrc || ''}`;
          const showThumbImage = Boolean(thumbSrc && !failedThumbs[thumbKey]);
          const canManage = isAdmin || (Boolean(currentUid) && video.authorUid === currentUid);

          const ytId =
            extractYouTubeVideoId(video.driveUrl) ||
            extractYouTubeVideoId(video.embedUrl || '');
          const driveId = !ytId
            ? extractGoogleDriveFileId(video.driveUrl) ||
              extractGoogleDriveFileId(video.embedUrl || '')
            : null;
          const isYouTube = Boolean(ytId);
          const isDrive =
            !isYouTube &&
            (Boolean(driveId) ||
              video.driveUrl.includes('drive.google.com') ||
              (video.embedUrl || '').includes('drive.google.com'));
          const rawCustomDrive = (video.externalDriveUrl || '').trim();
          const customDriveId = rawCustomDrive ? extractGoogleDriveFileId(rawCustomDrive) : null;
          const driveHref = rawCustomDrive
            ? customDriveId
              ? `https://drive.google.com/file/d/${customDriveId}/preview`
              : rawCustomDrive
            : isDrive
            ? driveId
              ? `https://drive.google.com/file/d/${driveId}/preview`
              : video.driveUrl
            : null;
          const showDriveButton = Boolean(driveHref);

          return (
            <article
              key={video.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
            >
              <div>
                <button
                  type="button"
                  onClick={() => setActiveVideo(video)}
                  aria-label={t(
                    lang,
                    `${video.titleBn || video.titleEn} দেখুন`,
                    `Watch ${video.titleEn || video.titleBn}`
                  )}
                  className="relative block aspect-video w-full bg-[#0B4120] overflow-hidden cursor-pointer group"
                >
                  {showThumbImage ? (
                    <>
                      <img
                        src={thumbSrc!}
                        alt={t(lang, video.titleBn || video.titleEn, video.titleEn || video.titleBn)}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedThumbs((prev) => ({ ...prev, [thumbKey]: true }))
                        }
                        className="w-full h-full object-cover block group-hover:scale-105 transition-transform duration-300"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent group-hover:from-black/75 transition-colors pointer-events-none"
                      />
                    </>
                  ) : null}

                  <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-black/55 group-hover:bg-[#D95D24] border-2 border-white/80 group-hover:border-white group-hover:scale-105 flex items-center justify-center shadow-lg backdrop-blur-xs transition-all">
                      <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5 text-white" />
                    </div>
                  </div>

                  {(video.year || video.duration) && (
                    <span className="absolute bottom-3 left-3 z-20 px-2.5 py-1 rounded-md bg-black/75 text-[#F4A261] text-xs font-semibold tabular-nums backdrop-blur-xs pointer-events-none">
                      {video.year}
                      {video.year && video.duration ? ' · ' : ''}
                      {video.duration}
                    </span>
                  )}
                </button>

                <div className="p-5 sm:p-6">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#0F172A] leading-snug">
                    {t(lang, video.titleBn || video.titleEn, video.titleEn || video.titleBn)}
                  </h2>
                  {(video.descriptionBn || video.descriptionEn) && (
                    <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                      {t(lang, video.descriptionBn || video.descriptionEn || '', video.descriptionEn || video.descriptionBn || '')}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 sm:px-6 pb-5 sm:pb-6 flex items-center justify-between gap-2.5">
                <div className={`flex flex-wrap items-center gap-2 ${!showDriveButton && !canManage ? 'flex-1' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(video)}
                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      !showDriveButton && !canManage ? 'w-full' : ''
                    }`}
                  >
                    <Film className="w-4 h-4 shrink-0" />
                    <span>{t(lang, 'ভিডিও দেখুন', 'Watch Video')}</span>
                  </button>
                  {showDriveButton && driveHref && (
                    <a
                      href={driveHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>{t(lang, 'Drive-এ দেখুন', 'View on Drive')}</span>
                    </a>
                  )}
                </div>

                {canManage && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(video)}
                      aria-label={t(lang, 'ভিডিও এডিট করুন', 'Edit video')}
                      title={t(lang, 'এডিট করুন', 'Edit')}
                      className="p-2.5 rounded-lg text-slate-500 hover:text-[#116530] hover:bg-emerald-50 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteVideo(video.id)}
                      aria-label={t(lang, 'ভিডিও মুছুন', 'Delete video')}
                      title={t(lang, 'মুছুন', 'Delete')}
                      className="p-2.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Responsive 16:9 In-App Video Player Modal */}
      {activeVideo &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/85 p-2 sm:p-4"
            onClick={() => setActiveVideo(null)}
          >
            <div
              className="w-[96vw] max-w-3xl bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[94dvh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-slate-200 bg-white shrink-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#116530] truncate">
                  {t(
                    lang,
                    activeVideo.titleBn || activeVideo.titleEn,
                    activeVideo.titleEn || activeVideo.titleBn
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {(() => {
                const modalYtId =
                  extractYouTubeVideoId(activeVideo.driveUrl) ||
                  extractYouTubeVideoId(activeVideo.embedUrl || '');
                const modalDriveId = !modalYtId
                  ? extractGoogleDriveFileId(activeVideo.driveUrl) ||
                    extractGoogleDriveFileId(activeVideo.embedUrl || '')
                  : null;
                const isRealDriveId =
                  Boolean(modalDriveId) &&
                  !modalDriveId!.includes('Sample') &&
                  !modalDriveId!.includes('COC86');
                const modalPoster =
                  getSafeAvatarSrc(activeVideo.thumbnailUrl) ||
                  getVideoAutoThumbnailUrl(activeVideo.driveUrl) ||
                  undefined;

                if (isRealDriveId && !driveNativeFailed) {
                  const primaryStream = `https://drive.usercontent.google.com/download?id=${modalDriveId}&export=download&confirm=t`;
                  const secondaryStream = `https://drive.google.com/uc?export=download&id=${modalDriveId}`;
                  return (
                    <div className="w-full aspect-video min-h-[250px] sm:min-h-[430px] bg-black shrink-0 flex items-center justify-center">
                      <video
                        key={`drive-native-${modalDriveId}`}
                        controls
                        playsInline
                        preload="metadata"
                        poster={modalPoster}
                        onError={() => setDriveNativeFailed(true)}
                        className="w-full h-full object-contain bg-black"
                      >
                        <source src={primaryStream} type="video/mp4" />
                        <source
                          src={secondaryStream}
                          type="video/mp4"
                          onError={() => setDriveNativeFailed(true)}
                        />
                      </video>
                    </div>
                  );
                }

                const fallbackIframeUrl =
                  (isRealDriveId
                    ? `https://drive.google.com/file/d/${modalDriveId}/preview`
                    : null) || activeEmbedUrl;

                if (fallbackIframeUrl) {
                  return (
                    <div className="w-full aspect-video min-h-[250px] sm:min-h-[430px] bg-black shrink-0">
                      <iframe
                        src={fallbackIframeUrl}
                        title={activeVideo.titleEn || activeVideo.titleBn}
                        className="w-full h-full border-0"
                        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                      />
                    </div>
                  );
                }

                return null;
              })() || (
                <div className="w-full aspect-video min-h-[250px] sm:min-h-[430px] bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <Film className="w-12 h-12 text-[#F4A261]" />
                  <p className="text-sm sm:text-base text-slate-200 max-w-md">
                    {t(
                      lang,
                      'এই ভিডিওটির এমবেড লিংক পাওয়া যায়নি। দয়া করে সঠিক YouTube বা Google Drive ভিডিও লিংক ব্যবহার করুন।',
                      'An embeddable player URL could not be generated for this link. Please use a valid YouTube or Google Drive video link.'
                    )}
                  </p>
                </div>
              )}

              <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-y-auto">
                <p className="text-sm text-slate-600 leading-relaxed min-w-0">
                  {t(
                    lang,
                    activeVideo.descriptionBn || activeVideo.descriptionEn || '',
                    activeVideo.descriptionEn || activeVideo.descriptionBn || ''
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => void handleShareVideo(activeVideo)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'লিংক শেয়ার', 'Share Link')}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Add / Edit Video Modal */}
      {showForm &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
            onClick={closeForm}
          >
            <div
              className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-8 max-h-[90dvh] overflow-y-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#116530]">
                  {editingVideo
                    ? t(lang, 'ভিডিও তথ্য এডিট করুন', 'Edit Video')
                    : t(lang, 'নতুন ভিডিও যোগ করুন', 'Add New Video')}
                </h2>
                <button
                  type="button"
                  onClick={closeForm}
                  aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t(lang, 'ভিডিও শিরোনাম (বাংলা) *', 'Video Title (Bengali) *')}
                    </label>
                    <input
                      required
                      value={titleBn}
                      onChange={(e) => setTitleBn(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        Video Title (English)
                      </label>
                      <TranslateButton
                        sourceText={titleBn}
                        sourceLang="bn"
                        targetLang="en"
                        onTranslated={setTitleEn}
                      />
                    </div>
                    <input
                      placeholder={t(lang, 'ফাঁকা রাখলে স্বয়ংক্রিয় অনুবাদ হবে', 'Auto-translated if left blank')}
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t(lang, 'বছর (Year) *', 'Year *')}
                    </label>
                    <input
                      required
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t(lang, 'সময়কাল (Duration)', 'Duration')}
                    </label>
                    <input
                      placeholder="e.g. 08:42"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t(
                        lang,
                        'ভিডিও প্লে লিংক * (YouTube বা Google Drive)',
                        'Video Play URL * (YouTube or Google Drive)'
                      )}
                    </label>
                    <input
                      required
                      type="url"
                      placeholder="https://www.youtube.com/watch?v=... or https://drive.google.com/file/d/.../view"
                      value={driveUrl}
                      onChange={(e) => setDriveUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      {t(
                        lang,
                        'এই লিংকটি অ্যাপের ভিডিও প্লেয়ার মডালের ভেতরে সরাসরি চলবে।',
                        'This link plays directly inside the in-app Video Player modal.'
                      )}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t(
                        lang,
                        'Google Drive ডাউনলোড / ভিউ লিংক (ঐচ্ছিক)',
                        'Google Drive Download / View Link (Optional)'
                      )}
                    </label>
                    <input
                      type="url"
                      placeholder="https://drive.google.com/file/d/.../view"
                      value={externalDriveUrl}
                      onChange={(e) => setExternalDriveUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      {t(
                        lang,
                        'ফাঁকা না থাকলে কার্ডে "Drive-এ দেখুন" বাটন দেখানো হবে (YouTube ভিডিওতে ফাঁকা রাখলে বাটনটি লুকানো থাকবে)।',
                        'When filled (or if the primary link is Google Drive), cards display the "View on Drive" button. Leave blank for YouTube-only videos to hide the button.'
                      )}
                    </p>
                  </div>
                </div>

                {/* Optional Custom Thumbnail Upload (100–200 KB compressor) */}
                <div className="rounded-xl bg-emerald-50/50 border border-emerald-200/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#0F294A]">
                        {t(
                          lang,
                          'কাস্টম থাম্বনেইল ছবি আপলোড (ঐচ্ছিক)',
                          'Custom Thumbnail Image (Optional)'
                        )}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {t(
                          lang,
                          'ফাঁকা রাখলে YouTube বা Google Drive থেকে থাম্বনেইল স্বয়ংক্রিয়ভাবে নেওয়া হবে। আপলোড করলে ১০০–২০০ KB-তে কমপ্রেস হবে।',
                          'Leave blank to fetch the thumbnail automatically from YouTube or Google Drive. Uploaded images are compressed to 100–200 KB.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-300 text-[#116530] text-xs font-semibold cursor-pointer">
                        {thumbBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {thumbBusy
                            ? t(lang, 'প্রক্রিয়াকরণ...', 'Compressing...')
                            : thumbnailUrl
                            ? t(lang, 'ছবি বদলান', 'Replace')
                            : t(lang, 'ছবি বাছুন', 'Choose Image')}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={thumbBusy}
                          onChange={handleThumbUpload}
                          className="hidden"
                        />
                      </label>
                      {thumbnailUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setThumbnailUrl('');
                            setThumbInfo('');
                            setThumbError('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                        >
                          {t(lang, 'মুছুন', 'Remove')}
                        </button>
                      )}
                    </div>
                  </div>

                  {thumbError && (
                    <p className="text-xs text-rose-700 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{thumbError}</span>
                    </p>
                  )}

                  {thumbInfo && (
                    <p className="text-xs font-medium text-[#116530] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{thumbInfo}</span>
                    </p>
                  )}

                  {formPreviewThumb && (
                    <div className="space-y-1">
                      <div className="aspect-video w-full max-w-xs rounded-lg overflow-hidden border border-slate-200 bg-[#0B4120]">
                        <img
                          src={formPreviewThumb}
                          alt={t(lang, 'থাম্বনেইল প্রিভিউ', 'Thumbnail preview')}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {thumbnailUrl
                          ? t(lang, 'কাস্টম থাম্বনেইল প্রিভিউ', 'Custom thumbnail preview')
                          : t(
                              lang,
                              'লিংক থেকে স্বয়ংক্রিয় থাম্বনেইল প্রিভিউ',
                              'Auto-fetched thumbnail preview from video link'
                            )}
                      </p>
                    </div>
                  )}
                </div>

                {/* Existing Video File Size Check & Optimizer */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F294A]">
                        {t(lang, 'ভিডিও ফাইল সাইজ যাচাই ও অপ্টিমাইজ (সর্বোচ্চ ১৫ MB)', 'Check & Optimize Video File (Max 15 MB)')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {t(
                          lang,
                          '৭২০p/৪৮০p (১–১.৫ Mbps) লক্ষ্যমাত্রায় কমপ্রেস করা হবে। বড় ভিডিওর জন্য Google Drive বা YouTube লিংক ব্যবহার করুন।',
                          'Targets 720p/480p (1–1.5 Mbps). Use a Google Drive or YouTube link for videos over 15 MB.'
                        )}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-300 text-[#116530] text-xs font-semibold cursor-pointer shrink-0">
                      {videoOptBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {videoOptBusy
                          ? t(lang, `অপ্টিমাইজ হচ্ছে... ${videoOptProgress}%`, `Optimizing... ${videoOptProgress}%`)
                          : t(lang, 'ভিডিও বাছুন', 'Select Video')}
                      </span>
                      <input
                        type="file"
                        accept="video/*"
                        disabled={videoOptBusy}
                        onChange={handleVideoFileCheck}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {videoOptInfo && (
                    <p className="text-xs font-medium text-[#116530] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{videoOptInfo}</span>
                    </p>
                  )}
                  {videoOptError && (
                    <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{videoOptError}</span>
                    </div>
                  )}
                  {videoPreviewUrl && (
                    <video
                      src={videoPreviewUrl}
                      controls
                      className="w-full max-h-48 rounded-lg bg-black border border-slate-200"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t(lang, 'বিবরণ (বাংলা)', 'Description (Bengali)')}
                  </label>
                  <textarea
                    rows={2}
                    value={descBn}
                    onChange={(e) => setDescBn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-semibold text-slate-700">
                      Description (English)
                    </label>
                    <TranslateButton
                      sourceText={descBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setDescEn}
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder={t(lang, 'ফাঁকা রাখলে স্বয়ংক্রিয় অনুবাদ হবে', 'Auto-translated if left blank')}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
                  >
                    {t(lang, 'বাতিল', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || thumbBusy}
                    className="px-5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {saving
                      ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                      : editingVideo
                      ? t(lang, 'আপডেট সংরক্ষণ করুন', 'Save Changes')
                      : t(lang, 'সংরক্ষণ করুন', 'Save Video')}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
