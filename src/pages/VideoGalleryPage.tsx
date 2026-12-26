import React, { useEffect, useState } from 'react';
import {
  Play,
  ExternalLink,
  Plus,
  Trash2,
  X,
  Film,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Language, VideoItem } from '../types';
import { extractGoogleDriveEmbedUrl, t } from '../utils/translations';
import {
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
  onGoToLogin: () => void;
  onOpenRegister: () => void;
  onAddVideo: (data: Omit<VideoItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteVideo: (id: string) => Promise<void>;
}

export const VideoGalleryPage: React.FC<VideoGalleryPageProps> = ({
  lang,
  videos,
  canViewPrivate,
  isAdmin,
  isSignedIn,
  onGoToLogin,
  onOpenRegister,
  onAddVideo,
  onDeleteVideo,
}) => {
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [year, setYear] = useState('2026');
  const [duration, setDuration] = useState('06:00');
  const [driveUrl, setDriveUrl] = useState('');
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

  if (!canViewPrivate) {
    return (
      <div className="pb-16">
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ ভিডিও আর্কাইভ', 'Google Drive Video Archive')}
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
          descriptionEn="Reunion recordings and batch documentary videos hosted on Google Drive are accessible only to approved batchmates."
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
      const embedUrl = extractGoogleDriveEmbedUrl(driveUrl.trim()) || '';
      await onAddVideo({
        titleBn: titleBn.trim(),
        titleEn: titleEn.trim(),
        descriptionBn: descBn.trim(),
        descriptionEn: descEn.trim(),
        year: year.trim(),
        duration: duration.trim(),
        driveUrl: driveUrl.trim(),
        embedUrl,
      });
      setShowAdd(false);
      setTitleBn('');
      setTitleEn('');
      setDescBn('');
      setDescEn('');
      setDriveUrl('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ সংযুক্ত ভিডিও', 'Google Drive Linked Videos')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ভিডিও গ্যালারি', 'Video Gallery')}
          </h1>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'নতুন ভিডিও লিংক যোগ করুন', 'Add Drive Video')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {videos.map((video) => (
          <article
            key={video.id}
            className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <button
                type="button"
                onClick={() => setActiveVideo(video)}
                className="w-full h-52 bg-[#0B4120] text-white flex flex-col items-center justify-center relative group cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full bg-[#D95D24] group-hover:bg-[#B84919] flex items-center justify-center transition-colors">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
                <span className="mt-3 text-sm text-[#F4A261] font-medium tabular-nums">
                  {video.year}
                  {video.duration ? ` · ${video.duration}` : ''}
                </span>
              </button>

              <div className="p-6">
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  {t(lang, video.titleBn, video.titleEn)}
                </h2>
                {(video.descriptionBn || video.descriptionEn) && (
                  <p className="mt-2 text-base text-slate-600 leading-relaxed">
                    {t(lang, video.descriptionBn || '', video.descriptionEn || '')}
                  </p>
                )}
              </div>
            </div>

            <div className="px-6 pb-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveVideo(video)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer"
                >
                  <Film className="w-4 h-4" />
                  {t(lang, 'ভিডিও দেখুন', 'Watch')}
                </button>
                <a
                  href={video.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium"
                >
                  <ExternalLink className="w-4 h-4" />
                  Drive
                </a>
              </div>
              {isAdmin && (
                <button
                  onClick={() => onDeleteVideo(video.id)}
                  aria-label="Delete video"
                  className="p-2.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="w-full max-w-3xl bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-slate-200">
              <h3 className="font-display text-lg font-bold text-[#116530] truncate pr-4">
                {t(lang, activeVideo.titleBn, activeVideo.titleEn)}
              </h3>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeVideo.embedUrl && activeVideo.embedUrl.startsWith('https://') && !activeVideo.embedUrl.includes('Sample') && !activeVideo.embedUrl.includes('COC86') ? (
              <div className="aspect-video bg-black">
                <iframe
                  src={activeVideo.embedUrl}
                  title={activeVideo.titleEn}
                  className="w-full h-full"
                  allow="autoplay; fullscreen"
                />
              </div>
            ) : (
              <div className="p-10 bg-slate-900 text-white text-center space-y-4">
                <Film className="w-12 h-12 text-[#F4A261] mx-auto" />
                <p className="text-base text-slate-200 max-w-md mx-auto">
                  {t(
                    lang,
                    'এই ভিডিওটি গুগল ড্রাইভে সংরক্ষিত। সরাসরি প্লে করতে নিচের বাটনে ক্লিক করে গুগল ড্রাইভ ভিউয়ারে খুলুন।',
                    'This video is hosted in Google Drive. Open it directly in Google Drive to stream in full HD quality.'
                  )}
                </p>
                <a
                  href={activeVideo.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D95D24] hover:bg-[#B84919] text-white font-semibold"
                >
                  <ExternalLink className="w-4 h-4" />
                  {t(lang, 'গুগল ড্রাইভে চালান', 'Open Video in Google Drive')}
                </a>
              </div>
            )}

            <div className="p-5 bg-slate-50 text-sm text-slate-600">
              {t(lang, activeVideo.descriptionBn || '', activeVideo.descriptionEn || '')}
            </div>
          </div>
        </div>
      )}

      {/* Add Video Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-8 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-[#116530]">
                {t(lang, 'নতুন গুগল ড্রাইভ ভিডিও যোগ করুন', 'Add Google Drive Video')}
              </h2>
              <button onClick={() => setShowAdd(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">ভিডিও শিরোনাম (বাংলা) *</label>
                  <input required value={titleBn} onChange={(e) => setTitleBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-semibold text-slate-700">Video Title (English) *</label>
                    <TranslateButton sourceText={titleBn} sourceLang="bn" targetLang="en" onTranslated={setTitleEn} />
                  </div>
                  <input required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Year *</label>
                  <input required value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Duration</label>
                  <input placeholder="e.g. 08:42" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Google Drive / YouTube Link *</label>
                <input required type="url" placeholder="https://drive.google.com/file/d/.../view" value={driveUrl} onChange={(e) => setDriveUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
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
                <label className="block text-sm font-semibold text-slate-700 mb-1">বিবরণ (বাংলা)</label>
                <textarea rows={2} value={descBn} onChange={(e) => setDescBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-slate-700">Description (English)</label>
                  <TranslateButton sourceText={descBn} sourceLang="bn" targetLang="en" onTranslated={setDescEn} />
                </div>
                <textarea rows={2} value={descEn} onChange={(e) => setDescEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white font-medium cursor-pointer">
                  {saving ? '...' : t(lang, 'সংরক্ষণ করুন', 'Save Video')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
