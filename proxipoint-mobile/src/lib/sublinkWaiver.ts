import { APP_NAME, SUPPORT_EMAIL } from './brand';
import type { SportOpening, Waiver } from '../types/sublink';

/**
 * SubLink's standard participation waiver, shown when an opening has no waiver of its own.
 *
 * DRAFT: plain-language placeholder written for the app, NOT reviewed by a lawyer. Have counsel
 * licensed in Colorado review and replace it before launch. Whenever the wording changes, change
 * `version` too: each claim records the version the player accepted.
 */
export const SUBLINK_WAIVER: Waiver = {
  version: 'sublink-standard-2027-01-draft',
  title: `${APP_NAME} participation waiver`,
  text: [
    `By joining this game or league through ${APP_NAME}, you agree to the following.`,
    '1. Sports carry risk. Playing can lead to injuries, including serious ones, and to lost or damaged property. You take part by your own choice and accept those risks.',
    '2. You are 18 or older, in good enough health to play, and you will follow the rules of the league, the facility and the game.',
    `3. ${APP_NAME} connects players with games. It does not run the games, own the facilities or check the other players, and is not responsible for what happens at a game. To the fullest extent the law allows, you release ${APP_NAME} and Call Sign Solutions LLC from claims arising from your taking part.`,
    '4. The league or facility may ask you to sign its own waiver as well. If it does, you will sign it before you play.',
    '5. If you can no longer make it, you will drop the spot in the app as soon as you know.',
    `Questions: ${SUPPORT_EMAIL}.`,
  ].join('\n\n'),
  url: null,
};

/** The waiver a player accepts to join this opening: the league's own, else SubLink's. */
export function waiverFor(o: Pick<SportOpening, 'waiver'>): Waiver {
  return o.waiver?.version ? o.waiver : SUBLINK_WAIVER;
}
