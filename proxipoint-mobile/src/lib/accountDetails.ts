import type { GenderNeeded } from '../types/sublink';

/**
 * Your SubLink details (GET/PUT /api/v1/sublink/me/details, overwatchcore-ingest details.go):
 * birth date (required before joining or taking a spot; 16+, and 16-17 need a parent or guardian's
 * approval, guardian.go; set once), gender (asked for Women's and Men's spots), phone (optional).
 */

/** Youngest age that can play; 16 and 17 need a parent or guardian. */
export const MIN_AGE = 16;
export const ADULT_AGE = 18;

/** A 16- or 17-year-old's parent or guardian approval. */
export type GuardianStatus = 'none' | 'pending' | 'approved' | 'declined';
export interface GuardianInfo {
  status: GuardianStatus;
  email: string | null;
}

export type Gender = 'woman' | 'man' | 'nonbinary' | 'undisclosed';

export interface AccountDetails {
  birthDate: string | null; // YYYY-MM-DD
  adult: boolean;
  /** 16 or 17. */
  minor?: boolean;
  /** For a minor: their parent or guardian's approval. */
  guardian?: GuardianInfo | null;
  gender: Gender | null;
  phone: string | null;
}

export const GENDER_CHOICES: Array<{ id: Gender; label: string }> = [
  { id: 'woman', label: 'Woman' },
  { id: 'man', label: 'Man' },
  { id: 'nonbinary', label: 'Nonbinary' },
  { id: 'undisclosed', label: 'Prefer not to say' },
];

/** Full years old on `now` (the phone's local date). */
export function ageOn(ymd: string, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = now.getFullYear() - y;
  const md = (now.getMonth() + 1) * 100 + now.getDate();
  if (md < mo * 100 + d) age -= 1;
  return age;
}

export const isAdult = (ymd: string, now: Date): boolean => (ageOn(ymd, now) ?? 0) >= ADULT_AGE;
/** 16 or over: old enough for SubLink. */
export const oldEnough = (ymd: string, now: Date): boolean => (ageOn(ymd, now) ?? 0) >= MIN_AGE;
/** 16 or 17: plays with a parent or guardian's approval. */
export const isMinor = (ymd: string, now: Date): boolean => {
  const a = ageOn(ymd, now);
  return a !== null && a >= MIN_AGE && a < ADULT_AGE;
};

/** The latest birth date that's 18 today. */
export function adultMaxDate(now: Date): Date {
  return new Date(now.getFullYear() - ADULT_AGE, now.getMonth(), now.getDate());
}

/** The latest birth date that can sign up today (16): the date picker's maximum. */
export function signupMaxDate(now: Date): Date {
  return new Date(now.getFullYear() - MIN_AGE, now.getMonth(), now.getDate());
}

/** A plain email check (the server checks again). */
export const looksLikeEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** Whether `gender` may take a spot that needs `needed` (nonbinary fits either). */
export function genderFits(gender: Gender | null, needed: GenderNeeded): boolean {
  if (needed === 'any') return true;
  if (gender === 'nonbinary') return true;
  return (needed === 'female' && gender === 'woman') || (needed === 'male' && gender === 'man');
}

export type DetailNeed = 'birthDate' | 'gender' | 'guardian';

/**
 * What the join screen must ask for before taking this spot: a birth date, a gender for a Women's
 * or Men's spot, and for a 16- or 17-year-old with no guardian yet, the guardian's email.
 */
export function missingForSpot(d: AccountDetails | null, needed: GenderNeeded): DetailNeed[] {
  const out: DetailNeed[] = [];
  if (!d?.birthDate) out.push('birthDate');
  if (needed !== 'any' && (!d?.gender || d.gender === 'undisclosed')) out.push('gender');
  if (d?.minor && (!d.guardian || d.guardian.status === 'none' || d.guardian.status === 'declined')) out.push('guardian');
  return out;
}

/** A minor whose guardian hasn't approved yet can't take spots (the server says so too). */
export function guardianBlocks(d: AccountDetails | null): boolean {
  return !!d?.minor && d.guardian?.status !== 'approved';
}

/** "Mar 4, 1996" for a YYYY-MM-DD. */
export function birthDateLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** YYYY-MM-DD of a local date. */
export function ymdOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
