import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DEFAULT_PLAYER_PREFS, type AlertWindow, type PlayerPrefs, type PlayerSport } from '../lib/playerPrefs';
import type { OpeningType } from '../types/sublink';
import { fetchPlayerPrefs, savePlayerPrefs } from '../services/sublinkApi';
import { useAuthStore } from './useAuthStore';

/** Where the settings are kept on the phone until the server stores them (migration 031). */
const KEY = 'sublink.playerPrefs.v1';

interface State {
  prefs: PlayerPrefs;
  loaded: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<PlayerPrefs>) => void;
  toggleDay: (day: number) => void;
  toggleKind: (kind: OpeningType) => void;
  addWindow: (w: Omit<AlertWindow, 'id'>) => void;
  removeWindow: (id: string) => void;
  /** Add the sport, or replace your level for it. */
  putSport: (s: PlayerSport) => void;
  removeSport: (sport: string) => void;
}

/**
 * Your SubLink profile settings: who sees your profile, your sub and game alerts, and your sports.
 * Kept on the phone and on the server (GET/PUT /api/v1/sublink/me/prefs, the same settings
 * sublink.team/me edits), which uses them to alert you about matching sub spots. Changes go up a
 * moment after the last tap; when signed in, opening the app takes the server's copy.
 */
let pushTimer: ReturnType<typeof setTimeout> | null = null;
const pushSoon = (prefs: PlayerPrefs) => {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const auth = useAuthStore.getState();
    if (auth.status !== 'signedIn') return;
    void auth
      .accessToken()
      .then((token) => (token ? savePlayerPrefs(token, prefs) : false))
      .catch(() => false);
  }, 800);
};

export const usePlayerPrefsStore = create<State>((set, get) => {
  const save = (prefs: PlayerPrefs) => {
    set({ prefs });
    void AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => undefined);
    pushSoon(prefs);
  };
  return {
    prefs: DEFAULT_PLAYER_PREFS,
    loaded: false,

    load: async () => {
      if (get().loaded) return;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const stored: unknown = raw ? JSON.parse(raw) : null;
        // Fill anything missing from the defaults, so older saves keep working.
        if (stored && typeof stored === 'object') set({ prefs: { ...DEFAULT_PLAYER_PREFS, ...(stored as Partial<PlayerPrefs>) } });
      } catch {
        // Unreadable: start from the defaults.
      }
      set({ loaded: true });
      // The server's copy wins when it has your sports (it's what alerts use, and the website edits
      // it); if it has none yet but the phone does, send the phone's up.
      const auth = useAuthStore.getState();
      if (auth.status !== 'signedIn') return;
      const token = await auth.accessToken().catch(() => null);
      const server = token ? await fetchPlayerPrefs(token) : null;
      if (!server) return;
      if (server.sports.length || !get().prefs.sports.length) {
        const prefs: PlayerPrefs = {
          ...DEFAULT_PLAYER_PREFS,
          ...server,
          windows: server.windows.map((w, i) => ({ ...w, id: w.id ?? `s${i}` })),
        };
        set({ prefs });
        void AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => undefined);
      } else {
        pushSoon(get().prefs);
      }
    },

    update: (patch) => save({ ...get().prefs, ...patch }),

    toggleDay: (day) => {
      const days = get().prefs.alertDays;
      save({ ...get().prefs, alertDays: days.includes(day) ? days.filter((d) => d !== day) : [...days, day] });
    },

    toggleKind: (kind) => {
      const kinds = get().prefs.alertKinds;
      save({ ...get().prefs, alertKinds: kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind] });
    },

    addWindow: (w) => {
      const windows = get().prefs.windows;
      if (windows.some((x) => x.days === w.days && x.start === w.start && x.end === w.end)) return;
      save({ ...get().prefs, windows: [...windows, { ...w, id: `w${Date.now().toString(36)}` }] });
    },

    removeWindow: (id) => save({ ...get().prefs, windows: get().prefs.windows.filter((w) => w.id !== id) }),

    putSport: (s) => {
      const sports = get().prefs.sports;
      const i = sports.findIndex((x) => x.sport === s.sport);
      save({ ...get().prefs, sports: i >= 0 ? sports.map((x, j) => (j === i ? s : x)) : [...sports, s] });
    },

    removeSport: (sport) => save({ ...get().prefs, sports: get().prefs.sports.filter((s) => s.sport !== sport) }),
  };
});

// Another account on this phone (sign out, then sign in or sign up as someone else): start from
// the defaults and let the next load take that account's settings from the server, so one
// account's sports never carry over to the next.
useAuthStore.subscribe((now, before) => {
  const was = before.session?.account.userId ?? null;
  const is = now.session?.account.userId ?? null;
  if (was === is) return;
  if (was === null && is !== null && !usePlayerPrefsStore.getState().loaded) return; // first sign-in on open
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  usePlayerPrefsStore.setState({ prefs: DEFAULT_PLAYER_PREFS, loaded: false });
  void AsyncStorage.removeItem(KEY).catch(() => undefined);
});
