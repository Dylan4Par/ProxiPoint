import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DEFAULT_PLAYER_PREFS, type AlertWindow, type PlayerPrefs, type PlayerSport } from '../lib/playerPrefs';
import type { OpeningType } from '../types/sublink';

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
 * Kept on the phone for now; sent to the server (PUT /api/v1/sublink/me/prefs) once that exists.
 */
export const usePlayerPrefsStore = create<State>((set, get) => {
  const save = (prefs: PlayerPrefs) => {
    set({ prefs });
    void AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => undefined);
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
