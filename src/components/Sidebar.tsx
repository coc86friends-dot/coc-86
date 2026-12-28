import React from 'react';
import {
  Home,
  BookOpen,
  Shield,
  Users,
  HeartHandshake,
  Image as ImageIcon,
  Images,
  UserSquare2,
  Video,
  Sparkles,
  MessageSquare,
  MessagesSquare,
  Settings,
  Download,
  Bell,
  RefreshCw,
  X,
  UserCircle2,
  LogOut,
  LogIn,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { CreativeCategory, Language, PageId } from '../types';
import { t } from '../utils/translations';
import { Coc86Crest } from './Coc86Crest';

interface SidebarProps {
  lang: Language;
  logoUrl?: string;
  activePage: PageId;
  activeCreativeTab: CreativeCategory;
  isAdmin: boolean;
  isSystemSuperAdmin?: boolean;
  isSignedIn: boolean;
  isPending?: boolean;
  isOpenMobile: boolean;
  isCollapsed: boolean;
  unreadNotices: number;
  adminUnreadCount?: number;
  notificationsEnabled: boolean;
  isInstalled?: boolean;
  hasAppUpdate?: boolean;
  onNavigate: (page: PageId, creativeTab?: CreativeCategory) => void;
  onCloseMobile: () => void;
  onInstallClick: () => void;
  onEnableNotifications: () => void;
  onClearCache: () => void;
  onChangeLang: (lang: Language) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  lang,
  logoUrl,
  activePage,
  activeCreativeTab,
  isAdmin,
  isSystemSuperAdmin = false,
  isSignedIn,
  isPending = false,
  isOpenMobile,
  isCollapsed,
  unreadNotices,
  adminUnreadCount = 0,
  notificationsEnabled,
  isInstalled = false,
  hasAppUpdate = false,
  onNavigate,
  onCloseMobile,
  onInstallClick,
  onEnableNotifications,
  onClearCache,
  onChangeLang,
  onSignIn,
  onSignOut,
}) => {
  const navItemClass = (active: boolean, locked = false) =>
    `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-[15px] font-medium transition-colors ${
      locked
        ? 'text-slate-400 bg-slate-50/70 cursor-not-allowed opacity-75'
        : active
        ? 'bg-[#116530] text-white shadow-sm cursor-pointer'
        : 'text-slate-700 hover:bg-[#116530]/8 hover:text-[#116530] cursor-pointer'
    }`;

  const lockedTitle = (label: string) =>
    isPending
      ? `${label} — ${t(lang, 'অ্যাডমিন অনুমোদনের পর উন্মুক্ত হবে', 'Unlocks after Admin approval')}`
      : label;

  const isRestrictedPage = (page: PageId) =>
    page !== 'home' && page !== 'history' && page !== 'logo';

  const handleSelect = (page: PageId, tab?: CreativeCategory) => {
    if (isPending && isRestrictedPage(page)) return;
    onNavigate(page, tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      {/* 1. Top Brand Area with Campus Photo Background */}
      <div
        style={{ backgroundImage: "url('/school-bg.jpg')" }}
        className={`relative overflow-hidden px-4 pt-5 pb-4 border-b border-[#0F294A]/40 bg-cover bg-center ${
          isCollapsed ? 'items-center text-center' : ''
        }`}
      >
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#0F294A]/85 via-[#0F294A]/75 to-[#116530]/80"
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-start justify-between gap-2">
          <button
            onClick={() => handleSelect('home')}
            className={`flex items-center gap-3 text-left cursor-pointer min-w-0 ${isCollapsed ? 'flex-col mx-auto' : ''}`}
          >
            <Coc86Crest logoUrl={logoUrl} size={isCollapsed ? 44 : 56} />
            {!isCollapsed && (
              <div className="min-w-0 drop-shadow-sm">
                <div className="font-display text-xl font-bold text-[#F59E0B] leading-tight tracking-tight">
                  COC 86
                </div>
                <div className="text-[12px] font-semibold text-white leading-snug mt-0.5">
                  Club of Chittagong Collegiates 86
                </div>
                <div className="text-[11px] font-medium text-[#F1F5F9] leading-snug mt-0.5 italic">
                  Rhythm of Friendship
                </div>
                <div className="text-[11px] font-medium text-[#F1F5F9] leading-snug">
                  ESTD. 2011
                </div>
              </div>
            )}
          </button>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-full text-white bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-sm transition-colors cursor-pointer shrink-0"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 2. Menu Items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <button
          onClick={() => handleSelect('home')}
          className={navItemClass(activePage === 'home')}
          title={t(lang, 'হোম', 'Home')}
        >
          <Home className="w-5 h-5 shrink-0" />
          {!isCollapsed && <span className="truncate">{t(lang, 'হোম', 'Home')}</span>}
        </button>

        <button
          onClick={() => handleSelect('history')}
          className={navItemClass(activePage === 'history')}
          title={t(lang, 'সৃষ্টি কথা', 'History of COC 86')}
        >
          <BookOpen className="w-5 h-5 shrink-0" />
          {!isCollapsed && <span className="truncate">{t(lang, 'সৃষ্টি কথা', 'History of COC 86')}</span>}
        </button>

        <button
          onClick={() => handleSelect('logo')}
          className={navItemClass(activePage === 'logo')}
          title={t(lang, 'লোগোর ব্যাখ্যা', 'Logo Explanation')}
        >
          <Shield className="w-5 h-5 shrink-0" />
          {!isCollapsed && <span className="truncate">{t(lang, 'লোগোর ব্যাখ্যা', 'Logo Explanation')}</span>}
        </button>

        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('directory')}
          className={navItemClass(activePage === 'directory', isPending)}
          title={lockedTitle(t(lang, 'বন্ধুদের লিস্ট', 'Friends Directory'))}
        >
          <Users className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">{t(lang, 'বন্ধুদের লিস্ট', 'Friends Directory')}</span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('memorial')}
          className={navItemClass(activePage === 'memorial', isPending)}
          title={lockedTitle(t(lang, 'হারিয়ে যাওয়া বন্ধু', 'In Loving Memory'))}
        >
          <HeartHandshake className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">{t(lang, 'হারিয়ে যাওয়া বন্ধু', 'In Loving Memory')}</span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('photos')}
          className={navItemClass(activePage === 'photos', isPending)}
          title={lockedTitle(t(lang, 'ফটো গ্যালারি', 'Photo Gallery'))}
        >
          <ImageIcon className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">{t(lang, 'ফটো গ্যালারি', 'Photo Gallery')}</span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('singlePhotos')}
          className={navItemClass(activePage === 'singlePhotos', isPending)}
          title={lockedTitle(t(lang, 'বন্ধুদের একক ছবি', "Friends' Single Photos"))}
        >
          <UserSquare2 className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">
                {t(lang, 'বন্ধুদের একক ছবি', "Friends' Single Photos")}
              </span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('familyPhotos')}
          className={navItemClass(activePage === 'familyPhotos', isPending)}
          title={lockedTitle(t(lang, 'বন্ধুদের পারিবারিক ছবি', "Friends' Family Photos"))}
        >
          <Images className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">
                {t(lang, 'বন্ধুদের পারিবারিক ছবি', "Friends' Family Photos")}
              </span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('videos')}
          className={navItemClass(activePage === 'videos', isPending)}
          title={lockedTitle(t(lang, 'ভিডিও গ্যালারি', 'Video Gallery'))}
        >
          <Video className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">{t(lang, 'ভিডিও গ্যালারি', 'Video Gallery')}</span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        {/* Direct Creative Works Menu Button */}
        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('creative', activeCreativeTab)}
          className={navItemClass(activePage === 'creative', isPending)}
          title={lockedTitle(t(lang, 'বন্ধুদের সৃজনশীল কাজ', 'Creative Works'))}
        >
          <Sparkles className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">{t(lang, 'বন্ধুদের সৃজনশীল কাজ', 'Creative Works')}</span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        {/* Topic Opinions / Discussion Menu Button */}
        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('opinion')}
          className={navItemClass(activePage === 'opinion', isPending)}
          title={lockedTitle(t(lang, 'বিষয়ভিত্তিক মতামত', 'Topic Opinions'))}
        >
          <MessageSquare className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">
                {t(lang, 'বিষয়ভিত্তিক মতামত', 'Topic Opinions')}
              </span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        {/* Group Chat Box ("আড্ডা / Chat Box") Menu Button */}
        <button
          type="button"
          disabled={isPending}
          aria-disabled={isPending}
          onClick={() => handleSelect('chat')}
          className={navItemClass(activePage === 'chat', isPending)}
          title={lockedTitle(t(lang, 'আড্ডা', 'Chat Box'))}
        >
          <MessagesSquare className="w-5 h-5 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate">{t(lang, 'আড্ডা', 'Chat Box')}</span>
              {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
            </>
          )}
        </button>

        {/* Personal Dashboard / Edit Profile (hidden for logged-out users & system super admin) */}
        {isSignedIn && !isSystemSuperAdmin && (
          <button
            type="button"
            disabled={isPending}
            aria-disabled={isPending}
            onClick={() => handleSelect('profile')}
            className={navItemClass(activePage === 'profile', isPending)}
            title={lockedTitle(t(lang, 'আমার প্রোফাইল', 'My Profile'))}
          >
            <UserCircle2 className="w-5 h-5 shrink-0" />
            {!isCollapsed && (
              <>
                <span className="flex-1 truncate">{t(lang, 'আমার প্রোফাইল', 'My Profile')}</span>
                {isPending && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
              </>
            )}
          </button>
        )}

        {/* Admin Panel (visible ONLY to Admin & Assistant Admins) */}
        {isAdmin && (
          <div className="pt-2 mt-2 border-t border-slate-200">
            <button
              onClick={() => handleSelect('admin')}
              className={navItemClass(activePage === 'admin')}
              title={t(lang, 'অ্যাডমিন প্যানেল', 'Admin Panel')}
            >
              <Settings className="w-5 h-5 shrink-0" />
              {!isCollapsed && (
                <>
                  <span className="flex-1 truncate">{t(lang, 'অ্যাডমিন প্যানেল', 'Admin Panel')}</span>
                  {adminUnreadCount > 0 && (
                    <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-full bg-[#D95D24] text-white shrink-0">
                      {adminUnreadCount}
                    </span>
                  )}
                </>
              )}
            </button>
          </div>
        )}
      </nav>

      {/* 3. Full-width Rounded Utility Buttons */}
      <div className="px-3 pt-3 pb-3 border-t border-slate-200 bg-[#F8FAFC] space-y-2">
        <button
          onClick={onEnableNotifications}
          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-[13.5px] font-semibold text-white bg-[#116530] hover:bg-[#0B4120] transition-colors cursor-pointer"
          title={t(lang, 'মোবাইল নোটিফিকেশন চালু করুন', 'Enable Mobile Notifications')}
        >
          <span className="flex items-center gap-2 min-w-0">
            {notificationsEnabled ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#86EFAC]" />
            ) : (
              <Bell className="w-4 h-4 shrink-0" />
            )}
            {!isCollapsed && (
              <span className="truncate">
                {notificationsEnabled
                  ? t(lang, 'নোটিফিকেশন চালু আছে', 'Notifications On')
                  : t(lang, 'মোবাইল নোটিফিকেশন চালু করুন', 'Enable Notifications')}
              </span>
            )}
          </span>
          {!isCollapsed && unreadNotices > 0 && (
            <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-full bg-[#D95D24] text-white shrink-0">
              {unreadNotices}
            </span>
          )}
        </button>

        <button
          onClick={onClearCache}
          className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-[13.5px] font-semibold transition-colors cursor-pointer ${
            hasAppUpdate
              ? 'text-white bg-[#7A1C24] hover:bg-[#5E151B] shadow-sm'
              : 'text-[#7A1C24] bg-[#FDF2F3] border border-[#E5B5B9] hover:bg-[#FCE4E6]'
          }`}
          title={t(lang, 'অ্যাপ আপডেট / ক্যাশ ক্লিয়ার', 'App Update / Clear Cache')}
        >
          <RefreshCw className="w-4 h-4 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="truncate">{t(lang, 'অ্যাপ আপডেট / ক্যাশ ক্লিয়ার', 'Update / Clear Cache')}</span>
              {hasAppUpdate && (
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#D95D24] text-white shrink-0">
                  {t(lang, 'নতুন', 'New')}
                </span>
              )}
            </>
          )}
        </button>

        {!isCollapsed && isSignedIn && !isInstalled && (
          <button
            onClick={onInstallClick}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium text-[#B84919] bg-[#FFF4ED] border border-[#FDBA8C] hover:bg-[#FFE9D9] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t(lang, 'অ্যাপ ইনস্টল করুন', 'Install App')}</span>
          </button>
        )}

        {/* 4. Bottom Row: Language Toggle + Logout / Sign In */}
        {!isCollapsed && (
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Sidebar language toggle"
              className="inline-flex items-center p-0.5 rounded-full bg-white border border-slate-200"
            >
              <button
                onClick={() => onChangeLang('bn')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#116530] text-white'
                    : 'text-slate-600 hover:text-[#116530]'
                }`}
              >
                বাংলা
              </button>
              <button
                onClick={() => onChangeLang('en')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#116530] text-white'
                    : 'text-slate-600 hover:text-[#116530]'
                }`}
              >
                EN
              </button>
            </div>

            {isSignedIn ? (
              <button
                onClick={onSignOut}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0 text-[#7A1C24]" />
                {t(lang, 'লগআউট', 'Logout')}
              </button>
            ) : (
              <button
                onClick={onSignIn}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#D95D24] hover:bg-[#B84919] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                {t(lang, 'লগইন', 'Login')}
              </button>
            )}
          </div>
        )}

        {/* 5. Developer Credit Footer */}
        {!isCollapsed && (
          <div className="pt-2 border-t border-slate-200/80 text-center leading-tight">
            <p className="text-[10.5px] text-slate-500">
              {t(lang, 'ডেভেলপড বাই', 'Developed by')}
            </p>
            <p className="text-[11.5px] font-semibold text-[#0F294A] mt-0.5">
              {t(
                lang,
                'ডাঃ মোঃ মোস্তাফিজুর রহমান তুহিন',
                'Dr. Md. Mostafizur Rahman Tuhin'
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 ${
          isCollapsed ? 'w-20' : 'w-72'
        }`}
      >
        {sidebarContent}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={onCloseMobile} />
          <div className="relative w-76 max-w-[86vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
