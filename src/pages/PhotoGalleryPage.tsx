import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Images,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
  AlertCircle,
  Upload,
  Loader2,
} from 'lucide-react';
import { Language, PhotoAlbum } from '../types';
import { HERITAGE_IMAGES } from '../data/seedData';
import { isValidSafeUrl, requestSmartTranslation, t } from '../utils/translations';
import { compressGeneralImage, formatBytesKB } from '../utils/mediaOptimizer';
import { PrivacyLockCard } from '../components/PrivacyLockCard';
import { TranslateButton } from '../components/PWAInstallBanner';

interface PhotoGalleryPageProps {
  lang: Language;
  albums: PhotoAlbum[];
  canViewPrivate: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  currentUid?: string;
  onGoToLogin: () => void;
  onOpenRegister: () => void;
  onAddAlbum: (data: Omit<PhotoAlbum, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateAlbum: (
    id: string,
    data: Omit<PhotoAlbum, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteAlbum: (id: string) => Promise<void>;
}

interface ParsedPhotoLink {
  raw: string;
  primaryUrl: string;
  fallbackUrl?: string;
  fileId?: string;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function localizeNumber(val: number | string, lang: Language): string {
  const s = String(val);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

function extractDriveFolderId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];
  const folderViewMatch = trimmed.match(/drive\.google\.com\/folderview\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/);
  if (folderViewMatch) return folderViewMatch[1];
  const openIdMatch = trimmed.match(/drive\.google\.com\/open\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/);
  if (openIdMatch) return openIdMatch[1];
  return null;
}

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

const DIRECT_IMAGE_REGEX = /\.(jpe?g|png|webp|gif|avif|bmp)(\?|#|$)/i;
const KNOWN_IMAGE_HOSTS = [
  'images.unsplash.com',
  'i.imgur.com',
  'i.ibb.co',
  'res.cloudinary.com',
  'lh3.googleusercontent.com',
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
];

function parsePhotoLink(rawLine: string): ParsedPhotoLink | null {
  const raw = rawLine.trim();
  if (!raw || !isValidSafeUrl(raw)) return null;

  const fileId = extractDriveFileId(raw);
  if (fileId) {
    return {
      raw,
      fileId,
      primaryUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
      fallbackUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    };
  }

  // Reject Drive folder links inside single-photo links input
  if (extractDriveFolderId(raw)) return null;

  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    const isDirectExt = DIRECT_IMAGE_REGEX.test(parsed.pathname + parsed.search);
    const isKnownHost = KNOWN_IMAGE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    if (isDirectExt || isKnownHost) {
      return { raw, primaryUrl: raw };
    }
  } catch {
    return null;
  }

  return null;
}

function parseMultiLinePhotoLinks(text: string): ParsedPhotoLink[] {
  const lines = text.split(/\r?\n/);
  const seen = new Set<string>();
  const result: ParsedPhotoLink[] = [];
  for (const line of lines) {
    const parsed = parsePhotoLink(line);
    if (!parsed) continue;
    const key = parsed.fileId ? `gdrive:${parsed.fileId}` : parsed.raw;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(parsed);
  }
  return result;
}

function formatEventDate(album: PhotoAlbum, lang: Language): string {
  if (album.eventDate) {
    const parts = album.eventDate.split('-');
    if (parts.length === 3) {
      const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!Number.isNaN(date.getTime())) {
        try {
          return date.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
        } catch {
          return album.eventDate;
        }
      }
    }
    return localizeNumber(album.eventDate, lang);
  }
  return localizeNumber(album.year, lang);
}

const SmartDriveImage: React.FC<{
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

export const PhotoGalleryPage: React.FC<PhotoGalleryPageProps> = ({
  lang,
  albums,
  canViewPrivate,
  isAdmin,
  isSignedIn,
  currentUid,
  onGoToLogin,
  onOpenRegister,
  onAddAlbum,
  onUpdateAlbum,
  onDeleteAlbum,
}) => {
  const [viewerAlbum, setViewerAlbum] = useState<PhotoAlbum | null>(null);
  const [viewerTab, setViewerTab] = useState<'photos' | 'folder'>('photos');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<PhotoAlbum | null>(null);

  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [driveUrl, setDriveUrl] = useState('');
  const [photoLinksText, setPhotoLinksText] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [translatingTitle, setTranslatingTitle] = useState(false);
  const [optimizingCover, setOptimizingCover] = useState(false);
  const [coverMeta, setCoverMeta] = useState('');

  const detectedFolderId = useMemo(() => extractDriveFolderId(driveUrl), [driveUrl]);
  const detectedPhotos = useMemo(() => parseMultiLinePhotoLinks(photoLinksText), [photoLinksText]);

  const viewerPhotos = useMemo(() => {
    if (!viewerAlbum || !viewerAlbum.photoUrls || viewerAlbum.photoUrls.length === 0) return [];
    return viewerAlbum.photoUrls
      .map((u) => parsePhotoLink(u))
      .filter((p): p is ParsedPhotoLink => p !== null);
  }, [viewerAlbum]);

  const viewerFolderId = useMemo(() => {
    if (!viewerAlbum || !viewerAlbum.driveUrl) return null;
    return extractDriveFolderId(viewerAlbum.driveUrl);
  }, [viewerAlbum]);

  // Keyboard navigation for Album Viewer & Full-Screen Lightbox
  useEffect(() => {
    if (!viewerAlbum) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIndex !== null) {
          setLightboxIndex(null);
        } else {
          setViewerAlbum(null);
        }
      } else if (lightboxIndex !== null && viewerPhotos.length > 0) {
        if (e.key === 'ArrowRight') {
          setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % viewerPhotos.length));
        } else if (e.key === 'ArrowLeft') {
          setLightboxIndex((prev) =>
            prev === null ? 0 : (prev - 1 + viewerPhotos.length) % viewerPhotos.length
          );
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewerAlbum, lightboxIndex, viewerPhotos.length]);

