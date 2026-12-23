import { SUPPORT_EMAIL, type PolicySection } from './photoPolicy';
import { APP_NAME, GROUP, PRIVACY_EMAIL } from './brand';

/**
 * Terms of Service, Privacy Policy and Community Guidelines: agreed to on account creation.
 *
 * DRAFTS FOR LEGAL REVIEW. These are written in plain language to match how the app works today,
 * but they are not legal advice. Before launch:
 *  - replace LEGAL_ENTITY, GOVERNING_LAW and the contact addresses with the real ones;
 *  - have a lawyer review all three (especially liability, arbitration and state privacy laws);
 *  - bump LEGAL_VERSION whenever a change needs people to agree again.
 */

/** Bump when a change needs everyone to agree again (the server stores the version accepted). */
export const LEGAL_VERSION = '2026-12-23';
export const LEGAL_UPDATED = 'December 23, 2026';

/** The registered company (a Colorado LLC, Erie, Colorado). */
export const LEGAL_ENTITY = 'Call Sign Solutions LLC';
/** Whose laws govern the Terms. */
export const GOVERNING_LAW = 'the State of Colorado';
/** Privacy contact (set in brand.ts). */
export { PRIVACY_EMAIL };

/** Youngest age that can make an account. 16 and 17 need a parent or guardian's approval. */
export const MINIMUM_AGE = 16;
/** From this age, no parent or guardian is needed. */
export const ADULT_AGE = 18;

export type LegalDocId = 'terms' | 'privacy' | 'guidelines';

export interface LegalDoc {
  id: LegalDocId;
  title: string;
  /** One line under the title. */
  intro: string;
  sections: PolicySection[];
}

const TERMS: LegalDoc = {
  id: 'terms',
  title: 'Terms of Service',
  intro: `These terms are an agreement between you and ${LEGAL_ENTITY} (“we”, “us”), which makes ${APP_NAME}. By creating an account or using ${APP_NAME}, you agree to them.`,
  sections: [
    {
      title: `Who can use ${APP_NAME}`,
      points: [
        `You must be at least ${MINIMUM_AGE} years old. If you’re ${MINIMUM_AGE} or 17, see “Players under ${ADULT_AGE}” below.`,
        'You must give your real date of birth. We use it to check your age; other players never see it.',
        'You need to give a real email address and keep your account details accurate.',
        'One person per account. Don’t share your login or use someone else’s account.',
        `You can’t use ${APP_NAME} if we’ve banned you, or if the law where you live doesn’t allow it.`,
      ],
    },
    {
      title: `Players under ${ADULT_AGE}`,
      points: [
        `If you’re ${MINIMUM_AGE} or 17, a parent or legal guardian must approve your account before you join a team or take a spot. We email them a link; they read ${APP_NAME}’s waiver and co-sign it for you.`,
        'Some teams, leagues and events have their own waiver. Your parent or guardian co-signs each of those too before you play there.',
        `Players under ${ADULT_AGE} can’t start a team, post a sub request or create an event, and can’t join spots or teams marked Adults only (18+). Some leagues and facilities don’t allow players under ${ADULT_AGE} at all; that’s their call.`,
        `Your email and phone are never shown to other players. Captains see your parent or guardian’s email instead, and they get a copy of the emails we send you.`,
        `Players under ${ADULT_AGE} can’t send or receive 1-on-1 direct messages with adult players.`,
        `By approving, the parent or guardian agrees to these terms for you and for themselves.`,
        `A parent or legal guardian can withdraw approval, or ask us to delete the account, at any time by emailing ${SUPPORT_EMAIL}.`,
        `When you turn ${ADULT_AGE}, these limits end, and you’ll be asked to accept ${APP_NAME}’s waiver and any team or league waivers again, in your own name, before you play.`,
      ],
    },
    {
      title: 'Your account',
      points: [
        'You’re responsible for what happens on your account. Keep your password private and tell us if you think someone else has used it.',
        'Your name and profile must not impersonate anyone or mislead people about who you are.',
        `You can stop using ${APP_NAME} and delete your account at any time.`,
      ],
    },
    {
      title: 'What you post',
      points: [
        'You own what you post: sub requests, team listings, events, posts, comments, photos and your profile.',
        `You give us a worldwide, non-exclusive, royalty-free license to host, store, show, copy and share it so ${APP_NAME} can work (for example, showing your sub request to players nearby). The license ends when you delete the content or your account, except where it has been shared by others or we must keep it by law.`,
        'Only post things you have the right to share, and follow the Community Guidelines and Photo rules.',
        'We may remove content or limit accounts that break these terms or the guidelines, or that put people at risk.',
      ],
    },
    {
      title: 'Openings, games and places',
      points: [
        'Sub requests, roster spots, pickup games and events (openings) are posted by captains, leagues and players, not by us. We don’t run, host, supervise or guarantee any game, league, facility or person.',
        'Recreational sports carry an inherent risk of injury, including serious injury, and of lost or damaged property. You choose whether to play, and you play at your own risk and within your own fitness and ability. You also accept SubLink’s waiver, and any team or league waiver, before you play.',
        'Captains, leagues and organizers are responsible for their games, including facility rules and bookings, safety, age limits and following local law.',
        'Game times, courts and fields, fees and spot availability come from people and rec departments and can be wrong or change. Check with the captain or facility before you go.',
      ],
    },
    {
      title: 'Captains, leagues and paid features',
      points: [
        'Captains and leagues are responsible for what they post, for the waivers they add, and for collecting any fee they list; fees are paid to them, not to us, unless we say otherwise.',
        `If we offer paid features (for example, boosting an urgent sub request so more players see it), they’re always labeled, follow the price and terms shown when you buy them, and buy visibility only. Unless the law says otherwise, a boost that has started running isn’t refundable.`,
      ],
    },
    {
      title: 'Things you must not do',
      points: [
        'Break the law, or help someone else break it.',
        'Harass, threaten, stalk or track anyone, or share someone’s location or private details without their permission.',
        'Post fake events, spam, scams or misleading information.',
        `Scrape, copy or collect data from ${APP_NAME} in bulk, or use bots and fake accounts.`,
        `Interfere with ${APP_NAME}, try to get into accounts or systems you’re not allowed in, or get around a ban or block.`,
      ],
    },
    {
      title: 'Ending your account',
      points: [
        'You can delete your account at any time.',
        'We may suspend or close accounts that break these terms or the Community Guidelines, or when the law requires it. Where we can, we’ll tell you why.',
      ],
    },
    {
      title: 'Disclaimers',
      points: [
        `${APP_NAME} is provided “as is”. We work to keep it running and accurate but can’t promise it will always be available, error-free or secure.`,
        `We aren’t responsible for what other users post or do, on ${APP_NAME} or in person.`,
      ],
    },
    {
      title: 'Limits on our liability',
      points: [
        `To the extent the law allows, ${LEGAL_ENTITY} isn’t liable for indirect, incidental or consequential damages, or for loss of data, profits or goodwill, from your use of ${APP_NAME} or events you find through it.`,
        'To the extent the law allows, our total liability for any claim is limited to the greater of what you paid us in the 12 months before the claim, or $100.',
        'Some places don’t allow these limits, so they may not all apply to you.',
      ],
    },
    {
      title: 'Changes and the law',
      points: [
        'We may update these terms. If a change matters, we’ll tell you in the app and may ask you to agree again before you continue.',
        `These terms are governed by the laws of ${GOVERNING_LAW}, without regard to conflict-of-law rules.`,
        `Questions: ${SUPPORT_EMAIL}`,
      ],
    },
  ],
};

