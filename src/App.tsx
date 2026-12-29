import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  WifiOff,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from './firebase';
import {
  AdminNotification,
  AdminPermissions,
  AdminRosterEntry,
  ChatMessage,
  ChatReactionKey,
  ChatReplyQuote,
  CreativeCategory,
  CreativeWork,
  DepartedFriend,
  FormConfig,
  Language,
  MemberProfile,
  NoticeItem,
  OpinionMessage,
  OpinionTopic,
  PageId,
  PhotoAlbum,
  SiteConfig,
  VideoItem,
} from './types';
import {
  FULL_ADMIN_PERMISSIONS,
  NO_ADMIN_PERMISSIONS,
  normalizeAdminPermissions,
  summarizePermissions,
} from './utils/adminPermissions';
import {
  INITIAL_CREATIVE_WORKS,
  INITIAL_NOTICES,
  INITIAL_PHOTO_ALBUMS,
  INITIAL_SITE_CONFIG,
  INITIAL_VIDEO_ITEMS,
} from './data/seedData';
import { DEFAULT_FORM_CONFIG, t } from './utils/translations';
import {
  ApprovedRosterSets,
  isApprovedAgainstApproved,
  isApprovedRegistration,
  isPendingAgainstApproved,
  isPendingRegistration,
  normalizeUserDocToMemberProfile,
} from './utils/memberStatus';
import {
  backupMemberPhotoToDrive,
  getDriveMemberName,
  isFreshPhotoUpload,
} from './utils/driveBackup';
import {
  clearAppCacheAndReload,
  useOnlineStatus,
  usePWAInstall,
} from './hooks/usePWAInstall';
import {
  APP_UPDATE_EVENT,
  APP_UPDATE_MESSAGE_BN,
  APP_UPDATE_MESSAGE_EN,
  AppUpdateInfo,
  checkServerVersion,
  hasNotifiedUpdateBuild,
  markNotifiedUpdateBuild,
  readStoredAppUpdate,
} from './utils/appUpdate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { Coc86Crest } from './components/Coc86Crest';
import { EmailRegisterPayload } from './components/AuthPortalCard';
import { AdminMemberFormData } from './components/MemberFormModal';
import { showSystemNotification, syncAppBadge } from './utils/pwaNotifications';
import {
  IOSInstallGuideModal,
  PWAInstallBanner,
} from './components/PWAInstallBanner';
import { NotificationBell } from './components/NotificationBell';
import { HomePage } from './pages/HomePage';
import { HistoryPage } from './pages/HistoryPage';
import { LogoPage } from './pages/LogoPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { MemorialPage } from './pages/MemorialPage';
import { PhotoGalleryPage } from './pages/PhotoGalleryPage';
import { FriendsPhotosPage } from './pages/FriendsPhotosPage';
import { FriendsFamilyPhotosPage } from './pages/FriendsFamilyPhotosPage';
import { VideoGalleryPage } from './pages/VideoGalleryPage';
import { CreativeWorksPage } from './pages/CreativeWorksPage';
import { OpinionPage } from './pages/OpinionPage';
import { ChatBoxPage } from './pages/ChatBoxPage';
import { RegisterPage } from './pages/RegisterPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

const LS_KEY = 'coc86_portal_state_v2';

function readLocal<T>(field: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed[field] ?? fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(patch: Record<string, unknown>) {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const current = raw ? JSON.parse(raw) : {};
    localStorage.setItem(LS_KEY, JSON.stringify({ ...current, ...patch }));
  } catch {
    // ignore storage quota failures
  }
}

function isSystemSuperAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

function toIsoTimestamp(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    const maybeTs = val as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      try {
        return maybeTs.toDate().toISOString();
      } catch {
        return undefined;
      }
    }
    if (typeof maybeTs.seconds === 'number') {
      return new Date(maybeTs.seconds * 1000).toISOString();
    }
  }
  return undefined;
}

function filterRealMembers(list: MemberProfile[]): MemberProfile[] {
  return list.filter((m) => !m.isSample && !isSystemSuperAdminEmail(m.email));
}

