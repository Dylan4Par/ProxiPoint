import AsyncStorage from '@react-native-async-storage/async-storage';
import { registeredPushToken } from '../services/notifications';
import { dropPushToken } from '../services/sublinkApi';
import { create } from 'zustand';
import type { MyProfile } from '../lib/myProfile';
import { sessionState, signedOutMessage, touchSession, type SessionClock } from '../lib/sessionPolicy';
import { createTokenKeeper, isStandInSession, type TokenKeeper } from '../lib/tokenKeeper';
import {
  AuthError,
  completeOnboarding,
  refreshSession,
  usingLocalAuth,
  deleteAccount as serverDeleteAccount,
  disableAccount as serverDisableAccount,
  signOut as serverSignOut,
  type AuthAccount,
  type AuthSession,
  type OnboardingProfile,
} from '../services/authApi';

/**
 * Who's signed in, and whether they've finished onboarding. Saved on the phone so the app opens
 * straight to Discover next time. How long that lasts is in lib/sessionPolicy.ts: signed in as
 * long as the app is opened at least every 60 days, for up to a year per phone.
 *
 * Access tokens last 15 minutes. Anything that calls the server with the person's token gets it
 * from `accessToken()` (or wraps the call in `authed()`), which refreshes it first when it's about
 * to run out; see lib/tokenKeeper.ts for why only one refresh may run at a time.
 *
 * Note: the session sits in AsyncStorage for now. Move the tokens to expo-secure-store (Keychain /
 * Keystore) with the next dev-client build, since it's a native module.
 */

export type AuthStatus = 'loading' | 'signedOut' | 'onboarding' | 'signedIn';

const SESSION_KEY = 'pp.auth.session.v1';
const CLOCK_KEY = 'pp.auth.clock.v1';
const SEED_KEY = 'pp.auth.profileSeed.v1';

/** What onboarding chose, for the Profile and Settings screens to start from. */
export interface ProfileSeed {
  profile: Partial<MyProfile>;
  notifications: boolean;
}

/** When this phone signed in, was last opened, and last had the password typed in. */
export interface StoredClock extends SessionClock {
  lastPasswordAt: number | null;
}

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  seed: ProfileSeed | null;
  clock: StoredClock | null;
  /** Why the app signed someone out on its own (60 days away, a year on this phone), for Welcome. */
  notice: string | null;
  /** Signed out but looking around ("Explore open games & rosters first"): Discover and the map. */
  browsing: boolean;
  /** Set while a browsing guest is asked to sign in (why, e.g. "to take this spot"). */
  signInAsk: string | null;
  /** Which page the sign-in screens open on when a guest leaves browsing. */
  authStart: 'welcome' | 'signUp' | 'signIn';
  browse: () => void;
  /** A browsing guest tried something that needs an account: ask them. True if they're a guest. */
  askToSignIn: (why: string) => boolean;
  closeSignInAsk: () => void;
  /** Leave browsing for sign up or sign in. */
  stopBrowsing: (page: 'welcome' | 'signUp' | 'signIn') => void;
  /** Read the saved session (once, at launch). */
  hydrate: () => Promise<void>;
  /** After sign-up or sign-in. */
  setSession: (session: AuthSession) => Promise<void>;
  /**
   * Save onboarding to the account, then open the app. Throws AuthError (e.g. handle_taken).
   * The photo stays on the phone for now (upload + PATCH /me once the backend takes photos).
   */
  finishOnboarding: (profile: OnboardingProfile, avatarUri?: string | null) => Promise<void>;
  signOut: () => Promise<void>;
  /** Hide the account until the next sign-in, then sign out. Throws AuthError. */
  disableAccount: () => Promise<void>;
  /** Delete the account for good (needs the password), then sign out. Throws AuthError. */
  deleteAccount: (password: string) => Promise<void>;
  /**
   * A fresh access token for a server call (null when signed out). `force` refreshes even if the
   * current one hasn't run out (after the server said it was no good). Throws AuthError
   * 'network' only when it must refresh and can't reach the server.
   */
  accessToken: (options?: { force?: boolean }) => Promise<string | null>;
  /**
   * Run a server call with a fresh access token. If the server answers 401 anyway (a token
   * ended on the server), refresh once and try again; if that fails too, the AuthError is
   * thrown. `retry: false` for calls where a second try would count against a limit (delete).
   */
  authed: <T>(fn: (accessToken: string) => Promise<T>, options?: { retry?: boolean }) => Promise<T>;
  /** The account changed on the server (email confirmed or fixed): keep the session, swap the account. */
  updateAccount: (account: AuthAccount) => Promise<void>;
  /** "Later" on the email code page after sign-up (this launch only): onboarding goes on. */
  emailCodeLater: boolean;
  setEmailCodeLater: (later: boolean) => void;
  /** A SubLink action answered "email_unconfirmed": the code sheet opens (DiscoverScreen). */
  emailCodeAsk: boolean;
  setEmailCodeAsk: (ask: boolean) => void;
}

