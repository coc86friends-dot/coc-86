import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Download,
  Lightbulb,
  Share,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import { Language } from '../types';
import { t } from '../utils/translations';

interface UserGuideModalProps {
  open: boolean;
  lang: Language;
  initialTab?: 'register' | 'install';
  onClose: () => void;
}

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  open,
  lang,
  initialTab = 'register',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'register' | 'install'>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-guide-modal-title"
        className="relative w-full max-w-lg max-h-[85dvh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header + Tabs */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 rounded-t-2xl">
          <div className="bg-[#0F294A] text-white px-5 py-3.5 rounded-t-2xl flex items-center justify-between gap-3">
            <h2
              id="user-guide-modal-title"
              className="font-display text-base sm:text-lg font-bold leading-snug flex items-center gap-2"
            >
              <span aria-hidden="true">📖</span>
              <span>{t(lang, 'ব্যবহার নির্দেশিকা', 'User Guide')}</span>
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, 'বন্ধ করুন', 'Close')}
              className="w-8 h-8 rounded-lg text-white/85 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 py-3 bg-white">
            <div
              role="tablist"
              aria-label={t(lang, 'নির্দেশিকা ট্যাব', 'Guide tabs')}
              className="w-full grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'register'}
                onClick={() => setActiveTab('register')}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-[#0F294A] text-white shadow-sm'
                    : 'text-slate-700 hover:text-[#0F294A]'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {t(lang, 'নিবন্ধন নির্দেশিকা', 'Registration Guide')}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'install'}
                onClick={() => setActiveTab('install')}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'install'
                    ? 'bg-[#0F294A] text-white shadow-sm'
                    : 'text-slate-700 hover:text-[#0F294A]'
                }`}
              >
                <Download className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {t(lang, 'অ্যাপ ইনস্টল নির্দেশিকা', 'App Install Guide')}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-sm text-slate-700 leading-relaxed">
          {activeTab === 'register' ? (
            <>
              {/* Rule 1 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                <h3 className="font-semibold text-[#0F294A] text-sm sm:text-base">
                  {t(
                    lang,
                    '১. নতুন সদস্য নিবন্ধনের নিয়ম',
                    '1. How to Register as a New Member'
                  )}
                </h3>
                <p>
                  {t(
                    lang,
                    'উপরের "নিবন্ধন" ট্যাবে ক্লিক করে লাল তারকা (*) চিহ্নিত জরুরি তথ্যগুলো পূরণ করে আবেদন জমা দিন। অ্যাডমিনের অনুমোদনের পর আপনার হোয়াটসঅ্যাপে নিশ্চিতকরণ বার্তা পাঠানো হবে এবং আপনি পোর্টালে প্রবেশ করতে পারবেন।',
                    'Click the "Register" tab above, fill in all required fields marked with a red asterisk (*), and submit your application. After admin approval, a confirmation message will be sent to your WhatsApp and you will be able to access the portal.'
                  )}
                </p>
              </div>

              {/* Rule 2 */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <h3 className="font-semibold text-[#0F294A] text-sm sm:text-base">
                  {t(
                    lang,
                    '২. ইমেইল ও পাসওয়ার্ড ব্যবহারের নিয়ম',
                    '2. Email & Password Guidelines'
                  )}
                </h3>

                <ul className="space-y-2.5 list-disc pl-5 marker:text-[#1E3A8A]">
                  <li>
                    <span className="font-semibold text-slate-900">
                      {t(lang, 'যেকোনো ইমেইল গ্রহণযোগ্য:', 'Any Email Works:')}
                    </span>{' '}
                    {t(
                      lang,
                      'Gmail, Yahoo, Hotmail বা যেকোনো সচল ইমেইল দিয়ে নিবন্ধন করতে পারবেন।',
                      'You can register using Gmail, Yahoo, Hotmail, or any active email address.'
                    )}
                  </li>

                  <li>
                    <span className="font-semibold text-slate-900">
                      {t(lang, 'নতুন পাসওয়ার্ড দিন:', 'Create a New Password:')}
                    </span>{' '}
                    {t(
                      lang,
                      'আপনার ইমেইলের আসল পাসওয়ার্ড দেওয়ার প্রয়োজন নেই—পোর্টালের জন্য নিজের পছন্দমতো নতুন একটি পাসওয়ার্ড (কমপক্ষে ৬ অক্ষরের) তৈরি করে নিন।',
                      'You do not need to enter your real email password—simply create a new password of your choice (at least 6 characters) for this portal.'
                    )}
                  </li>

                  <li>
                    <span className="font-semibold text-slate-900">
                      {t(lang, 'পাসওয়ার্ড ভুলে গেলে:', 'Forgot Your Password:')}
                    </span>{' '}
                    {t(
                      lang,
                      'লগইন বক্সের উপরে থাকা "পাসওয়ার্ড ভুলে গেছেন?" অপশনে ক্লিক করে ইমেইলের মাধ্যমে নতুন পাসওয়ার্ড সেট করতে পারবেন।',
                      'Click the "Forgot Password?" option above the password field in the login box to set a new password via email.'
                    )}
                  </li>
                </ul>

                {/* Warning Callout */}
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-950">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <p className="text-xs sm:text-sm leading-relaxed">
                    <span className="font-semibold">
                      {t(
                        lang,
                        'লগইন পদ্ধতি এক রাখুন (সতর্কতা):',
                        'Keep Your Login Method Consistent (Important):'
                      )}
                    </span>{' '}
                    {t(
                      lang,
                      'ইমেইল ও নতুন পাসওয়ার্ড দিয়ে নিবন্ধন করলে পরবর্তীতে সবসময় উপরের ইমেইল ও সেই পাসওয়ার্ড দিয়েই লগইন করুন। নিচের "Google দিয়ে সাইন ইন" বাটন ব্যবহার করলে সিস্টেম নিরাপত্তার কারণে আগের ম্যানুয়াল পাসওয়ার্ডটি মুছে ফেলবে এবং পরবর্তীতে শুধু Google বাটন দিয়েই লগইন করতে হবে।',
                      'If you register with an email and password, always log in using that same email and password. Using the "Sign in with Google" button below will clear your previous manual password for security reasons, and you will only be able to log in using the Google button afterwards.'
                    )}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Android */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                <h3 className="font-semibold text-[#0F294A] text-sm sm:text-base flex items-center gap-1.5">
                  <span aria-hidden="true">🤖</span>
                  <span>
                    {t(
                      lang,
                      'অ্যান্ড্রয়েড (Android) ফোনের জন্য:',
                      'For Android Phones:'
                    )}
                  </span>
                </h3>
                <ul className="space-y-2.5 list-disc pl-5 marker:text-[#1E3A8A]">
                  <li>
                    <span className="font-semibold text-slate-900">
                      {t(
                        lang,
                        'পদ্ধতি ১ (লগইনের পর পপ-আপ থেকে):',
                        'Method 1 (From the Pop-up After Login):'
                      )}
                    </span>{' '}
                    {t(
                      lang,
                      'Chrome ব্রাউজারে পোর্টালে লগইন করার পর "অ্যাপ ইনস্টল করুন" পপ-আপ এলে "ইনস্টল করুন" বাটনে চাপ দিন (অথবা বাম পাশের সাইড মেনুর "অ্যাপ ইনস্টল করুন" বাটনে চাপ দিন)।',
                      'After logging in via Chrome, tap "Install" when the "Install App" pop-up appears (or tap "Install App" from the left side menu).'
                    )}
                  </li>
                  <li>
                    <span className="font-semibold text-slate-900">
                      {t(
                        lang,
                        'পদ্ধতি ২ (Chrome থ্রি-ডট মেনু থেকে):',
                        'Method 2 (From Chrome Three-Dot Menu):'
                      )}
                    </span>{' '}
                    {t(
                      lang,
                      'Chrome ব্রাউজারের উপরে ডান কোণায় ৩টি ডটে (⋮) ট্যাপ করে "Add to Home screen" বা "Install app" সিলেক্ট করুন।',
                      'Tap the 3-dot menu (⋮) in the top-right corner of Chrome and select "Add to Home screen" or "Install app".'
                    )}
                  </li>
                </ul>
              </div>

              {/* iPhone / iPad */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="font-semibold text-[#0F294A] text-sm sm:text-base flex items-center gap-1.5">
                  <span aria-hidden="true">🍎</span>
                  <span>
                    {t(
                      lang,
                      'আইফোন (iPhone / iPad) ব্যবহারকারীদের জন্য:',
                      'For iPhone / iPad Users:'
                    )}
                  </span>
                </h3>
                <p className="flex items-start gap-2">
                  <Smartphone className="w-4 h-4 shrink-0 mt-1 text-[#1E3A8A]" />
                  <span>
                    {t(
                      lang,
                      'Safari বা Chrome ব্রাউজারে পোর্টালটি ওপেন করে নিচে মাঝখানে (বা উপরে ডান কোণায়) থাকা Share আইকনে (⍗) ট্যাপ করুন → নিচে স্ক্রল করে "Add to Home Screen" সিলেক্ট করুন → উপরে "Add"-এ চাপ দিন।',
                      'Open the portal in Safari or Chrome, tap the Share icon (⍗) at the bottom center (or top right) → scroll down and select "Add to Home Screen" → tap "Add" at the top.'
                    )}
                  </span>
                </p>
                <div className="pt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Share className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    {t(
                      lang,
                      'হোম স্ক্রিনে আইকন যুক্ত হলে অ্যাপের মতো সরাসরি ওপেন করতে পারবেন।',
                      'Once added to your Home Screen, you can launch it just like a regular app.'
                    )}
                  </span>
                </div>
              </div>

              {/* Tip */}
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5 flex items-start gap-2.5 text-sky-950">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-sky-700" />
                <p className="text-xs sm:text-sm leading-relaxed">
                  <span className="font-semibold">
                    {t(lang, 'টিপস:', 'Tip:')}
                  </span>{' '}
                  {t(
                    lang,
                    'নতুন আপডেট এলে বাম পাশের সাইড মেনু থেকে "ক্যাশ ক্লিয়ার করুন" বাটনে চাপ দিলে অ্যাপ রিফ্রেশ হয়ে নতুন ভার্সন চালু হবে।',
                    'Whenever a new update is released, tap "Clear Cache" from the left side menu to refresh the app and load the latest version.'
                  )}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 rounded-b-2xl flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {t(lang, 'বন্ধ করুন', 'Close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