  if (!canViewPrivate) {
    return (
      <div className="pb-16">
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ আর্কাইভ', 'Google Drive Archive')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ছবির গ্যালারি', 'Photo Gallery')}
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

  const resetForm = () => {
    setEditingAlbum(null);
    setTitleBn('');
    setTitleEn('');
    setEventDate(new Date().toISOString().slice(0, 10));
    setDriveUrl('');
    setPhotoLinksText('');
    setCoverImage('');
    setDescBn('');
    setDescEn('');
    setFormError(null);
    setCoverMeta('');
  };

  const openAddModal = () => {
    resetForm();
    setShowFormModal(true);
  };

  const openEditModal = (album: PhotoAlbum, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingAlbum(album);
    setTitleBn(album.titleBn || '');
    setTitleEn(album.titleEn || '');
    setEventDate(album.eventDate || (album.year ? `${album.year.slice(0, 4)}-01-01` : new Date().toISOString().slice(0, 10)));
    setDriveUrl(album.driveUrl || '');
    setPhotoLinksText((album.photoUrls || []).join('\n'));
    setCoverImage(album.coverImage || '');
    setDescBn(album.descriptionBn || '');
    setDescEn(album.descriptionEn || '');
    setFormError(null);
    setCoverMeta('');
    setShowFormModal(true);
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    setCoverMeta('');
    setOptimizingCover(true);
    try {
      const processed = await compressGeneralImage(file, { maxDimension: 1280 });
      setCoverImage(processed.dataUrl);
      const sizeStr = formatBytesKB(processed.sizeBytes, lang);
      const preserved = processed.skippedCompression
        ? t(lang, ' · মূল মান সংরক্ষিত', ' · Original quality')
        : '';
      setCoverMeta(`${processed.width}×${processed.height}px · ${sizeStr}${preserved}`);
    } catch {
      setFormError(
        t(
          lang,
          'কভার ছবিটি অপ্টিমাইজ করা যায়নি। অন্য একটি JPG/PNG/WebP ছবি নির্বাচন করুন।',
          'Could not optimize the cover photo. Please choose another JPG, PNG, or WebP image.'
        )
      );
    } finally {
      setOptimizingCover(false);
    }
  };

