import { MemberProfile } from '../types';

export interface MemberStatusLike {
  approvalStatus?: string;
  status?: string;
  approved?: boolean;
  isApproved?: boolean;
}

export interface ApprovedRosterSets {
  ids: Set<string>;
  emails: Set<string>;
}

/**
 * Checks whether a member matches any entry in the `approvedMembers` collection
 * by doc ID, ownerUid, memberId (`mem-{ownerUid}`), or lowercased email.
 */
export function isMemberInApprovedRoster(
  raw: Partial<MemberProfile>,
  approvedRoster?: ApprovedRosterSets
): boolean {
  if (!approvedRoster) return false;
  if (raw.ownerUid && approvedRoster.ids.has(raw.ownerUid)) return true;
  if (raw.id && approvedRoster.ids.has(raw.id)) return true;
  if (raw.ownerUid && approvedRoster.ids.has(`mem-${raw.ownerUid}`)) return true;
  const email = (raw.email || '').trim().toLowerCase();
  if (email && email !== '—' && approvedRoster.emails.has(email)) return true;
  return false;
}

/**
 * Exact pending detection comparing `members` against `approvedMembers`:
 * Returns true if the record is NOT in `approvedMembers` and its status is NOT 'approved' or 'rejected'.
 */
export function isPendingAgainstApproved(
  raw: Partial<MemberProfile>,
  approvedRoster?: ApprovedRosterSets
): boolean {
  const statusStr = String(raw.approvalStatus || raw.status || '').trim().toLowerCase();
  if (
    statusStr === 'rejected' ||
    statusStr === 'approved' ||
    raw.approved === true ||
    raw.isApproved === true
  ) {
    return false;
  }
  if (isMemberInApprovedRoster(raw, approvedRoster)) {
    return false;
  }
  return true;
}

/**
 * Exact approved detection comparing `members` against `approvedMembers`:
 * Returns true if NOT rejected and either present in `approvedMembers` or marked approved.
 */
export function isApprovedAgainstApproved(
  raw: Partial<MemberProfile>,
  approvedRoster?: ApprovedRosterSets
): boolean {
  const statusStr = String(raw.approvalStatus || raw.status || '').trim().toLowerCase();
  if (statusStr === 'rejected') return false;
  if (isMemberInApprovedRoster(raw, approvedRoster)) return true;
  return (
    statusStr === 'approved' ||
    raw.approved === true ||
    raw.isApproved === true
  );
}

/**
 * Single source of truth for detecting any pending/unapproved registration
 * across both `members` and `users` collections.
 */
export function isPendingRegistration(raw: MemberStatusLike): boolean {
  const statusStr = String(raw.approvalStatus || raw.status || '').trim().toLowerCase();
  if (
    statusStr === 'rejected' ||
    statusStr === 'approved' ||
    raw.approved === true ||
    raw.isApproved === true
  ) {
    return false;
  }
  return (
    statusStr === 'pending' ||
    raw.approved === false ||
    raw.isApproved === false
  );
}

/**
 * Single source of truth for detecting an approved member record
 * across both `members` and `users` collections.
 */
export function isApprovedRegistration(raw: MemberStatusLike): boolean {
  const statusStr = String(raw.approvalStatus || raw.status || '').trim().toLowerCase();
  if (statusStr === 'rejected') return false;
  return (
    statusStr === 'approved' ||
    raw.approved === true ||
    raw.isApproved === true
  );
}

/**
 * Maps a raw `users/{uid}` Firestore document into a normalized MemberProfile shape
 * so it can render cleanly in the Admin Pending Approvals list and Notification Bell.
 */
export function normalizeUserDocToMemberProfile(
  uid: string,
  raw: Record<string, unknown>,
  createdAtIso?: string,
  updatedAtIso?: string
): MemberProfile {
  const email = typeof raw.email === 'string' ? raw.email.trim() : '';
  const fallbackName =
    (typeof raw.fullNameEn === 'string' && raw.fullNameEn.trim()) ||
    (typeof raw.displayName === 'string' && raw.displayName.trim()) ||
    (typeof raw.name === 'string' && raw.name.trim()) ||
    (email ? email.split('@')[0] : 'New Applicant');
  const fallbackNameBn =
    (typeof raw.fullNameBn === 'string' && raw.fullNameBn.trim()) ||
    fallbackName;
  const ownerUid =
    typeof raw.ownerUid === 'string' && raw.ownerUid.trim()
      ? raw.ownerUid.trim()
      : uid;
  const statusRaw = String(raw.approvalStatus || raw.status || '').trim().toLowerCase();
  const approvedBool = typeof raw.approved === 'boolean' ? raw.approved : undefined;
  const isApprovedBool = typeof raw.isApproved === 'boolean' ? raw.isApproved : undefined;

  const derivedApprovalStatus: MemberProfile['approvalStatus'] =
    statusRaw === 'rejected'
      ? 'rejected'
      : statusRaw === 'approved' || approvedBool === true || isApprovedBool === true
        ? 'approved'
        : 'pending';

  return {
    id: `user-${uid}`,
    ownerUid,
    fullNameEn: fallbackName,
    fullNameBn: fallbackNameBn,
    nickname:
      (typeof raw.nickname === 'string' && raw.nickname.trim()) ||
      fallbackName.split(' ')[0] ||
      'Friend',
    whatsapp:
      typeof raw.whatsapp === 'string' && raw.whatsapp.trim()
        ? raw.whatsapp.trim()
        : '—',
    email: email || '—',
    bloodGroup: (typeof raw.bloodGroup === 'string' && raw.bloodGroup
      ? raw.bloodGroup
      : 'O+') as MemberProfile['bloodGroup'],
    currentDistrict:
      (typeof raw.currentDistrict === 'string' && raw.currentDistrict.trim()) ||
      'Chattogram',
    currentCountry:
      (typeof raw.currentCountry === 'string' && raw.currentCountry.trim()) ||
      'Bangladesh',
    permanentDistrict:
      (typeof raw.permanentDistrict === 'string' && raw.permanentDistrict.trim()) ||
      'Chattogram',
    permanentCountry:
      (typeof raw.permanentCountry === 'string' && raw.permanentCountry.trim()) ||
      'Bangladesh',
    profession:
      (typeof raw.profession === 'string' && raw.profession.trim()) ||
      'Service Holder',
    photoUrl: typeof raw.photoUrl === 'string' ? raw.photoUrl : '',
    approvalStatus: derivedApprovalStatus,
    status: typeof raw.status === 'string' ? raw.status : undefined,
    approved: approvedBool,
    isApproved: isApprovedBool,
    role: 'member',
    sourceCollection: 'users',
    createdAt: createdAtIso,
    updatedAt: updatedAtIso,
  };
}
