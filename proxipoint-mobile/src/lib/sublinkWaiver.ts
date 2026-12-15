import { APP_NAME, SUPPORT_EMAIL } from './brand';
import type { SportOpening, Waiver } from '../types/sublink';

/**
 * SubLink's waiver and release: protects SubLink and Call Sign Solutions LLC from claims for
 * injury and for anyone else's conduct or misconduct. Everyone accepts it once per account (in
 * the app or on sublink.team), and again only when its version changes.
 *
 * DRAFT: plain-language placeholder, NOT reviewed by a lawyer. Have counsel licensed in Colorado
 * review and replace it before launch. Whenever the wording changes, change `version` too, here
 * and in the server's waivers table (a new migration row made the default). The text matches the
 * backend's migration 034 word for word.
 */
export const SUBLINK_WAIVER: Waiver = {
  version: 'sublink-liability-2027-01-draft',
  title: `${APP_NAME} waiver and release`,
  text: [
    `By using ${APP_NAME} to join a team, game or league, you agree to the following.`,
    '1. Sports carry risk. Playing can lead to injuries, including serious ones, and to lost or damaged property. You take part by your own choice and accept those risks.',
    '2. You are 18 or older, in good enough health to play, and you will follow the rules of the league, the facility and the game.',
    `3. ${APP_NAME} connects players, captains and leagues. It does not run the games, own the facilities, or screen, supervise or control the other players, captains or organizers, and it is not responsible for their conduct.`,
    `4. To the fullest extent the law allows, you release ${APP_NAME} and Call Sign Solutions LLC, and their owners and staff, from claims arising from your taking part, including claims for injury, illness, lost or damaged property, and harm caused by anyone else's conduct or misconduct.`,
    "5. A team or league may ask you to accept its own waiver too. If it does, you'll accept it before you play.",
    `6. If you can no longer make a game, you'll let the captain know, or drop the spot in ${APP_NAME}, as soon as you know.`,
    `Questions: ${SUPPORT_EMAIL}.`,
  ].join('\n\n'),
  url: null,
};

/**
 * The waivers to accept before joining this opening: SubLink's, unless its current version is
 * already accepted on this account, then the opening's own (league) waiver, if it has one.
 */
export function waiversToAccept(o: Pick<SportOpening, 'waiver'>, accepted: readonly string[]): Waiver[] {
  const out: Waiver[] = [];
  if (!accepted.includes(SUBLINK_WAIVER.version)) out.push(SUBLINK_WAIVER);
  if (o.waiver?.version && o.waiver.version !== SUBLINK_WAIVER.version) out.push(o.waiver);
  return out;
}

/** a's versions, then b's that aren't in a already, without repeats or blanks. */
export function mergeVersions(a: readonly string[], b: readonly string[]): string[] {
  const out: string[] = [];
  for (const v of [...a, ...b]) if (typeof v === 'string' && v && !out.includes(v)) out.push(v);
  return out;
}
