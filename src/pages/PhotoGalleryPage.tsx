import React, { useState } from 'react';
import { ExternalLink, FolderOpen, Plus, Trash2, X, Maximize2 } from 'lucide-react';
import { Language, PhotoAlbum } from '../types';
import { HERITAGE_IMAGES } from '../data/seedData';
import { isValidSafeUrl, t } from '../utils/translations';
import { PrivacyLockCard } from '../components/PrivacyLockCard';
import { TranslateButton } from '../components/PWAInstallBanner';

interface PhotoGalleryPageProps {
  lang: Language;
  albums: PhotoAlbum[];
  canViewPrivate: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  onGoToLogin: () => void;
  onOpenRegister: () => void;
  onAddAlbum: (data: Omit<PhotoAlbum, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteAlbum: (id: string) => Promise<void>;
}

export const PhotoGalleryPage: React.FC<PhotoGalleryPageProps> = ({
  lang,
  albums,
  canViewPrivate,
  isAdmin,
  isSignedIn,
  onGoToLogin,
  onOpenRegister,
  onAddAlbum,
  onDeleteAlbum,
}) => {
  const [lightbox, setLightbox] = useState<PhotoAlbum | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [year, setYear] = useState('2026');
  const [photoCount, setPhotoCount] = useState('45');
  const [driveUrl, setDriveUrl] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [saving, setSaving] = useState(false);

  if (!canViewPrivate) {
    return (
      <div className="pb-16">
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ আর্কাইভ', 'Google Drive Archive')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ফটো গ্যালারি', 'Photo Gallery')}
          </h1>
        </div>
        <PrivacyLockCard
          lang={lang}
          titleBn="প্রাইভেট ফটো অ্যালবাম সুরক্ষিত"
          titleEn="Private Photo Gallery Is Protected"
          descriptionBn="বন্ধু ও পরিবারের ব্যক্তিগত ছবির নিরাপত্তার জন্য গুগল ড্রাইভ অ্যালবামগুলো কেবলমাত্র অনুমোদিত সদস্যদের জন্য উন্মুক্ত।"
          descriptionEn="To safeguard family and reunion photos, our Google Drive photo albums are accessible only to approved batchmates."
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
      await onAddAlbum({
        titleBn: titleBn.trim(),
        titleEn: titleEn.trim(),
        descriptionBn: descBn.trim(),
        descriptionEn: descEn.trim(),
        year: year.trim(),
        photoCount: Math.max(0, parseInt(photoCount, 10) || 0),
        driveUrl: driveUrl.trim(),
        coverImage: coverImage.trim() || HERITAGE_IMAGES.galleryVeranda,
      });
      setShowAdd(false);
      setTitleBn('');
      setTitleEn('');
      setDescBn('');
      setDescEn('');
      setDriveUrl('');
      setCoverImage('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ সংযুক্ত অ্যালবাম', 'Google Drive Linked Albums')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ফটো গ্যালারি', 'Photo Gallery')}
          </h1>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] text-white text-sm font-medium hover:bg-[#0B4120] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'নতুন ড্রাইভ অ্যালবাম যোগ করুন', 'Add Drive Album')}
          </button>
        )}
      </div>

      {/* Album Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {albums.map((album) => {
          const cover = album.coverImage && isValidSafeUrl(album.coverImage)
            ? album.coverImage
            : HERITAGE_IMAGES.heroCampus;
          return (
            <article
              key={album.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between group"
            >
              <div>
                <div
                  className="relative h-60 cursor-pointer overflow-hidden bg-slate-100"
                  onClick={() => setLightbox(album)}
                >
                  <img
                    src={cover}
                    alt={t(lang, album.titleBn, album.titleEn)}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                  <button
                    type="button"
                    aria-label="Preview photo"
                    className="absolute top-3 right-3 p-2 rounded-lg bg-slate-950/50 text-white hover:bg-slate-950/75 cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-sm text-white">
                    <span className="font-medium tabular-nums">
                      {album.year} · {album.photoCount || 0} {t(lang, 'টি ছবি', 'photos')}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                    {t(lang, album.titleBn, album.titleEn)}
                  </h2>
                  {(album.descriptionBn || album.descriptionEn) && (
                    <p className="mt-2 text-base text-slate-600 leading-relaxed">
                      {t(lang, album.descriptionBn || '', album.descriptionEn || '')}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-6 pb-6 flex items-center justify-between gap-3">
                <a
                  href={album.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium transition-colors"
                >
                  <FolderOpen className="w-4 h-4" />
                  {t(lang, 'গুগল ড্রাইভে খুলুন', 'Open in Google Drive')}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {isAdmin && (
                  <button
                    onClick={() => onDeleteAlbum(album.id)}
                    aria-label="Delete album"
                    className="p-2.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-slate-900">
              <img
                src={lightbox.coverImage || HERITAGE_IMAGES.heroCampus}
                alt={t(lang, lightbox.titleBn, lightbox.titleEn)}
                referrerPolicy="no-referrer"
                className="w-full max-h-[65vh] object-contain mx-auto"
              />
              <button
                onClick={() => setLightbox(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-slate-950/70 text-white hover:bg-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0F172A]">
                  {t(lang, lightbox.titleBn, lightbox.titleEn)}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {t(lang, lightbox.descriptionBn || '', lightbox.descriptionEn || '')}
                </p>
              </div>
              <a
                href={lightbox.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                {t(lang, 'পূর্ণ অ্যালবাম দেখুন', 'Open Full Album')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Add Album Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-8 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-[#116530]">
                {t(lang, 'নতুন গুগল ড্রাইভ ফটো অ্যালবাম', 'Add Google Drive Photo Album')}
              </h2>
              <button onClick={() => setShowAdd(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">অ্যালবামের নাম (বাংলা) *</label>
                  <input required value={titleBn} onChange={(e) => setTitleBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-semibold text-slate-700">Album Title (English) *</label>
                    <TranslateButton sourceText={titleBn} sourceLang="bn" targetLang="en" onTranslated={setTitleEn} />
                  </div>
                  <input required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Year *</label>
                  <input required value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Photo Count</label>
                  <input type="number" min={0} value={photoCount} onChange={(e) => setPhotoCount(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Google Drive Folder Link *</label>
                <input required type="url" placeholder="https://drive.google.com/drive/folders/..." value={driveUrl} onChange={(e) => setDriveUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Cover Image URL (Optional)</label>
                <input type="url" placeholder="https://..." value={coverImage} onChange={(e) => setCoverImage(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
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
                  {saving ? '...' : t(lang, 'যোগ করুন', 'Save Album')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
