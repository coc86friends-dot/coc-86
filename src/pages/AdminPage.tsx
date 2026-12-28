import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  X,
  ShieldCheck,
  Trash2,
  Plus,
  Bell,
  Users,
  Settings,
  CheckCheck,
  UserPlus,
  Pencil,
  SlidersHorizontal,
  Briefcase,
  ListPlus,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  MessageCircle,
  Copy,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  AdminNotification,
  AdminPermissions,
  AdminRosterEntry,
  BuiltInOptionalFieldKey,
  CustomFieldType,
  CustomProfileField,
  FormConfig,
  Language,
  MemberProfile,
  NoticeItem,
  ProfessionOption,
  SiteConfig,
} from '../types';
import {
  ADMIN_PERMISSION_LIST,
  DEFAULT_ASSISTANT_ADMIN_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
} from '../utils/adminPermissions';
import {
  APPROVAL_WHATSAPP_MESSAGE,
  BUILT_IN_OPTIONAL_FIELDS,
  formatWhatsAppLink,
  getOrderedOptionalFields,
  normalizeWhatsAppDigits,
  requestSmartTranslation,
  t,
  UnifiedOptionalField,
} from '../utils/translations';
import { TranslateButton } from '../components/PWAInstallBanner';
import { AdminMemberFormData, MemberFormModal } from '../components/MemberFormModal';
import { AssistantAdminPermissionsModal } from '../components/AssistantAdminPermissionsModal';
import { isApprovedRegistration, isPendingRegistration } from '../utils/memberStatus';

