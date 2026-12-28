import React, { useState } from 'react';
import { Plus, Trash2, X, MapPin } from 'lucide-react';
import { DepartedFriend, Language } from '../types';
import { t } from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';

interface MemorialPageProps {
  lang: Language;
  friends: DepartedFriend[];
  isAdmin: boolean;
  onAddFriend: (data: Omit<DepartedFriend, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteFriend: (id: string) => Promise<void>;
}

export const MemorialPage: React.FC<MemorialPageProps> = ({
  lang,
  friends,
  isAdmin,
  onAddFriend,
  onDeleteFriend,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [fullNameEn, setFullNameEn] = useState('');
  const [fullNameBn, setFullNameBn] = useState('');
  const [nickname, setNickname] = useState('');
  const [passedYear, setPassedYear] = useState('');
  const [section, setSection] = useState('');
  const [lastLocation, setLastLocation] = useState('');
  const [tributeBn, setTributeBn] = useState('');
  const [tributeEn, setTributeEn] = useState('');
  const [saving, setSaving] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onAddFriend({
        fullNameEn: fullNameEn.trim(),
        fullNameBn: fullNameBn.trim(),
        nickname: nickname.trim(),
        passedYear: passedYear.trim(),
        section: section.trim(),
        lastLocation: lastLocation.trim(),
        tributeBn: tributeBn.trim(),
        tributeEn: tributeEn.trim(),
      });
      setShowAdd(false);
      setFullNameEn('');
      setFullNameBn('');
      setNickname('');
      setPassedYear('');
      setSection('');
      setLastLocation('');
      setTributeBn('');
      setTributeEn('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-16">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#0F172A] text-white">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center">
          <div
            className={`${
              bannerHidden ? 'md:col-span-12' : 'md:col-span-7'
            } p-6 sm:p-8 md:p-10 flex flex-col justify-center`}
          >
            <p className="text-sm font-medium text-[#F4A261]">
              {t(lang, 'বিনম্র শ্রদ্ধা ও দোয়া', 'Forever in Our Prayers & Hearts')}
            </p>
            <h1 className="mt-2 font-display text-3xl md:text-4xl font-bold headline-balance">
              {t(lang, 'হারিয়ে যাওয়া বন্ধু', 'In Loving Memory')}
            </h1>
            <p className="mt-3 text-base text-slate-200 leading-relaxed max-w-xl">
              {t(
                lang,
                'এসএসসি ১৯৮৬ ব্যাচের যে প্রিয় বন্ধুরা আমাদের ছেড়ে চিরবিদায় নিয়েছেন, তাঁদের স্নেহ, হাসি ও স্মৃতি আমাদের হৃদয়ে চিরদিন অম্লান হয়ে থাকবে।',
                'Dedicated with deep respect and love to our cherished classmates of SSC 1986 who have left for their eternal abode.'
              )}
            </p>
            {isAdmin && (
              <div className="mt-6">
                <button
                  onClick={() => setShowAdd(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D95D24] hover:bg-[#B84919] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t(lang, 'স্মরণিকা যোগ করুন', 'Add Memorial Tribute')}
                </button>
              </div>
            )}
          </div>
          {!bannerHidden && (
            <div className="md:col-span-5 px-6 pb-6 md:p-5 md:pl-0">
              <div className="relative mt-4 md:mt-0 rounded-xl overflow-hidden bg-[#0F172A]">
                <img
                  src="/memorial-banner.jpg"
                  alt={t(lang, 'বিনম্র শ্রদ্ধা ও দোয়া', 'In Loving Memory')}
                  onError={() => setBannerHidden(true)}
                  className="w-full h-48 sm:h-56 md:h-64 object-cover object-bottom rounded-xl block"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-t md:bg-gradient-to-r from-[#0F172A]/45 via-transparent to-transparent"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Tribute Cards */}
      {friends.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 sm:p-12 text-center">
          <p className="font-display text-lg sm:text-xl font-semibold text-slate-700">
            {t(lang, 'এখনো কোনো তথ্য যুক্ত করা হয়নি', 'No memorial tributes have been added yet.')}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {t(
              lang,
              'অ্যাডমিন নতুন স্মরণিকা যুক্ত করলে তা এখানে দেখা যাবে।',
              'Memorial tributes added by an admin will appear here.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {friends.map((friend) => (
            <article
              key={friend.id}
              className="bg-white border border-slate-200 rounded-2xl p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#7A1C24] tabular-nums">
                      {t(lang, 'পরলোকগমন: ', 'Passed Away: ')}
                      {friend.passedYear}
                      {friend.section ? ` · ${friend.section}` : ''}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-[#0F172A]">
                      {lang === 'bn' ? friend.fullNameBn : friend.fullNameEn}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {lang === 'bn' ? friend.fullNameEn : friend.fullNameBn}
                      {friend.nickname ? ` (${friend.nickname})` : ''}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => onDeleteFriend(friend.id)}
                      aria-label="Delete tribute"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="mt-5 text-base text-slate-700 leading-[1.8] italic border-t border-slate-100 pt-4">
                  “{t(lang, friend.tributeBn, friend.tributeEn)}”
                </p>
              </div>

              {friend.lastLocation && (
                <div className="mt-5 flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{friend.lastLocation}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Add Memorial Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 md:p-8 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-[#116530]">
                {t(lang, 'নতুন স্মরণিকা যোগ করুন', 'Add Memorial Tribute')}
              </h2>
              <button
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name (English) *</label>
                  <input required value={fullNameEn} onChange={(e) => setFullNameEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">নাম (বাংলায়) *</label>
                  <input required value={fullNameBn} onChange={(e) => setFullNameBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Nickname / ডাকনাম</label>
                  <input value={nickname} onChange={(e) => setNickname(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Year Passed *</label>
                  <input required placeholder="e.g. 2022" value={passedYear} onChange={(e) => setPassedYear(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Section</label>
                  <input placeholder="e.g. Section A" value={section} onChange={(e) => setSection(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Location</label>
                  <input placeholder="Chattogram, Bangladesh" value={lastLocation} onChange={(e) => setLastLocation(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-slate-700">শ্রদ্ধাঞ্জলি (বাংলা) *</label>
                  <TranslateButton sourceText={tributeEn} sourceLang="en" targetLang="bn" onTranslated={setTributeBn} />
                </div>
                <textarea required rows={3} value={tributeBn} onChange={(e) => setTributeBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-slate-700">Tribute Message (English) *</label>
                  <TranslateButton sourceText={tributeBn} sourceLang="bn" targetLang="en" onTranslated={setTributeEn} />
                </div>
                <textarea required rows={3} value={tributeEn} onChange={(e) => setTributeEn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300" />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 cursor-pointer">
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg bg-[#116530] text-white font-medium hover:bg-[#0B4120] cursor-pointer">
                  {saving ? '...' : t(lang, 'সংরক্ষণ করুন', 'Save Tribute')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