  const openAlbumViewer = (album: PhotoAlbum) => {
    const hasPhotos = (album.photoUrls || []).some((u) => parsePhotoLink(u) !== null);
    setViewerAlbum(album);
    setLightboxIndex(null);
    setViewerTab(hasPhotos ? 'photos' : 'folder');
  };

  const handleTitleBnBlur = async () => {
    if (!titleBn.trim() || titleEn.trim() || translatingTitle) return;
    setTranslatingTitle(true);
    try {
      const translated = await requestSmartTranslation(titleBn.trim(), 'bn', 'en');
      if (translated) setTitleEn(translated);
    } catch {
      // Ignore silent auto-translate error on blur
    } finally {
      setTranslatingTitle(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTitleBn = titleBn.trim();
    if (!trimmedTitleBn) {
      setFormError(
        t(lang, 'অ্যালবামের নাম / ইভেন্টের শিরোনাম লিখুন।', 'Please enter the album title.')
      );
      return;
    }

    const trimmedDrive = driveUrl.trim();
    if (trimmedDrive && !extractDriveFolderId(trimmedDrive)) {
      setFormError(
        t(
          lang,
          'সঠিক Google Drive ফোল্ডার লিংক দিন (যেমন: https://drive.google.com/drive/folders/FOLDER_ID)।',
          'Please enter a valid Google Drive folder URL (e.g., https://drive.google.com/drive/folders/FOLDER_ID).'
        )
      );
      return;
    }

    const validPhotoUrls = detectedPhotos.map((p) => p.raw);
    if (!trimmedDrive && validPhotoUrls.length === 0) {
      setFormError(
        t(
          lang,
          'Google Drive ফোল্ডার লিংক অথবা কমপক্ষে একটি বৈধ ছবির লিংক দিন।',
          'Please provide a Google Drive folder link or at least one valid photo link.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      let finalTitleEn = titleEn.trim();
      if (!finalTitleEn) {
        try {
          finalTitleEn = await requestSmartTranslation(trimmedTitleBn, 'bn', 'en');
        } catch {
          finalTitleEn = trimmedTitleBn;
        }
      }

      let finalDescEn = descEn.trim();
      if (descBn.trim() && !finalDescEn) {
        try {
          finalDescEn = await requestSmartTranslation(descBn.trim(), 'bn', 'en');
        } catch {
          finalDescEn = descBn.trim();
        }
      }

      const derivedYear = eventDate ? eventDate.slice(0, 4) : String(new Date().getFullYear());
      const trimmedCover = coverImage.trim();
      const isValidCoverDataUrl = /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmedCover);
      const autoCover =
        trimmedCover && (isValidCoverDataUrl || isValidSafeUrl(trimmedCover))
          ? trimmedCover
          : detectedPhotos[0]?.primaryUrl || editingAlbum?.coverImage || HERITAGE_IMAGES.galleryVeranda;

      const payload: Omit<PhotoAlbum, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'> = {
        titleBn: trimmedTitleBn,
        titleEn: finalTitleEn || trimmedTitleBn,
        descriptionBn: descBn.trim(),
        descriptionEn: finalDescEn,
        year: derivedYear,
        eventDate: eventDate || `${derivedYear}-01-01`,
        driveUrl: trimmedDrive,
        photoUrls: validPhotoUrls,
        coverImage: autoCover,
        photoCount: validPhotoUrls.length > 0 ? validPhotoUrls.length : editingAlbum?.photoCount || 0,
      };

      if (editingAlbum) {
        await onUpdateAlbum(editingAlbum.id, payload);
      } else {
        await onAddAlbum(payload);
      }
      setShowFormModal(false);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'গুগল ড্রাইভ ও ছবি আর্কাইভ', 'Google Drive & Photo Archive')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'ছবির গ্যালারি', 'Photo Gallery')}
          </h1>
        </div>
        {canViewPrivate && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#116530] text-white text-sm font-semibold hover:bg-[#0B4120] transition-colors cursor-pointer shrink-0 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'নতুন অ্যালবাম যোগ করুন', 'Add New Album')}
          </button>
        )}
      </div>

