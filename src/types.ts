export type Language = 'bn' | 'en';

export type ViewRole = 'pending' | 'approved' | 'admin';

export type MemberRole = 'member' | 'assistant_admin' | 'super_admin';

export type AdminPermissionKey =
  | 'members'
  | 'gallery'
  | 'notices'
  | 'opinions'
  | 'creative'
  | 'history'
  | 'formConfig';

export interface AdminPermissions {
  members: boolean;
  gallery: boolean;
  notices: boolean;
  opinions: boolean;
  creative: boolean;
  history: boolean;
  formConfig: boolean;
}

export interface AdminRosterEntry {
  uid: string;
  role: 'super_admin' | 'assistant_admin';
  email: string;
  fullNameEn?: string;
  permissions: AdminPermissions;
  grantedBy?: string;
  grantedAt?: string;
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'O+' | 'O-' | 'AB+' | 'AB-';

export type ProfessionKey = string;

export interface ProfessionOption {
  value: string;
  en: string;
  bn: string;
}

export type CustomFieldType = 'text' | 'textarea' | 'number' | 'date';

export interface CustomProfileField {
  id: string;
  labelBn: string;
  labelEn: string;
  type: CustomFieldType;
}

export type BuiltInOptionalFieldKey =
  | 'designation'
  | 'chambers'
  | 'spouseName'
  | 'sonName'
  | 'daughterName';

export interface FormConfig {
  professions: ProfessionOption[];
  customFields: CustomProfileField[];
  hiddenBuiltInFields?: BuiltInOptionalFieldKey[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  creativeCategoryOrder?: CreativeCategory[];
  updatedAt?: string;
  updatedBy?: string;
}

export type PageId =
  | 'home'
  | 'history'
  | 'logo'
  | 'directory'
  | 'memorial'
  | 'photos'
  | 'singlePhotos'
  | 'familyPhotos'
  | 'videos'
  | 'creative'
  | 'opinion'
  | 'chat'
  | 'admin'
  | 'register'
  | 'profile';

export type CreativeCategory = 'app' | 'book' | 'channel';

export interface TimelineEntry {
  id: string;
  year: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
}

export interface SiteConfig {
  logoUrl?: string;
  storyBannerUrl?: string;
  historyTitleEn: string;
  historyTitleBn: string;
  historyBodyEn: string;
  historyBodyBn: string;
  timelineItems: TimelineEntry[];
  logoTitleEn: string;
  logoTitleBn: string;
  logoBodyEn: string;
  logoBodyBn: string;
  facebookGroupUrl: string;
  whatsappGroupUrl: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface MemberChamber {
  id: string;
  nameBn: string;
  nameEn: string;
  addressBn: string;
  addressEn: string;
}

export interface MemberProfile {
  id: string;
  ownerUid: string;
  fullNameEn: string;
  fullNameBn: string;
  nickname: string;
  whatsapp: string;
  email: string;
  bloodGroup: BloodGroup;
  currentDistrict: string;
  currentCountry: string;
  permanentDistrict: string;
  permanentCountry: string;
  profession: ProfessionKey;
  designation?: string;
  designationEn?: string;
  spouseName?: string;
  spouseNameEn?: string;
  sonName?: string;
  sonNameEn?: string;
  daughterName?: string;
  daughterNameEn?: string;
  photoUrl?: string;
  singlePhotoUrl?: string;
  familyPhotoUrl?: string;
  chambers?: MemberChamber[];
  customFields?: Record<string, string>;
  customFieldsEn?: Record<string, string>;
  approvalStatus: ApprovalStatus;
  status?: string;
  approved?: boolean;
  isApproved?: boolean;
  role: MemberRole;
  memberCode?: string;
  isSample?: boolean;
  sourceCollection?: 'members' | 'users';
  approvedAt?: string;
  singlePhotoUpdatedAt?: string;
  familyPhotoUpdatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AdminNotificationType = 'new_registration' | 'admin_role_change';

export type AdminRoleChangeAction =
  | 'promote_assistant'
  | 'revoke_assistant'
  | 'delete_assistant'
  | 'update_permissions';

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  action?: AdminRoleChangeAction;
  titleBn: string;
  titleEn: string;
  messageBn?: string;
  messageEn?: string;
  applicantNameBn: string;
  applicantNameEn: string;
  applicantEmail: string;
  actorNameBn?: string;
  actorNameEn?: string;
  ownerUid: string;
  memberId: string;
  read: boolean;
  createdAt?: string;
}

export interface NoticeItem {
  id: string;
  titleEn: string;
  titleBn: string;
  bodyEn: string;
  bodyBn: string;
  category: 'reunion' | 'welfare' | 'general' | 'memorial';
  dateLabel: string;
  pinned: boolean;
  active?: boolean;
  authorUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DepartedFriend {
  id: string;
  fullNameEn: string;
  fullNameBn: string;
  nickname?: string;
  passedYear: string;
  tributeEn: string;
  tributeBn: string;
  section?: string;
  lastLocation?: string;
  authorUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PhotoAlbum {
  id: string;
  titleEn: string;
  titleBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  year: string;
  eventDate?: string;
  driveUrl: string;
  photoUrls?: string[];
  coverImage?: string;
  photoCount?: number;
  authorUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface VideoItem {
  id: string;
  titleEn: string;
  titleBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  year: string;
  duration?: string;
  driveUrl: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  externalDriveUrl?: string;
  authorUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export type CreativeSubType = 'mobile' | 'web' | 'website' | 'youtube' | '';

export interface CreativeWork {
  id: string;
  category: CreativeCategory;
  subType?: CreativeSubType;
  memberId?: string;
  order?: number;
  titleEn: string;
  titleBn: string;
  creatorNameEn: string;
  creatorNameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  externalUrl: string;
  releaseYear?: string;
  platformLabel?: string;
  authorUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OpinionTopic {
  id: string;
  titleBn: string;
  titleEn: string;
  descriptionBn?: string;
  descriptionEn?: string;
  authorUid: string;
  authorName: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OpinionMessage {
  id: string;
  topicId: string;
  text: string;
  authorUid: string;
  authorNickname: string;
  authorFullName: string;
  createdAt?: string;
}

export type ChatReactionKey = 'like' | 'love' | 'laugh';

export interface ChatReplyQuote {
  messageId: string;
  authorUid: string;
  authorNickname: string;
  textPreview: string;
}

export interface ChatReactions {
  like?: string[];
  love?: string[];
  laugh?: string[];
}

export interface ChatMessage {
  id: string;
  text: string;
  authorUid: string;
  authorNickname: string;
  authorFullName: string;
  mentionedUserIds?: string[];
  replyTo?: ChatReplyQuote;
  reactions?: ChatReactions;
  createdAt?: string;
  editedAt?: string;
}