const PRIVACY: LegalDoc = {
  id: 'privacy',
  title: 'Privacy Policy',
  intro: `How ${LEGAL_ENTITY} collects, uses and shares information when you use ${APP_NAME}, and the choices you have.`,
  sections: [
    {
      title: 'What you give us',
      points: [
        'Account details: email address and password (we store only a scrambled hash of the password, never the password itself).',
        'Profile: name, @handle, photo, banner, bio, #interests and home city.',
        `What you post: Points, posts, comments, reactions, recaps, photos, RSVPs and ${GROUP.one} memberships.`,
        'Reports, blocks and messages you send to support.',
      ],
    },
    {
      title: 'Location',
      points: [
        'Your home city, if you set one, decides where Discover opens.',
        'With “Follow my location” on, the app uses your phone’s location to show what’s around you. That location is used for the map and isn’t shown to other people.',
        'Points and posts you pin to a place show that place. With Location privacy on, others see only the area you chose.',
        'Proximity alerts and live tracking, only if you turn them on: your phone sends its location to our servers, including in the background, while they’re on. A notification shows while this is running, and you can turn it off at any time.',
        'Interest counts (“20+ people into #Hiking nearby”) include you only if you opt in. They use a rough ~1 km area around your home, never your exact location, and small numbers are never shown.',
        'Photos have hidden GPS data removed when they’re uploaded.',
      ],
    },
    {
      title: 'Collected automatically',
      points: [
        'Device and app details: device type, operating system, app version, language and crash reports.',
        `Usage: what you view, tap and search, so we can improve ${APP_NAME} and keep it safe.`,
        'Network details such as IP address, used for security and to stop abuse.',
      ],
    },
    {
      title: 'How we use it',
      points: [
        `To run ${APP_NAME}: show nearby Points, channels and posts, send the notifications you’ve chosen, and let people find you by @handle.`,
        'To keep people safe: review reports, catch spam and abuse, and enforce the guidelines.',
        'To understand and improve the app, using aggregated or de-identified data where we can.',
        'To communicate with you about your account, security and changes to these policies.',
      ],
    },
    {
      title: 'Who we share it with',
      points: [
        `Other users see what you make public: your profile, posts, Points, reactions and anything in public ${GROUP.many}. Private ${GROUP.many} are visible only to approved members.`,
        `Service providers who run ${APP_NAME} for us, such as cloud hosting, storage, analytics, email and map providers, under contracts that limit how they use it.`,
        'Law enforcement or others when the law requires it, or to protect someone from serious harm.',
        'A buyer or successor if the business is sold or merged, under this policy.',
        'We do not sell your personal information, and we don’t share it for cross-site advertising.',
      ],
    },
    {
      title: 'How long we keep it',
      points: [
        'We keep your information while your account is open.',
        'When you delete your account, we delete or de-identify your information within 30 days, except what we must keep for legal, safety or fraud reasons, and backups that expire on their own.',
        'Live location from proximity tracking is kept only as long as needed for alerts, then deleted or aggregated.',
      ],
    },
    {
      title: 'Your choices',
      points: [
        'Change your profile, privacy and notification settings in Settings at any time.',
        'Turn location off in Settings or in your phone’s settings. Discover then uses your home city.',
        `Ask for a copy of your information, or ask us to correct or delete it, at ${PRIVACY_EMAIL}. Depending on where you live, you may have more rights; we’ll honor them as the law requires.`,
      ],
    },
    {
      title: 'Security, age and changes',
      points: [
        'We use encryption in transit, hashed passwords and access controls, but no system is perfectly secure.',
        `${APP_NAME} is for people ${MINIMUM_AGE} and older. If we learn we have information from someone younger, we delete it.`,
        `For players ${MINIMUM_AGE} and 17: we keep their parent or guardian’s email, name and approval (with the waivers they co-signed), never show the player’s own contact details to other players, don’t use their activity to improve ${APP_NAME} unless they turn that on, and never sell their data.`,
        'We’ll tell you in the app before significant changes to this policy take effect.',
        `Questions: ${PRIVACY_EMAIL}`,
      ],
    },
  ],
};