const statusFor = (session: AuthSession | null): AuthStatus =>
  !session ? 'signedOut' : session.account.onboarded ? 'signedIn' : 'onboarding';

async function clearSaved(): Promise<void> {
  await Promise.all([SESSION_KEY, SEED_KEY, CLOCK_KEY].map((key) => AsyncStorage.removeItem(key))).catch(() => undefined);
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  seed: null,
  clock: null,
  notice: null,
  browsing: false,
  signInAsk: null,
  authStart: 'welcome',

  browse: () => set({ browsing: true, signInAsk: null }),
  askToSignIn: (why) => {
    if (get().status === 'signedIn') return false;
    set({ signInAsk: why });
    return true;
  },
  closeSignInAsk: () => set({ signInAsk: null }),
  stopBrowsing: (page) => set({ browsing: false, signInAsk: null, authStart: page }),

  hydrate: async () => {
    const [session, seed, savedClock] = await Promise.all([
      readJson<AuthSession>(SESSION_KEY),
      readJson<ProfileSeed>(SEED_KEY),
      readJson<StoredClock>(CLOCK_KEY),
    ]);
    if (!session) {
      set({ session: null, seed, clock: null, status: 'signedOut' });
      return;
    }
    // Signed in with the on-phone stand-in, but this build talks to the real server: those
    // accounts never existed there.
    if (!usingLocalAuth && isStandInSession(session)) {
      await clearSaved();
      set({
        session: null,
        seed: null,
        clock: null,
        status: 'signedOut',
        // Only reaches people who used an earlier test build (a stand-in session on the phone);
        // fresh installs have no saved session and never see it.
        notice: 'We’ve upgraded our account system. Please create an account or sign in to get started.',
      });
      return;
    }
    // Sessions saved before the clock existed start it now.
    const now = Date.now();
    const clock: StoredClock = savedClock ?? { startedAt: now, lastActiveAt: now, lastPasswordAt: null };
    const state = sessionState(clock, now);
    if (state !== 'active') {
      await clearSaved();
      set({ session: null, seed: null, clock: null, status: 'signedOut', notice: signedOutMessage(state) });
      return;
    }
    const touched = touchSession(clock, now);
    await AsyncStorage.setItem(CLOCK_KEY, JSON.stringify(touched)).catch(() => undefined);
    set({ session, seed, clock: touched, status: statusFor(session) });
  },

  emailCodeLater: false,
  setEmailCodeLater: (later) => set({ emailCodeLater: later }),
  emailCodeAsk: false,
  setEmailCodeAsk: (ask) => set({ emailCodeAsk: ask }),
  updateAccount: async (account) => {
    const session = get().session;
    if (!session || session.account.userId !== account.userId) return;
    const next = { ...session, account: { ...session.account, ...account } };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next)).catch(() => undefined);
    set({ session: next });
  },

  setSession: async (session) => {
    const now = Date.now();
    // Signing in or up means the password was just typed.
    const clock: StoredClock = { startedAt: now, lastActiveAt: now, lastPasswordAt: now };
    await Promise.all([
      AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session)),
      AsyncStorage.setItem(CLOCK_KEY, JSON.stringify(clock)),
    ]).catch(() => undefined);
    set({ session, clock, notice: null, browsing: false, signInAsk: null, status: statusFor(session) });
  },

  finishOnboarding: async (profile, avatarUri = null) => {
    if (!get().session) return;
    const account = await get().authed((accessToken) => {
      const current = get().session;
      if (!current) throw new AuthError('invalid_credentials');
      return completeOnboarding({ ...current, accessToken }, profile);
    });
    const session = get().session;
    if (!session) return;
    const next: AuthSession = { ...session, account };
    const seed: ProfileSeed = {
      profile: {
        displayName: profile.displayName.trim(),
        handle: `@${account.handle ?? profile.handle}`,
        homeCity: profile.homeCity,
        interestTags: profile.interestTags,
        trackLocation: profile.trackLocation,
        countMeInInterests: profile.countMeInInterests,
        ...(avatarUri ? { avatarUri } : {}),
      },
      notifications: profile.notifications,
    };
    await Promise.all([
      AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next)),
      AsyncStorage.setItem(SEED_KEY, JSON.stringify(seed)),
    ]).catch(() => undefined);
    set({ session: next, seed, status: statusFor(next) });
  },

  signOut: async () => {
    const session = get().session;
    // This phone stops getting the account's notifications (push.go).
    const pushToken = registeredPushToken();
    if (pushToken && session) await dropPushToken(pushToken, await get().accessToken().catch(() => null));
    await clearSaved();
    set({ session: null, seed: null, clock: null, notice: null, status: 'signedOut' });
    await serverSignOut(session);
  },

  disableAccount: async () => {
    const session = get().session;
    if (!session) return;
    await get().authed((accessToken) => serverDisableAccount({ ...session, accessToken }));
    await clearSaved();
    set({ session: null, seed: null, clock: null, notice: 'Your account is disabled. Sign in any time to turn it back on.', status: 'signedOut' });
  },

  deleteAccount: async (password) => {
    const session = get().session;
    if (!session) return;
    // No retry: a wrong password also answers 401, and each try counts against the limit.
    await get().authed((accessToken) => serverDeleteAccount({ ...session, accessToken }, password), { retry: false });
    await clearSaved();
    set({ session: null, seed: null, clock: null, notice: 'Your account was deleted.', status: 'signedOut' });
  },

  accessToken: (options) => tokenKeeper.accessToken(options),

  authed: async (fn, { retry = true } = {}) => {
    const token = await get().accessToken();
    if (!token) throw new AuthError('invalid_credentials');
    try {
      return await fn(token);
    } catch (error) {
      if (!retry || !(error instanceof AuthError) || error.code !== 'invalid_credentials') throw error;
      const fresh = await get().accessToken({ force: true });
      if (!fresh) throw error;
      return fn(fresh);
    }
  },
}));

/** Refreshes this phone's session; one refresh at a time (lib/tokenKeeper.ts). */
// Typed here so TypeScript doesn't go in a circle: the store uses tokenKeeper and tokenKeeper
// reads the store.
const tokenKeeper: TokenKeeper = createTokenKeeper<AuthSession>({
  current: () => useAuthStore.getState().session,
  refresh: refreshSession,
  save: async (session) => {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session)).catch(() => undefined);
    useAuthStore.setState({ session, status: statusFor(session) });
  },
  signOut: async () => {
    await clearSaved();
    useAuthStore.setState({
      session: null,
      seed: null,
      clock: null,
      status: 'signedOut',
      notice: 'You were signed out. Please sign in again.',
    });
  },
  isRefused: (error) => error instanceof AuthError && error.code === 'invalid_credentials',
});
