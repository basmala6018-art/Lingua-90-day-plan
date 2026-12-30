import type { CEFRLevel, PersonalizedRoadmap } from './learning';

export type UserRole = 'user' | 'admin';

export type AccessStatus = 'pending' | 'active' | 'expired' | 'rejected';

export type PaymentRequestStatus = 'pending' | 'approved' | 'rejected';

export const FREE_PREVIEW_MAX_DAY = 7;

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  access_status: AccessStatus;
  access_expires_at: string | null;
  cefr_level: CEFRLevel;
  current_day: number;
  unlocked_up_to_day: number;
  xp: number;
  streak: number;
  last_check_in_date: string | null;
  daily_goal_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface PaymentRequestRow {
  id: string;
  user_id: string;
  full_name: string;
  phone_number: string;
  reference_code: string | null;
  amount_egp: number;
  receipt_path: string | null;
  receipt_file_name: string | null;
  status: PaymentRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRoadmapRow {
  id: string;
  user_id: string;
  cefr_level: CEFRLevel;
  roadmap_json: PersonalizedRoadmap;
  generated_at: string;
  updated_at: string;
}

export function isProfileAccessActive(profile: ProfileRow | null): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;
  if (profile.access_status !== 'active') return false;
  if (!profile.access_expires_at) return false;
  const expiresAtMs = new Date(profile.access_expires_at).getTime();
  return !Number.isNaN(expiresAtMs) && expiresAtMs > Date.now();
}