const GUIDELINES: LegalDoc = {
  id: 'guidelines',
  title: 'Community Guidelines',
  intro: `${APP_NAME} connects players and teams nearby. These guidelines keep it useful, local and safe. They apply to everything you post and to how you treat people you meet through ${APP_NAME}.`,
  sections: [
    {
      title: 'Be real and local',
      points: [
        'Post real events, real places and things that are actually happening.',
        'Keep heads-ups and tips honest. If something has ended or changed, say so.',
        'Use your own identity. Don’t impersonate people, businesses or organizations.',
      ],
    },
    {
      title: 'Respect people',
      points: [
        'No harassment, bullying, threats or intimidation.',
        'No hate speech or attacks based on race, ethnicity, national origin, religion, gender, gender identity, sexual orientation, disability, age or serious illness.',
        `Disagree with ideas, not people. Keep it civil in replies and ${GROUP.many}.`,
      ],
    },
    {
      title: 'Protect privacy and location',
      points: [
        'Never share someone else’s home address, live location, phone number or private details without their permission.',
        `Don’t use ${APP_NAME} to follow, track or show up on someone who doesn’t want that.`,
        'Ask before posting photos of people, and ask a parent before posting kids.',
      ],
    },
    {
      title: 'Keep meetups safe',
      points: [
        'Host in public, accessible places, and describe your event honestly, including costs, age limits and alcohol.',
        'Kid Friendly means kid friendly: no alcohol focus, adult content or unsafe activities.',
        'Don’t organize anything illegal or dangerous. If someone is in danger, contact local emergency services first.',
      ],
    },
    {
      title: 'Not allowed anywhere',
      points: [
        'Content that sexualizes or endangers minors. We remove it, ban the account and report it to authorities.',
        'Nudity, sexual content, graphic violence or content promoting self-harm.',
        'Selling illegal goods, drugs or weapons.',
        'Scams, spam, fake events or misleading links.',
      ],
    },
    {
      title: 'Businesses',
      points: [
        'Businesses are welcome. Post real offers and events, and use Boosts to reach more people.',
        'Boosts are always labeled. Businesses pay to be seen, never to be ranked.',
        'Don’t pose as a regular user to promote your business, or post fake reviews or reactions.',
      ],
    },
    {
      title: 'Play fair',
      points: [
        'Don’t use extra accounts, bots or coordinated likes to inflate Signal Score or reactions.',
        `${GROUP.One} moderators: apply your ${GROUP.one}’s rules fairly and don’t use moderator tools to harass.`,
      ],
    },
    {
      title: 'Reporting and what happens',
      points: [
        'Use Report on any Point, post, comment, photo or profile. Reported content is hidden for you right away and reviewed.',
        'Block anyone to stop seeing them.',
        'Breaking the guidelines can lead to removed content, limits on posting, or a suspended or banned account. Serious harm or illegal activity can lead to an immediate ban and a report to law enforcement.',
        `Questions or appeals: ${SUPPORT_EMAIL}`,
      ],
    },
  ],
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  terms: TERMS,
  privacy: PRIVACY,
  guidelines: GUIDELINES,
};
