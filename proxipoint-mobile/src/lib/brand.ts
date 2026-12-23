/**
 * The app's name and addresses, in one place. This codebase is the base for Call Sign Solutions'
 * apps (ProxiPoint first, now SubLink); a later app changes these values, app.json and the icons
 * rather than hunting through screens.
 *
 * The Android/iOS ids, display name, URL scheme and icons live in app.json (and android/ for the
 * development build).
 */

/** Shown to people: screens, notifications, legal text, support emails. */
export const APP_NAME = 'SubLink';

/** The app's own website. */
export const APP_DOMAIN = 'sublink.team';

/** Where people write for help. */
export const SUPPORT_EMAIL = 'support@sublink.team';

/** Privacy requests. The same inbox as support until a separate one exists. */
export const PRIVACY_EMAIL = SUPPORT_EMAIL;

/**
 * The logo's colors (assets/brand). The app's accent colors in src/theme/palette.ts are built
 * from these.
 */
export const BRAND_COLORS = {
  navy: '#011530',
  lime: '#A4FB14',
  blue: '#0F4076',
  /** Signal Orange: games starting in under 2 hours. */
  urgent: '#F97316',
} as const;

/**
 * Which app this build is. SubLink swaps Discover for its own screen (sub spots and pickup runs)
 * and names the Channels tab Community; ProxiPoint's screens stay in the code underneath.
 */
export const FEATURES = {
  sublinkDiscover: true,
} as const;

/** What groups are called inside ChannelsScreen (ProxiPoint: "Channels"). */
export const COMMUNITY_TAB_LABEL = FEATURES.sublinkDiscover ? 'Community' : 'Channels';

/**
 * The third tab's name in the bottom bar. SubLink shows Teams there (Teams Phase 1); its
 * Communities are hidden for now, along with the + menu's Community Post and Create Community.
 */
export const THIRD_TAB_LABEL = FEATURES.sublinkDiscover ? 'Teams' : 'Channels';

/** SubLink's communities (posts, hubs) are hidden for now; flip to bring them back. */
export const COMMUNITIES_ON = !FEATURES.sublinkDiscover;

/** What the groups in that tab are called, in every form the app's text needs (ProxiPoint: channels). */
export const GROUP = FEATURES.sublinkDiscover
  ? { one: 'community', many: 'communities', One: 'Community', Many: 'Communities' }
  : { one: 'channel', many: 'channels', One: 'Channel', Many: 'Channels' };

/** Default base for share links (EXPO_PUBLIC_SHARE_BASE_URL overrides it). */
export const DEFAULT_SHARE_BASE_URL = `https://${APP_DOMAIN}/p/`;