function computeNextMemberCode(list: MemberProfile[]): string {
  let maxNum = 0;
  for (const m of filterRealMembers(list)) {
    if (!isApprovedRegistration(m) || !m.memberCode) continue;
    const match = m.memberCode.match(/^COC\s*(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `COC ${String(maxNum + 1).padStart(3, '0')}`;
}

function MainApp() {
  const [lang, setLang] = useState<Language>(() => readLocal('lang', 'bn'));
  const [activePage, setActivePage] = useState<PageId>('home');
  const [activeCreativeTab, setActiveCreativeTab] = useState<CreativeCategory>('app');
  const [openAddWorkModal, setOpenAddWorkModal] = useState(false);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Auth & RBAC state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [realIsSuperAdmin, setRealIsSuperAdmin] = useState(false);
  const [realIsAdmin, setRealIsAdmin] = useState(false);
  const [realIsApproved, setRealIsApproved] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissions>(NO_ADMIN_PERMISSIONS);
  const [adminRoster, setAdminRoster] = useState<AdminRosterEntry[]>([]);

  const currentPermissions = useMemo<AdminPermissions>(() => {
    if (realIsSuperAdmin) return FULL_ADMIN_PERMISSIONS;
    if (realIsAdmin) return adminPermissions;
    return NO_ADMIN_PERMISSIONS;
  }, [realIsSuperAdmin, realIsAdmin, adminPermissions]);

  // Portal data (members strictly come from cloud Firestore — zero localStorage fallback)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() =>
    readLocal('siteConfig', INITIAL_SITE_CONFIG)
  );
  const [notices, setNotices] = useState<NoticeItem[]>(() =>
    readLocal('notices', INITIAL_NOTICES)
  );
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [userDocs, setUserDocs] = useState<MemberProfile[]>([]);
  const [approvedRoster, setApprovedRoster] = useState<ApprovedRosterSets>(() => ({
    ids: new Set<string>(),
    emails: new Set<string>(),
  }));
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [publicApprovedCount, setPublicApprovedCount] = useState<number>(0);
  const [formConfig, setFormConfig] = useState<FormConfig>(DEFAULT_FORM_CONFIG);
  const [departedFriends, setDepartedFriends] = useState<DepartedFriend[]>([]);
  const [photoAlbums, setPhotoAlbums] = useState<PhotoAlbum[]>(() =>
    readLocal('photoAlbums', INITIAL_PHOTO_ALBUMS)
  );
  const [videoItems, setVideoItems] = useState<VideoItem[]>(() =>
    readLocal('videoItems', INITIAL_VIDEO_ITEMS)
  );
  const [creativeWorks, setCreativeWorks] = useState<CreativeWork[]>(() =>
    readLocal('creativeWorks', INITIAL_CREATIVE_WORKS)
  );
  const [opinionTopics, setOpinionTopics] = useState<OpinionTopic[]>([]);
  const [opinionMessages, setOpinionMessages] = useState<OpinionMessage[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // PWA, Notifications & Toast state
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    if (typeof Notification === 'undefined') return false;
    return Notification.permission === 'granted';
  });
  const [focusPendingToken, setFocusPendingToken] = useState(0);
  const [openProfileEditToken, setOpenProfileEditToken] = useState(0);
  const [focusNoticesToken, setFocusNoticesToken] = useState(0);
  const [focusAdminNotificationsToken, setFocusAdminNotificationsToken] = useState(0);
  const [focusOpinionTopicId, setFocusOpinionTopicId] = useState<string | null>(null);
  const [focusOpinionTopicToken, setFocusOpinionTopicToken] = useState(0);
  const seenPendingIdsRef = useRef<Set<string> | null>(null);
  const seenAdminRoleNotifIdsRef = useRef<Set<string> | null>(null);
  const seenNoticeIdsRef = useRef<Set<string> | null>(null);
  const seenOpinionTopicIdsRef = useRef<Set<string> | null>(null);
  const seenOpinionMsgIdsRef = useRef<Set<string> | null>(null);
  const seenChatMsgIdsRef = useRef<Set<string> | null>(null);
  const ensuredPendingUidRef = useRef<string | null>(null);
  const langRef = useRef<Language>(lang);
  langRef.current = lang;
  const [unreadNotices, setUnreadNotices] = useState(0);
  const [lastReadNotificationsAt, setLastReadNotificationsAt] = useState<number>(0);
  const [clearedNotificationsAt, setClearedNotificationsAt] = useState<number>(0);
  const [appUpdate, setAppUpdate] = useState<AppUpdateInfo | null>(() => readStoredAppUpdate());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  // Show smart PWA install prompt only after an approved member logs in (once per session)
  const isApprovedLoggedIn = Boolean(user) && (realIsApproved || realIsAdmin);
  useEffect(() => {
    if (!isApprovedLoggedIn || isInstalled) {
      setShowInstallBanner(false);
      return;
    }
    try {
      const dismissedInSession = sessionStorage.getItem('coc86_install_banner_dismissed') === '1';
      if (dismissedInSession) {
        setShowInstallBanner(false);
        return;
      }
    } catch {
      // ignore storage errors
    }
    const timer = setTimeout(() => setShowInstallBanner(true), 1200);
    return () => clearTimeout(timer);
  }, [isApprovedLoggedIn, isInstalled]);

  // Persist language choice
  useEffect(() => {
    writeLocal({ lang });
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }, [lang]);

  // Startup Firestore connectivity check & purge any legacy localStorage members cache
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if ('members' in parsed) {
          delete parsed.members;
          localStorage.setItem(LS_KEY, JSON.stringify(parsed));
        }
      }
    } catch {
      // ignore storage errors
    }
    try {
      void testFirestoreConnection().catch(() => {
        // Non-blocking connection check
      });
    } catch {
      // Ignore sync errors
    }
  }, []);

  // Auth listener & real-time RBAC verification with strict 3-second failsafe timeout
  useEffect(() => {
    let active = true;
    let unsubAdmin: (() => void) | null = null;
    let unsubApproved: (() => void) | null = null;
    let roleFailsafeTimer: ReturnType<typeof setTimeout> | null = null;
    let unsubscribeAuth: (() => void) | null = null;

    const clearRoleFailsafe = () => {
      if (roleFailsafeTimer) {
        clearTimeout(roleFailsafeTimer);
        roleFailsafeTimer = null;
      }
    };

    const cleanupRoleSubs = () => {
      clearRoleFailsafe();
      if (unsubAdmin) {
        unsubAdmin();
        unsubAdmin = null;
      }
      if (unsubApproved) {
        unsubApproved();
        unsubApproved = null;
      }
    };

    // Strict 3000ms failsafe so stalled auth or slow mobile networks never hang startup
    const authFailsafeTimer = setTimeout(() => {
      if (active) {
        setAuthReady(true);
      }
    }, 3000);

    try {
      unsubscribeAuth = onAuthStateChanged(
        auth,
        (currentUser) => {
          if (!active) return;
          clearTimeout(authFailsafeTimer);
          cleanupRoleSubs();
          setUser(currentUser);
          if (!currentUser) {
            setRealIsSuperAdmin(false);
            setRealIsAdmin(false);
            setRealIsApproved(false);
            setAdminPermissions(NO_ADMIN_PERMISSIONS);
            setAdminRoster([]);
            setAuthReady(true);
            return;
          }

          const isBootstrapAdmin =
            currentUser.emailVerified && isSystemSuperAdminEmail(currentUser.email);
          let adminDocExists = false;
          let adminDocSuper = false;
          let adminDocRawPermissions: unknown = undefined;
          let approvedDocExists = false;
          let adminResolved = false;
          let approvedResolved = false;

          const applyFlags = () => {
            if (!active) return;
            const isSuperFlag = isBootstrapAdmin || adminDocSuper;
            const isAdminFlag = isBootstrapAdmin || adminDocExists;
            const isApprovedFlag = isAdminFlag || approvedDocExists;
            setRealIsSuperAdmin(isSuperFlag);
            setRealIsAdmin(isAdminFlag);
            setRealIsApproved(isApprovedFlag);
            if (isSuperFlag) {
              setAdminPermissions(FULL_ADMIN_PERMISSIONS);
            } else if (isAdminFlag) {
              setAdminPermissions(normalizeAdminPermissions(adminDocRawPermissions, false));
            } else {
              setAdminPermissions(NO_ADMIN_PERMISSIONS);
            }
            if (adminResolved && approvedResolved) {
              clearRoleFailsafe();
              setAuthReady(true);
            }
          };

          // Immediately apply bootstrap status while waiting for role docs
          if (isBootstrapAdmin) {
            setRealIsSuperAdmin(true);
            setRealIsAdmin(true);
            setRealIsApproved(true);
            setAdminPermissions(FULL_ADMIN_PERMISSIONS);
          }

          // Strict 3000ms failsafe for role doc resolution
          roleFailsafeTimer = setTimeout(() => {
            if (!active) return;
            adminResolved = true;
            approvedResolved = true;
            applyFlags();
            setAuthReady(true);
          }, 3000);

          try {
            unsubAdmin = onSnapshot(
              doc(db, 'admins', currentUser.uid),
              (snap) => {
                adminDocExists = snap.exists();
                adminDocSuper = snap.exists() && snap.data()?.role === 'super_admin';
                adminDocRawPermissions = snap.exists() ? snap.data()?.permissions : undefined;
                adminResolved = true;
                applyFlags();
              },
              () => {
                adminDocExists = false;
                adminDocSuper = false;
                adminDocRawPermissions = undefined;
                adminResolved = true;
                applyFlags();
              }
            );
          } catch {
            adminDocExists = false;
            adminDocSuper = false;
            adminDocRawPermissions = undefined;
            adminResolved = true;
            applyFlags();
          }

          try {
            unsubApproved = onSnapshot(
              doc(db, 'approvedMembers', currentUser.uid),
              (snap) => {
                approvedDocExists = snap.exists();
                approvedResolved = true;
                applyFlags();
              },
              () => {
                approvedDocExists = false;
                approvedResolved = true;
                applyFlags();
              }
            );
          } catch {
            approvedDocExists = false;
            approvedResolved = true;
            applyFlags();
          }
        },
        () => {
          if (!active) return;
          clearTimeout(authFailsafeTimer);
          setAuthReady(true);
        }
      );
    } catch {
      clearTimeout(authFailsafeTimer);
      setAuthReady(true);
    }

    return () => {
      active = false;
      clearTimeout(authFailsafeTimer);
      cleanupRoleSubs();
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  // Load public collections from Firestore with non-blocking timeout & error handling
  useEffect(() => {
    let active = true;
    async function loadPublic() {
      const fetchCfg = (async () => {
        try {
          const cfgSnap = await getDoc(doc(db, 'siteConfig', 'main'));
          if (active && cfgSnap.exists()) {
            setSiteConfig({ ...INITIAL_SITE_CONFIG, ...(cfgSnap.data() as SiteConfig) });
          }
        } catch {
          // Keep seeded local data silently on cold start or unseeded rules
        }
      })();
      const fetchDep = (async () => {
        try {
          const depSnap = await getDocs(query(collection(db, 'departedFriends'), limit(50)));
          if (active) {
            const list = depSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<DepartedFriend, 'id'>),
            }));
            setDepartedFriends(list);
            writeLocal({ departedFriends: list });
          }
        } catch {
          // Leave empty state on cold start or fetch error
        }
      })();
      try {
        await Promise.race([
          Promise.allSettled([fetchCfg, fetchDep]),
          new Promise<void>((resolve) => setTimeout(resolve, 3000)),
        ]);
      } catch {
        // Ignore timeout/fetch errors
      }
    }
    void loadPublic();

    return () => {
      active = false;
    };
  }, []);

  // Live internal notices strictly for approved members & admins (blocked for pending users)
  useEffect(() => {
    if (!authReady || !user || (!realIsApproved && !realIsAdmin)) {
      seenNoticeIdsRef.current = null;
      return;
    }
    const unsubNotices = onSnapshot(
      query(collection(db, 'notices'), limit(50)),
      (snap) => {
        if (snap.empty) {
          seenNoticeIdsRef.current = new Set();
          return;
        }
        const list = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as Omit<NoticeItem, 'id'>),
            id: d.id,
            createdAt: toIsoTimestamp(raw.createdAt),
            updatedAt: toIsoTimestamp(raw.updatedAt),
          };
        });
        setNotices(list);

        const activeList = list.filter((n) => n.active !== false);
        if (seenNoticeIdsRef.current === null) {
          seenNoticeIdsRef.current = new Set(activeList.map((n) => n.id));
          return;
        }
        const newlyAdded = activeList.filter(
          (n) => !seenNoticeIdsRef.current!.has(n.id) && n.authorUid !== user.uid
        );
        activeList.forEach((n) => seenNoticeIdsRef.current!.add(n.id));
        if (newlyAdded.length > 0) {
          const latest = newlyAdded[0];
          const currentLang = langRef.current;
          const title =
            currentLang === 'bn'
              ? latest.titleBn || latest.titleEn || 'নতুন নোটিশ'
              : latest.titleEn || latest.titleBn || 'New Notice';
          const body =
            currentLang === 'bn'
              ? (latest.bodyBn || latest.bodyEn || title).slice(0, 140)
              : (latest.bodyEn || latest.bodyBn || title).slice(0, 140);
          showSystemNotification({
            title: currentLang === 'bn' ? `নতুন নোটিশ: ${title}` : `New Notice: ${title}`,
            body,
            tag: 'coc86-alert',
          });
        }
      },
      () => {
        // ignore errors
      }
    );
    return () => unsubNotices();
  }, [authReady, user, realIsApproved, realIsAdmin]);

  // Live Opinion / Discussion topics & messages strictly for approved members & admins
  useEffect(() => {
    if (!authReady || !user || (!realIsApproved && !realIsAdmin)) {
      setOpinionTopics([]);
      setOpinionMessages([]);
      seenOpinionTopicIdsRef.current = null;
      seenOpinionMsgIdsRef.current = null;
      return;
    }
    const unsubTopics = onSnapshot(
      query(collection(db, 'opinionTopics'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as Omit<OpinionTopic, 'id'>),
            id: d.id,
            createdAt: toIsoTimestamp(raw.createdAt),
            updatedAt: toIsoTimestamp(raw.updatedAt),
          };
        });
        setOpinionTopics(list);

        if (seenOpinionTopicIdsRef.current === null) {
          seenOpinionTopicIdsRef.current = new Set(list.map((tItem) => tItem.id));
          return;
        }
        const newlyAdded = list.filter(
          (tItem) => !seenOpinionTopicIdsRef.current!.has(tItem.id) && tItem.authorUid !== user.uid
        );
        list.forEach((tItem) => seenOpinionTopicIdsRef.current!.add(tItem.id));
        if (newlyAdded.length > 0) {
          const latest = newlyAdded[0];
          const currentLang = langRef.current;
          const topicTitle =
            currentLang === 'bn'
              ? latest.titleBn || latest.titleEn
              : latest.titleEn || latest.titleBn;
          showSystemNotification({
            title: currentLang === 'bn' ? 'নতুন মতামত / আলোচনা' : 'New Opinion Topic',
            body: topicTitle,
            tag: 'coc86-alert',
          });
        }
      },
      () => {
        // ignore listener errors
      }
    );
    const unsubMessages = onSnapshot(
      query(collection(db, 'opinionMessages'), limit(500)),
      (snap) => {
        const list = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as Omit<OpinionMessage, 'id'>),
            id: d.id,
            createdAt: toIsoTimestamp(raw.createdAt),
          };
        });
        setOpinionMessages(list);

        if (seenOpinionMsgIdsRef.current === null) {
          seenOpinionMsgIdsRef.current = new Set(list.map((m) => m.id));
          return;
        }
        const newlyAdded = list.filter(
          (m) => !seenOpinionMsgIdsRef.current!.has(m.id) && m.authorUid !== user.uid
        );
        list.forEach((m) => seenOpinionMsgIdsRef.current!.add(m.id));
        if (newlyAdded.length > 0) {
          const latest = newlyAdded[0];
          const currentLang = langRef.current;
          const sender = latest.authorNickname || latest.authorFullName || 'COC 86';
          showSystemNotification({
            title:
              currentLang === 'bn'
                ? `${sender} মতামত দিয়েছেন`
                : `${sender} posted an opinion`,
            body: (latest.text || '').slice(0, 140),
            tag: 'coc86-alert',
          });
        }
      },
      () => {
        // ignore listener errors
      }
    );
    return () => {
      unsubTopics();
      unsubMessages();
    };
  }, [authReady, user, realIsApproved, realIsAdmin]);

  // Live Group Chat Box ("আড্ডা / Chat Box") strictly for approved members & admins
  useEffect(() => {
    if (!authReady || !user || (!realIsApproved && !realIsAdmin)) {
      setChatMessages([]);
      seenChatMsgIdsRef.current = null;
      return;
    }
    const unsubChat = onSnapshot(
      query(collection(db, 'chatMessages'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as Omit<ChatMessage, 'id'>),
            id: d.id,
            createdAt: toIsoTimestamp(raw.createdAt),
            editedAt: raw.editedAt ? toIsoTimestamp(raw.editedAt) : undefined,
          };
        });
        setChatMessages(list);

        if (seenChatMsgIdsRef.current === null) {
          seenChatMsgIdsRef.current = new Set(list.map((m) => m.id));
          return;
        }
        const newlyAdded = list.filter(
          (m) => !seenChatMsgIdsRef.current!.has(m.id) && m.authorUid !== user.uid
        );
        list.forEach((m) => seenChatMsgIdsRef.current!.add(m.id));
        if (newlyAdded.length > 0) {
          const latest = newlyAdded[0];
          const currentLang = langRef.current;
          const sender = latest.authorNickname || latest.authorFullName || 'COC 86';
          const isMentioned =
            Array.isArray(latest.mentionedUserIds) && latest.mentionedUserIds.includes(user.uid);
          const preview = (latest.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
          showSystemNotification({
            title: isMentioned
              ? currentLang === 'bn'
                ? `${sender} আড্ডায় আপনাকে মেনশন করেছেন`
                : `${sender} mentioned you in Chat Box`
              : currentLang === 'bn'
              ? `${sender} আড্ডায় একটি মেসেজ দিয়েছেন`
              : `${sender} sent a message in Chat Box`,
            body: preview,
            tag: 'coc86-alert',
          });
        }
      },
      () => {
        // ignore listener errors
      }
    );
    return () => unsubChat();
  }, [authReady, user, realIsApproved, realIsAdmin]);

  // Real-time dynamic professions & custom optional profile fields (appSettings/formConfig)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'appSettings', 'formConfig'),
      (snap) => {
        if (!snap.exists()) {
          setFormConfig(DEFAULT_FORM_CONFIG);
          return;
        }
        const data = snap.data() as Partial<FormConfig>;
        const professions =
          Array.isArray(data.professions) && data.professions.length > 0
            ? data.professions
            : DEFAULT_FORM_CONFIG.professions;
        const customFields = Array.isArray(data.customFields) ? data.customFields : [];
        const hiddenBuiltInFields = Array.isArray(data.hiddenBuiltInFields)
          ? data.hiddenBuiltInFields
          : [];
        const optionalFieldOrder = Array.isArray(data.optionalFieldOrder)
          ? data.optionalFieldOrder
          : [];
        const builtInFieldLabels =
          data.builtInFieldLabels && typeof data.builtInFieldLabels === 'object'
            ? data.builtInFieldLabels
            : {};
        const creativeCategoryOrder =
          Array.isArray(data.creativeCategoryOrder) && data.creativeCategoryOrder.length > 0
            ? data.creativeCategoryOrder
            : DEFAULT_FORM_CONFIG.creativeCategoryOrder;
        setFormConfig({
          professions,
          customFields,
          hiddenBuiltInFields,
          optionalFieldOrder,
          builtInFieldLabels,
          creativeCategoryOrder,
          updatedAt: toIsoTimestamp(data.updatedAt),
          updatedBy: data.updatedBy,
        });
      },
      () => {
        // Keep defaults if appSettings/formConfig has not been created yet
      }
    );
    return unsub;
  }, []);

  // Real-time Creative Works sync (preserves order index across devices)
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'creativeWorks'), limit(100)),
      (snap) => {
        if (snap.empty) return;
        const list: CreativeWork[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as Omit<CreativeWork, 'id' | 'createdAt' | 'updatedAt'>),
            id: d.id,
            createdAt: toIsoTimestamp(raw.createdAt),
            updatedAt: toIsoTimestamp(raw.updatedAt),
          };
        });
        list.sort((a, b) => {
          const oa = typeof a.order === 'number' ? a.order : 999999;
          const ob = typeof b.order === 'number' ? b.order : 999999;
          return oa - ob;
        });
        setCreativeWorks(list);
      },
      () => {
        // keep cached/seeded list on offline error
      }
    );
    return unsub;
  }, []);

  // Real-time public non-PII approved member count for Hero Banner (works logged-out & pending)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'stats', 'public'),
      (snap) => {
        if (snap.exists()) {
          const count = snap.data()?.approvedMemberCount;
          if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
            setPublicApprovedCount(count);
          }
        }
      },
      () => {
        // ignore if stats doc doesn't exist yet
      }
    );
    return unsub;
  }, []);

  // Real-time members, users (admin only), & admin notifications (flat top-level listeners, zero nesting)
  useEffect(() => {
    if (!authReady || !user) {
      setMembers([]);
      setUserDocs([]);
      setMembersLoaded(false);
      setAdminNotifications([]);
      seenPendingIdsRef.current = null;
      return;
    }

    let active = true;
    const unsubs: Array<() => void> = [];
    // Strict 3000ms failsafe so membersLoaded never hangs on slow/offline mobile networks
    const membersFailsafeTimer = setTimeout(() => {
      if (active) setMembersLoaded(true);
    }, 3000);
    unsubs.push(() => clearTimeout(membersFailsafeTimer));

    if (realIsApproved || realIsAdmin) {
      try {
        const unsubMembers = onSnapshot(
          collection(db, 'members'),
          (snap) => {
            clearTimeout(membersFailsafeTimer);
            const mapped = snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as Omit<MemberProfile, 'id'>),
                id: d.id,
                sourceCollection: 'members' as const,
                approvedAt: toIsoTimestamp(raw.approvedAt),
                singlePhotoUpdatedAt: toIsoTimestamp(raw.singlePhotoUpdatedAt),
                familyPhotoUpdatedAt: toIsoTimestamp(raw.familyPhotoUpdatedAt),
                createdAt: toIsoTimestamp(raw.createdAt),
                updatedAt: toIsoTimestamp(raw.updatedAt),
              };
            });
            const realOnly = filterRealMembers(mapped);
            realOnly.sort((a, b) => {
              const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
              const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
              return ta - tb;
            });
            setMembers(realOnly);
            setMembersLoaded(true);
          },
          (err) => {
            clearTimeout(membersFailsafeTimer);
            console.error('Members snapshot error:', err);
            setMembersLoaded(true);
          }
        );
        unsubs.push(unsubMembers);
      } catch (err) {
        clearTimeout(membersFailsafeTimer);
        console.error('Members listener setup error:', err);
        setMembersLoaded(true);
      }

      // Real-time Photo Gallery & Video Gallery listeners (powers live galleries & Notification Bell)
      const getItemTimeMs = (iso?: string, fallbackId?: string): number => {
        if (iso) {
          const parsed = new Date(iso).getTime();
          if (!Number.isNaN(parsed) && parsed > 0) return parsed;
        }
        if (fallbackId) {
          const match = fallbackId.match(/(\d{13})/);
          if (match) return Number(match[1]);
        }
        return 0;
      };

      const unsubAlbums = onSnapshot(
        query(collection(db, 'photoAlbums'), limit(100)),
        (snap) => {
          if (!active || snap.empty) return;
          const list: PhotoAlbum[] = snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              ...(raw as Omit<PhotoAlbum, 'id'>),
              id: d.id,
              createdAt: toIsoTimestamp(raw.createdAt),
              updatedAt: toIsoTimestamp(raw.updatedAt),
            };
          });
          list.sort(
            (a, b) =>
              getItemTimeMs(b.createdAt, b.id) - getItemTimeMs(a.createdAt, a.id)
          );
          setPhotoAlbums(list);
          writeLocal({ photoAlbums: list });
        },
        () => {
          // Graceful fallback to cached/sample gallery data on offline error
        }
      );
      unsubs.push(unsubAlbums);

      const unsubVideos = onSnapshot(
        query(collection(db, 'videoItems'), limit(100)),
        (snap) => {
          if (!active || snap.empty) return;
          const list: VideoItem[] = snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              ...(raw as Omit<VideoItem, 'id'>),
              id: d.id,
              createdAt: toIsoTimestamp(raw.createdAt),
              updatedAt: toIsoTimestamp(raw.updatedAt),
            };
          });
          list.sort(
            (a, b) =>
              getItemTimeMs(b.createdAt, b.id) - getItemTimeMs(a.createdAt, a.id)
          );
          setVideoItems(list);
          writeLocal({ videoItems: list });
        },
        () => {
          // Graceful fallback to cached/sample gallery data on offline error
        }
      );
      unsubs.push(unsubVideos);
    } else {
      try {
        const unsubOwn = onSnapshot(
          query(collection(db, 'members'), where('ownerUid', '==', user.uid), limit(5)),
          (snap) => {
            clearTimeout(membersFailsafeTimer);
            const ownDocs = snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as Omit<MemberProfile, 'id'>),
                id: d.id,
                sourceCollection: 'members' as const,
                approvedAt: toIsoTimestamp(raw.approvedAt),
                singlePhotoUpdatedAt: toIsoTimestamp(raw.singlePhotoUpdatedAt),
                familyPhotoUpdatedAt: toIsoTimestamp(raw.familyPhotoUpdatedAt),
                createdAt: toIsoTimestamp(raw.createdAt),
                updatedAt: toIsoTimestamp(raw.updatedAt),
              };
            });
            setMembers(filterRealMembers(ownDocs));
            setMembersLoaded(true);
          },
          () => {
            clearTimeout(membersFailsafeTimer);
            setMembersLoaded(true);
          }
        );
        unsubs.push(unsubOwn);
      } catch {
        clearTimeout(membersFailsafeTimer);
        setMembersLoaded(true);
      }
    }

    if (realIsAdmin) {
      // Flat parallel listener on `admins` so Super Admin can inspect/manage Assistant Admin roster & permissions
      const unsubAdmins = onSnapshot(
        collection(db, 'admins'),
        (snap) => {
          const roster: AdminRosterEntry[] = snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const role: AdminRosterEntry['role'] =
              raw.role === 'super_admin' ? 'super_admin' : 'assistant_admin';
            return {
              uid: d.id,
              role,
              email: typeof raw.email === 'string' ? raw.email : '',
              fullNameEn: typeof raw.fullNameEn === 'string' ? raw.fullNameEn : undefined,
              permissions: normalizeAdminPermissions(raw.permissions, role === 'super_admin'),
              grantedBy: typeof raw.grantedBy === 'string' ? raw.grantedBy : undefined,
              grantedAt: toIsoTimestamp(raw.grantedAt),
            };
          });
          setAdminRoster(roster);
        },
        () => {
          setAdminRoster([]);
        }
      );
      unsubs.push(unsubAdmins);

      if (currentPermissions.members) {
        // Flat parallel listener on `approvedMembers` so pending list matches members vs approvedMembers exactly
        const unsubApprovedList = onSnapshot(
          collection(db, 'approvedMembers'),
          (snap) => {
            const ids = new Set<string>();
            const emails = new Set<string>();
            snap.docs.forEach((d) => {
              ids.add(d.id);
              const raw = d.data() as Record<string, unknown>;
              if (typeof raw.ownerUid === 'string' && raw.ownerUid.trim()) {
                ids.add(raw.ownerUid.trim());
              }
              if (typeof raw.memberId === 'string' && raw.memberId.trim()) {
                ids.add(raw.memberId.trim());
              }
              if (typeof raw.email === 'string' && raw.email.trim()) {
                emails.add(raw.email.trim().toLowerCase());
              }
            });
            setApprovedRoster({ ids, emails });
          },
          (err) => {
            console.error('approvedMembers list snapshot error:', err);
            setApprovedRoster({ ids: new Set<string>(), emails: new Set<string>() });
          }
        );
        unsubs.push(unsubApprovedList);

        // Flat parallel listener on `users` so Google Sign-In & legacy user docs never go unseen
        const unsubUsers = onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const mappedUsers = snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return normalizeUserDocToMemberProfile(
                d.id,
                raw,
                toIsoTimestamp(raw.createdAt),
                toIsoTimestamp(raw.updatedAt)
              );
            });
            setUserDocs(filterRealMembers(mappedUsers));
          },
          (err) => {
            console.error('Users snapshot error:', err);
            setUserDocs([]);
          }
        );
        unsubs.push(unsubUsers);
      } else {
        setApprovedRoster({ ids: new Set<string>(), emails: new Set<string>() });
        setUserDocs([]);
        seenPendingIdsRef.current = null;
      }

      const unsubNotifs = onSnapshot(
        collection(db, 'notifications'),
        (snap) => {
          const list: AdminNotification[] = snap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              ...(raw as Omit<AdminNotification, 'id' | 'createdAt'>),
              id: d.id,
              createdAt: toIsoTimestamp(raw.createdAt),
            };
          });
          list.sort((a, b) => {
            const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return tb - ta;
          });
          setAdminNotifications(list);
        },
        (err) => {
          console.error('Notifications snapshot error:', err);
        }
      );
      unsubs.push(unsubNotifs);
    } else {
      setAdminRoster([]);
      setApprovedRoster({ ids: new Set<string>(), emails: new Set<string>() });
      setUserDocs([]);
      setAdminNotifications([]);
      seenPendingIdsRef.current = null;
      seenAdminRoleNotifIdsRef.current = null;
    }

    return () => {
      active = false;
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, realIsApproved, realIsAdmin, currentPermissions.members]);

  // Unified pending list comparing `members` directly against `approvedMembers` (plus any unlinked pending `users` doc)
  const pendingMembersList = useMemo(() => {
    if (!realIsAdmin || !currentPermissions.members) return [];
    const byOwnerUid = new Map<string, MemberProfile>();
    const finalizedOwnerUids = new Set<string>();

    // First process authoritative `members` docs against `approvedMembers`
    for (const m of members) {
      if (isPendingAgainstApproved(m, approvedRoster)) {
        byOwnerUid.set(m.ownerUid, m);
      } else {
        finalizedOwnerUids.add(m.ownerUid);
      }
    }

    // Then include any pending `users/{uid}` docs not yet present/finalized in `members` or `approvedMembers`
    for (const u of userDocs) {
      if (finalizedOwnerUids.has(u.ownerUid)) continue;
      if (byOwnerUid.has(u.ownerUid)) continue;
      if (isPendingAgainstApproved(u, approvedRoster) && isPendingRegistration(u)) {
        byOwnerUid.set(u.ownerUid, u);
      }
    }

    return Array.from(byOwnerUid.values()).sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [realIsAdmin, currentPermissions.members, members, userDocs, approvedRoster]);

  const approvedMembersList = useMemo(() => {
    if (!realIsAdmin && !realIsApproved) return [];
    return members.filter((m) =>
      realIsAdmin && currentPermissions.members
        ? isApprovedAgainstApproved(m, approvedRoster)
        : isApprovedRegistration(m)
    );
  }, [realIsAdmin, currentPermissions.members, realIsApproved, members, approvedRoster]);

  const pendingMembersCount = pendingMembersList.length;

  // Lightweight browser notification when a genuinely new pending user arrives (NO AudioContext / NO loops)
  useEffect(() => {
    if (!realIsAdmin || !currentPermissions.members || !membersLoaded) {
      seenPendingIdsRef.current = null;
      return;
    }
    const currentIds = new Set(pendingMembersList.map((m) => m.ownerUid));
    if (seenPendingIdsRef.current === null) {
      seenPendingIdsRef.current = currentIds;
      return;
    }
    const newlyAdded = pendingMembersList.filter((m) => !seenPendingIdsRef.current?.has(m.ownerUid));
    seenPendingIdsRef.current = currentIds;
    if (newlyAdded.length === 0) return;

    const currentLang = langRef.current;
    const latest = newlyAdded[0];
    const applicantName =
      currentLang === 'bn'
        ? latest.fullNameBn || latest.fullNameEn || 'একজন নতুন বন্ধু'
        : latest.fullNameEn || latest.fullNameBn || 'A new batchmate';
    const notifTitle =
      currentLang === 'bn' ? 'নতুন নিবন্ধন আবেদন' : 'New Registration Request';
    const notifBody =
      currentLang === 'bn'
        ? `${applicantName} নিবন্ধনের আবেদন করেছেন। অনুমোদন করতে ক্লিক করুন।`
        : `${applicantName} submitted a registration request. Click to review.`;

    showToast(`🔔 ${notifTitle}: ${applicantName}`);

    showSystemNotification({
      title: notifTitle,
      body: notifBody,
      tag: 'coc86-alert',
      onFallbackClick: () => {
        setActivePage('admin');
        setFocusPendingToken((prev) => prev + 1);
      },
    });
  }, [realIsAdmin, currentPermissions.members, membersLoaded, pendingMembersList, showToast]);

  // Helper to ensure ANY signed-in unapproved user (including Google Sign-In) has a pending record
  const ensurePendingRecordForUser = useCallback(async (currentUser: User) => {
    if (!currentUser.email) return;
    if (isSystemSuperAdminEmail(currentUser.email)) return;

    const uid = currentUser.uid;
    const memId = `mem-${uid}`;
    const rawName = (currentUser.displayName || '').trim();
    const emailPrefix = currentUser.email.split('@')[0] || 'Member';
    const safeName = rawName.length >= 2 ? rawName : emailPrefix.length >= 2 ? emailPrefix : 'New Member';
    const safeNick = safeName.split(/\s+/)[0].slice(0, 40) || 'Friend';

    // Ensure `users/{uid}` exists with explicit pending flags
    try {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          ownerUid: uid,
          memberId: memId,
          email: currentUser.email,
          displayName: safeName,
          fullNameEn: safeName,
          fullNameBn: safeName,
          nickname: safeNick,
          whatsapp: 'Pending',
          photoUrl: currentUser.photoURL || '',
          status: 'pending',
          approvalStatus: 'pending',
          approved: false,
          isApproved: false,
          provider: currentUser.providerData[0]?.providerId || 'google.com',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // ignore if rules/offline prevent write temporarily
    }

    // Ensure a matching `members/mem-{uid}` pending doc exists if user has none yet
    try {
      const ownQuerySnap = await getDocs(
        query(collection(db, 'members'), where('ownerUid', '==', uid), limit(1))
      );
      if (ownQuerySnap.empty) {
        await setDoc(doc(db, 'members', memId), {
          ownerUid: uid,
          fullNameEn: safeName,
          fullNameBn: safeName,
          nickname: safeNick,
          whatsapp: 'Pending',
          email: currentUser.email,
          bloodGroup: 'O+',
          currentDistrict: 'Chattogram',
          currentCountry: 'Bangladesh',
          permanentDistrict: 'Chattogram',
          permanentCountry: 'Bangladesh',
          profession: 'Service Holder',
          designation: '',
          designationEn: '',
          spouseName: '',
          spouseNameEn: '',
          sonName: '',
          sonNameEn: '',
          daughterName: '',
          daughterNameEn: '',
          photoUrl: currentUser.photoURL || '',
          customFields: {},
          customFieldsEn: {},
          approvalStatus: 'pending',
          status: 'pending',
          approved: false,
          isApproved: false,
          role: 'member',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        try {
          await setDoc(doc(db, 'notifications', `reg-${uid}-${Date.now()}`), {
            type: 'new_registration',
            titleBn: 'নতুন নিবন্ধন অনুমোদনের অপেক্ষায়',
            titleEn: 'New Registration Pending Approval',
            applicantNameBn: safeName,
            applicantNameEn: safeName,
            applicantEmail: currentUser.email,
            ownerUid: uid,
            memberId: memId,
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch {
          // non-critical admin notification doc
        }
      }
    } catch {
      // ignore if transient error
    }
  }, []);

  // One-time check per session: if a signed-in user sees the Pending Approval screen, make sure they exist in Firestore for Admin review
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      ensuredPendingUidRef.current = null;
      return;
    }
    if (realIsAdmin || realIsApproved) {
      return;
    }
    if (ensuredPendingUidRef.current === user.uid) return;
    const targetUser = user;
    const timer = window.setTimeout(() => {
      if (ensuredPendingUidRef.current === targetUser.uid) return;
      ensuredPendingUidRef.current = targetUser.uid;
      void ensurePendingRecordForUser(targetUser);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authReady, user, realIsAdmin, realIsApproved, ensurePendingRecordForUser]);

  // Helper to persist exact live approved member count in public non-PII stats/public
  const syncPublicMemberCount = useCallback(
    async (count: number) => {
      if (!user || !realIsAdmin) return;
      try {
        await setDoc(doc(db, 'stats', 'public'), {
          approvedMemberCount: Math.max(0, Math.floor(count)),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore transient sync failure
      }
    },
    [user, realIsAdmin]
  );

  // Keep stats/public automatically aligned whenever an Admin has loaded live members
  useEffect(() => {
    if (!realIsAdmin || !membersLoaded) return;
    const realApprovedCount = approvedMembersList.length;
    if (realApprovedCount !== publicApprovedCount) {
      syncPublicMemberCount(realApprovedCount);
    }
  }, [realIsAdmin, membersLoaded, approvedMembersList.length, publicApprovedCount, syncPublicMemberCount]);

  // Strict access control — unlocked only for approved members & admins
  const isSystemSuperAdmin = isSystemSuperAdminEmail(user?.email);
  const effectiveCanViewPrivate = realIsAdmin || realIsApproved;
  const isPendingApproval = !!user && !effectiveCanViewPrivate;
  const isSidebarLocked = !user || isPendingApproval;
  const isPendingAllowedPage = (page: PageId) =>
    page === 'home' || page === 'history' || page === 'logo';
  const effectiveIsAdmin = realIsAdmin;
  const adminUnreadCount = realIsAdmin
    ? adminNotifications.filter((n) => !n.read).length
    : 0;
  const liveApprovedMemberCount = effectiveCanViewPrivate
    ? approvedMembersList.length
    : publicApprovedCount;

  // Load per-user lastReadNotificationsAt & clearedNotificationsAt from localStorage & Firestore
  useEffect(() => {
    if (!user) {
      setLastReadNotificationsAt(0);
      setClearedNotificationsAt(0);
      return;
    }
    const lsReadKey = `coc86_last_read_notifs_${user.uid}`;
    const lsClearedKey = `coc86_cleared_notifs_${user.uid}`;
    let localReadTs = 0;
    let localClearedTs = 0;
    try {
      const savedRead = localStorage.getItem(lsReadKey);
      if (savedRead) localReadTs = Number(savedRead) || 0;
      const savedCleared = localStorage.getItem(lsClearedKey);
      if (savedCleared) localClearedTs = Number(savedCleared) || 0;
    } catch {
      // ignore storage errors
    }
    setLastReadNotificationsAt(localReadTs);
    setClearedNotificationsAt(localClearedTs);

    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'userPreferences', user.uid));
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as {
          lastReadNotificationsAt?: number;
          clearedNotificationsAt?: number;
        };
        if (
          typeof data.lastReadNotificationsAt === 'number' &&
          data.lastReadNotificationsAt > localReadTs
        ) {
          setLastReadNotificationsAt(data.lastReadNotificationsAt);
          try {
            localStorage.setItem(lsReadKey, String(data.lastReadNotificationsAt));
          } catch {
            // ignore
          }
        }
        if (
          typeof data.clearedNotificationsAt === 'number' &&
          data.clearedNotificationsAt > localClearedTs
        ) {
          setClearedNotificationsAt(data.clearedNotificationsAt);
          try {
            localStorage.setItem(lsClearedKey, String(data.clearedNotificationsAt));
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore read error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleMarkNotificationsPanelRead = useCallback(() => {
    const now = Date.now();
    setLastReadNotificationsAt(now);
    setUnreadNotices(0);
    if (!user) return;
    try {
      localStorage.setItem(`coc86_last_read_notifs_${user.uid}`, String(now));
    } catch {
      // ignore storage errors
    }
    setDoc(
      doc(db, 'userPreferences', user.uid),
      {
        lastReadNotificationsAt: now,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {
      // gracefully ignore offline / rules propagation errors
    });
  }, [user]);

  const handleClearAllNotifications = useCallback(() => {
    const now = Date.now();
    setClearedNotificationsAt(now);
    setLastReadNotificationsAt(now);
    setUnreadNotices(0);
    if (!user) return;
    try {
      localStorage.setItem(`coc86_cleared_notifs_${user.uid}`, String(now));
      localStorage.setItem(`coc86_last_read_notifs_${user.uid}`, String(now));
    } catch {
      // ignore storage errors
    }
    setDoc(
      doc(db, 'userPreferences', user.uid),
      {
        clearedNotificationsAt: now,
        lastReadNotificationsAt: now,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {
      // gracefully ignore offline / rules propagation errors
    });
  }, [user]);

  const handleGoToOpinionTopic = useCallback((topicId: string) => {
    setFocusOpinionTopicId(topicId);
    setFocusOpinionTopicToken((prev) => prev + 1);
    setActivePage('opinion');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const persistNotificationPreference = useCallback(
    async (enabled: boolean, permission: NotificationPermission | 'unsupported') => {
      try {
        localStorage.setItem('coc86_notifications_enabled', enabled ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (!user) return;
      try {
        await setDoc(
          doc(db, 'userPreferences', user.uid),
          {
            notificationsEnabled: enabled,
            notificationPermission: permission,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // gracefully ignore if offline or rules pending deploy
      }
    },
    [user]
  );

  // Sync notification state with actual browser Notification.permission + localStorage + Firestore across login/logout
  useEffect(() => {
    const syncPermissionState = () => {
      if (typeof Notification === 'undefined') {
        setNotificationsEnabled(false);
        return;
      }
      const perm = Notification.permission;
      if (perm === 'granted') {
        setNotificationsEnabled(true);
        try {
          localStorage.setItem('coc86_notifications_enabled', '1');
        } catch {
          // ignore storage errors
        }
      } else {
        setNotificationsEnabled(false);
        try {
          localStorage.setItem('coc86_notifications_enabled', '0');
        } catch {
          // ignore storage errors
        }
      }
    };

    syncPermissionState();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncPermissionState();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [user]);

  useEffect(() => {
    if (!authReady || !user || typeof Notification === 'undefined') return;
    let cancelled = false;
    (async () => {
      const perm = Notification.permission;
      if (perm === 'granted') {
        try {
          const snap = await getDoc(doc(db, 'userPreferences', user.uid));
          if (cancelled) return;
          const data = snap.exists() ? (snap.data() as { notificationsEnabled?: boolean }) : null;
          if (!data || data.notificationsEnabled !== true) {
            await persistNotificationPreference(true, 'granted');
          }
        } catch {
          // ignore read failure
        }
      } else if (perm === 'denied') {
        try {
          await persistNotificationPreference(false, 'denied');
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, persistNotificationPreference]);

  // Clear PWA App Icon Badge when user is signed out
  useEffect(() => {
    if (authReady && !user) {
      syncAppBadge(0);
    }
  }, [authReady, user]);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return t(lang, 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।', 'Invalid email or password.');
    }
    if (code === 'auth/email-already-in-use') {
      return t(
        lang,
        'এই ইমেইলটি দিয়ে ইতিমধ্যেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগইন করুন।',
        'This email is already registered. Please sign in instead.'
      );
    }
    if (code === 'auth/weak-password') {
      return t(lang, 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.');
    }
    if (code === 'auth/invalid-email') {
      return t(lang, 'অনুগ্রহ করে সঠিক ইমেইল ঠিকানা লিখুন।', 'Please enter a valid email address.');
    }
    if (code === 'auth/too-many-requests') {
      return t(
        lang,
        'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
        'Too many attempts. Please wait a moment and try again.'
      );
    }
    if (code === 'auth/operation-not-allowed') {
      return t(
        lang,
        'ইমেইল/পাসওয়ার্ড লগইন চালু নেই। অনুগ্রহ করে Google দিয়ে সাইন ইন করুন।',
        'Email/password sign-in is not enabled yet. Please use Sign in with Google.'
      );
    }
    return t(lang, 'অনুরোধটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।', 'Could not complete authentication. Please try again.');
  };

  const formatExactAuthError = (err: unknown): string => {
    const firebaseErr = err as { code?: string; message?: string };
    const code = firebaseErr?.code || '';
    const message = firebaseErr?.message || '';
    if (code && message) {
      return `${code}: ${message}`;
    }
    return message || code || t(lang, 'লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।', 'Sign-in was cancelled or failed.');
  };

  // Complete Google Sign-In redirect flow once on mount when returning from mobile browser redirect
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result?.user) {
          showToast(t(lang, 'সফলভাবে লগইন হয়েছে।', 'Signed in successfully.'));
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error('Google redirect sign-in error:', err);
        showToast(formatExactAuthError(err));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth actions
  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast(t(lang, 'সফলভাবে লগইন হয়েছে।', 'Signed in successfully.'));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          showToast(
            t(
              lang,
              'পপআপ ব্লক হওয়ায় Google লগইন পেজে রিডাইরেক্ট করা হচ্ছে...',
              'Popup blocked — redirecting to Google Sign-In...'
            )
          );
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error('Google redirect fallback error:', redirectErr);
          const msg = formatExactAuthError(redirectErr);
          showToast(msg);
          throw new Error(msg);
        }
      }
      console.error('Google sign-in error:', err);
      const msg = formatExactAuthError(err);
      showToast(msg);
      throw new Error(msg);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      showToast(t(lang, 'সফলভাবে লগইন হয়েছে।', 'Signed in successfully.'));
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const handlePasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
      showToast(t(lang, 'পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।', 'Password reset email sent.'));
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const createRegistrationNotification = async (params: {
    ownerUid: string;
    memberId: string;
    fullNameBn: string;
    fullNameEn: string;
    email: string;
  }) => {
    const notifId = `reg-${params.ownerUid}-${Date.now()}`;
    await setDoc(doc(db, 'notifications', notifId), {
      type: 'new_registration',
      titleBn: 'নতুন নিবন্ধন অনুমোদনের অপেক্ষায়',
      titleEn: 'New Registration Pending Approval',
      applicantNameBn: params.fullNameBn,
      applicantNameEn: params.fullNameEn,
      applicantEmail: params.email,
      ownerUid: params.ownerUid,
      memberId: params.memberId,
      read: false,
      createdAt: serverTimestamp(),
    });
  };

  const handleEmailRegister = async (payload: EmailRegisterPayload) => {
    let createdUser: User;
    try {
      const cred = await createUserWithEmailAndPassword(auth, payload.email, payload.password);
      createdUser = cred.user;
    } catch (err) {
      throw new Error(mapAuthError(err));
    }

    const id = `mem-${createdUser.uid}`;
    try {
      await setDoc(doc(db, 'members', id), {
        ownerUid: createdUser.uid,
        fullNameEn: payload.fullNameEn,
        fullNameBn: payload.fullNameBn,
        nickname: payload.nickname,
        whatsapp: payload.whatsapp,
        email: payload.email,
        bloodGroup: payload.bloodGroup,
        currentDistrict: payload.currentDistrict,
        currentCountry: payload.currentCountry,
        permanentDistrict: payload.permanentDistrict,
        permanentCountry: payload.permanentCountry,
        profession: payload.profession,
        designation: payload.designation || '',
        designationEn: payload.designationEn || '',
        spouseName: payload.spouseName || '',
        spouseNameEn: payload.spouseNameEn || '',
        sonName: payload.sonName || '',
        sonNameEn: payload.sonNameEn || '',
        daughterName: payload.daughterName || '',
        daughterNameEn: payload.daughterNameEn || '',
        photoUrl: '',
        customFields: payload.customFields || {},
        customFieldsEn: payload.customFieldsEn || {},
        approvalStatus: 'pending',
        status: 'pending',
        approved: false,
        isApproved: false,
        role: 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Firestore write failed';
      showToast(
        t(
          lang,
          `নিবন্ধন সার্ভারে সংরক্ষণ করা যায়নি: ${msg}`,
          `Could not save registration to cloud: ${msg}`
        )
      );
      throw new Error(msg);
    }

    try {
      await setDoc(
        doc(db, 'users', createdUser.uid),
        {
          ownerUid: createdUser.uid,
          memberId: id,
          email: payload.email,
          displayName: payload.fullNameEn,
          fullNameEn: payload.fullNameEn,
          fullNameBn: payload.fullNameBn,
          nickname: payload.nickname,
          whatsapp: payload.whatsapp,
          photoUrl: '',
          status: 'pending',
          approvalStatus: 'pending',
          approved: false,
          isApproved: false,
          provider: 'password',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (userErr) {
      console.error('Could not mirror user registration status:', userErr);
    }

    try {
      await createRegistrationNotification({
        ownerUid: createdUser.uid,
        memberId: id,
        fullNameBn: payload.fullNameBn,
        fullNameEn: payload.fullNameEn,
        email: payload.email,
      });
    } catch (notifErr) {
      console.error('Could not create admin registration notification:', notifErr);
    }

    showToast(t(lang, 'নিবন্ধন সফলভাবে জমা দেওয়া হয়েছে।', 'Registration submitted for approval.'));
  };

  const handleSignOut = async () => {
    await signOut(auth);
    syncAppBadge(0);
    if (activePage === 'admin') setActivePage('home');
    showToast(t(lang, 'লগআউট সম্পন্ন হয়েছে।', 'Signed out.'));
  };

  const showPendingAlert = () => {
    showToast(
      t(
        lang,
        'অনুমোদনের জন্য অপেক্ষা করুন। অনুমোদন হলে ফুল এক্সেস পাবেন।',
        'Please wait for Admin approval. You will get full access once approved.'
      )
    );
  };

  // Keep logged-out and Pending (unapproved) users strictly on allowed pages and lock drawer;
  // also permanently block the personal profile page for system super admin.
  useEffect(() => {
    if (isSidebarLocked) {
      if (sidebarOpenMobile) setSidebarOpenMobile(false);
      if (!isPendingAllowedPage(activePage)) setActivePage('home');
      return;
    }
    if (isSystemSuperAdmin && activePage === 'profile') {
      setActivePage('home');
    }
  }, [isSidebarLocked, isSystemSuperAdmin, activePage, sidebarOpenMobile]);

  // Navigation handler
  const handleNavigate = (page: PageId, creativeTab?: CreativeCategory) => {
    if (isSidebarLocked && !isPendingAllowedPage(page)) {
      showPendingAlert();
      return;
    }
    if (isSystemSuperAdmin && page === 'profile') {
      return;
    }
    setActivePage(page);
    if (creativeTab) setActiveCreativeTab(creativeTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToLogin = () => {
    setActivePage('home');
    setTimeout(() => {
      const el = document.getElementById('portal-auth-card');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 60);
  };

  // Save siteConfig (History / Logo / Social Links)
  const handleSaveConfig = async (updated: SiteConfig) => {
    const clean: SiteConfig = { ...updated };
    setSiteConfig(clean);
    writeLocal({ siteConfig: clean });

    if (user && currentPermissions.history) {
      try {
        await setDoc(doc(db, 'siteConfig', 'main'), {
          ...clean,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
      }
    }
    showToast(t(lang, 'তথ্য সংরক্ষিত হয়েছে।', 'Saved successfully.'));
  };

  // Member Registration submit (strictly cloud Firestore, zero localStorage fallback)
  const handleSubmitProfile = async (
    data: Omit<MemberProfile, 'id' | 'ownerUid' | 'approvalStatus' | 'role'>
  ) => {
    if (!user) {
      const errMsg = t(
        lang,
        'নিবন্ধন জমা দিতে অনুগ্রহ করে প্রথমে লগইন করুন।',
        'Please sign in first before submitting your registration.'
      );
      showToast(errMsg);
      throw new Error(errMsg);
    }

    const id = `mem-${user.uid}`;
    try {
      await setDoc(doc(db, 'members', id), {
        ownerUid: user.uid,
        fullNameEn: data.fullNameEn,
        fullNameBn: data.fullNameBn,
        nickname: data.nickname,
        whatsapp: data.whatsapp,
        email: data.email,
        bloodGroup: data.bloodGroup,
        currentDistrict: data.currentDistrict,
        currentCountry: data.currentCountry,
        permanentDistrict: data.permanentDistrict,
        permanentCountry: data.permanentCountry,
        profession: data.profession,
        designation: data.designation || '',
        designationEn: data.designationEn || '',
        spouseName: data.spouseName || '',
        spouseNameEn: data.spouseNameEn || '',
        sonName: data.sonName || '',
        sonNameEn: data.sonNameEn || '',
        daughterName: data.daughterName || '',
        daughterNameEn: data.daughterNameEn || '',
        photoUrl: data.photoUrl || '',
        chambers: data.chambers || [],
        customFields: data.customFields || {},
        customFieldsEn: data.customFieldsEn || {},
        approvalStatus: 'pending',
        status: 'pending',
        approved: false,
        isApproved: false,
        role: 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Firestore write failed';
      showToast(
        t(
          lang,
          `নিবন্ধন সার্ভারে সংরক্ষণ করা যায়নি: ${msg}`,
          `Could not save registration to cloud: ${msg}`
        )
      );
      throw new Error(msg);
    }

    try {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          ownerUid: user.uid,
          memberId: id,
          email: data.email,
          displayName: data.fullNameEn,
          fullNameEn: data.fullNameEn,
          fullNameBn: data.fullNameBn,
          nickname: data.nickname,
          whatsapp: data.whatsapp,
          photoUrl: data.photoUrl || '',
          status: 'pending',
          approvalStatus: 'pending',
          approved: false,
          isApproved: false,
          provider: user.providerData[0]?.providerId || 'google.com',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (userErr) {
      console.error('Could not mirror user registration status:', userErr);
    }

    try {
      await createRegistrationNotification({
        ownerUid: user.uid,
        memberId: id,
        fullNameBn: data.fullNameBn,
        fullNameEn: data.fullNameEn,
        email: data.email,
      });
    } catch (notifErr) {
      console.error('Could not create admin registration notification:', notifErr);
    }
  };

  // Member Profile Edit submit (owner or admin, strictly cloud Firestore — syncs both members & approvedMembers)
  const handleUpdateProfile = async (
    id: string,
    patch: Omit<MemberProfile, 'id' | 'ownerUid' | 'approvalStatus' | 'role' | 'isSample'>
  ) => {
    if (!user) {
      const msg = t(lang, 'দয়া করে আবার লগইন করুন।', 'Please sign in again.');
      showToast(msg);
      throw new Error(msg);
    }

    const userEmailLower = (user.email || '').trim().toLowerCase();
    const target =
      members.find((m) => m.id === id) ||
      members.find((m) => m.ownerUid === user.uid) ||
      (userEmailLower
        ? members.find((m) => (m.email || '').trim().toLowerCase() === userEmailLower)
        : undefined);

    if (!target) {
      const msg = t(
        lang,
        'সদস্যের প্রোফাইল তথ্য খুঁজে পাওয়া যায়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।',
        'Could not locate your member record. Please refresh the page and try again.'
      );
      showToast(msg);
      throw new Error(msg);
    }

    const isEmailOwner =
      Boolean(userEmailLower) &&
      (target.email || '').trim().toLowerCase() === userEmailLower;
    const isOwner = target.ownerUid === user.uid || isEmailOwner;
    if (!isOwner && !currentPermissions.members) {
      const msg = t(
        lang,
        'এই প্রোফাইল পরিবর্তন করার অনুমতি আপনার নেই।',
        'You do not have permission to update this profile.'
      );
      showToast(msg);
      throw new Error(msg);
    }

    const nextPhoto = (patch.photoUrl || '').trim();
    const nextSingle = (patch.singlePhotoUrl || '').trim();
    const nextFamily = (patch.familyPhotoUrl || '').trim();

    // Defensive check so Firestore never rejects an oversized Base64 string (> 290 KB)
    const maxFieldChars = 290_000;
    if (
      nextPhoto.length > maxFieldChars ||
      nextSingle.length > maxFieldChars ||
      nextFamily.length > maxFieldChars
    ) {
      const msg = t(
        lang,
        'ছবির আকার অনেক বড় হয়ে গেছে। অনুগ্রহ করে ছবিটি আবার নির্বাচন করুন যাতে স্বয়ংক্রিয়ভাবে ১৫০ KB-এর নিচে কমপ্রেস হয়।',
        'One of the selected photos is too large. Please re-select it so it compresses under 150 KB.'
      );
      showToast(msg);
      throw new Error(msg);
    }

    const singleChanged = Boolean(
      nextSingle &&
        (isFreshPhotoUpload(nextSingle) ||
          nextSingle !== (target.singlePhotoUrl || '').trim())
    );
    const familyChanged = Boolean(
      nextFamily &&
        (isFreshPhotoUpload(nextFamily) ||
          nextFamily !== (target.familyPhotoUrl || '').trim())
    );

    try {
      const updatePayload: Record<string, unknown> = {
        fullNameEn: patch.fullNameEn,
        fullNameBn: patch.fullNameBn,
        nickname: patch.nickname,
        whatsapp: patch.whatsapp,
        email: patch.email,
        bloodGroup: patch.bloodGroup,
        currentDistrict: patch.currentDistrict,
        currentCountry: patch.currentCountry,
        permanentDistrict: patch.permanentDistrict,
        permanentCountry: patch.permanentCountry,
        profession: patch.profession,
        designation: patch.designation || '',
        designationEn: patch.designationEn || '',
        spouseName: patch.spouseName || '',
        spouseNameEn: patch.spouseNameEn || '',
        sonName: patch.sonName || '',
        sonNameEn: patch.sonNameEn || '',
        daughterName: patch.daughterName || '',
        daughterNameEn: patch.daughterNameEn || '',
        photoUrl: nextPhoto,
        singlePhotoUrl: nextSingle,
        familyPhotoUrl: nextFamily,
        chambers: patch.chambers || [],
        customFields: patch.customFields || {},
        customFieldsEn: patch.customFieldsEn || {},
        updatedAt: serverTimestamp(),
      };
      if (singleChanged) updatePayload.singlePhotoUpdatedAt = serverTimestamp();
      if (familyChanged) updatePayload.familyPhotoUpdatedAt = serverTimestamp();

      // 1. Save to authoritative members document using merge: true
      await setDoc(doc(db, 'members', target.id), updatePayload, { merge: true });

      // 2. Also sync compressed photos to existing approvedMembers/{uid} document using merge: true
      const approvedDocId = isOwner && user.uid ? user.uid : target.ownerUid;
      if (approvedDocId && /^[a-zA-Z0-9_-]{1,128}$/.test(approvedDocId)) {
        try {
          const approvedRef = doc(db, 'approvedMembers', approvedDocId);
          const approvedSnap = await getDoc(approvedRef);
          if (approvedSnap.exists()) {
            await setDoc(
              approvedRef,
              {
                photoUrl: nextPhoto,
                singlePhotoUrl: nextSingle,
                familyPhotoUrl: nextFamily,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        } catch (approvedErr) {
          console.warn('Could not mirror photo update to approvedMembers:', approvedErr);
        }
      }

      const driveMemberName = getDriveMemberName({
        fullNameEn: patch.fullNameEn,
        fullNameBn: patch.fullNameBn,
        nickname: patch.nickname,
      });
      if (singleChanged) {
        void backupMemberPhotoToDrive({
          memberId: target.id,
          memberName: driveMemberName,
          photoType: 'single',
          photoUrl: nextSingle,
        });
      }
      if (familyChanged) {
        void backupMemberPhotoToDrive({
          memberId: target.id,
          memberName: driveMemberName,
          photoType: 'family',
          photoUrl: nextFamily,
        });
      }
      showToast(t(lang, 'প্রোফাইল সফলভাবে আপডেট হয়েছে।', 'Profile updated successfully.'));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const rawMsg = err instanceof Error ? err.message : String(err);
      console.error(`Failed to update profile members/${target.id}:`, err);
      let friendlyMsg = '';
      if (code === 'permission-denied' || /permission-denied|insufficient permissions/i.test(rawMsg)) {
        friendlyMsg = t(
          lang,
          'প্রোফাইল সংরক্ষণ করা যায়নি (অনুমতি প্রত্যাখ্যাত: permission-denied)। অনুগ্রহ করে লগআউট করে আবার লগইন করুন অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।',
          'Could not save profile (permission-denied). Please sign out and sign in again, or contact the Admin.'
        );
      } else if (/maximum|size|1048576|too large/i.test(rawMsg)) {
        friendlyMsg = t(
          lang,
          'প্রোফাইলের ছবির মোট আকার সীমা ছাড়িয়ে গেছে। অনুগ্রহ করে ছোট আকারের ছবি ব্যবহার করুন।',
          'Combined photo size exceeded the database limit. Please upload smaller photos.'
        );
      } else {
        friendlyMsg = t(
          lang,
          `প্রোফাইল ও ছবি সংরক্ষণ করা যায়নি: ${code || rawMsg}`,
          `Could not save profile and photos: ${code || rawMsg}`
        );
      }
      showToast(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  };

  // Admin: Save dynamic professions, custom optional fields & category order to Firestore
  const handleSaveFormConfig = async (nextConfig: FormConfig) => {
    if (!user || !currentPermissions.formConfig) return;
    try {
      await setDoc(doc(db, 'appSettings', 'formConfig'), {
        professions: nextConfig.professions,
        customFields: nextConfig.customFields,
        hiddenBuiltInFields:
          nextConfig.hiddenBuiltInFields ?? formConfig.hiddenBuiltInFields ?? [],
        optionalFieldOrder:
          nextConfig.optionalFieldOrder ?? formConfig.optionalFieldOrder ?? [],
        builtInFieldLabels:
          nextConfig.builtInFieldLabels ?? formConfig.builtInFieldLabels ?? {},
        creativeCategoryOrder:
          nextConfig.creativeCategoryOrder ||
          formConfig.creativeCategoryOrder ||
          DEFAULT_FORM_CONFIG.creativeCategoryOrder,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      showToast(t(lang, 'ফর্ম ও পেশার তালিকা সংরক্ষিত হয়েছে।', 'Form & professions saved.'));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'appSettings/formConfig');
    }
  };

  // Admin: Reorder Creative Works category tabs and persist in Firestore
  const handleReorderCreativeCategories = async (nextOrder: CreativeCategory[]) => {
    setFormConfig((prev) => ({ ...prev, creativeCategoryOrder: nextOrder }));
    if (!user || !(currentPermissions.formConfig || currentPermissions.creative)) return;
    try {
      await setDoc(doc(db, 'appSettings', 'formConfig'), {
        professions: formConfig.professions,
        customFields: formConfig.customFields,
        hiddenBuiltInFields: formConfig.hiddenBuiltInFields || [],
        optionalFieldOrder: formConfig.optionalFieldOrder || [],
        builtInFieldLabels: formConfig.builtInFieldLabels || {},
        creativeCategoryOrder: nextOrder,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      showToast(t(lang, 'বিভাগের ক্রম সংরক্ষিত হয়েছে।', 'Category order saved.'));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'appSettings/formConfig');
    }
  };

  // Admin: Directly add a new approved member with next sequential Member ID (COC XXX)
  const handleAddMemberByAdmin = async (data: AdminMemberFormData) => {
    if (!user || !currentPermissions.members) return;
    const ownerUid = `admin-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const id = `mem-${ownerUid}`;
    const assignedCode = computeNextMemberCode(members);
    const shouldPromoteSuperAdmin = assignedCode === 'COC 001' && realIsSuperAdmin;
    const role: MemberProfile['role'] = shouldPromoteSuperAdmin ? 'super_admin' : 'member';

    try {
      await setDoc(doc(db, 'members', id), {
        ownerUid,
        fullNameEn: data.fullNameEn,
        fullNameBn: data.fullNameBn,
        nickname: data.nickname,
        whatsapp: data.whatsapp,
        email: data.email,
        bloodGroup: data.bloodGroup,
        currentDistrict: data.currentDistrict,
        currentCountry: data.currentCountry,
        permanentDistrict: data.permanentDistrict,
        permanentCountry: data.permanentCountry,
        profession: data.profession,
        designation: data.designation || '',
        designationEn: data.designationEn || '',
        spouseName: data.spouseName || '',
        spouseNameEn: data.spouseNameEn || '',
        sonName: data.sonName || '',
        sonNameEn: data.sonNameEn || '',
        daughterName: data.daughterName || '',
        daughterNameEn: data.daughterNameEn || '',
        photoUrl: data.photoUrl || '',
        singlePhotoUrl: data.singlePhotoUrl || '',
        familyPhotoUrl: data.familyPhotoUrl || '',
        chambers: data.chambers || [],
        customFields: data.customFields || {},
        customFieldsEn: data.customFieldsEn || {},
        approvalStatus: 'approved',
        role,
        memberCode: assignedCode,
        approvedAt: serverTimestamp(),
        ...((data.singlePhotoUrl || '').trim() ? { singlePhotoUpdatedAt: serverTimestamp() } : {}),
        ...((data.familyPhotoUrl || '').trim() ? { familyPhotoUpdatedAt: serverTimestamp() } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nextApprovedCount =
        members.filter((m) => m.approvalStatus === 'approved').length + 1;
      await syncPublicMemberCount(nextApprovedCount);
      const driveMemberName = getDriveMemberName({
        fullNameEn: data.fullNameEn,
        fullNameBn: data.fullNameBn,
        nickname: data.nickname,
      });
      if ((data.singlePhotoUrl || '').trim()) {
        void backupMemberPhotoToDrive({
          memberId: id,
          memberName: driveMemberName,
          photoType: 'single',
          photoUrl: data.singlePhotoUrl!.trim(),
        });
      }
      if ((data.familyPhotoUrl || '').trim()) {
        void backupMemberPhotoToDrive({
          memberId: id,
          memberName: driveMemberName,
          photoType: 'family',
          photoUrl: data.familyPhotoUrl!.trim(),
        });
      }
      showToast(
        t(
          lang,
          `নতুন সদস্য অনুমোদিত অবস্থায় যুক্ত হয়েছে (${assignedCode})।`,
          `New member added and approved (${assignedCode}).`
        )
      );
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Firestore write failed';
      showToast(t(lang, `সদস্য যোগ করা যায়নি: ${msg}`, `Could not add member: ${msg}`));
      throw new Error(msg);
    }
  };

  // Admin: Edit any member profile (pending or approved)
  const handleUpdateMemberByAdmin = async (id: string, data: AdminMemberFormData) => {
    if (!user || !currentPermissions.members) return;
    const target = members.find((m) => m.id === id);
    if (!realIsSuperAdmin && target?.role === 'super_admin') {
      showToast(
        t(
          lang,
          'সহকারী অ্যাডমিন মূল অ্যাডমিনের প্রোফাইল পরিবর্তন করতে পারবেন না।',
          'Assistant Admins cannot modify the Super Admin profile.'
        )
      );
      return;
    }
    const nextSingle = (data.singlePhotoUrl || '').trim();
    const nextFamily = (data.familyPhotoUrl || '').trim();
    const singleChanged = Boolean(
      nextSingle &&
        (isFreshPhotoUpload(nextSingle) ||
          nextSingle !== (target?.singlePhotoUrl || '').trim())
    );
    const familyChanged = Boolean(
      nextFamily &&
        (isFreshPhotoUpload(nextFamily) ||
          nextFamily !== (target?.familyPhotoUrl || '').trim())
    );
    try {
      const updatePayload: Record<string, unknown> = {
        fullNameEn: data.fullNameEn,
        fullNameBn: data.fullNameBn,
        nickname: data.nickname,
        whatsapp: data.whatsapp,
        email: data.email,
        bloodGroup: data.bloodGroup,
        currentDistrict: data.currentDistrict,
        currentCountry: data.currentCountry,
        permanentDistrict: data.permanentDistrict,
        permanentCountry: data.permanentCountry,
        profession: data.profession,
        designation: data.designation || '',
        designationEn: data.designationEn || '',
        spouseName: data.spouseName || '',
        spouseNameEn: data.spouseNameEn || '',
        sonName: data.sonName || '',
        sonNameEn: data.sonNameEn || '',
        daughterName: data.daughterName || '',
        daughterNameEn: data.daughterNameEn || '',
        photoUrl: data.photoUrl || '',
        singlePhotoUrl: nextSingle,
        familyPhotoUrl: nextFamily,
        chambers: data.chambers || [],
        customFields: data.customFields || {},
        customFieldsEn: data.customFieldsEn || {},
        updatedAt: serverTimestamp(),
      };
      if (singleChanged) updatePayload.singlePhotoUpdatedAt = serverTimestamp();
      if (familyChanged) updatePayload.familyPhotoUpdatedAt = serverTimestamp();
      await updateDoc(doc(db, 'members', id), updatePayload);
      const driveMemberName = getDriveMemberName({
        fullNameEn: data.fullNameEn,
        fullNameBn: data.fullNameBn,
        nickname: data.nickname,
      });
      if (singleChanged) {
        void backupMemberPhotoToDrive({
          memberId: id,
          memberName: driveMemberName,
          photoType: 'single',
          photoUrl: nextSingle,
        });
      }
      if (familyChanged) {
        void backupMemberPhotoToDrive({
          memberId: id,
          memberName: driveMemberName,
          photoType: 'family',
          photoUrl: nextFamily,
        });
      }
      showToast(t(lang, 'সদস্যের প্রোফাইল আপডেট হয়েছে।', 'Member profile updated.'));
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Firestore update failed';
      showToast(t(lang, `আপডেট করা যায়নি: ${msg}`, `Could not update member: ${msg}`));
      throw new Error(msg);
    }
  };

  // Admin member actions (updates BOTH users/{ownerUid}, approvedMembers/{ownerUid}, and members/{id})
  const handleApproveMember = async (id: string) => {
    const target =
      members.find((m) => m.id === id) ||
      pendingMembersList.find((m) => m.id === id);
    if (!user || !currentPermissions.members || !target) return;

    const assignedCode = target.memberCode || computeNextMemberCode(members);
    const isFirstRealMember = assignedCode === 'COC 001';
    const shouldPromoteSuperAdmin = isFirstRealMember && realIsSuperAdmin;
    const nextRole: MemberProfile['role'] = shouldPromoteSuperAdmin ? 'super_admin' : target.role;
    const memberDocId = target.sourceCollection === 'users' ? `mem-${target.ownerUid}` : id;

    try {
      if (target.sourceCollection === 'users') {
        const safeWhatsapp =
          target.whatsapp && target.whatsapp.length >= 6 && target.whatsapp !== '—'
            ? target.whatsapp
            : 'Pending';
        await setDoc(doc(db, 'members', memberDocId), {
          ownerUid: target.ownerUid,
          fullNameEn: target.fullNameEn.length >= 2 ? target.fullNameEn : 'COC 86 Member',
          fullNameBn: target.fullNameBn.length >= 2 ? target.fullNameBn : target.fullNameEn || 'COC 86 Member',
          nickname: target.nickname || 'Friend',
          whatsapp: safeWhatsapp,
          email: target.email && target.email !== '—' ? target.email : 'pending@coc86.local',
          bloodGroup: target.bloodGroup || 'O+',
          currentDistrict: target.currentDistrict || 'Chattogram',
          currentCountry: target.currentCountry || 'Bangladesh',
          permanentDistrict: target.permanentDistrict || 'Chattogram',
          permanentCountry: target.permanentCountry || 'Bangladesh',
          profession: target.profession || 'Service Holder',
          photoUrl: target.photoUrl || '',
          approvalStatus: 'approved',
          status: 'approved',
          approved: true,
          isApproved: true,
          role: nextRole,
          memberCode: assignedCode,
          approvedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const updatePayload: Record<string, unknown> = {
          approvalStatus: 'approved',
          status: 'approved',
          approved: true,
          isApproved: true,
          memberCode: assignedCode,
          approvedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (shouldPromoteSuperAdmin && nextRole !== target.role) {
          updatePayload.role = nextRole;
        }
        await updateDoc(doc(db, 'members', memberDocId), updatePayload);
      }

      // Sync the auth/user document so both collections agree
      try {
        await setDoc(
          doc(db, 'users', target.ownerUid),
          {
            ownerUid: target.ownerUid,
            memberId: memberDocId,
            email: target.email && target.email !== '—' ? target.email : '',
            fullNameEn: target.fullNameEn,
            fullNameBn: target.fullNameBn,
            status: 'approved',
            approvalStatus: 'approved',
            approved: true,
            isApproved: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (userSyncErr) {
        console.error('Could not sync users doc on approve:', userSyncErr);
      }

      // Grant immediate access via approvedMembers gate (storing ID + email for reliable matching)
      await setDoc(doc(db, 'approvedMembers', target.ownerUid), {
        approvedAt: serverTimestamp(),
        approvedBy: user.uid,
        ownerUid: target.ownerUid,
        memberId: memberDocId,
        email: target.email && target.email !== '—' ? target.email.trim().toLowerCase() : '',
        fullNameEn: target.fullNameEn,
        fullNameBn: target.fullNameBn,
      });

      if (shouldPromoteSuperAdmin && target.ownerUid !== user.uid) {
        await setDoc(doc(db, 'admins', target.ownerUid), {
          role: 'super_admin',
          email: target.email,
          fullNameEn: target.fullNameEn,
          grantedBy: user.uid,
          grantedAt: serverTimestamp(),
        });
        const actorProfile = members.find((m) => m.ownerUid === user.uid);
        const safeMemberId =
          /^[a-zA-Z0-9_-]{1,128}$/.test(memberDocId) ? memberDocId : 'member';
        try {
          await setDoc(
            doc(
              db,
              'notifications',
              `role-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
            ),
            {
              type: 'admin_role_change',
              action: 'update_permissions',
              titleBn: 'সুপার অ্যাডমিন ক্ষমতা প্রদান',
              titleEn: 'Super Admin Role Granted',
              messageBn: `${target.fullNameBn || target.fullNameEn}-কে সুপার অ্যাডমিন ক্ষমতা প্রদান করা হয়েছে।`,
              messageEn: `${target.fullNameEn || target.fullNameBn} has been granted Super Admin privileges.`,
              applicantNameBn: (target.fullNameBn || target.fullNameEn || 'সদস্য').slice(0, 150),
              applicantNameEn: (target.fullNameEn || target.fullNameBn || 'Member').slice(0, 150),
              applicantEmail: (target.email || '').slice(0, 200),
              actorNameBn: (
                actorProfile?.fullNameBn ||
                actorProfile?.fullNameEn ||
                user.displayName ||
                'অ্যাডমিন'
              ).slice(0, 150),
              actorNameEn: (
                actorProfile?.fullNameEn ||
                actorProfile?.fullNameBn ||
                user.displayName ||
                'Admin'
              ).slice(0, 150),
              ownerUid: user.uid,
              memberId: safeMemberId,
              read: false,
              createdAt: serverTimestamp(),
            }
          );
        } catch (err) {
          console.error('Could not record super admin promotion notification:', err);
        }
      }

      const matchingNotifs = adminNotifications.filter(
        (n) =>
          n.type === 'new_registration' &&
          (n.memberId === id || n.memberId === memberDocId || n.ownerUid === target.ownerUid) &&
          !n.read
      );
      await Promise.all(
        matchingNotifs.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }))
      );

      const alreadyApprovedInMembers = members.some(
        (m) => m.id === memberDocId && isApprovedRegistration(m)
      );
      const nextApprovedCount =
        members.filter((m) => isApprovedRegistration(m)).length +
        (alreadyApprovedInMembers ? 0 : 1);
      await syncPublicMemberCount(nextApprovedCount);

      showToast(
        shouldPromoteSuperAdmin
          ? t(
              lang,
              `সদস্য অনুমোদিত (${assignedCode}) এবং সুপার অ্যাডমিন হিসেবে নিয়োগ দেওয়া হয়েছে।`,
              `Member approved (${assignedCode}) and promoted to Super Admin.`
            )
          : t(
              lang,
              `সদস্য অনুমোদিত হয়েছে (${assignedCode})।`,
              `Member approved (${assignedCode}).`
            )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${memberDocId}`);
    }
  };

  const handleRejectMember = async (id: string) => {
    const target =
      members.find((m) => m.id === id) ||
      pendingMembersList.find((m) => m.id === id);
    if (!user || !currentPermissions.members || !target) return;
    try {
      if (target.sourceCollection !== 'users') {
        await updateDoc(doc(db, 'members', id), {
          approvalStatus: 'rejected',
          status: 'rejected',
          approved: false,
          isApproved: false,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await setDoc(
          doc(db, 'users', target.ownerUid),
          {
            ownerUid: target.ownerUid,
            status: 'rejected',
            approvalStatus: 'rejected',
            approved: false,
            isApproved: false,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // ignore if missing
      }
      try {
        await deleteDoc(doc(db, 'approvedMembers', target.ownerUid));
      } catch {
        // ignore if doc wasn't created yet
      }
      const nextApprovedCount = members.filter(
        (m) => m.id !== id && isApprovedRegistration(m)
      ).length;
      await syncPublicMemberCount(nextApprovedCount);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${id}`);
    }
  };

  // Write internal admin power/role changes strictly into the Admin & Assistant Admin-only `notifications` collection
  const recordAdminRoleNotification = useCallback(
    async (params: {
      action: AdminNotification['action'];
      target: MemberProfile;
      titleBn: string;
      titleEn: string;
      messageBn: string;
      messageEn: string;
    }) => {
      if (!user || !realIsAdmin) return;
      const actorProfile = members.find((m) => m.ownerUid === user.uid);
      const actorNameBn = (
        actorProfile?.fullNameBn ||
        actorProfile?.fullNameEn ||
        user.displayName ||
        'অ্যাডমিন'
      ).slice(0, 150);
      const actorNameEn = (
        actorProfile?.fullNameEn ||
        actorProfile?.fullNameBn ||
        user.displayName ||
        'Admin'
      ).slice(0, 150);
      const targetNameBn = (params.target.fullNameBn || params.target.fullNameEn || 'সদস্য').slice(0, 150);
      const targetNameEn = (params.target.fullNameEn || params.target.fullNameBn || 'Member').slice(0, 150);
      const safeMemberId =
        /^[a-zA-Z0-9_-]{1,128}$/.test(params.target.id) ? params.target.id : 'member';
      const notifId = `role-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      try {
        await setDoc(doc(db, 'notifications', notifId), {
          type: 'admin_role_change',
          action: params.action || 'update_permissions',
          titleBn: params.titleBn.slice(0, 200),
          titleEn: params.titleEn.slice(0, 200),
          messageBn: params.messageBn.slice(0, 600),
          messageEn: params.messageEn.slice(0, 600),
          applicantNameBn: targetNameBn,
          applicantNameEn: targetNameEn,
          applicantEmail: (params.target.email || '').slice(0, 200),
          actorNameBn,
          actorNameEn,
          ownerUid: user.uid,
          memberId: safeMemberId,
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Could not record admin role notification:', err);
      }
    },
    [user, realIsAdmin, members]
  );

  // Alert only Admins & Assistant Admins in real time when an internal admin role/power change occurs
  useEffect(() => {
    if (!realIsAdmin) {
      seenAdminRoleNotifIdsRef.current = null;
      return;
    }
    const roleNotifs = adminNotifications.filter((n) => n.type === 'admin_role_change');
    if (seenAdminRoleNotifIdsRef.current === null) {
      seenAdminRoleNotifIdsRef.current = new Set(roleNotifs.map((n) => n.id));
      return;
    }
    const newlyArrived = roleNotifs.filter(
      (n) => !n.read && !seenAdminRoleNotifIdsRef.current!.has(n.id)
    );
    roleNotifs.forEach((n) => seenAdminRoleNotifIdsRef.current!.add(n.id));
    if (newlyArrived.length === 0) return;

    const latest = newlyArrived[0];
    // Skip duplicate browser notification for the admin who just performed the action
    if (user && latest.ownerUid === user.uid) return;

    const currentLang = langRef.current;
    const title = currentLang === 'bn' ? latest.titleBn : latest.titleEn;
    const body =
      currentLang === 'bn'
        ? latest.messageBn || latest.messageEn || title
        : latest.messageEn || latest.messageBn || title;
    showToast(`🛡️ ${title}`);

    showSystemNotification({
      title,
      body,
      tag: 'coc86-alert',
      onFallbackClick: () => {
        setActivePage('admin');
        setFocusAdminNotificationsToken((prev) => prev + 1);
      },
    });
  }, [realIsAdmin, adminNotifications, user, showToast]);

  const handleSaveAssistantAdmin = async (
    member: MemberProfile,
    permissions: AdminPermissions,
    isNew: boolean
  ) => {
    if (!user || !realIsSuperAdmin || member.isSample || member.role === 'super_admin') return;
    const targetNameBn = member.fullNameBn || member.fullNameEn;
    const targetNameEn = member.fullNameEn || member.fullNameBn;
    const permSummaryBn = summarizePermissions(permissions, 'bn');
    const permSummaryEn = summarizePermissions(permissions, 'en');
    try {
      await updateDoc(doc(db, 'members', member.id), {
        role: 'assistant_admin',
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'admins', member.ownerUid), {
        role: 'assistant_admin',
        email: member.email,
        fullNameEn: member.fullNameEn,
        permissions,
        grantedBy: user.uid,
        grantedAt: serverTimestamp(),
      });
      await recordAdminRoleNotification({
        action: isNew ? 'promote_assistant' : 'update_permissions',
        target: member,
        titleBn: isNew ? 'নতুন সহকারী অ্যাডমিন নিয়োগ' : 'সহকারী অ্যাডমিনের অনুমতি পরিবর্তন',
        titleEn: isNew
          ? 'New Assistant Admin Appointed'
          : 'Assistant Admin Permissions Updated',
        messageBn: isNew
          ? `${targetNameBn}-কে সহকারী অ্যাডমিন হিসেবে নিয়োগ দেওয়া হয়েছে। অনুমতি: ${permSummaryBn}`
          : `${targetNameBn}-এর সহকারী অ্যাডমিন অনুমতি আপডেট হয়েছে। সক্রিয়: ${permSummaryBn}`,
        messageEn: isNew
          ? `${targetNameEn} has been appointed as Assistant Admin. Permissions: ${permSummaryEn}`
          : `${targetNameEn}'s Assistant Admin permissions were updated. Active: ${permSummaryEn}`,
      });
      showToast(
        isNew
          ? t(
              lang,
              'সহকারী অ্যাডমিন হিসেবে নিয়োগ দেওয়া হয়েছে।',
              'Assistant Admin appointed.'
            )
          : t(
              lang,
              'সহকারী অ্যাডমিনের অনুমতি সংরক্ষিত হয়েছে।',
              'Assistant Admin permissions saved.'
            )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${member.ownerUid}`);
    }
  };

  const handleRevokeAssistantAdmin = async (member: MemberProfile) => {
    if (!user || !realIsSuperAdmin || member.isSample || member.role === 'super_admin') return;
    const targetNameBn = member.fullNameBn || member.fullNameEn;
    const targetNameEn = member.fullNameEn || member.fullNameBn;
    try {
      await updateDoc(doc(db, 'members', member.id), {
        role: 'member',
        updatedAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'admins', member.ownerUid));
      await recordAdminRoleNotification({
        action: 'revoke_assistant',
        target: member,
        titleBn: 'সহকারী অ্যাডমিন পদ প্রত্যাহার',
        titleEn: 'Assistant Admin Role Revoked',
        messageBn: `${targetNameBn}-এর সহকারী অ্যাডমিন পদ প্রত্যাহার করা হয়েছে।`,
        messageEn: `${targetNameEn}'s Assistant Admin role has been revoked.`,
      });
      showToast(
        t(
          lang,
          'সহকারী অ্যাডমিন পদ প্রত্যাহার করা হয়েছে।',
          'Assistant Admin role revoked.'
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admins/${member.ownerUid}`);
    }
  };

  const handleDeleteMember = async (id: string) => {
    const target =
      members.find((m) => m.id === id) ||
      pendingMembersList.find((m) => m.id === id);
    if (!user || !currentPermissions.members) return;
    if (target?.role === 'super_admin') return;
    if (target?.role === 'assistant_admin' && !realIsSuperAdmin) return;
    try {
      if (!target || target.sourceCollection !== 'users') {
        await deleteDoc(doc(db, 'members', id));
      }
      if (target) {
        if (target.role === 'assistant_admin' && realIsSuperAdmin) {
          try {
            await deleteDoc(doc(db, 'admins', target.ownerUid));
          } catch {
            // ignore if missing
          }
        }
        try {
          await deleteDoc(doc(db, 'users', target.ownerUid));
        } catch {
          // ignore if missing
        }
        try {
          await deleteDoc(doc(db, 'approvedMembers', target.ownerUid));
        } catch {
          // ignore if missing
        }
        if (target.role === 'assistant_admin') {
          const targetNameBn = target.fullNameBn || target.fullNameEn;
          const targetNameEn = target.fullNameEn || target.fullNameBn;
          await recordAdminRoleNotification({
            action: 'delete_assistant',
            target,
            titleBn: 'সহকারী অ্যাডমিন অপসারণ',
            titleEn: 'Assistant Admin Removed',
            messageBn: `সহকারী অ্যাডমিন ${targetNameBn}-কে তালিকা থেকে মুছে ফেলা হয়েছে।`,
            messageEn: `Assistant Admin ${targetNameEn} has been removed from the roster.`,
          });
        }
      }
      const nextApprovedCount = members.filter(
        (m) => m.id !== id && isApprovedRegistration(m)
      ).length;
      await syncPublicMemberCount(nextApprovedCount);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `members/${id}`);
    }
  };

  // Admin Notification actions
  const handleMarkAllNotificationsRead = async () => {
    if (!user || !realIsAdmin) return;
    const unread = adminNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      await Promise.all(
        unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }))
      );
      showToast(t(lang, 'সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে।', 'All notifications marked as read.'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!user || !realIsAdmin) return;
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
    }
  };

  // Notices CRUD
  const handleAddNotice = async (
    data: Omit<NoticeItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `notice-${Date.now()}`;
    const authorUid = user?.uid || 'preview-admin';
    const nowIso = new Date().toISOString();
    const item: NoticeItem = {
      id,
      authorUid,
      active: data.active !== false,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...data,
    };
    if (user && currentPermissions.notices) {
      try {
        await setDoc(doc(db, 'notices', id), {
          ...data,
          active: data.active !== false,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `notices/${id}`);
      }
    }
    setNotices((prev) => {
      const next = [item, ...prev.filter((n) => n.id !== id)];
      writeLocal({ notices: next });
      return next;
    });
    setUnreadNotices((n) => n + 1);
    showToast(t(lang, 'নোটিশ সফলভাবে প্রকাশিত হয়েছে', 'Notice published successfully.'));
  };

  const handleUpdateNotice = async (
    id: string,
    patch: Partial<Omit<NoticeItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (user && currentPermissions.notices) {
      try {
        await updateDoc(doc(db, 'notices', id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notices/${id}`);
      }
    }
    setNotices((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, ...patch } : n));
      writeLocal({ notices: next });
      return next;
    });
  };

  const handleDeleteNotice = async (id: string) => {
    if (user && currentPermissions.notices) {
      try {
        await deleteDoc(doc(db, 'notices', id));
      } catch {
        // ignore unseeded sample
      }
    }
    setNotices((prev) => {
      const next = prev.filter((n) => n.id !== id);
      writeLocal({ notices: next });
      return next;
    });
  };

  // Departed Friends CRUD
  const handleAddDeparted = async (
    data: Omit<DepartedFriend, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `dep-${Date.now()}`;
    const authorUid = user?.uid || 'preview-admin';
    const item: DepartedFriend = { id, authorUid, ...data };
    if (user && realIsAdmin) {
      try {
        await setDoc(doc(db, 'departedFriends', id), {
          ...data,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `departedFriends/${id}`);
      }
    }
    setDepartedFriends((prev) => {
      const next = [item, ...prev];
      writeLocal({ departedFriends: next });
      return next;
    });
    showToast(t(lang, 'স্মরণিকা যুক্ত হয়েছে।', 'Memorial tribute added.'));
  };

  const handleDeleteDeparted = async (id: string) => {
    if (user && realIsAdmin) {
      try {
        await deleteDoc(doc(db, 'departedFriends', id));
      } catch {
        // ignore
      }
    }
    setDepartedFriends((prev) => {
      const next = prev.filter((d) => d.id !== id);
      writeLocal({ departedFriends: next });
      return next;
    });
  };

  // Photo Albums CRUD
  const handleAddAlbum = async (
    data: Omit<PhotoAlbum, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `alb-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const item: PhotoAlbum = {
      id,
      authorUid: user?.uid || 'preview-admin',
      createdAt: nowIso,
      updatedAt: nowIso,
      ...data,
    };
    if (user && effectiveCanViewPrivate) {
      try {
        await setDoc(doc(db, 'photoAlbums', id), {
          ...data,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `photoAlbums/${id}`);
      }
    }
    setPhotoAlbums((prev) => {
      const next = [item, ...prev];
      writeLocal({ photoAlbums: next });
      return next;
    });
    showToast(t(lang, 'ফটো অ্যালবাম যুক্ত হয়েছে।', 'Photo album added.'));
  };

  const handleUpdateAlbum = async (
    id: string,
    data: Omit<PhotoAlbum, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const target = photoAlbums.find((a) => a.id === id);
    if (user && effectiveCanViewPrivate) {
      const canEdit = currentPermissions.gallery || target?.authorUid === user.uid;
      if (canEdit) {
        try {
          await updateDoc(doc(db, 'photoAlbums', id), {
            ...data,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `photoAlbums/${id}`);
        }
      }
    }
    setPhotoAlbums((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, ...data } : a));
      writeLocal({ photoAlbums: next });
      return next;
    });
    showToast(t(lang, 'ফটো অ্যালবাম আপডেট হয়েছে।', 'Photo album updated.'));
  };

  const handleDeleteAlbum = async (id: string) => {
    const target = photoAlbums.find((a) => a.id === id);
    const canDelete = currentPermissions.gallery || (Boolean(user) && target?.authorUid === user?.uid);
    if (user && canDelete) {
      try {
        await deleteDoc(doc(db, 'photoAlbums', id));
      } catch {
        // ignore
      }
    }
    setPhotoAlbums((prev) => {
      const next = prev.filter((a) => a.id !== id);
      writeLocal({ photoAlbums: next });
      return next;
    });
  };

  // Video Items CRUD
  const handleAddVideo = async (
    data: Omit<VideoItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `vid-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const item: VideoItem = {
      id,
      authorUid: user?.uid || 'preview-admin',
      createdAt: nowIso,
      updatedAt: nowIso,
      ...data,
    };
    if (user && currentPermissions.gallery) {
      try {
        await setDoc(doc(db, 'videoItems', id), {
          ...data,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `videoItems/${id}`);
      }
    }
    setVideoItems((prev) => {
      const next = [item, ...prev];
      writeLocal({ videoItems: next });
      return next;
    });
    showToast(t(lang, 'ভিডিও লিংক যুক্ত হয়েছে।', 'Video added.'));
  };

  const handleUpdateVideo = async (
    id: string,
    data: Omit<VideoItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const target = videoItems.find((v) => v.id === id);
    const canEdit =
      currentPermissions.gallery ||
      (Boolean(user) && target?.authorUid === user?.uid);
    if (user && canEdit) {
      try {
        await updateDoc(doc(db, 'videoItems', id), {
          ...data,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `videoItems/${id}`);
      }
    }
    const nowIso = new Date().toISOString();
    setVideoItems((prev) => {
      const next = prev.map((v) =>
        v.id === id ? { ...v, ...data, updatedAt: nowIso } : v
      );
      writeLocal({ videoItems: next });
      return next;
    });
    showToast(t(lang, 'ভিডিও তথ্য আপডেট হয়েছে।', 'Video updated successfully.'));
  };

  const handleDeleteVideo = async (id: string) => {
    const target = videoItems.find((v) => v.id === id);
    const canDelete =
      currentPermissions.gallery ||
      (Boolean(user) && target?.authorUid === user?.uid);
    if (user && canDelete) {
      try {
        await deleteDoc(doc(db, 'videoItems', id));
      } catch {
        // ignore
      }
    }
    setVideoItems((prev) => {
      const next = prev.filter((v) => v.id !== id);
      writeLocal({ videoItems: next });
      return next;
    });
  };

  // Creative Works CRUD (approved members & admins can add/edit/reorder/delete)
  const handleAddWork = async (
    data: Omit<CreativeWork, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `cw-${Date.now()}`;
    const item: CreativeWork = { id, authorUid: user?.uid || 'preview-admin', ...data };
    if (user && effectiveCanViewPrivate) {
      try {
        await setDoc(doc(db, 'creativeWorks', id), {
          category: data.category,
          subType: data.subType || '',
          memberId: data.memberId || '',
          order: typeof data.order === 'number' ? data.order : 0,
          titleBn: data.titleBn,
          titleEn: data.titleEn,
          creatorNameBn: data.creatorNameBn,
          creatorNameEn: data.creatorNameEn,
          descriptionBn: data.descriptionBn,
          descriptionEn: data.descriptionEn,
          externalUrl: data.externalUrl || '',
          releaseYear: data.releaseYear || '',
          platformLabel: data.platformLabel || '',
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = (err as { message?: string })?.message || 'Firestore write failed';
        showToast(t(lang, `সংরক্ষণ করা যায়নি: ${msg}`, `Could not save work: ${msg}`));
        throw new Error(msg);
      }
    }
    setCreativeWorks((prev) => {
      const next = [...prev.filter((w) => w.id !== id), item];
      writeLocal({ creativeWorks: next });
      return next;
    });
    showToast(t(lang, 'সৃজনশীল কাজ যুক্ত হয়েছে।', 'Creative work added.'));
  };

  const handleUpdateWork = async (
    id: string,
    data: Omit<CreativeWork, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => {
    const target = creativeWorks.find((w) => w.id === id);
    const canEdit = currentPermissions.creative || (Boolean(user) && target?.authorUid === user?.uid);
    if (user && canEdit) {
      try {
        await updateDoc(doc(db, 'creativeWorks', id), {
          category: data.category,
          subType: data.subType || '',
          memberId: data.memberId || '',
          order: typeof data.order === 'number' ? data.order : 0,
          titleBn: data.titleBn,
          titleEn: data.titleEn,
          creatorNameBn: data.creatorNameBn,
          creatorNameEn: data.creatorNameEn,
          descriptionBn: data.descriptionBn,
          descriptionEn: data.descriptionEn,
          externalUrl: data.externalUrl || '',
          releaseYear: data.releaseYear || '',
          platformLabel: data.platformLabel || '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = (err as { message?: string })?.message || 'Firestore update failed';
        showToast(t(lang, `আপডেট করা যায়নি: ${msg}`, `Could not update work: ${msg}`));
        throw new Error(msg);
      }
    }
    setCreativeWorks((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, ...data } : w));
      writeLocal({ creativeWorks: next });
      return next;
    });
    showToast(t(lang, 'সৃজনশীল কাজ হালনাগাদ হয়েছে।', 'Creative work updated.'));
  };

  const handleReorderWorks = async (updates: Array<{ id: string; order: number }>) => {
    const orderMap = new Map(updates.map((u) => [u.id, u.order]));
    setCreativeWorks((prev) => {
      const next = prev.map((w) =>
        orderMap.has(w.id) ? { ...w, order: orderMap.get(w.id) } : w
      );
      writeLocal({ creativeWorks: next });
      return next;
    });
    if (user && effectiveCanViewPrivate) {
      await Promise.all(
        updates.map(async (u) => {
          const target = creativeWorks.find((w) => w.id === u.id);
          const canEdit = currentPermissions.creative || target?.authorUid === user.uid;
          if (!canEdit) return;
          try {
            await updateDoc(doc(db, 'creativeWorks', u.id), {
              order: u.order,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // ignore if item is a local-only seed not yet saved in Firestore
          }
        })
      );
    }
  };

  const handleDeleteWork = async (id: string) => {
    const target = creativeWorks.find((w) => w.id === id);
    const canDelete = currentPermissions.creative || (Boolean(user) && target?.authorUid === user?.uid);
    if (user && canDelete) {
      try {
        await deleteDoc(doc(db, 'creativeWorks', id));
      } catch {
        // ignore
      }
    }
    setCreativeWorks((prev) => {
      const next = prev.filter((w) => w.id !== id);
      writeLocal({ creativeWorks: next });
      return next;
    });
  };

  // Opinion / Discussion CRUD (approved members & admins)
  const getOpinionAuthorInfo = () => {
    const profile =
      user && !isSystemSuperAdmin
        ? members.find((m) => m.ownerUid === user.uid) || null
        : null;
    const emailPrefix = (user?.email || '').split('@')[0]?.trim() || '';
    const fallbackName = (
      user?.displayName ||
      emailPrefix ||
      (isSystemSuperAdmin ? 'Admin' : 'Member')
    ).trim();
    const fullName = (
      (lang === 'bn'
        ? profile?.fullNameBn || profile?.fullNameEn
        : profile?.fullNameEn || profile?.fullNameBn) ||
      fallbackName ||
      'Member'
    )
      .trim()
      .slice(0, 150);
    const nickname = (profile?.nickname?.trim() || fullName || 'Member').slice(0, 120);
    return {
      nickname: nickname || 'Member',
      fullName: fullName || 'Member',
    };
  };

  const handleAddOpinionTopic = async (data: {
    titleBn: string;
    titleEn: string;
    descriptionBn?: string;
    descriptionEn?: string;
  }): Promise<string> => {
    if (!user || (!realIsApproved && !realIsAdmin)) {
      throw new Error('Unauthorized');
    }
    const id = `topic_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const safeTitleBn = (data.titleBn || data.titleEn || '').trim().slice(0, 200);
    const safeTitleEn = (data.titleEn || data.titleBn || '').trim().slice(0, 200);
    const safeDescBn = (data.descriptionBn || '').trim().slice(0, 2000);
    const safeDescEn = (data.descriptionEn || '').trim().slice(0, 2000);
    const { nickname, fullName } = getOpinionAuthorInfo();
    const authorName = (nickname || fullName || 'Member').slice(0, 150);

    try {
      await setDoc(doc(db, 'opinionTopics', id), {
        titleBn: safeTitleBn,
        titleEn: safeTitleEn,
        descriptionBn: safeDescBn,
        descriptionEn: safeDescEn,
        authorUid: user.uid,
        authorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(t(lang, 'নতুন বিষয় যুক্ত হয়েছে।', 'New topic added.'));
      return id;
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to add topic';
      showToast(t(lang, `বিষয় যোগ করা যায়নি: ${msg}`, `Could not add topic: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleUpdateOpinionTopic = async (
    id: string,
    data: {
      titleBn: string;
      titleEn: string;
      descriptionBn?: string;
      descriptionEn?: string;
    }
  ) => {
    if (!user) return;
    const target = opinionTopics.find((item) => item.id === id);
    const canEdit = currentPermissions.opinions || (target && target.authorUid === user.uid);
    if (!canEdit) return;
    const safeTitleBn = (data.titleBn || data.titleEn || '').trim().slice(0, 200);
    const safeTitleEn = (data.titleEn || data.titleBn || '').trim().slice(0, 200);
    const safeDescBn = (data.descriptionBn || '').trim().slice(0, 2000);
    const safeDescEn = (data.descriptionEn || '').trim().slice(0, 2000);

    try {
      await updateDoc(doc(db, 'opinionTopics', id), {
        titleBn: safeTitleBn,
        titleEn: safeTitleEn,
        descriptionBn: safeDescBn,
        descriptionEn: safeDescEn,
        updatedAt: serverTimestamp(),
      });
      showToast(t(lang, 'বিষয়টি হালনাগাদ হয়েছে।', 'Topic updated.'));
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to update topic';
      showToast(t(lang, `হালনাগাদ করা যায়নি: ${msg}`, `Could not update topic: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleDeleteOpinionTopic = async (id: string) => {
    if (!user) return;
    const target = opinionTopics.find((item) => item.id === id);
    const canDelete = currentPermissions.opinions || (target && target.authorUid === user.uid);
    if (!canDelete) return;

    try {
      await deleteDoc(doc(db, 'opinionTopics', id));
      const childMessages = opinionMessages.filter((m) => m.topicId === id);
      if (childMessages.length > 0) {
        await Promise.all(
          childMessages.map((m) =>
            deleteDoc(doc(db, 'opinionMessages', m.id)).catch(() => {
              // ignore individual message deletion errors
            })
          )
        );
      }
      showToast(t(lang, 'বিষয়টি মুছে ফেলা হয়েছে।', 'Topic deleted.'));
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to delete topic';
      showToast(t(lang, `মুছে ফেলা যায়নি: ${msg}`, `Could not delete topic: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleAddOpinionMessage = async (topicId: string, text: string) => {
    if (!user || (!realIsApproved && !realIsAdmin)) {
      throw new Error('Unauthorized');
    }
    const cleanText = text.trim().slice(0, 3000);
    if (!cleanText) return;
    const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const { nickname, fullName } = getOpinionAuthorInfo();

    try {
      await setDoc(doc(db, 'opinionMessages', id), {
        topicId,
        text: cleanText,
        authorUid: user.uid,
        authorNickname: nickname,
        authorFullName: fullName,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to send message';
      showToast(t(lang, `মতামত পাঠানো যায়নি: ${msg}`, `Could not send opinion: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleDeleteOpinionMessage = async (messageId: string) => {
    if (!user) return;
    const target = opinionMessages.find((m) => m.id === messageId);
    const canDelete = currentPermissions.opinions || (target && target.authorUid === user.uid);
    if (!canDelete) return;

    try {
      await deleteDoc(doc(db, 'opinionMessages', messageId));
      showToast(t(lang, 'মতামতটি মুছে ফেলা হয়েছে।', 'Opinion deleted.'));
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to delete message';
      showToast(t(lang, `মুছে ফেলা যায়নি: ${msg}`, `Could not delete opinion: ${msg}`));
      throw new Error(msg);
    }
  };

  // Group Chat Box ("আড্ডা / Chat Box") handlers
  const handleAddChatMessage = async (payload: {
    text: string;
    mentionedUserIds: string[];
    replyTo?: ChatReplyQuote;
  }) => {
    if (!user || (!realIsApproved && !realIsAdmin)) {
      throw new Error('Unauthorized');
    }
    const cleanText = payload.text.trim().slice(0, 3000);
    if (!cleanText) return;
    const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const { nickname, fullName } = getOpinionAuthorInfo();

    const docData: Record<string, unknown> = {
      text: cleanText,
      authorUid: user.uid,
      authorNickname: nickname,
      authorFullName: fullName,
      createdAt: serverTimestamp(),
    };
    const safeMentions = Array.from(new Set(payload.mentionedUserIds.filter(Boolean))).slice(0, 50);
    if (safeMentions.length > 0) {
      docData.mentionedUserIds = safeMentions;
    }
    if (payload.replyTo) {
      docData.replyTo = {
        messageId: payload.replyTo.messageId,
        authorUid: payload.replyTo.authorUid,
        authorNickname: (payload.replyTo.authorNickname || 'Member').slice(0, 120),
        textPreview: (payload.replyTo.textPreview || '').slice(0, 240),
      };
    }

    try {
      await setDoc(doc(db, 'chatMessages', id), docData);
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to send message';
      showToast(t(lang, `মেসেজ পাঠানো যায়নি: ${msg}`, `Could not send message: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleUpdateChatMessage = async (payload: {
    messageId: string;
    text: string;
    mentionedUserIds: string[];
  }) => {
    if (!user) return;
    const target = chatMessages.find((m) => m.id === payload.messageId);
    // Strict permission: ONLY the author can edit their own message
    if (!target || target.authorUid !== user.uid) return;
    const cleanText = payload.text.trim().slice(0, 3000);
    if (!cleanText) return;

    const safeMentions = Array.from(new Set(payload.mentionedUserIds.filter(Boolean))).slice(0, 50);
    try {
      await updateDoc(doc(db, 'chatMessages', payload.messageId), {
        text: cleanText,
        mentionedUserIds: safeMentions,
        editedAt: serverTimestamp(),
      });
      showToast(t(lang, 'মেসেজটি আপডেট হয়েছে।', 'Message updated.'));
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to update message';
      showToast(t(lang, `আপডেট করা যায়নি: ${msg}`, `Could not update message: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleDeleteChatMessage = async (messageId: string) => {
    if (!user) return;
    const target = chatMessages.find((m) => m.id === messageId);
    const canDelete = currentPermissions.opinions || (target && target.authorUid === user.uid);
    if (!canDelete) return;

    try {
      await deleteDoc(doc(db, 'chatMessages', messageId));
      showToast(t(lang, 'মেসেজটি মুছে ফেলা হয়েছে।', 'Message deleted.'));
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to delete message';
      showToast(t(lang, `মুছে ফেলা যায়নি: ${msg}`, `Could not delete message: ${msg}`));
      throw new Error(msg);
    }
  };

  const handleToggleChatReaction = async (messageId: string, key: ChatReactionKey) => {
    if (!user || (!realIsApproved && !realIsAdmin)) return;
    const target = chatMessages.find((m) => m.id === messageId);
    const existingList = target?.reactions?.[key] || [];
    const hasReacted = existingList.includes(user.uid);
    try {
      await updateDoc(
        doc(db, 'chatMessages', messageId),
        new FieldPath('reactions', key),
        hasReacted ? arrayRemove(user.uid) : arrayUnion(user.uid)
      );
    } catch (err) {
      const msg = (err as { message?: string })?.message || 'Failed to update reaction';
      showToast(t(lang, `রিঅ্যাকশন আপডেট হয়নি: ${msg}`, `Could not update reaction: ${msg}`));
    }
  };

  // Sidebar utility actions
  const handleInstallClick = async () => {
    if (isInstalled) {
      return;
    }
    if (isIOS) {
      setShowIOSModal(true);
      return;
    }
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        setShowInstallBanner(false);
      }
    } else {
      setShowIOSModal(true);
    }
  };

  const handleGoToPendingApprovals = useCallback(() => {
    if (!currentPermissions.members) return;
    setActivePage('admin');
    setFocusPendingToken((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPermissions.members]);

  const handleGoToPostNotice = useCallback(() => {
    if (!currentPermissions.notices) return;
    setActivePage('admin');
    setFocusNoticesToken((prev) => prev + 1);
  }, [currentPermissions.notices]);

  const handleEnableNotifications = async () => {
    setUnreadNotices(0);
    if (typeof Notification === 'undefined') {
      showToast(t(lang, 'এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়।', 'Notifications are not supported in this browser.'));
      return;
    }

    const currentPermission = Notification.permission;
    if (currentPermission === 'granted') {
      setNotificationsEnabled(true);
      await persistNotificationPreference(true, 'granted');
      showToast(
        t(
          lang,
          'আপনার নোটিফিকেশন ইতিমধ্যে অন (চালু) আছে।',
          'Your notifications are already enabled.'
        )
      );
      return;
    }

    if (currentPermission === 'denied') {
      setNotificationsEnabled(false);
      await persistNotificationPreference(false, 'denied');
      showToast(
        t(
          lang,
          'ব্রাউজার সেটিংস থেকে নোটিফিকেশন ব্লক করা আছে। অনুগ্রহ করে অ্যাড্রেস বারের সেটিংস থেকে Allow করুন।',
          'Notifications are blocked in your browser settings. Please allow them from site settings.'
        )
      );
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setNotificationsEnabled(true);
        await persistNotificationPreference(true, 'granted');
        showToast(t(lang, 'নোটিফিকেশন সফলভাবে চালু হয়েছে।', 'Notifications enabled.'));
      } else {
        setNotificationsEnabled(false);
        await persistNotificationPreference(false, permission);
        showToast(t(lang, 'নোটিফিকেশন অনুমতি দেওয়া হয়নি।', 'Notification permission was declined.'));
      }
    } catch {
      showToast(t(lang, 'নোটিফিকেশন চালু করা যায়নি।', 'Could not enable notifications.'));
    }
  };

  const handleClearCache = useCallback(async () => {
    setAppUpdate(null);
    showToast(t(lang, 'ক্যাশ পরিষ্কার করে নতুন সংস্করণ লোড হচ্ছে...', 'Clearing cache and loading latest version...'));
    setTimeout(() => {
      clearAppCacheAndReload();
    }, 500);
  }, [lang, showToast]);

  // Listen for service worker updates & check /version.json for new deployments
  useEffect(() => {
    const notifyUpdate = (info: AppUpdateInfo) => {
      setAppUpdate((prev) => (prev?.buildId === info.buildId ? prev : info));
      if (hasNotifiedUpdateBuild(info.buildId)) return;
      markNotifiedUpdateBuild(info.buildId);

      const currentLang = langRef.current;
      const msg =
        currentLang === 'bn' ? APP_UPDATE_MESSAGE_BN : APP_UPDATE_MESSAGE_EN;
      showToast(`🔔 ${msg}`);

      showSystemNotification({
        title: currentLang === 'bn' ? 'COC 86 নতুন আপডেট' : 'COC 86 Update',
        body: msg,
        tag: `coc86-update-${info.buildId}`,
        onFallbackClick: () => {
          clearAppCacheAndReload();
        },
      });
    };

    const existing = readStoredAppUpdate();
    if (existing) {
      notifyUpdate(existing);
    }

    const onUpdateEvent = (e: Event) => {
      const detail = (e as CustomEvent<AppUpdateInfo>).detail;
      if (detail?.buildId) {
        notifyUpdate(detail);
      }
    };
    window.addEventListener(APP_UPDATE_EVENT, onUpdateEvent);

    const runCheck = () => {
      void checkServerVersion().then((found) => {
        if (found) notifyUpdate(found);
      });
    };
    runCheck();

    const onVisible = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', runCheck);
    const interval = window.setInterval(runCheck, 5 * 60 * 1000);

    return () => {
      window.removeEventListener(APP_UPDATE_EVENT, onUpdateEvent);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', runCheck);
      window.clearInterval(interval);
    };
  }, [showToast]);

  const myExistingProfile =
    user && !isSystemSuperAdmin
      ? members.find((m) => m.ownerUid === user.uid) ||
        (user.email
          ? members.find(
              (m) => (m.email || '').trim().toLowerCase() === user.email!.trim().toLowerCase()
            ) || null
          : null)
      : null;
  const activeProfile = myExistingProfile;
  const emailFallbackName = (user?.email || '').split('@')[0]?.trim() || '';
  const opinionFallbackName = (
    user?.displayName ||
    emailFallbackName ||
    (isSystemSuperAdmin ? 'Admin' : 'Member')
  ).trim();
  const currentUserFullName = (
    (lang === 'bn'
      ? activeProfile?.fullNameBn || activeProfile?.fullNameEn
      : activeProfile?.fullNameEn || activeProfile?.fullNameBn) ||
    opinionFallbackName ||
    'Member'
  )
    .trim()
    .slice(0, 150);
  const currentUserNickname = (
    activeProfile?.nickname?.trim() || currentUserFullName
  ).slice(0, 120);

  return (
    <div className={`min-h-screen flex bg-[#F8FAFC] ${lang === 'bn' ? 'lang-bn' : ''}`}>
      {!isSidebarLocked && (
        <Sidebar
          lang={lang}
          logoUrl={siteConfig.logoUrl}
          activePage={activePage}
          activeCreativeTab={activeCreativeTab}
          isAdmin={effectiveIsAdmin}
          isSystemSuperAdmin={isSystemSuperAdmin}
          isSignedIn={!!user}
          isPending={isPendingApproval}
          isOpenMobile={sidebarOpenMobile}
          isCollapsed={sidebarCollapsed}
          unreadNotices={unreadNotices + adminUnreadCount + (appUpdate ? 1 : 0)}
          adminUnreadCount={adminUnreadCount}
          notificationsEnabled={notificationsEnabled}
          isInstalled={isInstalled}
          hasAppUpdate={Boolean(appUpdate)}
          onNavigate={handleNavigate}
          onChangeLang={setLang}
          onCloseMobile={() => setSidebarOpenMobile(false)}
          onInstallClick={handleInstallClick}
          onEnableNotifications={handleEnableNotifications}
          onClearCache={handleClearCache}
          onSignIn={handleGoToLogin}
          onSignOut={handleSignOut}
        />
      )}

      {/* Right Main Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4">
          {/* Left: Hamburger + Circular COC 86 Logo + Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (isSidebarLocked) {
                  showPendingAlert();
                  return;
                }
                setSidebarOpenMobile(true);
              }}
              className={`lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer ${
                isSidebarLocked ? 'opacity-60' : ''
              }`}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (isSidebarLocked) {
                  showPendingAlert();
                  return;
                }
                setSidebarCollapsed((c) => !c);
              }}
              className={`hidden lg:inline-flex p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer ${
                isSidebarLocked ? 'opacity-60' : ''
              }`}
              aria-label={isSidebarLocked ? 'Open menu' : 'Collapse sidebar'}
            >
              {isSidebarLocked ? (
                <Menu className="w-5 h-5" />
              ) : sidebarCollapsed ? (
                <PanelLeftOpen className="w-5 h-5" />
              ) : (
                <PanelLeftClose className="w-5 h-5" />
              )}
            </button>
            <button
              onClick={() => handleNavigate('home')}
              className="flex items-center gap-2.5 cursor-pointer min-w-0"
            >
              <Coc86Crest
                logoUrl={siteConfig.logoUrl}
                size={38}
                glow
              />
              <span className="font-display text-lg sm:text-xl font-bold text-[#0F294A] truncate whitespace-nowrap">
                COC 86
              </span>
            </button>
          </div>

          {/* Right: Notification Bell (approved members & admins only) + Language Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user && effectiveCanViewPrivate && (
              <NotificationBell
                lang={lang}
                isAdmin={realIsAdmin}
                canManageMembers={currentPermissions.members}
                currentUid={user.uid}
                notices={notices}
                creativeWorks={creativeWorks}
                opinionTopics={opinionTopics}
                opinionMessages={opinionMessages}
                chatMessages={chatMessages}
                photoAlbums={photoAlbums}
                videoItems={videoItems}
                approvedMembers={approvedMembersList}
                members={members}
                pendingMembers={pendingMembersList}
                adminNotifications={realIsAdmin ? adminNotifications : []}
                appUpdate={appUpdate}
                lastReadAt={lastReadNotificationsAt}
                clearedAt={clearedNotificationsAt}
                onMarkAsRead={handleMarkNotificationsPanelRead}
                onClearAll={handleClearAllNotifications}
                onClearCache={handleClearCache}
                onNavigate={handleNavigate}
                onGoToPendingApprovals={handleGoToPendingApprovals}
                onGoToAdminNotifications={() => {
                  if (!realIsAdmin) return;
                  setActivePage('admin');
                  setFocusAdminNotificationsToken((prev) => prev + 1);
                }}
                onGoToOpinionTopic={handleGoToOpinionTopic}
              />
            )}
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
              aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
            </button>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-6 md:pt-8">
          {activePage === 'home' && (
            <HomePage
              lang={lang}
              siteConfig={siteConfig}
              notices={notices}
              professions={formConfig.professions}
              customFields={formConfig.customFields}
              hiddenBuiltInFields={formConfig.hiddenBuiltInFields || []}
              optionalFieldOrder={formConfig.optionalFieldOrder || []}
              builtInFieldLabels={formConfig.builtInFieldLabels || {}}
              memberCount={liveApprovedMemberCount}
              albumCount={photoAlbums.length}
              departedCount={departedFriends.length}
              worksCount={creativeWorks.length}
              isSignedIn={!!user}
              isApproved={realIsApproved}
              isAdmin={currentPermissions.members}
              canPostNotice={realIsAdmin && currentPermissions.notices}
              canEditSite={currentPermissions.history}
              isSystemSuperAdmin={isSystemSuperAdmin}
              userDisplayName={
                myExistingProfile
                  ? lang === 'bn'
                    ? myExistingProfile.fullNameBn
                    : myExistingProfile.fullNameEn
                  : user?.displayName || ''
              }
              pendingMembersCount={pendingMembersCount}
              photoAlbums={photoAlbums}
              onSaveConfig={handleSaveConfig}
              onGoToPendingApprovals={handleGoToPendingApprovals}
              onGoToPostNotice={handleGoToPostNotice}
              onNavigate={handleNavigate}
              onEmailSignIn={handleEmailSignIn}
              onGoogleSignIn={handleSignIn}
              onPasswordReset={handlePasswordReset}
              onEmailRegister={handleEmailRegister}
              onSignOut={handleSignOut}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              lang={lang}
              siteConfig={siteConfig}
              isAdmin={currentPermissions.history}
              onSaveConfig={handleSaveConfig}
            />
          )}

          {activePage === 'logo' && (
            <LogoPage
              lang={lang}
              siteConfig={siteConfig}
              isAdmin={currentPermissions.history}
              onSaveConfig={handleSaveConfig}
            />
          )}

          {activePage === 'directory' && !isPendingApproval && (
            <DirectoryPage
              lang={lang}
              members={members}
              professions={formConfig.professions}
              customFields={formConfig.customFields}
              hiddenBuiltInFields={formConfig.hiddenBuiltInFields || []}
              optionalFieldOrder={formConfig.optionalFieldOrder || []}
              builtInFieldLabels={formConfig.builtInFieldLabels || {}}
              canViewPrivate={effectiveCanViewPrivate}
              isSignedIn={!!user}
              isAdmin={currentPermissions.gallery}
              isSystemSuperAdmin={isSystemSuperAdmin}
              isRealSuperAdmin={realIsSuperAdmin}
              canManageMembers={currentPermissions.members}
              currentUid={user?.uid || ''}
              onGoToLogin={handleGoToLogin}
              onOpenRegister={() => handleNavigate('register')}
              onOpenProfile={() => handleNavigate('profile')}
              onEditOwnProfile={() => {
                setOpenProfileEditToken((prev) => prev + 1);
                handleNavigate('profile');
              }}
              onUpdateMemberByAdmin={handleUpdateMemberByAdmin}
              onAddMyWork={() => {
                setOpenAddWorkModal(true);
                handleNavigate('creative');
              }}
            />
          )}

          {activePage === 'memorial' && !isPendingApproval && (
            <MemorialPage
              lang={lang}
              friends={departedFriends}
              isAdmin={effectiveIsAdmin}
              onAddFriend={handleAddDeparted}
              onDeleteFriend={handleDeleteDeparted}
            />
          )}

          {activePage === 'photos' && !isPendingApproval && (
            <PhotoGalleryPage
              lang={lang}
              albums={photoAlbums}
              canViewPrivate={effectiveCanViewPrivate}
              isAdmin={currentPermissions.gallery}
              isSignedIn={!!user}
              currentUid={user?.uid}
              onGoToLogin={handleGoToLogin}
              onOpenRegister={() => handleNavigate('register')}
              onAddAlbum={handleAddAlbum}
              onUpdateAlbum={handleUpdateAlbum}
              onDeleteAlbum={handleDeleteAlbum}
            />
          )}

          {activePage === 'singlePhotos' && !isPendingApproval && (
            <FriendsPhotosPage
              lang={lang}
              members={approvedMembersList}
              canViewPrivate={effectiveCanViewPrivate}
              isSignedIn={!!user}
              onGoToLogin={handleGoToLogin}
              onOpenRegister={() => handleNavigate('register')}
              onGoToMyProfile={!isSystemSuperAdmin ? () => handleNavigate('profile') : undefined}
            />
          )}

          {activePage === 'familyPhotos' && !isPendingApproval && (
            <FriendsFamilyPhotosPage
              lang={lang}
              members={approvedMembersList}
              canViewPrivate={effectiveCanViewPrivate}
              isSignedIn={!!user}
              isAdmin={currentPermissions.gallery}
              onGoToLogin={handleGoToLogin}
              onOpenRegister={() => handleNavigate('register')}
              onGoToMyProfile={!isSystemSuperAdmin ? () => handleNavigate('profile') : undefined}
            />
          )}

          {activePage === 'videos' && !isPendingApproval && (
            <VideoGalleryPage
              lang={lang}
              videos={videoItems}
              canViewPrivate={effectiveCanViewPrivate}
              isAdmin={currentPermissions.gallery}
              isSignedIn={!!user}
              currentUid={user?.uid || ''}
              onGoToLogin={handleGoToLogin}
              onOpenRegister={() => handleNavigate('register')}
              onAddVideo={handleAddVideo}
              onUpdateVideo={handleUpdateVideo}
              onDeleteVideo={handleDeleteVideo}
              onShowToast={showToast}
            />
          )}

          {activePage === 'creative' && !isPendingApproval && (
            <CreativeWorksPage
              lang={lang}
              works={creativeWorks}
              members={members}
              activeTab={activeCreativeTab}
              categoryOrder={formConfig.creativeCategoryOrder}
              isAdmin={currentPermissions.creative}
              isSystemSuperAdmin={isSystemSuperAdmin}
              canSubmitWork={effectiveCanViewPrivate}
              currentUid={user?.uid}
              defaultCreatorNameBn={activeProfile?.fullNameBn || ''}
              defaultCreatorNameEn={activeProfile?.fullNameEn || user?.displayName || ''}
              autoOpenAdd={openAddWorkModal}
              onAutoOpenHandled={() => setOpenAddWorkModal(false)}
              onChangeTab={setActiveCreativeTab}
              onAddWork={handleAddWork}
              onUpdateWork={handleUpdateWork}
              onReorderWorks={handleReorderWorks}
              onReorderCategories={handleReorderCreativeCategories}
              onDeleteWork={handleDeleteWork}
              onShowToast={showToast}
            />
          )}

          {activePage === 'opinion' && !isPendingApproval && user && (
            <OpinionPage
              lang={lang}
              topics={opinionTopics}
              messages={opinionMessages}
              members={members}
              currentUid={user.uid}
              currentUserNickname={currentUserNickname}
              currentUserFullName={currentUserFullName}
              isAdmin={currentPermissions.opinions}
              onAddTopic={handleAddOpinionTopic}
              onUpdateTopic={handleUpdateOpinionTopic}
              onDeleteTopic={handleDeleteOpinionTopic}
              onAddMessage={handleAddOpinionMessage}
              onDeleteMessage={handleDeleteOpinionMessage}
              focusTopicId={focusOpinionTopicId}
              focusTopicToken={focusOpinionTopicToken}
            />
          )}

          {activePage === 'chat' && !isPendingApproval && user && (
            <ChatBoxPage
              lang={lang}
              messages={chatMessages}
              members={approvedMembersList}
              currentUid={user.uid}
              currentUserNickname={currentUserNickname}
              currentUserFullName={currentUserFullName}
              canModerate={currentPermissions.opinions}
              onAddMessage={handleAddChatMessage}
              onUpdateMessage={handleUpdateChatMessage}
              onDeleteMessage={handleDeleteChatMessage}
              onToggleReaction={handleToggleChatReaction}
            />
          )}

          {activePage === 'register' && !isPendingApproval && (
            <RegisterPage
              lang={lang}
              defaultEmail={user?.email || ''}
              isSignedIn={!!user}
              professions={formConfig.professions}
              customFields={formConfig.customFields}
              hiddenBuiltInFields={formConfig.hiddenBuiltInFields || []}
              optionalFieldOrder={formConfig.optionalFieldOrder || []}
              builtInFieldLabels={formConfig.builtInFieldLabels || {}}
              onSubmitProfile={handleSubmitProfile}
              onEmailRegister={handleEmailRegister}
              onGoToProfile={() => handleNavigate('profile')}
            />
          )}

          {activePage === 'profile' && !isPendingApproval && !isSystemSuperAdmin && (
            <ProfilePage
              lang={lang}
              profile={activeProfile}
              isAdmin={currentPermissions.gallery}
              professions={formConfig.professions}
              customFields={formConfig.customFields}
              hiddenBuiltInFields={formConfig.hiddenBuiltInFields || []}
              optionalFieldOrder={formConfig.optionalFieldOrder || []}
              builtInFieldLabels={formConfig.builtInFieldLabels || {}}
              onUpdateProfile={async (updated) => {
                if (!activeProfile) return;
                await handleUpdateProfile(activeProfile.id, updated);
              }}
              onOpenRegister={() => handleNavigate('register')}
              openEditToken={openProfileEditToken}
            />
          )}

          {activePage === 'admin' && effectiveIsAdmin && (
            <AdminPage
              lang={lang}
              members={members}
              pendingMembers={pendingMembersList}
              approvedMembers={approvedMembersList}
              notifications={adminNotifications}
              notices={notices}
              siteConfig={siteConfig}
              formConfig={formConfig}
              isRealSuperAdmin={realIsSuperAdmin}
              permissions={currentPermissions}
              adminRoster={adminRoster}
              onApproveMember={handleApproveMember}
              onRejectMember={handleRejectMember}
              onSaveAssistantAdmin={handleSaveAssistantAdmin}
              onRevokeAssistantAdmin={handleRevokeAssistantAdmin}
              onAddMemberByAdmin={handleAddMemberByAdmin}
              onUpdateMemberByAdmin={handleUpdateMemberByAdmin}
              onDeleteMember={handleDeleteMember}
              onSaveFormConfig={handleSaveFormConfig}
              onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
              onDeleteNotification={handleDeleteNotification}
              onAddNotice={handleAddNotice}
              onUpdateNotice={handleUpdateNotice}
              onDeleteNotice={handleDeleteNotice}
              onSaveConfig={handleSaveConfig}
              focusPendingToken={focusPendingToken}
              focusNoticesToken={focusNoticesToken}
              focusAdminNotificationsToken={focusAdminNotificationsToken}
            />
          )}
        </main>

        {/* Dignified Quiet Footer */}
        <footer className="border-t border-slate-200 bg-white px-6 py-6 text-center text-sm text-slate-500">
          <p>
            © {new Date().getFullYear()} COC 86 — Club of Chittagong Collegiates 86 ·{' '}
            <span className="italic text-[#7A1C24]">Rhythm of Friendship</span> ·{' '}
            {t(lang, 'স্থাপিত ২০১১ · চট্টগ্রাম কলেজিয়েট স্কুল, এসএসসি ১৯৮৬', 'ESTD 2011 · Chattogram Collegiate School, SSC 1986')}
          </p>
        </footer>
      </div>

      {/* Post-login Smart PWA Install Banner (approved members only, once per session) */}
      {isApprovedLoggedIn && showInstallBanner && !isInstalled && (
        <PWAInstallBanner
          lang={lang}
          logoUrl={siteConfig.logoUrl}
          isInstallable={isInstallable}
          isInstalled={isInstalled}
          isIOS={isIOS}
          onInstall={install}
          onClose={() => {
            try {
              sessionStorage.setItem('coc86_install_banner_dismissed', '1');
            } catch {
              // ignore storage errors
            }
            setShowInstallBanner(false);
          }}
        />
      )}

      {/* iOS / Manual Install Guide Modal */}
      {showIOSModal && (
        <IOSInstallGuideModal lang={lang} onClose={() => setShowIOSModal(false)} />
      )}

      {/* Offline Indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#D95D24] px-4 py-2 text-sm font-medium text-white shadow-lg">
          <WifiOff className="w-4 h-4" />
          {t(lang, 'অফলাইন মোড — সংরক্ষিত তথ্য দেখানো হচ্ছে', 'Offline Mode — Showing cached archive')}
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-20 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50 flex items-start gap-2.5 rounded-xl bg-[#0F294A] text-white px-4 py-3.5 text-sm sm:text-[15px] leading-snug font-medium shadow-xl border border-[#D97706]/60"
        >
          <CheckCircle2 className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
          <span className="flex-1">{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
