import { addSamples, type Channel, type ChannelPost } from './channels';
import { sampleReactions } from './postReactions';

/**
 * SubLink's sample communities and posts (until the server has communities): a pool league with a
 * tournament going on, trivia night, a run club and a rec soccer group. Added once, when SubLink
 * starts. Sub calls (posts with `openingId`) come from real openings once the server posts them.
 */
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

const CHANNELS: Channel[] = [
  {
    id: 'fr-pool',
    name: 'Front Range Pool',
    handle: 'c/fr-pool',
    description: 'Pool leagues, tournaments and open tables from Boulder to Denver.',
    tags: ['#Billiards', '#PoolLeague'],
    memberCount: 412,
    joined: true,
  },
  {
    id: 'trivia-boulder',
    name: 'Trivia Night Boulder',
    handle: 'c/trivia-boulder',
    description: 'Team trivia around Boulder County. Find a team or an open seat.',
    tags: ['#Trivia', '#TriviaNight'],
    memberCount: 268,
    joined: true,
  },
  {
    id: 'erie-runners',
    name: 'Erie Run Club',
    handle: 'c/erie-runners',
    description: 'Group runs every Saturday and Wednesday. All paces.',
    tags: ['#Running'],
    memberCount: 189,
    joined: true,
  },
  {
    id: 'wsc-soccer',
    name: 'Westminster Rec Soccer',
    handle: 'c/wsc-soccer',
    description: 'Adult rec and indoor soccer at Westminster Sports Center. Subs posted here first.',
    tags: ['#Soccer'],
    memberCount: 356,
    joined: true,
  },
];

const POSTS: ChannelPost[] = [
  {
    id: 'sl-p2',
    channelId: 'fr-pool',
    author: '@dsmpoolleague',
    body: "9-Ball tournament underway at Walker's Place! 28 players, winners' side down to the last 16. Spectators welcome.",
    createdAt: minutesAgo(23),
    upvotes: 34,
    voted: false,
    reactions: sampleReactions('sl-p2', 34),
    kind: 'heads_up',
    place: { latitude: 39.8698, longitude: -105.0546, label: "Walker's Place" },
    pinnedUntil: hoursFromNow(3),
    confirmations: 26,
  },
  {
    id: 'sl-p3',
    channelId: 'trivia-boulder',
    author: '@bouldertrivia',
    body: "Round 4 picture round tonight at Johnny's Tavern! Still room for two more teams. Grab a table near the big screen.",
    createdAt: minutesAgo(27),
    upvotes: 19,
    voted: false,
    reactions: sampleReactions('sl-p3', 19),
    kind: 'heads_up',
    place: { latitude: 40.0176, longitude: -105.2797, label: "Johnny's Tavern" },
    pinnedUntil: hoursFromNow(2),
    confirmations: 18,
  },
  {
    id: 'sl-p5',
    channelId: 'erie-runners',
    author: '@erierunclub',
    body: 'Saturday 5K loop around Thomas Reservoir, 8 AM from the rec center lot. Coffee after at the usual spot.',
    createdAt: minutesAgo(95),
    upvotes: 22,
    voted: false,
    reactions: sampleReactions('sl-p5', 22),
    kind: 'chat',
  },
];

let added = false;
export function addSubLinkCommunitySamples() {
  if (added) return;
  added = true;
  addSamples({ channels: CHANNELS, posts: POSTS });
}
