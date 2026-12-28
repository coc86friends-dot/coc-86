import { AdminPermissionKey, AdminPermissions } from '../types';

export const DEFAULT_ASSISTANT_ADMIN_PERMISSIONS: AdminPermissions = {
  members: true,
  gallery: true,
  notices: true,
  opinions: true,
  creative: false,
  history: false,
  formConfig: false,
};

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  members: true,
  gallery: true,
  notices: true,
  opinions: true,
  creative: true,
  history: true,
  formConfig: true,
};

export const NO_ADMIN_PERMISSIONS: AdminPermissions = {
  members: false,
  gallery: false,
  notices: false,
  opinions: false,
  creative: false,
  history: false,
  formConfig: false,
};

export interface AdminPermissionMeta {
  key: AdminPermissionKey;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  defaultEnabled: boolean;
}

export const ADMIN_PERMISSION_LIST: AdminPermissionMeta[] = [
  {
    key: 'members',
    labelBn: 'সদস্য ব্যবস্থাপনা',
    labelEn: 'Member Management',
    descBn: 'অপেক্ষমাণ নিবন্ধন অনুমোদন, নতুন সদস্য যোগ ও প্রোফাইল এডিট',
    descEn: 'Approve pending registrations, add/edit member profiles',
    defaultEnabled: true,
  },
  {
    key: 'gallery',
    labelBn: 'ফটো ও ভিডিও গ্যালারি',
    labelEn: 'Photo & Video Gallery',
    descBn: 'ফটো অ্যালবাম, একক/পারিবারিক ছবি ও ভিডিও যোগ, এডিট বা ডিলিট',
    descEn: 'Add, edit, or delete photo albums, single/family photos, and videos',
    defaultEnabled: true,
  },
  {
    key: 'notices',
    labelBn: 'নোটিশ ব্যবস্থাপনা',
    labelEn: 'Notices',
    descBn: 'অফিশিয়াল নোটিশ পোস্ট, এডিট, সক্রিয়/নিষ্ক্রিয় ও ডিলিট',
    descEn: 'Post, edit, activate/deactivate, or delete official notices',
    defaultEnabled: true,
  },
  {
    key: 'opinions',
    labelBn: 'বিষয়ভিত্তিক মতামত ও আড্ডা',
    labelEn: 'Topic Opinions & Chat Box',
    descBn: 'আলোচনার বিষয় তৈরি/এডিট/ডিলিট এবং মতামত ও আড্ডার মেসেজ মডারেশন',
    descEn: 'Create/edit/delete topics and moderate opinion & chat messages',
    defaultEnabled: true,
  },
  {
    key: 'creative',
    labelBn: 'সৃজনশীল কাজ',
    labelEn: 'Creative Works',
    descBn: 'বন্ধুদের বই, অ্যাপ, ইউটিউব চ্যানেল সম্পাদনা ও পরিচালনা',
    descEn: 'Edit, reorder, or delete friends’ creative works',
    defaultEnabled: false,
  },
  {
    key: 'history',
    labelBn: 'সৃষ্টি কথা / ইতিহাস ও লোগো',
    labelEn: 'History & Logo Settings',
    descBn: 'সংগঠনের ইতিহাস, লোগোর ব্যাখ্যা ও সোশ্যাল লিংক সম্পাদনা',
    descEn: 'Edit history story, logo explanation, banner, and group links',
    defaultEnabled: false,
  },
  {
    key: 'formConfig',
    labelBn: 'পেশা ও ঐচ্ছিক ফিল্ড',
    labelEn: 'Professions & Optional Fields',
    descBn: 'নিবন্ধন ফর্মের পেশার তালিকা ও ঐচ্ছিক ফিল্ড পরিবর্তন',
    descEn: 'Manage registration professions and custom optional fields',
    defaultEnabled: false,
  },
];

export function normalizeAdminPermissions(
  raw: unknown,
  isSuperAdmin: boolean
): AdminPermissions {
  if (isSuperAdmin) return { ...FULL_ADMIN_PERMISSIONS };
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    members:
      typeof obj.members === 'boolean'
        ? obj.members
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.members,
    gallery:
      typeof obj.gallery === 'boolean'
        ? obj.gallery
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.gallery,
    notices:
      typeof obj.notices === 'boolean'
        ? obj.notices
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.notices,
    opinions:
      typeof obj.opinions === 'boolean'
        ? obj.opinions
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.opinions,
    creative:
      typeof obj.creative === 'boolean'
        ? obj.creative
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.creative,
    history:
      typeof obj.history === 'boolean'
        ? obj.history
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.history,
    formConfig:
      typeof obj.formConfig === 'boolean'
        ? obj.formConfig
        : DEFAULT_ASSISTANT_ADMIN_PERMISSIONS.formConfig,
  };
}

export function summarizePermissions(
  permissions: AdminPermissions,
  lang: 'bn' | 'en'
): string {
  const active = ADMIN_PERMISSION_LIST.filter((p) => permissions[p.key]).map((p) =>
    lang === 'bn' ? p.labelBn : p.labelEn
  );
  if (active.length === 0) {
    return lang === 'bn' ? 'কোনো বিশেষ অনুমতি নেই' : 'No module permissions enabled';
  }
  return active.join(', ');
}
