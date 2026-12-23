import React from 'react';
import { Lock, LogIn, UserPlus, Clock } from 'lucide-react';
import { Language } from '../types';
import { t } from '../utils/translations';

interface PrivacyLockCardProps {
  lang: Language;
  titleBn: string;
  titleEn: string;
  descriptionBn: string;
  descriptionEn: string;
  isSignedIn: boolean;
  onGoToLogin: () => void;
  onOpenRegister: () => void;
}

export const PrivacyLockCard: React.FC<PrivacyLockCardProps> = ({
  lang,
  titleBn,
  titleEn,
  descriptionBn,
  descriptionEn,
  isSignedIn,
  onGoToLogin,
  onOpenRegister,
}) => {
  return (
    <div className="max-w-2xl mx-auto my-8 bg-white border border-slate-200 rounded-2xl p-8 md:p-10 text-center">
      <div className="mx-auto w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[#0F294A]">
        {isSignedIn ? <Clock className="w-6 h-6 text-[#D95D24]" /> : <Lock className="w-6 h-6" />}
      </div>

      <p className="mt-4 text-sm font-semibold text-[#7A1C24] tracking-wide">
        {isSignedIn
          ? t(lang, 'অনুমোদনের অপেক্ষায়', 'Awaiting Admin Approval')
          : t(lang, 'সুরক্ষিত সদস্য অঞ্চল', 'Protected Members Area')}
      </p>

      <h2 className="mt-2 font-display text-2xl md:text-3xl font-semibold text-[#0F294A] headline-balance">
        {isSignedIn
          ? t(
              lang,
              'আপনার সদস্যপদ এখনো যাচাইয়ের অপেক্ষায় রয়েছে',
              'Your Membership Is Pending Admin Approval'
            )
          : t(lang, titleBn, titleEn)}
      </h2>

      <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
        {isSignedIn
          ? t(
              lang,
              'আপনি সফলভাবে লগইন করেছেন। বন্ধুদের গোপনীয়তা রক্ষার্থে অ্যাডমিন আপনার পরিচয় যাচাই করে অনুমোদন করলেই এই অংশটি স্বয়ংক্রিয়ভাবে উন্মুক্ত হবে।',
              'You are signed in. For batchmates’ privacy, this section will unlock automatically as soon as an Admin reviews and approves your account.'
            )
          : t(lang, descriptionBn, descriptionEn)}
      </p>

      {!isSignedIn && (
        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onGoToLogin}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#1E3A8A] text-white text-base font-semibold rounded-xl hover:bg-[#0F294A] transition-colors cursor-pointer"
          >
            <LogIn className="w-5 h-5" />
            {t(lang, 'পোর্টালে লগইন করুন', 'Login to Portal')}
          </button>

          <button
            onClick={onOpenRegister}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-white border border-slate-300 text-slate-800 text-base font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <UserPlus className="w-5 h-5" />
            {t(lang, 'নতুন নিবন্ধন করুন', 'Register Now')}
          </button>
        </div>
      )}
    </div>
  );
};
