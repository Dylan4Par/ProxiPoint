import { addSamples, type Channel, type ChannelPost } from './channels';
import { sampleReactions } from './postReactions';

/**
 * SubLink's sample communities and posts (until the server has communities): a pool league with a
 * tournament going on, trivia night, a run club and a rec soccer group, plus a pickup call in the
 * existing Dink Crew. Posts with `openingId` point at the sample openings (sampleOpenings.ts), so
 * "Claim Sub Spot" opens the real join screen. Added once, when SubLink starts.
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
    id: 'sl-p1',
    channelId: 'wsc-soccer',
    author: '@keeperkev',
    body: "Our keeper's out tonight. Need one sub for the 10:15 game, gloves in the team bag. Claim it below and you're on the roster.",
    createdAt: minutesAgo(12),
    upvotes: 9,
    voted: false,
    reactions: sampleReactions('sl-p1', 9),
    openingId: 'sample-2',
  },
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
    id: 'sl-p4',
    channelId: 'dink-crew',
    author: '@dinkcrew',
    body: 'Thursday night dink run is on. Six spots left, all levels, paddles to borrow. Join below so we know how many courts to hold.',
    createdAt: minutesAgo(48),
    upvotes: 14,
    voted: false,
    reactions: sampleReactions('sl-p4', 14),
    openingId: 'sample-5',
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
  {
    id: 'sl-p6',
    channelId: 'wsc-soccer',
    author: '@netgains',
    body: 'Winter indoor league starts in two weeks and we have roster spots open for intermediate players. $65 for the season.',
    createdAt: minutesAgo(180),
    upvotes: 11,
    voted: false,
    reactions: sampleReactions('sl-p6', 11),
    openingId: 'sample-7',
  },
];

let added = false;
export function addSubLinkCommunitySamples() {
  if (added) return;
  added = true;
  addSamples({ channels: CHANNELS, posts: POSTS });
}