interface AdminPageProps {
  lang: Language;
  members: MemberProfile[];
  pendingMembers?: MemberProfile[];
  approvedMembers?: MemberProfile[];
  notifications: AdminNotification[];
  notices: NoticeItem[];
  siteConfig: SiteConfig;
  formConfig: FormConfig;
  isRealSuperAdmin: boolean;
  permissions?: AdminPermissions;
  adminRoster?: AdminRosterEntry[];
  onApproveMember: (id: string) => Promise<void>;
  onRejectMember: (id: string) => Promise<void>;
  onSaveAssistantAdmin: (
    member: MemberProfile,
    permissions: AdminPermissions,
    isNew: boolean
  ) => Promise<void>;
  onRevokeAssistantAdmin: (member: MemberProfile) => Promise<void>;
  onAddMemberByAdmin: (data: AdminMemberFormData) => Promise<void>;
  onUpdateMemberByAdmin: (id: string, data: AdminMemberFormData) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onSaveFormConfig: (config: FormConfig) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
  onAddNotice: (
    notice: Omit<NoticeItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateNotice: (
    id: string,
    notice: Partial<Omit<NoticeItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteNotice: (id: string) => Promise<void>;
  onSaveConfig: (config: SiteConfig) => Promise<void>;
  focusPendingToken?: number;
  focusNoticesToken?: number;
  focusAdminNotificationsToken?: number;
}

type AdminTab = 'members' | 'assistants' | 'formConfig' | 'notifications' | 'notices' | 'settings';

export const AdminPage: React.FC<AdminPageProps> = ({
  lang,
  members,
  pendingMembers,
  approvedMembers,
  notifications,
  notices,
  siteConfig,
  formConfig,
  isRealSuperAdmin,
  permissions = FULL_ADMIN_PERMISSIONS,
  adminRoster = [],
  onApproveMember,
  onRejectMember,
  onSaveAssistantAdmin,
  onRevokeAssistantAdmin,
  onAddMemberByAdmin,
  onUpdateMemberByAdmin,
  onDeleteMember,
  onSaveFormConfig,
  onMarkAllNotificationsRead,
  onDeleteNotification,
  onAddNotice,
  onUpdateNotice,
  onDeleteNotice,
  onSaveConfig,
  focusPendingToken = 0,
  focusNoticesToken = 0,
  focusAdminNotificationsToken = 0,
}) => {
  const canMembers = isRealSuperAdmin || permissions.members;
  const canNotices = isRealSuperAdmin || permissions.notices;
  const canFormConfig = isRealSuperAdmin || permissions.formConfig;
  const canHistory = isRealSuperAdmin || permissions.history;

  const [tab, setTab] = useState<AdminTab>(() =>
    canMembers
      ? 'members'
      : canNotices
      ? 'notices'
      : canFormConfig
      ? 'formConfig'
      : canHistory
      ? 'settings'
      : 'notifications'
  );
  const [assistantModalState, setAssistantModalState] = useState<{
    open: boolean;
    mode: 'appoint' | 'edit';
    member: MemberProfile | null;
  }>({ open: false, mode: 'appoint', member: null });

  useEffect(() => {
    const allowed: AdminTab[] = ['notifications'];
    if (canMembers) allowed.push('members');
    if (isRealSuperAdmin) allowed.push('assistants');
    if (canFormConfig) allowed.push('formConfig');
    if (canNotices) allowed.push('notices');
    if (canHistory) allowed.push('settings');
    if (!allowed.includes(tab)) {
      setTab(allowed[0] || 'notifications');
    }
  }, [tab, canMembers, isRealSuperAdmin, canFormConfig, canNotices, canHistory]);

  useEffect(() => {
    if (focusPendingToken <= 0) return;
    setTab('members');
    const timer = setTimeout(() => {
      const el = document.getElementById('pending-approvals-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [focusPendingToken]);

  useEffect(() => {
    if (focusNoticesToken <= 0) return;
    setTab('notices');
    const timer = setTimeout(() => {
      const el = document.getElementById('admin-notice-form');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [focusNoticesToken]);

  useEffect(() => {
    if (focusAdminNotificationsToken <= 0) return;
    setTab('notifications');
  }, [focusAdminNotificationsToken]);
  const [noticeTitleBn, setNoticeTitleBn] = useState('');
  const [noticeTitleEn, setNoticeTitleEn] = useState('');
  const [noticeBodyBn, setNoticeBodyBn] = useState('');
  const [noticeBodyEn, setNoticeBodyEn] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeItem['category']>('general');
  const [noticePinned, setNoticePinned] = useState(false);
  const [noticeActive, setNoticeActive] = useState(true);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);

  const [fbUrl, setFbUrl] = useState(siteConfig.facebookGroupUrl);
  const [waUrl, setWaUrl] = useState(siteConfig.whatsappGroupUrl);
  const [logoUrl, setLogoUrl] = useState(siteConfig.logoUrl || '');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add / Edit / Delete Member modal states
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberProfile | null>(null);
  const [deletingMember, setDeletingMember] = useState<MemberProfile | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [whatsappPromptMember, setWhatsappPromptMember] = useState<MemberProfile | null>(null);
  const [copiedWelcome, setCopiedWelcome] = useState(false);

  const openWhatsAppPrompt = (member: MemberProfile) => {
    setCopiedWelcome(false);
    setWhatsappPromptMember(member);
  };

  const handleApproveClick = async (member: MemberProfile) => {
    setApprovingId(member.id);
    try {
      await onApproveMember(member.id);
      openWhatsAppPrompt(member);
    } finally {
      setApprovingId(null);
    }
  };

  const handleCopyWelcomeMessage = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(APPROVAL_WHATSAPP_MESSAGE);
        copied = true;
      }
    } catch {
      // fallback below
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = APPROVAL_WHATSAPP_MESSAGE;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedWelcome(true);
      setStatusMsg(t(lang, 'স্বাগতম মেসেজ ক্লিপবোর্ডে কপি হয়েছে।', 'Welcome message copied to clipboard.'));
      window.setTimeout(() => setCopiedWelcome(false), 2500);
    }
  };

  // Dynamic Professions Manager states
  const [newProfBn, setNewProfBn] = useState('');
  const [newProfEn, setNewProfEn] = useState('');
  const [profBusy, setProfBusy] = useState(false);
  const profTranslatePromiseRef = useRef<{ source: string; promise: Promise<string> } | null>(null);

  // Dynamic Custom Optional Fields Manager states
  const [newFieldBn, setNewFieldBn] = useState('');
  const [newFieldEn, setNewFieldEn] = useState('');
  const [newFieldType, setNewFieldType] = useState<CustomFieldType>('text');
  const [fieldBusy, setFieldBusy] = useState(false);
  const fieldTranslatePromiseRef = useRef<{ source: string; promise: Promise<string> } | null>(null);

  // Inline Edit states for Optional Profile Fields (built-in & custom)
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editFieldBn, setEditFieldBn] = useState('');
  const [editFieldEn, setEditFieldEn] = useState('');
  const [editFieldType, setEditFieldType] = useState<CustomFieldType>('text');
  const editFieldTranslatePromiseRef = useRef<{ source: string; promise: Promise<string> } | null>(
    null
  );

  const pending = pendingMembers ?? members.filter((m) => isPendingRegistration(m));
  const approved = approvedMembers ?? members.filter((m) => isApprovedRegistration(m));
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const handleConfirmDeleteMember = async () => {
    if (!deletingMember) return;
    setDeleteBusy(true);
    try {
      await onDeleteMember(deletingMember.id);
      setStatusMsg(
        t(lang, 'সদস্যের প্রোফাইল স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Member profile permanently deleted.')
      );
      setDeletingMember(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const translateProfIfBlank = async (bnSource: string): Promise<string> => {
    const trimmed = bnSource.trim();
    if (!trimmed) return '';
    if (profTranslatePromiseRef.current?.source === trimmed) {
      return profTranslatePromiseRef.current.promise;
    }
    const promise = requestSmartTranslation(trimmed, 'bn', 'en');
    profTranslatePromiseRef.current = { source: trimmed, promise };
    try {
      const translated = await promise;
      return translated.trim();
    } finally {
      if (profTranslatePromiseRef.current?.promise === promise) {
        profTranslatePromiseRef.current = null;
      }
    }
  };

  const handleProfBnBlur = async () => {
    const bn = newProfBn.trim();
    if (!bn || newProfEn.trim()) return;
    try {
      const translated = await translateProfIfBlank(bn);
      if (translated) {
        setNewProfEn((prev) => (prev.trim() ? prev : translated));
      }
    } catch {
      // Handled gracefully on submit if user clicks Add
    }
  };

  const handleAddProfession = async (e: React.FormEvent) => {
    e.preventDefault();
    const bn = newProfBn.trim();
    if (!bn) return;
    setProfBusy(true);
    try {
      let en = newProfEn.trim();
      if (!en) {
        try {
          en = await translateProfIfBlank(bn);
          if (en) setNewProfEn(en);
        } catch {
          setStatusMsg(
            t(
              lang,
              'স্বয়ংক্রিয় ইংরেজি অনুবাদ সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা ইংরেজিতে লিখুন।',
              'Auto-translation to English failed. Please try again or type the English name.'
            )
          );
          return;
        }
      }
      if (!en) return;
      const exists = formConfig.professions.some(
        (p) => p.en.toLowerCase() === en.toLowerCase() || p.bn === bn
      );
      if (exists) {
        setStatusMsg(t(lang, 'এই পেশাটি ইতিমধ্যেই তালিকায় আছে।', 'This profession already exists.'));
        return;
      }
      const next: ProfessionOption[] = [...formConfig.professions, { value: en, en, bn }];
      await onSaveFormConfig({ ...formConfig, professions: next });
      setNewProfBn('');
      setNewProfEn('');
      setStatusMsg(t(lang, 'নতুন পেশা তালিকায় যুক্ত হয়েছে।', 'New profession added.'));
    } finally {
      setProfBusy(false);
    }
  };

  const handleRemoveProfession = async (value: string) => {
    if (formConfig.professions.length <= 1) {
      setStatusMsg(
        t(lang, 'অন্তত একটি পেশা তালিকায় থাকতে হবে।', 'At least one profession must remain.')
      );
      return;
    }
    setProfBusy(true);
    try {
      const next = formConfig.professions.filter((p) => p.value !== value);
      await onSaveFormConfig({ ...formConfig, professions: next });
      setStatusMsg(t(lang, 'পেশা তালিকা থেকে সরানো হয়েছে।', 'Profession removed.'));
    } finally {
      setProfBusy(false);
    }
  };

  const handleMoveProfession = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= formConfig.professions.length) return;
    setProfBusy(true);
    try {
      const next = [...formConfig.professions];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      await onSaveFormConfig({ ...formConfig, professions: next });
      setStatusMsg(t(lang, 'পেশার ক্রম আপডেট হয়েছে।', 'Profession order updated.'));
    } finally {
      setProfBusy(false);
    }
  };

  const translateFieldIfBlank = async (bnSource: string): Promise<string> => {
    const trimmed = bnSource.trim();
    if (!trimmed) return '';
    if (fieldTranslatePromiseRef.current?.source === trimmed) {
      return fieldTranslatePromiseRef.current.promise;
    }
    const promise = requestSmartTranslation(trimmed, 'bn', 'en');
    fieldTranslatePromiseRef.current = { source: trimmed, promise };
    try {
      const translated = await promise;
      return translated.trim();
    } finally {
      if (fieldTranslatePromiseRef.current?.promise === promise) {
        fieldTranslatePromiseRef.current = null;
      }
    }
  };

  const handleFieldBnBlur = async () => {
    const labelBn = newFieldBn.trim();
    if (!labelBn || newFieldEn.trim()) return;
    try {
      const translated = await translateFieldIfBlank(labelBn);
      if (translated) {
        setNewFieldEn((prev) => (prev.trim() ? prev : translated));
      }
    } catch {
      // Handled gracefully on submit if user clicks Add
    }
  };

  const handleAddCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    const labelBn = newFieldBn.trim();
    if (!labelBn) return;
    setFieldBusy(true);
    try {
      let labelEn = newFieldEn.trim();
      if (!labelEn) {
        try {
          labelEn = await translateFieldIfBlank(labelBn);
          if (labelEn) setNewFieldEn(labelEn);
        } catch {
          setStatusMsg(
            t(
              lang,
              'স্বয়ংক্রিয় ইংরেজি অনুবাদ সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা ইংরেজিতে লিখুন।',
              'Auto-translation to English failed. Please try again or type the English label.'
            )
          );
          return;
        }
      }
      if (!labelEn) return;
      const id = `cf_${Date.now()}`;
      const nextField: CustomProfileField = { id, labelBn, labelEn, type: newFieldType };
      const currentOrderedIds = getOrderedOptionalFields(
        formConfig.hiddenBuiltInFields || [],
        formConfig.customFields,
        formConfig.optionalFieldOrder || [],
        formConfig.builtInFieldLabels || {}
      ).map((f) => f.id);
      await onSaveFormConfig({
        ...formConfig,
        customFields: [...formConfig.customFields, nextField],
        optionalFieldOrder: [...currentOrderedIds, id],
      });
      setNewFieldBn('');
      setNewFieldEn('');
      setNewFieldType('text');
      setStatusMsg(
        t(
          lang,
          'নতুন ঐচ্ছিক ফিল্ড যুক্ত হয়েছে। এখন সব সদস্যের প্রোফাইল এডিট ফর্মে এটি দেখা যাবে।',
          'Custom optional field added. It is now live on all Edit Profile forms.'
        )
      );
    } finally {
      setFieldBusy(false);
    }
  };

  const handleRemoveCustomField = async (id: string) => {
    setFieldBusy(true);
    try {
      const next = formConfig.customFields.filter((f) => f.id !== id);
      const nextOrder = (formConfig.optionalFieldOrder || []).filter((fid) => fid !== id);
      await onSaveFormConfig({
        ...formConfig,
        customFields: next,
        optionalFieldOrder: nextOrder,
      });
      if (editingFieldId === id) {
        setEditingFieldId(null);
      }
      setStatusMsg(t(lang, 'ঐচ্ছিক ফিল্ডটি সরানো হয়েছে।', 'Custom field removed.'));
    } finally {
      setFieldBusy(false);
    }
  };

  const handleRemoveBuiltInField = async (key: BuiltInOptionalFieldKey) => {
    setFieldBusy(true);
    try {
      const current = formConfig.hiddenBuiltInFields || [];
      const next = current.includes(key) ? current : [...current, key];
      await onSaveFormConfig({ ...formConfig, hiddenBuiltInFields: next });
      if (editingFieldId === key) {
        setEditingFieldId(null);
      }
      setStatusMsg(
        t(
          lang,
          'ডিফল্ট ঐচ্ছিক ফিল্ডটি সব ফর্ম থেকে স্থায়ীভাবে সরানো হয়েছে।',
          'Default optional field removed from all forms.'
        )
      );
    } finally {
      setFieldBusy(false);
    }
  };

  const handleRestoreBuiltInField = async (key: BuiltInOptionalFieldKey) => {
    setFieldBusy(true);
    try {
      const next = (formConfig.hiddenBuiltInFields || []).filter((k) => k !== key);
      await onSaveFormConfig({ ...formConfig, hiddenBuiltInFields: next });
      setStatusMsg(
        t(lang, 'ডিফল্ট ঐচ্ছিক ফিল্ডটি পুনরায় যুক্ত করা হয়েছে।', 'Default optional field restored.')
      );
    } finally {
      setFieldBusy(false);
    }
  };

  const translateEditFieldIfBlank = async (bnSource: string): Promise<string> => {
    const trimmed = bnSource.trim();
    if (!trimmed) return '';
    if (editFieldTranslatePromiseRef.current?.source === trimmed) {
      return editFieldTranslatePromiseRef.current.promise;
    }
    const promise = requestSmartTranslation(trimmed, 'bn', 'en');
    editFieldTranslatePromiseRef.current = { source: trimmed, promise };
    try {
      const translated = await promise;
      return translated.trim();
    } finally {
      if (editFieldTranslatePromiseRef.current?.promise === promise) {
        editFieldTranslatePromiseRef.current = null;
      }
    }
  };

  const startEditField = (field: UnifiedOptionalField) => {
    setEditingFieldId(field.id);
    setEditFieldBn(field.labelBn);
    setEditFieldEn(field.labelEn);
    setEditFieldType(field.type);
    editFieldTranslatePromiseRef.current = null;
  };

  const cancelEditField = () => {
    setEditingFieldId(null);
    setEditFieldBn('');
    setEditFieldEn('');
    setEditFieldType('text');
    editFieldTranslatePromiseRef.current = null;
  };

  const handleEditFieldBnBlur = async () => {
    const bn = editFieldBn.trim();
    if (!bn || editFieldEn.trim()) return;
    try {
      const translated = await translateEditFieldIfBlank(bn);
      if (translated) {
        setEditFieldEn((prev) => (prev.trim() ? prev : translated));
      }
    } catch {
      // Fallback happens on Save click
    }
  };

  const handleSaveEditedField = async (field: UnifiedOptionalField) => {
    const labelBn = editFieldBn.trim();
    if (!labelBn) return;
    setFieldBusy(true);
    try {
      let labelEn = editFieldEn.trim();
      if (!labelEn) {
        try {
          labelEn = await translateEditFieldIfBlank(labelBn);
          if (labelEn) setEditFieldEn(labelEn);
        } catch {
          setStatusMsg(
            t(
              lang,
              'স্বয়ংক্রিয় ইংরেজি অনুবাদ সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা ইংরেজিতে লিখুন।',
              'Auto-translation to English failed. Please try again or type the English label.'
            )
          );
          return;
        }
      }
      if (!labelEn) return;

      if (field.isBuiltIn && field.builtInKey) {
        await onSaveFormConfig({
          ...formConfig,
          builtInFieldLabels: {
            ...(formConfig.builtInFieldLabels || {}),
            [field.builtInKey]: { labelBn, labelEn },
          },
        });
      } else {
        await onSaveFormConfig({
          ...formConfig,
          customFields: formConfig.customFields.map((f) =>
            f.id === field.id ? { ...f, labelBn, labelEn, type: editFieldType } : f
          ),
        });
      }
      cancelEditField();
      setStatusMsg(
        t(
          lang,
          'ফিল্ডের শিরোনাম ও তথ্য সফলভাবে হালনাগাদ হয়েছে। সদস্যদের পূর্বের তথ্য সুরক্ষিত আছে।',
          'Field label updated successfully. Existing member data remains intact.'
        )
      );
    } finally {
      setFieldBusy(false);
    }
  };

  const handleMoveOptionalField = async (
    orderedFields: UnifiedOptionalField[],
    index: number,
    direction: -1 | 1
  ) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= orderedFields.length) return;
    const ids = orderedFields.map((f) => f.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIndex, 0, moved);
    setFieldBusy(true);
    try {
      await onSaveFormConfig({ ...formConfig, optionalFieldOrder: ids });
      setStatusMsg(t(lang, 'ফিল্ডের ক্রম সফলভাবে সংরক্ষিত হয়েছে।', 'Field order saved successfully.'));
    } finally {
      setFieldBusy(false);
    }
  };

  const resetNoticeForm = () => {
    setEditingNoticeId(null);
    setNoticeTitleBn('');
    setNoticeTitleEn('');
    setNoticeBodyBn('');
    setNoticeBodyEn('');
    setNoticeCategory('general');
    setNoticePinned(false);
    setNoticeActive(true);
  };

  const handleEditNoticeStart = (n: NoticeItem) => {
    setEditingNoticeId(n.id);
    setNoticeTitleBn(n.titleBn || '');
    setNoticeTitleEn(n.titleEn || '');
    setNoticeBodyBn(n.bodyBn || '');
    setNoticeBodyEn(n.bodyEn || '');
    setNoticeCategory(n.category || 'general');
    setNoticePinned(Boolean(n.pinned));
    setNoticeActive(n.active !== false);
  };

  const handleNoticeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitleBn = noticeTitleBn.trim();
    const trimmedBodyBn = noticeBodyBn.trim();
    if (!trimmedTitleBn || !trimmedBodyBn) return;
    setBusy(true);
    try {
      let finalTitleEn = noticeTitleEn.trim();
      let finalBodyEn = noticeBodyEn.trim();
      if (!finalTitleEn) {
        try {
          finalTitleEn = await requestSmartTranslation(trimmedTitleBn, 'bn', 'en');
        } catch {
          finalTitleEn = trimmedTitleBn;
        }
      }
      if (!finalBodyEn) {
        try {
          finalBodyEn = await requestSmartTranslation(trimmedBodyBn, 'bn', 'en');
        } catch {
          finalBodyEn = trimmedBodyBn;
        }
      }

      if (editingNoticeId) {
        await onUpdateNotice(editingNoticeId, {
          titleBn: trimmedTitleBn,
          titleEn: finalTitleEn || trimmedTitleBn,
          bodyBn: trimmedBodyBn,
          bodyEn: finalBodyEn || trimmedBodyBn,
          category: noticeCategory,
          pinned: noticePinned,
          active: noticeActive,
        });
        setStatusMsg(t(lang, 'নোটিশ হালনাগাদ করা হয়েছে।', 'Notice updated successfully.'));
      } else {
        const today = new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        await onAddNotice({
          titleBn: trimmedTitleBn,
          titleEn: finalTitleEn || trimmedTitleBn,
          bodyBn: trimmedBodyBn,
          bodyEn: finalBodyEn || trimmedBodyBn,
          category: noticeCategory,
          dateLabel: today,
          pinned: noticePinned,
          active: noticeActive,
        });
        setStatusMsg(t(lang, 'নতুন নোটিশ প্রকাশ করা হয়েছে।', 'Notice published successfully.'));
      }
      resetNoticeForm();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSaveConfig({
        ...siteConfig,
        facebookGroupUrl: fbUrl.trim(),
        whatsappGroupUrl: waUrl.trim(),
        logoUrl: logoUrl.trim(),
      });
      setStatusMsg(t(lang, 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে।', 'Settings saved successfully.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-[#7A1C24]">
            {t(lang, 'ব্যবস্থাপনা ও নিয়ন্ত্রণ', 'Management Console')}
          </p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0F172A]">
            {t(lang, 'অ্যাডমিন প্যানেল', 'Admin Panel')}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddMemberModal(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t(lang, '+ নতুন সদস্য যোগ করুন', '+ Add New Member')}</span>
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs (filtered by role & granular permissions) */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 rounded-xl w-fit">
        {canMembers && (
          <button
            onClick={() => setTab('members')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'members' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="w-4 h-4" />
            {t(lang, 'সদস্য ও অনুমোদন', 'Members & Approvals')}
            {pending.length > 0 && (
              <span className="ml-1 px-2 py-0.5 rounded bg-[#D95D24] text-white text-xs tabular-nums">
                {pending.length}
              </span>
            )}
          </button>
        )}

        {isRealSuperAdmin && (
          <button
            onClick={() => setTab('assistants')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'assistants' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            {t(lang, 'সহকারী অ্যাডমিন', 'Assistant Admins')}
          </button>
        )}

        {canFormConfig && (
          <button
            onClick={() => setTab('formConfig')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'formConfig' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {t(lang, 'পেশা ও ঐচ্ছিক ফিল্ড', 'Professions & Fields')}
          </button>
        )}

        <button
          onClick={() => setTab('notifications')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'notifications' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
          }`}
        >
          <Bell className="w-4 h-4" />
          {t(lang, 'নোটিফিকেশন', 'Notifications')}
          {unreadNotifs > 0 && (
            <span className="ml-1 px-2 py-0.5 rounded bg-[#D95D24] text-white text-xs tabular-nums">
              {unreadNotifs}
            </span>
          )}
        </button>

        {canNotices && (
          <button
            onClick={() => setTab('notices')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'notices' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Bell className="w-4 h-4" />
            {t(lang, 'নোটিশ ব্যবস্থাপনা', 'Notices')}
          </button>
        )}

        {canHistory && (
          <button
            onClick={() => setTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'settings' ? 'bg-white text-[#116530] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Settings className="w-4 h-4" />
            {t(lang, 'লোগো ও গ্রুপ লিংক', 'Logo & Group Links')}
          </button>
        )}
      </div>

      {/* MEMBERS TAB */}
      {tab === 'members' && canMembers && (
        <div className="space-y-8">
          {/* Pending Approvals */}
          <section id="pending-approvals-section" className="space-y-4 scroll-mt-20">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t(lang, 'অনুমোদনের অপেক্ষায়', 'Pending Approvals')} ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-slate-500">
                {t(lang, 'কোনো অপেক্ষমান নিবন্ধন নেই।', 'All registrations have been reviewed.')}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                {pending.map((m) => (
                  <div
                    key={m.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-base text-[#0F172A]">
                        {m.fullNameEn} · {m.fullNameBn}
                      </div>
                      <div className="text-sm text-slate-600 mt-0.5 tabular-nums">
                        {m.nickname} · {m.bloodGroup} · {m.currentDistrict}, {m.currentCountry} ·{' '}
                        {m.whatsapp && m.whatsapp !== 'Pending' && m.whatsapp !== '—'
                          ? m.whatsapp
                          : m.email}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={approvingId === m.id}
                        onClick={() => void handleApproveClick(m)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-4 h-4" />
                        {approvingId === m.id
                          ? t(lang, 'অনুমোদন হচ্ছে...', 'Approving...')
                          : t(lang, 'অনুমোদন করুন', 'Approve')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectMember(m.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        {t(lang, 'বাতিল', 'Reject')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMember(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#FDBA8C] bg-[#FFF4ED] text-[#B84919] hover:bg-[#FFE9D9] text-sm font-medium cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {t(lang, 'এডিট', 'Edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingMember(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-sm font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {t(lang, 'ডিলিট', 'Delete')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Approved Roster & Assistant Admin Promotion */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t(lang, 'অনুমোদিত সদস্য ও সহকারী অ্যাডমিন নিয়োগ', 'Approved Members & Roles')} (
              {approved.length})
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
                    <th className="py-3.5 px-5">{t(lang, 'আইডি', 'Member ID')}</th>
                    <th className="py-3.5 px-5">{t(lang, 'নাম', 'Name')}</th>
                    <th className="py-3.5 px-5">{t(lang, 'রক্ত / শহর', 'Blood / City')}</th>
                    <th className="py-3.5 px-5">{t(lang, 'পদমর্যাদা', 'Role')}</th>
                    <th className="py-3.5 px-5 text-right">{t(lang, 'অ্যাকশন', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {approved.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="inline-flex px-2.5 py-1 rounded bg-[#0F294A]/10 text-[#0F294A] text-xs font-bold tabular-nums">
                          {m.memberCode || '—'}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-semibold text-[#0F172A]">{m.fullNameEn}</div>
                        <div className="text-slate-500">
                          {m.fullNameBn} ({m.nickname})
                        </div>
                      </td>
                      <td className="py-4 px-5 tabular-nums text-slate-700">
                        <span className="font-semibold text-rose-700">{m.bloodGroup}</span> ·{' '}
                        {m.currentDistrict}
                      </td>
                      <td className="py-4 px-5 text-slate-700 font-medium">
                        {m.role === 'super_admin'
                          ? t(lang, 'সুপার অ্যাডমিন', 'Super Admin')
                          : m.role === 'assistant_admin'
                            ? t(lang, 'সহকারী অ্যাডমিন', 'Assistant Admin')
                            : t(lang, 'সদস্য', 'Member')}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openWhatsAppPrompt(m)}
                            aria-label={t(lang, 'WhatsApp স্বাগতম মেসেজ', 'WhatsApp welcome message')}
                            title={t(
                              lang,
                              'WhatsApp-এ স্বাগতম মেসেজ পাঠান বা কপি করুন',
                              'Send or copy WhatsApp welcome message'
                            )}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                          {(isRealSuperAdmin || m.role !== 'super_admin') && (
                            <button
                              type="button"
                              onClick={() => setEditingMember(m)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#FDBA8C] bg-[#FFF4ED] text-[#B84919] hover:bg-[#FFE9D9] text-xs font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              {t(lang, 'এডিট', 'Edit')}
                            </button>
                          )}
                          {isRealSuperAdmin && m.role !== 'super_admin' && (
                            <button
                              type="button"
                              onClick={() =>
                                setAssistantModalState({
                                  open: true,
                                  mode: m.role === 'assistant_admin' ? 'edit' : 'appoint',
                                  member: m,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-medium cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#116530]" />
                              {m.role === 'assistant_admin'
                                ? t(lang, 'অনুমতি এডিট', 'Permissions')
                                : t(lang, 'সহকারী অ্যাডমিন বানান', 'Make Asst. Admin')}
                            </button>
                          )}
                          {(isRealSuperAdmin ? m.role !== 'super_admin' : m.role === 'member') && (
                            <button
                              type="button"
                              onClick={() => setDeletingMember(m)}
                              aria-label="Delete member"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {t(lang, 'ডিলিট', 'Delete')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {approved.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {t(lang, 'এখনো কোনো অনুমোদিত সদস্য নেই।', 'No approved members yet.')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ASSISTANT ADMINS TAB (Super Admin / Main Admin ONLY) */}
      {tab === 'assistants' && isRealSuperAdmin && (() => {
        const assistantMembers = approved.filter(
          (m) => m.role === 'assistant_admin' && !m.isSample
        );
        const eligibleMembers = approved.filter(
          (m) => m.role === 'member' && !m.isSample
        );
        const rosterByUid = new Map(adminRoster.map((r) => [r.uid, r]));

        return (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  {t(lang, 'সহকারী অ্যাডমিন ব্যবস্থাপনা', 'Assistant Admin Management')} ({assistantMembers.length})
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {t(
                    lang,
                    'কেবল প্রধান/সুপার অ্যাডমিন সহকারী অ্যাডমিন নিয়োগ, অনুমতি পরিবর্তন বা পদ বাতিল করতে পারেন।',
                    'Only the Main/Super Admin can appoint Assistant Admins, edit their permissions, or remove their role.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setAssistantModalState({ open: true, mode: 'appoint', member: null })
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer shadow-sm"
              >
                <UserPlus className="w-4 h-4" />
                {t(lang, 'নতুন সহকারী অ্যাডমিন নিয়োগ', 'Appoint Assistant Admin')}
              </button>
            </div>

            {assistantMembers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
                <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-slate-600 font-medium">
                  {t(
                    lang,
                    'এখনো কোনো সহকারী অ্যাডমিন নিয়োগ দেওয়া হয়নি।',
                    'No Assistant Admins have been appointed yet.'
                  )}
                </p>
                {eligibleMembers.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setAssistantModalState({ open: true, mode: 'appoint', member: null })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {t(lang, 'এখনই নিয়োগ দিন', 'Appoint Now')}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {assistantMembers.map((m) => {
                  const entry = rosterByUid.get(m.ownerUid);
                  const perms = entry?.permissions || DEFAULT_ASSISTANT_ADMIN_PERMISSIONS;
                  return (
                    <div
                      key={m.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
                    >
                      <div className="space-y-2.5 min-w-0">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-lg font-bold text-[#0F294A]">
                              {m.fullNameBn || m.fullNameEn}
                            </span>
                            <span className="text-sm text-slate-500">
                              ({m.fullNameEn})
                            </span>
                            {m.memberCode && (
                              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums">
                                {m.memberCode}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{m.email}</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {ADMIN_PERMISSION_LIST.map((p) => {
                            const on = perms[p.key];
                            return (
                              <span
                                key={p.key}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border ${
                                  on
                                    ? 'bg-emerald-50 border-emerald-200 text-[#116530]'
                                    : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                                }`}
                              >
                                {on && <Check className="w-3 h-3" />}
                                {t(lang, p.labelBn, p.labelEn)}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAssistantModalState({
                              open: true,
                              mode: 'edit',
                              member: m,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          {t(lang, 'অনুমতি পরিবর্তন', 'Edit Permissions')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* FORM CONFIG TAB: Professions & Custom Optional Profile Fields */}
      {tab === 'formConfig' && canFormConfig && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Manage Professions List */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F294A] flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#116530]" />
                {t(lang, 'পেশার তালিকা ব্যবস্থাপনা', 'Manage Professions List')}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {t(
                  lang,
                  'এখানে পেশা যোগ বা বাদ দিলে নিবন্ধন ফর্ম, প্রোফাইল এডিট ও ডিরেক্টরি ফিল্টারে তা সাথে সাথে আপডেট হবে।',
                  'Changes update the Registration Form, Edit Profile Form, and Directory Filter in real time.'
                )}
              </p>
            </div>

            <form onSubmit={handleAddProfession} className="space-y-3 bg-[#F8FAFC] p-4 rounded-xl border border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-end min-h-[30px] mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      {t(lang, 'পেশার নাম (বাংলা) *', 'Profession (Bengali) *')}
                    </label>
                  </div>
                  <input
                    required
                    value={newProfBn}
                    onChange={(e) => setNewProfBn(e.target.value)}
                    onBlur={handleProfBnBlur}
                    placeholder="যেমন: আইনজীবী"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 min-h-[30px] mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      {t(lang, 'Profession (English)', 'Profession (English)')}
                    </label>
                    <TranslateButton
                      sourceText={newProfBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setNewProfEn}
                    />
                  </div>
                  <input
                    value={newProfEn}
                    onChange={(e) => setNewProfEn(e.target.value)}
                    placeholder="e.g. Lawyer"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={profBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {t(lang, 'নতুন পেশা যোগ করুন', 'Add Profession')}
              </button>
            </form>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {formConfig.professions.map((p, idx) => (
                <div
                  key={p.value}
                  className="px-4 py-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">{p.bn}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-600 text-sm">{p.en}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={profBusy || idx === 0}
                      onClick={() => handleMoveProfession(idx, -1)}
                      aria-label={t(lang, `${p.bn} উপরে নিন`, `Move ${p.en} up`)}
                      title={t(lang, 'উপরে নিন', 'Move up')}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#116530] hover:bg-emerald-50 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={profBusy || idx === formConfig.professions.length - 1}
                      onClick={() => handleMoveProfession(idx, 1)}
                      aria-label={t(lang, `${p.bn} নিচে নিন`, `Move ${p.en} down`)}
                      title={t(lang, 'নিচে নিন', 'Move down')}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#116530] hover:bg-emerald-50 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={profBusy || formConfig.professions.length <= 1}
                      onClick={() => handleRemoveProfession(p.value)}
                      aria-label={`Remove ${p.en}`}
                      title={t(lang, 'মুছুন', 'Remove')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Manage Dynamic Optional Profile Fields */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F294A] flex items-center gap-2">
                <ListPlus className="w-5 h-5 text-[#D95D24]" />
                {t(lang, 'ঐচ্ছিক প্রোফাইল ফিল্ড ব্যবস্থাপনা', 'Custom Optional Profile Fields')}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {t(
                  lang,
                  'নতুন যেকোনো ঐচ্ছিক ফিল্ড (যেমন: জন্মতারিখ, স্কুল সেকশন, ফেসবুক আইডি) যোগ করলে তা প্রতিটি সদস্যের "প্রোফাইল এডিট করুন" ফর্মে স্বয়ংক্রিয়ভাবে যুক্ত হবে।',
                  'Any optional field added here automatically appears in every member Edit Profile form and full profile view.'
                )}
              </p>
            </div>

            <form onSubmit={handleAddCustomField} className="space-y-3 bg-[#F8FAFC] p-4 rounded-xl border border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-end min-h-[30px] mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      {t(lang, 'ফিল্ডের নাম (বাংলা) *', 'Field Label (Bengali) *')}
                    </label>
                  </div>
                  <input
                    required
                    value={newFieldBn}
                    onChange={(e) => setNewFieldBn(e.target.value)}
                    onBlur={handleFieldBnBlur}
                    placeholder="যেমন: জন্ম তারিখ"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 min-h-[30px] mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      {t(lang, 'Field Label (English)', 'Field Label (English)')}
                    </label>
                    <TranslateButton
                      sourceText={newFieldBn}
                      sourceLang="bn"
                      targetLang="en"
                      onTranslated={setNewFieldEn}
                    />
                  </div>
                  <input
                    value={newFieldEn}
                    onChange={(e) => setNewFieldEn(e.target.value)}
                    placeholder="e.g. Date of Birth"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ফিল্ডের ধরন', 'Field Type')}
                  </label>
                  <select
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value as CustomFieldType)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    <option value="text">{t(lang, 'টেক্সট (Text)', 'Text')}</option>
                    <option value="textarea">
                      {t(lang, 'একাধিক লাইন / অনুচ্ছেদ (Multi-line Text)', 'Multi-line Text')}
                    </option>
                    <option value="number">{t(lang, 'সংখ্যা (Number)', 'Number')}</option>
                    <option value="date">{t(lang, 'তারিখ (Date)', 'Date')}</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={fieldBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D95D24] hover:bg-[#B84919] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  {t(lang, 'নতুন ফিল্ড যোগ করুন', 'Add Custom Field')}
                </button>
              </div>
            </form>

            {(() => {
              const hiddenSet = new Set(formConfig.hiddenBuiltInFields || []);
              const orderedFields = getOrderedOptionalFields(
                formConfig.hiddenBuiltInFields || [],
                formConfig.customFields,
                formConfig.optionalFieldOrder || [],
                formConfig.builtInFieldLabels || {}
              );
              const removedBuiltIn = BUILT_IN_OPTIONAL_FIELDS.filter((f) => hiddenSet.has(f.key));

              return (
                <div className="space-y-3">
                  {orderedFields.length === 0 ? (
                    <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center text-sm text-slate-500">
                      {t(
                        lang,
                        'বর্তমানে কোনো সক্রিয় ঐচ্ছিক ফিল্ড নেই।',
                        'No active optional fields right now.'
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                      {orderedFields.map((field, idx) => {
                        const isEditingThis = editingFieldId === field.id;
                        const labelOverrides = formConfig.builtInFieldLabels || {};
                        const displayBn =
                          field.isBuiltIn && field.builtInKey
                            ? labelOverrides[field.builtInKey]?.labelBn?.trim() || field.labelBn
                            : field.labelBn;
                        const displayEn =
                          field.isBuiltIn && field.builtInKey
                            ? labelOverrides[field.builtInKey]?.labelEn?.trim() || field.labelEn
                            : field.labelEn;

                        if (isEditingThis) {
                          return (
                            <div
                              key={field.id}
                              className="p-4 bg-[#F8FAFC] space-y-3 border-l-4 border-[#0F294A]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#0F294A] uppercase tracking-wide">
                                  {field.isBuiltIn
                                    ? t(lang, 'ডিফল্ট ফিল্ড এডিট করুন', 'Edit Default Field')
                                    : t(lang, 'কাস্টম ফিল্ড এডিট করুন', 'Edit Custom Field')}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                                  {field.id}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t(lang, 'ফিল্ডের নাম (বাংলা) *', 'Field Label (Bengali) *')}
                                  </label>
                                  <input
                                    type="text"
                                    value={editFieldBn}
                                    onChange={(e) => setEditFieldBn(e.target.value)}
                                    onBlur={handleEditFieldBnBlur}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F294A]"
                                  />
                                </div>
                                <div>
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <label className="block text-xs font-semibold text-slate-700">
                                      {t(lang, 'ফিল্ডের নাম (ইংরেজি)', 'Field Label (English)')}
                                    </label>
                                    <TranslateButton
                                      sourceText={editFieldBn}
                                      sourceLang="bn"
                                      targetLang="en"
                                      onTranslated={(translated) => setEditFieldEn(translated)}
                                    />
                                  </div>
                                  <input
                                    type="text"
                                    value={editFieldEn}
                                    onChange={(e) => setEditFieldEn(e.target.value)}
                                    placeholder={t(
                                      lang,
                                      'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে',
                                      'Leave blank to auto-translate'
                                    )}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F294A]"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-slate-700">
                                    {t(lang, 'ফিল্ডের ধরন:', 'Field Type:')}
                                  </span>
                                  {field.isBuiltIn ? (
                                    <span className="text-xs font-bold uppercase px-2.5 py-1 rounded bg-emerald-50 text-[#116530] border border-emerald-200">
                                      {field.builtInKey === 'chambers'
                                        ? t(lang, 'একাধিক চেম্বার (রিপিটেবল)', 'Repeatable (Default)')
                                        : field.builtInKey === 'sonName' || field.builtInKey === 'daughterName'
                                        ? t(lang, 'একাধিক নাম (রিপিটেবল)', 'Repeatable Names (Default)')
                                        : t(lang, 'টেক্সট (ডিফল্ট)', 'Text (Default)')}
                                    </span>
                                  ) : (
                                    <select
                                      value={editFieldType}
                                      onChange={(e) => setEditFieldType(e.target.value as CustomFieldType)}
                                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                                    >
                                      <option value="text">{t(lang, 'টেক্সট (Text)', 'Text')}</option>
                                      <option value="textarea">
                                        {t(
                                          lang,
                                          'একাধিক লাইন / অনুচ্ছেদ (Multi-line Text)',
                                          'Multi-line Text'
                                        )}
                                      </option>
                                      <option value="number">{t(lang, 'সংখ্যা (Number)', 'Number')}</option>
                                      <option value="date">{t(lang, 'তারিখ (Date)', 'Date')}</option>
                                    </select>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={fieldBusy}
                                    onClick={cancelEditField}
                                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    {t(lang, 'বাতিল', 'Cancel')}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={fieldBusy || !editFieldBn.trim()}
                                    onClick={() => handleSaveEditedField(field)}
                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    {t(lang, 'সেভ করুন', 'Save')}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={field.id}
                            className="px-4 py-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50"
                          >
                            <div className="min-w-0 flex items-center gap-3">
                              <div className="flex flex-col gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={fieldBusy || idx === 0}
                                  onClick={() => handleMoveOptionalField(orderedFields, idx, -1)}
                                  aria-label={t(lang, 'উপরে নিন', 'Move up')}
                                  title={t(lang, 'উপরে নিন', 'Move up')}
                                  className="p-0.5 rounded text-slate-500 hover:text-[#0F294A] hover:bg-slate-200 cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={fieldBusy || idx === orderedFields.length - 1}
                                  onClick={() => handleMoveOptionalField(orderedFields, idx, 1)}
                                  aria-label={t(lang, 'নিচে নিন', 'Move down')}
                                  title={t(lang, 'নিচে নিন', 'Move down')}
                                  className="p-0.5 rounded text-slate-500 hover:text-[#0F294A] hover:bg-slate-200 cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-900">{displayBn}</span>
                                  <span className="text-slate-500 text-sm">({displayEn})</span>
                                  {field.isBuiltIn ? (
                                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-50 text-[#116530] border border-emerald-200">
                                      {field.builtInKey === 'chambers' ||
                                      field.builtInKey === 'sonName' ||
                                      field.builtInKey === 'daughterName'
                                        ? t(lang, 'রিপিটেবল · ডিফল্ট', 'Repeatable · Default')
                                        : t(lang, 'ডিফল্ট', 'Default')}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[#0F294A]/10 text-[#0F294A]">
                                      {field.type === 'textarea'
                                        ? t(lang, 'একাধিক লাইন', 'Multi-line')
                                        : field.type}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={fieldBusy}
                                onClick={() => startEditField(field)}
                                aria-label={`Edit ${displayEn}`}
                                title={t(lang, 'শিরোনাম ও তথ্য এডিট করুন', 'Edit label & details')}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] hover:bg-slate-200/70 cursor-pointer disabled:opacity-40"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={fieldBusy}
                                onClick={() =>
                                  field.isBuiltIn && field.builtInKey
                                    ? handleRemoveBuiltInField(field.builtInKey)
                                    : handleRemoveCustomField(field.id)
                                }
                                aria-label={`Remove ${displayEn}`}
                                title={t(lang, 'সব ফর্ম থেকে মুছে ফেলুন', 'Remove from all forms')}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {removedBuiltIn.length > 0 && (
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 pt-1">
                      <span>{t(lang, 'মুছে ফেলা ডিফল্ট ফিল্ড:', 'Removed default fields:')}</span>
                      {removedBuiltIn.map((field) => {
                        const override = formConfig.builtInFieldLabels?.[field.key];
                        return (
                          <button
                            key={field.key}
                            type="button"
                            disabled={fieldBusy}
                            onClick={() => handleRestoreBuiltInField(field.key)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer disabled:opacity-50"
                          >
                            <span>{override?.labelBn?.trim() || field.labelBn}</span>
                            <span className="text-[#116530]">+</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </section>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                {t(lang, 'অ্যাডমিন নোটিফিকেশন', 'Admin Notifications')} ({unreadNotifs})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  lang,
                  'শুধুমাত্র অ্যাডমিন ও সহকারী অ্যাডমিনদের জন্য দৃশ্যমান (সাধারণ সদস্যদের কাছে যায় না)।',
                  'Visible only to Admins and Assistant Admins (never sent to regular members).'
                )}
              </p>
            </div>
            {unreadNotifs > 0 && (
              <button
                type="button"
                onClick={onMarkAllNotificationsRead}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                {t(lang, 'সব পঠিত করুন', 'Mark All Read')}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-slate-500">
              {t(lang, 'কোনো নতুন নোটিফিকেশন নেই।', 'No notifications yet.')}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {notifications.map((n) => {
                const isRoleChange = n.type === 'admin_role_change';
                return (
                  <div
                    key={n.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      n.read
                        ? 'bg-white'
                        : isRoleChange
                        ? 'bg-indigo-50/60'
                        : 'bg-amber-50/60'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-base text-[#0F172A] flex flex-wrap items-center gap-2">
                        {isRoleChange && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F294A] text-white">
                            <ShieldCheck className="w-3 h-3" />
                            {t(lang, 'অ্যাডমিন ক্ষমতা', 'Admin Role')}
                          </span>
                        )}
                        <span>{t(lang, n.titleBn, n.titleEn)}</span>
                        {!n.read && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#D95D24] text-white">
                            {t(lang, 'নতুন', 'New')}
                          </span>
                        )}
                      </div>
                      {isRoleChange && (n.messageBn || n.messageEn) ? (
                        <div className="text-sm text-slate-700 mt-1">
                          {t(
                            lang,
                            n.messageBn || n.messageEn || '',
                            n.messageEn || n.messageBn || ''
                          )}
                        </div>
                      ) : (
                        <div className="text-sm text-slate-700 mt-1">
                          {n.applicantNameBn} ({n.applicantNameEn}) · {n.applicantEmail}
                        </div>
                      )}
                      {isRoleChange && (n.actorNameBn || n.actorNameEn) && (
                        <div className="text-xs text-slate-500 mt-1">
                          {t(
                            lang,
                            `সম্পাদন করেছেন: ${n.actorNameBn || n.actorNameEn}`,
                            `Performed by: ${n.actorNameEn || n.actorNameBn}`
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setTab('members')}
                        className="px-3.5 py-2 rounded-lg bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer"
                      >
                        {isRoleChange
                          ? t(lang, 'সদস্য তালিকা', 'Members')
                          : t(lang, 'অনুমোদন পাতায় যান', 'Review')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNotification(n.id)}
                        aria-label="Delete notification"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* NOTICES TAB */}
      {tab === 'notices' && (
        <div className="space-y-8">
          <form
            id="admin-notice-form"
            onSubmit={handleNoticeSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 scroll-mt-20"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#116530]">
                {editingNoticeId
                  ? t(lang, 'নোটিশ সম্পাদনা করুন', 'Edit Notice')
                  : t(lang, 'নতুন নোটিশ পোস্ট করুন', 'Post New Notice')}
              </h2>
              {editingNoticeId && (
                <button
                  type="button"
                  onClick={resetNoticeForm}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t(lang, 'শিরোনাম (বাংলা) *', 'Title (Bengali) *')}
                </label>
                <input
                  required
                  value={noticeTitleBn}
                  onChange={(e) => setNoticeTitleBn(e.target.value)}
                  placeholder={t(lang, 'বাংলা শিরোনাম লিখুন...', 'Enter notice title...')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-slate-700">
                    {t(lang, 'শিরোনাম (ইংরেজি - স্বয়ংক্রিয় অনুবাদ)', 'Title (English - Auto-translated)')}
                  </label>
                  <TranslateButton
                    sourceText={noticeTitleBn}
                    sourceLang="bn"
                    targetLang="en"
                    onTranslated={setNoticeTitleEn}
                  />
                </div>
                <input
                  value={noticeTitleEn}
                  onChange={(e) => setNoticeTitleEn(e.target.value)}
                  placeholder={t(lang, 'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে', 'Leave blank to auto-translate')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {t(lang, 'বার্তার বিস্তারিত (বাংলা) *', 'Message Details (Bengali) *')}
              </label>
              <textarea
                required
                rows={3}
                value={noticeBodyBn}
                onChange={(e) => setNoticeBodyBn(e.target.value)}
                placeholder={t(lang, 'একাধিক লাইনে বিস্তারিত লিখুন...', 'Write full message details...')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-semibold text-slate-700">
                  {t(lang, 'বার্তার বিস্তারিত (ইংরেজি - স্বয়ংক্রিয় অনুবাদ)', 'Message Details (English - Auto-translated)')}
                </label>
                <TranslateButton
                  sourceText={noticeBodyBn}
                  sourceLang="bn"
                  targetLang="en"
                  onTranslated={setNoticeBodyEn}
                />
              </div>
              <textarea
                rows={3}
                value={noticeBodyEn}
                onChange={(e) => setNoticeBodyEn(e.target.value)}
                placeholder={t(lang, 'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে অনুবাদ হবে', 'Leave blank to auto-translate')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex flex-wrap items-center gap-4">
                <select
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value as NoticeItem['category'])}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="general">General / সাধারণ</option>
                  <option value="reunion">Reunion / পুনর্মিলনী</option>
                  <option value="welfare">Welfare / কল্যাণ</option>
                  <option value="memorial">Memorial / স্মরণসভা</option>
                </select>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noticePinned}
                    onChange={(e) => setNoticePinned(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  {t(lang, 'উপরে পিন করুন', 'Pin to top')}
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noticeActive}
                    onChange={(e) => setNoticeActive(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  {t(lang, 'সক্রিয় (সদস্যদের দেখাবে)', 'Active (visible)')}
                </label>
              </div>
              <div className="flex items-center gap-2">
                {editingNoticeId && (
                  <button
                    type="button"
                    onClick={resetNoticeForm}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
                  >
                    {t(lang, 'বাতিল', 'Cancel')}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  {editingNoticeId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {editingNoticeId
                    ? t(lang, 'সেভ করুন', 'Save Changes')
                    : t(lang, 'প্রকাশ করুন', 'Publish Notice')}
                </button>
              </div>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {notices.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-sm">
                {t(lang, 'কোনো নোটিশ পাওয়া যায়নি।', 'No notices posted yet.')}
              </div>
            ) : (
              notices.map((n) => {
                const isActive = n.active !== false;
                return (
                  <div
                    key={n.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                      isActive ? '' : 'bg-slate-50/75 opacity-80'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{n.dateLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{n.category}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            isActive
                              ? 'bg-emerald-50 text-[#116530] border border-emerald-200'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isActive ? t(lang, 'সক্রিয়', 'Active') : t(lang, 'নিষ্ক্রিয়', 'Inactive')}
                        </span>
                      </div>
                      <div className="font-semibold text-base text-[#0F172A] mt-1">
                        {t(lang, n.titleBn, n.titleEn)}
                      </div>
                      <p className="text-sm text-slate-600 mt-1 whitespace-pre-line break-words">
                        {t(lang, n.bodyBn, n.bodyEn)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onUpdateNotice(n.id, { active: !isActive })}
                        title={isActive ? t(lang, 'নিষ্ক্রিয় করুন', 'Set inactive') : t(lang, 'সক্রিয় করুন', 'Set active')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          isActive
                            ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                            : 'border-emerald-200 text-[#116530] bg-emerald-50 hover:bg-emerald-100'
                        }`}
                      >
                        {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {isActive ? t(lang, 'নিষ্ক্রিয়', 'Hide') : t(lang, 'সক্রিয়', 'Show')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditNoticeStart(n)}
                        aria-label={t(lang, 'এডিট করুন', 'Edit notice')}
                        className="p-2 rounded-lg text-slate-500 hover:text-[#1E3A8A] hover:bg-blue-50 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteNotice(n.id)}
                        aria-label={t(lang, 'মুছে ফেলুন', 'Delete notice')}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-display text-xl font-semibold text-[#116530]">
              {t(lang, 'অফিশিয়াল লোগো ও সামাজিক গ্রুপ লিংক', 'Official Logo & Social Group Links')}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Custom COC 86 Logo URL (optional)
              </label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Official Facebook Group URL
              </label>
              <input
                type="url"
                required
                value={fbUrl}
                onChange={(e) => setFbUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Official WhatsApp Group URL
              </label>
              <input
                type="url"
                required
                value={waUrl}
                onChange={(e) => setWaUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-lg bg-[#116530] hover:bg-[#0B4120] text-white text-sm font-medium cursor-pointer"
            >
              {t(lang, 'সেটিংস সংরক্ষণ করুন', 'Save Settings')}
            </button>
          </form>
        </div>
      )}

      {/* Add Member Modal */}
      {showAddMemberModal && (
        <MemberFormModal
          lang={lang}
          mode="create"
          professions={formConfig.professions}
          customFields={formConfig.customFields}
          hiddenBuiltInFields={formConfig.hiddenBuiltInFields || []}
          optionalFieldOrder={formConfig.optionalFieldOrder || []}
          builtInFieldLabels={formConfig.builtInFieldLabels || {}}
          onClose={() => setShowAddMemberModal(false)}
          onSave={async (data) => {
            await onAddMemberByAdmin(data);
            setStatusMsg(
              t(
                lang,
                'নতুন সদস্য অনুমোদিত অবস্থায় সফলভাবে যুক্ত হয়েছে।',
                'New member added and approved successfully.'
              )
            );
          }}
        />
      )}

      {/* Edit Any Member Modal */}
      {editingMember && (
        <MemberFormModal
          lang={lang}
          mode="edit"
          member={editingMember}
          professions={formConfig.professions}
          customFields={formConfig.customFields}
          hiddenBuiltInFields={formConfig.hiddenBuiltInFields || []}
          optionalFieldOrder={formConfig.optionalFieldOrder || []}
          builtInFieldLabels={formConfig.builtInFieldLabels || {}}
          onClose={() => setEditingMember(null)}
          onSave={async (data) => {
            await onUpdateMemberByAdmin(editingMember.id, data);
            setStatusMsg(
              t(lang, 'সদস্যের তথ্য সফলভাবে হালনাগাদ হয়েছে।', 'Member profile updated successfully.')
            );
          }}
        />
      )}

      {/* Delete Member Confirmation Modal */}
      {deletingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  {t(lang, 'প্রোফাইল মুছে ফেলার নিশ্চিতকরণ', 'Confirm Profile Deletion')}
                </h3>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {t(
                    lang,
                    'আপনি কি নিশ্চিতভাবে এই সদস্যের প্রোফাইলটি মুছে ফেলতে চান?',
                    'Are you sure you want to permanently delete this member profile?'
                  )}
                </p>
                <p className="text-sm font-semibold text-[#0F294A] mt-2">
                  {deletingMember.memberCode ? `${deletingMember.memberCode} · ` : ''}
                  {deletingMember.fullNameBn} ({deletingMember.fullNameEn})
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingMember(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
              >
                {t(lang, 'না, বাতিল করুন', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDeleteMember}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deleteBusy
                  ? t(lang, 'মুছে ফেলা হচ্ছে...', 'Deleting...')
                  : t(lang, 'হ্যাঁ, মুছে ফেলুন', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* One-Click WhatsApp Welcome Notification Modal */}
      {whatsappPromptMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#116530] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-200" />
                <h3 className="font-display text-lg font-bold truncate">
                  {whatsappPromptMember.approvalStatus === 'approved'
                    ? t(lang, 'WhatsApp স্বাগতম মেসেজ', 'WhatsApp Welcome Message')
                    : t(lang, 'সদস্য অনুমোদিত হয়েছে!', 'Member Approved!')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappPromptMember(null)}
                aria-label="Close"
                className="p-1 rounded-lg text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-sm text-slate-700">
                <p className="font-semibold text-[#0F172A]">
                  {whatsappPromptMember.fullNameBn} ({whatsappPromptMember.fullNameEn})
                </p>
                <p className="text-slate-500 tabular-nums mt-0.5">
                  WhatsApp: +{normalizeWhatsAppDigits(whatsappPromptMember.whatsapp || '') || '—'}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                {APPROVAL_WHATSAPP_MESSAGE}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={formatWhatsAppLink(
                    whatsappPromptMember.whatsapp || '',
                    APPROVAL_WHATSAPP_MESSAGE
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'WhatsApp-এ মেসেজ পাঠান', 'Send via WhatsApp')}</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyWelcomeMessage()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {copiedWelcome ? (
                    <Check className="w-4 h-4 shrink-0 text-[#116530]" />
                  ) : (
                    <Copy className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {copiedWelcome
                      ? t(lang, 'কপি হয়েছে!', 'Copied!')
                      : t(lang, 'মেসেজ কপি করুন', 'Copy Message')}
                  </span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setWhatsappPromptMember(null)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {t(lang, 'বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assistant Admin Appointment / Granular Permissions Modal (Super Admin ONLY) */}
      {isRealSuperAdmin && (
        <AssistantAdminPermissionsModal
          lang={lang}
          isOpen={assistantModalState.open}
          mode={assistantModalState.mode}
          member={assistantModalState.member}
          candidateMembers={approved.filter(
            (m) => m.role === 'member' && !m.isSample
          )}
          initialPermissions={
            assistantModalState.member
              ? adminRoster.find((r) => r.uid === assistantModalState.member?.ownerUid)
                  ?.permissions || DEFAULT_ASSISTANT_ADMIN_PERMISSIONS
              : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS
          }
          onClose={() =>
            setAssistantModalState({ open: false, mode: 'appoint', member: null })
          }
          onSave={async (target, nextPerms) => {
            await onSaveAssistantAdmin(
              target,
              nextPerms,
              target.role !== 'assistant_admin'
            );
          }}
          onRevoke={async (target) => {
            await onRevokeAssistantAdmin(target);
          }}
        />
      )}
    </div>
  );
};