      {/* Album Grid */}
      {albums.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Images className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-base text-slate-600">
            {t(
              lang,
              'এখনো কোনো ফটো অ্যালবাম যোগ করা হয়নি।',
              'No photo albums have been added yet.'
            )}
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#116530] text-white text-sm font-semibold hover:bg-[#0B4120] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'নতুন অ্যালবাম যোগ করুন', 'Add New Album')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {albums.map((album) => {
            const albumPhotos = (album.photoUrls || [])
              .map((u) => parsePhotoLink(u))
              .filter((p): p is ParsedPhotoLink => p !== null);
            const hasFolder = Boolean(album.driveUrl && extractDriveFolderId(album.driveUrl));
            const coverParsed = album.coverImage ? parsePhotoLink(album.coverImage) : null;
            const coverPrimary =
              coverParsed?.primaryUrl ||
              (album.coverImage && isValidSafeUrl(album.coverImage)
                ? album.coverImage
                : albumPhotos[0]?.primaryUrl || HERITAGE_IMAGES.heroCampus);
            const coverFallback = coverParsed?.fallbackUrl || albumPhotos[0]?.fallbackUrl;
            const canManage = isAdmin || (Boolean(currentUid) && album.authorUid === currentUid);
            const displayCount = albumPhotos.length > 0 ? albumPhotos.length : album.photoCount || 0;

            return (
              <article
                key={album.id}
                onClick={() => openAlbumViewer(album)}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between group cursor-pointer hover:border-[#116530]/40 hover:shadow-md transition-all"
              >
                <div>
                  <div className="relative h-60 overflow-hidden bg-slate-100">
                    <SmartDriveImage
                      primaryUrl={coverPrimary}
                      fallbackUrl={coverFallback}
                      alt={t(lang, album.titleBn, album.titleEn)}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      {albumPhotos.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/65 text-white text-xs font-medium backdrop-blur-sm">
                          <Images className="w-3.5 h-3.5" />
                          {localizeNumber(albumPhotos.length, lang)} {t(lang, 'টি ছবি', 'photos')}
                        </span>
                      )}
                      {hasFolder && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#116530]/90 text-white text-xs font-medium backdrop-blur-sm">
                          <FolderOpen className="w-3.5 h-3.5" />
                          {t(lang, 'ড্রাইভ ফোল্ডার', 'Drive Folder')}
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-sm text-white">
                      <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[#FBBF24]" />
                        {formatEventDate(album, lang)}
                        {displayCount > 0 && albumPhotos.length === 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {localizeNumber(displayCount, lang)} {t(lang, 'টি ছবি', 'photos')}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="p-6">
                    <h2 className="font-display text-xl font-semibold text-[#0F172A] group-hover:text-[#116530] transition-colors">
                      {t(lang, album.titleBn, album.titleEn)}
                    </h2>
                    {(album.descriptionBn || album.descriptionEn) && (
                      <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed line-clamp-2">
                        {t(lang, album.descriptionBn || '', album.descriptionEn || '')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-6 pb-6 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAlbumViewer(album);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Images className="w-4 h-4" />
                    {t(lang, 'অ্যালবাম দেখুন', 'View Album')}
                  </button>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {hasFolder && (
                      <a
                        href={album.driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t(lang, 'গুগল ড্রাইভে খুলুন', 'Open in Google Drive')}
                        className="p-2.5 rounded-lg text-slate-500 hover:text-[#116530] hover:bg-emerald-50 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(album, e)}
                          aria-label={t(lang, 'এডিট করুন', 'Edit album')}
                          className="p-2.5 rounded-lg text-slate-500 hover:text-[#1E3A8A] hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAlbum(album.id)}
                          aria-label={t(lang, 'মুছে ফেলুন', 'Delete album')}
                          className="p-2.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* In-App Album Viewer Modal */}
      {viewerAlbum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5 backdrop-blur-xs"
          onClick={() => setViewerAlbum(null)}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] truncate">
                  {t(lang, viewerAlbum.titleBn, viewerAlbum.titleEn)}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#116530]">
                    <Calendar className="w-4 h-4" />
                    {formatEventDate(viewerAlbum, lang)}
                  </span>
                  {viewerPhotos.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Images className="w-4 h-4 text-slate-400" />
                      {localizeNumber(viewerPhotos.length, lang)} {t(lang, 'টি ছবি', 'photos')}
                    </span>
                  )}
                  {viewerFolderId && (
                    <a
                      href={viewerAlbum.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {t(lang, 'নতুন ট্যাবে খুলুন', 'Open in Drive')}
                    </a>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewerAlbum(null)}
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
                className="p-2 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-700 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Source Switcher Tabs if BOTH photo links AND Drive folder exist */}
            {viewerPhotos.length > 0 && viewerFolderId && (
              <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-slate-200 bg-white flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewerTab('photos')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    viewerTab === 'photos'
                      ? 'bg-[#116530] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Images className="w-4 h-4" />
                  {t(
                    lang,
                    `ছবিসমূহ (${localizeNumber(viewerPhotos.length, lang)})`,
                    `Photos (${viewerPhotos.length})`
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setViewerTab('folder')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    viewerTab === 'folder'
                      ? 'bg-[#116530] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <FolderOpen className="w-4 h-4" />
                  {t(lang, 'Google Drive ফোল্ডার', 'Google Drive Folder')}
                </button>
              </div>
            )}

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-slate-50/40">
              {(viewerAlbum.descriptionBn || viewerAlbum.descriptionEn) && (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {t(lang, viewerAlbum.descriptionBn || '', viewerAlbum.descriptionEn || '')}
                </p>
              )}

              {/* Photo Links Grid */}
              {viewerPhotos.length > 0 && (viewerTab === 'photos' || !viewerFolderId) && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                  {viewerPhotos.map((photo, idx) => (
                    <button
                      key={`${photo.raw}-${idx}`}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="group relative aspect-square rounded-xl overflow-hidden bg-slate-200 border border-slate-200 hover:border-[#116530] focus:outline-none focus:ring-2 focus:ring-[#116530] cursor-pointer"
                    >
                      <SmartDriveImage
                        primaryUrl={photo.primaryUrl}
                        fallbackUrl={photo.fallbackUrl}
                        alt={`${t(lang, viewerAlbum.titleBn, viewerAlbum.titleEn)} #${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-950/60 text-white text-[11px] font-medium tabular-nums">
                        {localizeNumber(idx + 1, lang)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Embedded Google Drive Folder Grid */}
              {viewerFolderId && (viewerTab === 'folder' || viewerPhotos.length === 0) && (
                <div className="space-y-2.5">
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-inner">
                    <iframe
                      src={`https://drive.google.com/embeddedfolderview?id=${viewerFolderId}#grid`}
                      title={t(lang, viewerAlbum.titleBn, viewerAlbum.titleEn)}
                      className="w-full h-[60vh] min-h-[380px] border-0 bg-white"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                  <p className="text-xs text-slate-500 text-center">
                    {t(
                      lang,
                      'ফোল্ডারের ছবিগুলো দেখতে ফোল্ডারটি Google Drive-এ "Anyone with the link" হিসেবে শেয়ার করা থাকতে হবে।',
                      'Make sure the Google Drive folder is shared as "Anyone with the link" so all photos display here.'
                    )}
                  </p>
                </div>
              )}

              {/* Legacy fallback if neither valid folder nor photoUrls exist */}
              {viewerPhotos.length === 0 && !viewerFolderId && (
                <div className="text-center py-8 space-y-4">
                  <img
                    src={viewerAlbum.coverImage || HERITAGE_IMAGES.heroCampus}
                    alt={t(lang, viewerAlbum.titleBn, viewerAlbum.titleEn)}
                    referrerPolicy="no-referrer"
                    className="max-h-[55vh] mx-auto rounded-xl object-contain"
                  />
                  {viewerAlbum.driveUrl && (
                    <a
                      href={viewerAlbum.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#116530] text-white text-sm font-semibold hover:bg-[#0B4120]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {t(lang, 'গুগল ড্রাইভে খুলুন', 'Open in Google Drive')}
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Photo Lightbox with Next / Previous Navigation */}
      {viewerAlbum && lightboxIndex !== null && viewerPhotos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/95 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          {/* Top Bar */}
          <div
            className="w-full max-w-6xl flex items-center justify-between text-white pb-3 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0 pr-4">
              <div className="text-sm sm:text-base font-semibold truncate">
                {t(lang, viewerAlbum.titleBn, viewerAlbum.titleEn)}
              </div>
              <div className="text-xs text-slate-300 tabular-nums mt-0.5">
                {localizeNumber(lightboxIndex + 1, lang)} / {localizeNumber(viewerPhotos.length, lang)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={t(lang, 'বন্ধ করুন', 'Close lightbox')}
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Image Stage */}
          <div
            className="relative flex-1 w-full max-w-6xl flex items-center justify-center min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {viewerPhotos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (prev) => (prev === null ? 0 : (prev - 1 + viewerPhotos.length) % viewerPhotos.length)
                  )
                }
                aria-label={t(lang, 'আগের ছবি', 'Previous photo')}
                className="absolute left-1 sm:left-3 z-10 p-2.5 sm:p-3 rounded-full bg-slate-900/75 hover:bg-slate-800 text-white border border-white/20 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <SmartDriveImage
              primaryUrl={viewerPhotos[lightboxIndex].primaryUrl}
              fallbackUrl={viewerPhotos[lightboxIndex].fallbackUrl}
              alt={`${t(lang, viewerAlbum.titleBn, viewerAlbum.titleEn)} #${lightboxIndex + 1}`}
              className="max-h-[78vh] max-w-full object-contain rounded-lg select-none"
            />

            {viewerPhotos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % viewerPhotos.length))
                }
                aria-label={t(lang, 'পরের ছবি', 'Next photo')}
                className="absolute right-1 sm:right-3 z-10 p-2.5 sm:p-3 rounded-full bg-slate-900/75 hover:bg-slate-800 text-white border border-white/20 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Photo Album Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowFormModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-7 max-h-[92vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="font-display text-2xl font-bold text-[#116530]">
                {editingAlbum
                  ? t(lang, 'ফটো অ্যালবাম সম্পাদনা', 'Edit Photo Album')
                  : t(lang, 'নতুন অ্যালবাম যোগ করুন', 'Add New Photo Album')}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={t(lang, 'বন্ধ করুন', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              {/* Album Title (BN with auto-translate -> EN) */}
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t(lang, 'অ্যালবামের নাম / ইভেন্টের শিরোনাম *', 'Album Title / Event Name *')}
                  </label>
                  <input
                    required
                    value={titleBn}
                    onChange={(e) => setTitleBn(e.target.value)}
                    onBlur={handleTitleBnBlur}
                    placeholder={t(
                      lang,
                      'যেমন: পুনর্মিলনী ২০২৬, চট্টগ্রাম ক্লাব আড্ডা...',
                      'e.g., Reunion 2026, Club Adda...'
                    )}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-slate-600">
                      {t(
                        lang,
                        'ইংরেজি শিরোনাম (বাংলা লিখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে)',
                        'English Title (auto-translates from Bengali)'
                      )}
                    </label>
                    <TranslateButton
                      sourceText={titleBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setTitleEn}
                    />
                  </div>
                  <input
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="e.g., Reunion 2026"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                  />
                </div>
              </div>

              {/* Event Date Picker */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t(lang, 'তারিখ *', 'Date *')}
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                />
              </div>

              {/* Photo Sources Section */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                <div className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#116530]" />
                  {t(
                    lang,
                    'ছবির উৎস (যেকোনো একটি বা উভয়ই ব্যবহার করতে পারেন)',
                    'Photo Sources (use either one or both)'
                  )}
                </div>

                {/* Source 1: Google Drive Folder URL */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t(lang, '১. Google Drive ফোল্ডার লিংক', '1. Google Drive Folder Link')}
                  </label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={driveUrl}
                      onChange={(e) => setDriveUrl(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/FOLDER_ID..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                    />
                  </div>
                  {driveUrl.trim() && (
                    <div
                      className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                        detectedFolderId ? 'text-[#116530]' : 'text-amber-700'
                      }`}
                    >
                      {detectedFolderId ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t(
                              lang,
                              `বৈধ ফোল্ডার আইডি শনাক্ত হয়েছে: ${detectedFolderId.slice(0, 14)}${detectedFolderId.length > 14 ? '...' : ''}`,
                              `Valid Folder ID detected: ${detectedFolderId.slice(0, 14)}${detectedFolderId.length > 14 ? '...' : ''}`
                            )}
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t(
                              lang,
                              'ফোল্ডার আইডি পাওয়া যায়নি। শেয়ার করা ফোল্ডার লিংক দিন।',
                              'Could not detect a valid Folder ID. Paste a shared Google Drive folder URL.'
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Source 2: Single or Multiple Photo Links */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t(
                      lang,
                      '২. সিঙ্গেল বা একাধিক ছবির লিংক (প্রতি লাইনে একটি লিংক)',
                      '2. Single or Multiple Photo Links (one link per line)'
                    )}
                  </label>
                  <textarea
                    rows={4}
                    value={photoLinksText}
                    onChange={(e) => setPhotoLinksText(e.target.value)}
                    placeholder={
                      'https://drive.google.com/file/d/FILE_ID/view?usp=sharing\nhttps://example.com/photo1.jpg\nhttps://example.com/photo2.webp'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold inline-flex items-center gap-1.5 ${
                        detectedPhotos.length > 0 ? 'text-[#116530]' : 'text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      {t(
                        lang,
                        `শনাক্তকৃত বৈধ ছবির লিংক: ${localizeNumber(detectedPhotos.length, lang)}টি`,
                        `Detected valid photo links: ${detectedPhotos.length}`
                      )}
                    </span>
                    <span className="text-slate-400">
                      {t(lang, 'Google Drive, .jpg, .png, .webp', 'Google Drive, .jpg, .png, .webp')}
                    </span>
                  </div>

                  {/* Live Thumbnail Strip Preview */}
                  {detectedPhotos.length > 0 && (
                    <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1">
                      {detectedPhotos.slice(0, 8).map((p, idx) => (
                        <div
                          key={`${p.raw}-${idx}`}
                          className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0"
                        >
                          <SmartDriveImage
                            primaryUrl={p.primaryUrl}
                            fallbackUrl={p.fallbackUrl}
                            alt={`Preview ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                      {detectedPhotos.length > 8 && (
                        <span className="text-xs font-semibold text-slate-600 px-2 shrink-0">
                          +{localizeNumber(detectedPhotos.length - 8, lang)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Cover Image & Short Description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-sm font-medium text-slate-700">
                      {t(lang, 'কভার ছবি (ঐচ্ছিক)', 'Cover Image (Optional)')}
                    </label>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#116530] text-xs font-semibold cursor-pointer">
                      {optimizingCover ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {optimizingCover
                          ? t(lang, 'ছবি অপ্টিমাইজ হচ্ছে...', 'Optimizing photo...')
                          : t(lang, 'ডিভাইস থেকে আপলোড', 'Upload')}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={optimizingCover}
                        onChange={handleCoverFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={coverImage.startsWith('data:image/') ? '' : coverImage}
                    onChange={(e) => {
                      setCoverImage(e.target.value);
                      setCoverMeta('');
                    }}
                    placeholder={
                      coverImage.startsWith('data:image/')
                        ? t(lang, 'অপ্টিমাইজ করা ছবি যুক্ত হয়েছে', 'Optimized image attached')
                        : 'https://...'
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                  />
                  {coverMeta && !optimizingCover && (
                    <p className="mt-1 text-xs font-medium text-[#116530] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{coverMeta}</span>
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {t(lang, 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)', 'Short Description (Optional)')}
                  </label>
                  <input
                    value={descBn}
                    onChange={(e) => setDescBn(e.target.value)}
                    placeholder={t(lang, 'ইভেন্ট সম্পর্কে কিছু লিখুন...', 'Brief note about the event...')}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]/40 focus:border-[#116530]"
                  />
                </div>
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
                    : editingAlbum
                    ? t(lang, 'আপডেট করুন', 'Save Changes')
                    : t(lang, 'অ্যালবাম যোগ করুন', 'Save Album')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
