import type { GenderNeeded } from '../types/sublink';

/**
 * Your SubLink details (GET/PUT /api/v1/sublink/me/details, overwatchcore-ingest details.go):
 * birth date (required before joining or taking a spot; 18+ only; set once), gender (asked for
 * Women's and Men's spots), phone (optional).
 */

export type Gender = 'woman' | 'man' | 'nonbinary' | 'undisclosed';

export interface AccountDetails {
  birthDate: string | null; // YYYY-MM-DD
  adult: boolean;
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

export const isAdult = (ymd: string, now: Date): boolean => (ageOn(ymd, now) ?? 0) >= 18;

/** The latest birth date that's 18 today (the date picker's maximum). */
export function adultMaxDate(now: Date): Date {
  return new Date(now.getFullYear() - 18, now.getMonth(), now.getDate());
}

/** Whether `gender` may take a spot that needs `needed` (nonbinary fits either). */
export function genderFits(gender: Gender | null, needed: GenderNeeded): boolean {
  if (needed === 'any') return true;
  if (gender === 'nonbinary') return true;
  return (needed === 'female' && gender === 'woman') || (needed === 'male' && gender === 'man');
}

/** What the join screen must ask for before taking this spot. */
export function missingForSpot(d: AccountDetails | null, needed: GenderNeeded): Array<'birthDate' | 'gender'> {
  const out: Array<'birthDate' | 'gender'> = [];
  if (!d?.birthDate) out.push('birthDate');
  if (needed !== 'any' && (!d?.gender || d.gender === 'undisclosed')) out.push('gender');
  return out;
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
