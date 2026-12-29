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
        'Find Players is for filling your own team’s games and roster. Don’t use it to contact players for anything else, and keep invites to games you actually need players for. Flags must be honest and about what happened at a game; we can remove a flag, or take Find Players away from a captain, when they aren’t.',
        `Paid features are always labeled and follow the price and terms shown when you buy them. Boosts buy visibility only, never a filled spot.`,
      ],
    },
    {
      title: 'Pro plans and payment',
      points: [
        `${APP_NAME} has a free plan and a paid Pro plan, each with the limits shown on sublink.team/plan. We may change the limits; if a change takes away something Pro includes, we’ll tell Pro members at least 30 days ahead.`,
        'Pro is bought on sublink.team and paid through Stripe. You must be 18 or older. The price is shown before you pay, plus any tax.',
        'Pro renews every month and is charged automatically until you cancel. Cancel any time in Manage billing on sublink.team/plan; Pro stays on until the end of the month you’ve paid for. We don’t refund part-months, except where the law requires it.',
        'If a payment fails, Pro may end after Stripe retries it. We’ll tell you at least 30 days before a price change, and you can cancel before it applies.',
        'Pro’s urgent boosts (4 a month) don’t carry over to the next month.',
      ],
    },
    {
      title: 'Text messages',
      points: [
        `If you turn on texts, ${APP_NAME} may text you game reminders and waitlist offers from your teams’ captains who have Pro, urgent sub spots near you that a Pro captain boosts, and, if you have Pro, sub spots that match your alert settings. Up to about 15 a week. Message and data rates may apply.`,
        'A Pro captain’s texts count against the captain’s 150 texts a month; your own sub alerts count against yours. We don’t text between 9 PM and 8 AM Mountain time.',
        'Reply STOP to any text to stop them, or turn them off on your sublink.team account page. Reply HELP for help, or email support@sublink.team.',
        'Saying yes to texts isn’t a condition of using SubLink or buying anything. Carriers aren’t liable for delayed or undelivered messages.',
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
  intro: `How ${LEGAL_ENTITY} collects, uses and shares information when you use ${APP_NAME} (the app and sublink.team), and the choices you have.`,
  sections: [
    {
      title: 'What you give us',
      points: [
        'Account details: email address and password (we store only a scrambled hash of the password, never the password itself).',
        'Date of birth, to check you’re 16 or older. Other players never see it.',
        'Gender, if you give it (asked when you take a Women’s or Men’s spot), and phone number, if you add one. Neither is shown to other players.',
        'Profile and preferences: name, home city, the sports you play, your level and positions, whether you’re looking for a team, and your alert settings.',
        `What you post or do: teams, sub requests, events, spots you take or drop, game RSVPs (In, Out, Maybe), waitlists you join, game check-ins, posts, comments, photos and ${GROUP.one} memberships.`,
        'No-shows: a captain can mark that you said you’d play (or took a sub spot) and didn’t come. We email you when they do, and they can undo it for a week.',
        'Flags: a captain of a team you played for or with can flag you (a no-show, a level or profile that doesn’t match, or something else, with a short note). Only captains see flags. You can ask us what’s been flagged about you and ask us to correct or remove it.',
        'Waivers you accept: which waiver and the exact text you saw, when, and from which device, browser and IP address.',
        'If you turn on texts: your mobile number, the fact you confirmed it with a code, your yes (or STOP) with the words you agreed to, when and from where, and the texts we sent you.',
        'If you buy Pro: your plan, its status and renewal date. Stripe keeps your payment details.',
        'Messages you send to support.',
      ],
    },
    {
      title: 'Location',
      points: [
        'Your home city, if you set one, decides where Discover opens.',
        'With location on, the app uses your phone’s location while you’re using it to show games near you and distances. SubLink doesn’t track your location in the background.',
        'When you search for games, we record the sport and a rough area of about 2 km around the point searched, never your exact location (see “Activity” below).',
        'Teams, games and events show the place they’re played (a facility, court or field), not where any player is.',
      ],
    },
    {
      title: 'Activity',
      points: [
        `To see where players and teams need each other, we record searches, games opened, spots taken or dropped, posts, team joins and check-ins, with the sport, a rough area (about 2 km, the venue’s area except for searches), the time, and app or website.`,
        `Your account is attached unless you turn off “Help improve ${APP_NAME}” in Profile or on your sublink.team account page. Turning it off stops this and removes your account from what’s already recorded.`,
        'We delete these records after 180 days and keep only daily totals with no one’s account in them.',
      ],
    },
    {
      title: 'Collected automatically',
      points: [
        'Device and app details: device type, operating system, app version, language and crash reports.',
        'If you allow notifications, your phone’s push token, so we can send the alerts you’ve chosen (like a spot opening up). Signing out on that phone stops them.',
        'Network details such as IP address, used for security, to stop abuse, and in waiver records.',
      ],
    },
    {
      title: 'How we use it',
      points: [
        `To run ${APP_NAME}: show games, sub spots and teams near you, let captains fill spots, send the emails and alerts you’ve chosen, and check people in at games.`,
        'To keep waiver records, so a waiver you accepted can be shown if there’s ever a claim or dispute.',
        'To keep people safe: check ages, run the parent or guardian approval for players 16 and 17, review reports and enforce the guidelines.',
        `To understand and improve ${APP_NAME}, using totals and de-identified data where we can.`,
        'To communicate with you about your account, security and changes to these policies.',
      ],
    },
    {
      title: 'Who we share it with',
      points: [
        'Captains: when you take a spot or join a team, the captain sees your name. They see your email only if you choose to share it with your team (never for players under 18; captains see the parent or guardian’s email instead).',
        'Your record with a team: its captains see facts about you on that team (games played, games you answered, how many times you subbed for them, and no-shows a captain marked). You see your own. It’s facts only: SubLink doesn’t give anyone a score or rating. Captains of other teams see only your totals on Find Players (below).',
        'Find Players: if your profile is public, captains looking for players for a team in a sport you play can see your first name and last initial, @handle, photo, level, positions, the days and times you’re free, roughly how far you are from where they play (worked out from your city, never an address), games played, no-shows and any flags. You show up as a sub when you have sub alerts on, and as a free agent when you turn on “Looking for a team”, and only within your travel distance. Players under 18 are never shown. Make your profile private, or turn sub alerts off, to stop showing up. A captain can invite you to a game; you choose whether to take it.',
        'Asking to join a team: when you ask to join a team that’s looking for players, its captains see your first name and last initial, @handle, photo, level, positions, games played, no-shows, how many captains flagged you, and your note. If they approve, you join the roster (or finish its waiver first). Players under 18 can’t ask to join teams marked 18+.',
        `Other players see what you make public: your name on posts and in public ${GROUP.many}, and teams and games you post.`,
        'Leagues, facilities and partners may get reports built from totals (for example, how many people looked for volleyball in Erie on Tuesdays). These never name or identify you.',
        `Service providers who run ${APP_NAME} for us, such as cloud hosting, email, push notification, text message (Twilio) and map providers, under contracts that limit how they use it.`,
        'Stripe, which handles Pro payments. Your card details go to Stripe, not to us; we keep whether you have Pro, its renewal date and Stripe’s customer number for you.',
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
        'Waiver records are kept after an account is deleted, for as long as a claim could be brought, because they’re the record of what you agreed to.',
        'Records of your yes or STOP to text messages (with the words shown and when) are kept for 5 years, because carriers and the law require proof of consent.',
        'Activity records are deleted after 180 days (see “Activity”).',
      ],
    },
    {
      title: 'Your choices and rights',
      points: [
        'Change your name, details, sports, alerts and “Help improve SubLink” in Profile or on your sublink.team account page at any time.',
        'Turn location off in your phone’s settings. Discover then uses your home city.',
        `Colorado residents (and others, depending on where you live) can ask to see, correct, delete or get a copy of their information, and opt out of sale, targeted advertising and profiling. Email ${PRIVACY_EMAIL}; we’ll answer as the law requires.`,
      ],
    },
    {
      title: 'Players 16 and 17',
      points: [
        `${APP_NAME} is for people ${MINIMUM_AGE} and older. If we learn we have information from someone younger, we delete it.`,
        `For players ${MINIMUM_AGE} and 17: we keep their parent or guardian’s email, name and approval (with the waivers they co-signed), never show the player’s own contact details to other players, copy the guardian on emails we send the player, don’t record their activity unless they turn that on, and never sell their data.`,
        `A parent or guardian can ask to see or delete the player’s information, or withdraw approval, at ${SUPPORT_EMAIL}.`,
      ],
    },
    {
      title: 'Security and changes',
      points: [
        'We use encryption in transit, hashed passwords and access controls, but no system is perfectly secure.',
        `We’ll tell you in ${APP_NAME} before significant changes to this policy take effect.`,
        `Questions: ${PRIVACY_EMAIL}`,
      ],
    },
  ],
};

const GUIDELINES: LegalDoc = {
  id: 'guidelines',
  title: 'Community Guidelines',
  intro: `${APP_NAME} connects players and teams nearby. These guidelines keep it useful, local and safe. They apply to everything you post, on the court or field and off it, and to how you treat people you meet through ${APP_NAME}.`,
  sections: [
    {
      title: 'Be real',
      points: [
        'Post real games, real spots and real teams. Keep times, places, levels and fees accurate, and update or cancel a post if things change.',
        'Use your own name and identity. Don’t impersonate people, teams, leagues or organizations.',
        'Give your real date of birth.',
      ],
    },
    {
      title: 'Show up, or say so',
      points: [
        'If you take a spot, show up. If you can’t make it, drop the spot in SubLink or tell the captain as soon as you know, so they can find someone else.',
        'Captains: give subs the meet details they need, and let them know if a game is cancelled.',
      ],
    },
    {
      title: 'Respect people',
      points: [
        'No harassment, bullying, threats or intimidation, in posts, in messages or at games.',
        'No hate speech or attacks based on race, ethnicity, national origin, religion, gender, gender identity, sexual orientation, disability, age or serious illness.',
        'Play fair and keep it sporting. Follow the rules of the game, the league and the facility, and respect refs, staff and other teams.',
      ],
    },
    {
      title: 'Players under 18',
      points: [
        `Players 16 and 17 play on ${APP_NAME} with a parent or guardian’s approval. Contact them about games only through their captain or their parent or guardian, never one-to-one.`,
        'Don’t ask a player under 18 for their phone number, social media or to meet away from a game.',
        `Captains: if your league or facility doesn’t allow players under 18, mark your team or spot Adults only (18+).`,
      ],
    },
    {
      title: 'Protect privacy',
      points: [
        'Never share someone else’s home address, location, phone number or private details without their permission.',
        `Don’t use ${APP_NAME} to follow, track or show up on someone who doesn’t want that.`,
        'Ask before posting photos of people, and never post photos of a player under 18 without their parent or guardian’s okay.',
      ],
    },
    {
      title: 'Keep games safe',
      points: [
        'Describe your game honestly, including costs, level, age limits and anything about alcohol.',
        'Play within your ability and fitness, and stop if you’re hurt.',
        'Don’t organize anything illegal or dangerous. If someone is hurt or in danger, contact local emergency services first.',
      ],
    },
    {
      title: 'Not allowed anywhere',
      points: [
        'Content that sexualizes or endangers minors. We remove it, ban the account and report it to authorities.',
        'Nudity, sexual content, graphic violence or content promoting self-harm.',
        'Selling illegal goods, drugs or weapons.',
        'Scams, spam, fake games or misleading links.',
      ],
    },
    {
      title: 'Leagues, facilities and businesses',
      points: [
        'Leagues, facilities and businesses are welcome. Post real leagues, games and offers.',
        'Don’t pose as a regular player to promote your league or business.',
        'Don’t use extra accounts or bots to post, take spots or inflate anything.',
      ],
    },
    {
      title: 'Reporting and what happens',
      points: [
        `To report a player, post, game or anything that breaks these guidelines, email ${SUPPORT_EMAIL} with what happened and where. We review every report.`,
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
