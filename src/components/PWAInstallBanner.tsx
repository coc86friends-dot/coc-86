import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, Languages, Loader2 } from 'lucide-react';
import { Language } from '../types';
import { requestSmartTranslation, t } from '../utils/translations';
import { Coc86Crest } from './Coc86Crest';

interface PWAInstallBannerProps {
  lang: Language;
  logoUrl?: string;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
  onClose: () => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  lang,
  logoUrl,
  isInstallable,
  isInstalled,
  isIOS,
  onInstall,
  onClose,
}) => {
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    if (isInstallable) {
      const ok = await onInstall();
      if (ok) onClose();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <div className="fixed bottom-4 left-4 right-4 z-40 max-w-2xl mx-auto bg-[#0B4120] text-white rounded-xl p-4 shadow-xl border border-[#D95D24]/40 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Coc86Crest logoUrl={logoUrl} size={46} />
          <div className="min-w-0">
            <h3 className="text-base font-semibold leading-snug">
              {t(lang, 'COC 86 অ্যাপ ফোনে ইনস্টল করুন', 'Install COC 86 on Your Phone')}
            </h3>
            <p className="text-sm text-slate-200 leading-snug mt-0.5">
              {t(
                lang,
                'এক ক্লিকে দ্রুত প্রবেশ ও অফলাইন পড়ার সুবিধার জন্য হোম স্ক্রিনে যুক্ত করুন।',
                'Add to your home screen for quick one-tap access and offline reading.'
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleInstallClick}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#D95D24] hover:bg-[#B84919] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {isIOS
              ? t(lang, 'ইনস্টল নির্দেশিকা', 'How to Install')
              : t(lang, 'ইনস্টল করুন', 'Install App')}
          </button>
          <button
            onClick={onClose}
            aria-label={t(lang, 'বন্ধ করুন', 'Dismiss')}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {showIOSGuide && (
        <IOSInstallGuideModal lang={lang} onClose={() => setShowIOSGuide(false)} />
      )}
    </>
  );
};

export const IOSInstallGuideModal: React.FC<{
  lang: Language;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl p-6 md:p-7 border border-slate-200 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-xl font-semibold text-[#116530]">
            {t(lang, 'আইফোন / ব্রাউজারে অ্যাপ ইনস্টল', 'Install COC 86 on iPhone')}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-[#F0FDF4] border border-[#116530]/20 p-4 text-[15px] leading-relaxed text-[#0B4120] font-medium">
          {t(
            lang,
            "আইফোনে অ্যাপটি ইনস্টল করতে নিচের (বা উপরের) Share (⍗) বাটনে ট্যাপ করুন এবং তালিকা থেকে 'Add to Home Screen' সিলেক্ট করুন।",
            "To install the app on iPhone (Safari or Chrome), tap the Share button at the bottom (or top) and select 'Add to Home Screen' from the menu."
          )}
        </div>

        <ol className="mt-5 space-y-3.5 text-sm sm:text-base text-slate-800">
          <li className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-semibold text-[#116530] shrink-0 text-sm">
              1
            </span>
            <div className="pt-0.5">
              {t(lang, 'Safari বা Chrome-এ নিচের (বা উপরের) ', 'In Safari or Chrome, tap the ')}
              <span className="inline-flex items-center gap-1 font-semibold text-[#116530]">
                <Share className="w-4 h-4 inline" />
                {t(lang, 'Share (⍗)', 'Share')}
              </span>
              {t(lang, ' বাটনে ট্যাপ করুন।', ' button.')}
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-semibold text-[#116530] shrink-0 text-sm">
              2
            </span>
            <div className="pt-0.5">
              {t(lang, 'তালিকা থেকে নিচে স্ক্রল করে ', 'Scroll down the menu and select ')}
              <span className="inline-flex items-center gap-1 font-semibold text-[#116530]">
                <PlusSquare className="w-4 h-4 inline" />
                {t(lang, "'Add to Home Screen'", "'Add to Home Screen'")}
              </span>
              {t(lang, ' সিলেক্ট করুন।', '.')}
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-semibold text-[#116530] shrink-0 text-sm">
              3
            </span>
            <div className="pt-0.5">
              {t(
                lang,
                'উপরের ডানপাশে "Add" ট্যাপ করলেই হোম স্ক্রিনে COC 86 আইকন যুক্ত হয়ে যাবে।',
                'Tap "Add" in the top-right corner to place COC 86 on your home screen.'
              )}
            </div>
          </li>
        </ol>

        <button
          onClick={onClose}
          className="mt-6 w-full py-3 rounded-lg bg-[#116530] text-white text-base font-medium hover:bg-[#0B4120] transition-colors cursor-pointer"
        >
          {t(lang, 'বুঝেছি, বন্ধ করুন', 'Got it')}
        </button>
      </div>
    </div>
  );
};

interface TranslateButtonProps {
  sourceText: string;
  sourceLang: Language;
  targetLang: Language;
  onTranslated: (result: string) => void;
  label?: string;
}

export const TranslateButton: React.FC<TranslateButtonProps> = ({
  sourceText,
  sourceLang,
  targetLang,
  onTranslated,
  label,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTranslate = async () => {
    if (!sourceText.trim()) {
      setError(sourceLang === 'bn' ? 'প্রথমে বাংলা লেখা লিখুন।' : 'Enter source text first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const translated = await requestSmartTranslation(sourceText, sourceLang, targetLang);
      onTranslated(translated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={handleTranslate}
        disabled={loading}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Languages className="w-3.5 h-3.5" />}
        {label || (targetLang === 'en' ? 'Auto-Translate → EN' : 'Auto-Translate → বাংলা')}
      </button>
      {error && <span className="text-xs text-rose-600 mt-1 max-w-xs text-right">{error}</span>}
    </div>
  );
};
