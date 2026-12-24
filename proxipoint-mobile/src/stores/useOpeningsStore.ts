import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { useWaiverStore } from './useWaiverStore';
import { claimOpening, ClaimError, openingWaitlist, fetchLeagueSignups, fetchOpenings, fetchRecPickups } from '../services/sublinkApi';
import { DEFAULT_OPENING_FILTERS, withClaim } from '../lib/sublinkOpenings';
import { useAuthStore } from './useAuthStore';
import type { ClaimErrorCode, LeagueSignup, OpeningFilterState, RecPickup, SportOpening } from '../types/sublink';

/**
 * SubLink openings and Discover's filters. Separate from useDiscoveryStore (ProxiPoint's Points),
 * which is left as it is.
 */
interface OpeningsState {
  openings: SportOpening[];
  /** Rec-department league signups (League tab) and open play (Pickup tab), from the weekly pull. */
  leagues: LeagueSignup[];
  recPickups: RecPickup[];
  loading: boolean;
  loadError: string | null;
  filters: OpeningFilterState;
  /** Openings with a claim on the way (button shows a spinner). */
  claiming: Record<string, true>;
  load: (near: { latitude: number; longitude: number }) => Promise<void>;
  setFilters: (patch: Partial<OpeningFilterState>) => void;
  resetFilters: () => void;
  /** Take a spot. Shows as taken at once; undone if the server says no. Resolves to null or why not. */
  claim: (id: string, acceptWaivers: string[]) => Promise<ClaimErrorCode | null>;
  /** Join or leave a full opening's waitlist, or pass a spot offered to me (waitlist.go). */
  waitlist: (id: string, action: 'join' | 'leave' | 'pass') => Promise<ClaimErrorCode | null>;
  /** Openings you saved (the card's Save button). Kept on this phone for now. */
  saved: Record<string, true>;
  loadSaved: () => Promise<void>;
  toggleSave: (id: string) => void;
  /** An event you just posted (Create Event): into the list now, without waiting for a reload. */
  addOpening: (opening: SportOpening) => void;
}

/** Where saved openings are kept on the phone. */
const SAVED_KEY = 'sublink.savedOpenings.v1';

async function tokenOrNull(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

export const useOpeningsStore = create<OpeningsState>((set, get) => ({
  openings: [],
  leagues: [],
  recPickups: [],
  loading: false,
  loadError: null,
  filters: DEFAULT_OPENING_FILTERS,
  claiming: {},
  saved: {},

  loadSaved: async () => {
    try {
      const raw = await AsyncStorage.getItem(SAVED_KEY);
      const ids: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(ids)) {
        // Merge, so a save tapped before this finished isn't lost.
        set((s) => ({ saved: { ...Object.fromEntries(ids.filter((x) => typeof x === 'string').map((id) => [id, true as const])), ...s.saved } }));
      }
    } catch {
      // Nothing saved yet, or unreadable: start empty.
    }
  },

  toggleSave: (id) => {
    const next = { ...get().saved };
    if (next[id]) delete next[id];
    else next[id] = true;
    set({ saved: next });
    void AsyncStorage.setItem(SAVED_KEY, JSON.stringify(Object.keys(next))).catch(() => undefined);
  },

  load: async (near) => {
    set({ loading: true, loadError: null });
    // The rec listings load alongside; if they fail, the openings still show (and vice versa).
    const rec = Promise.allSettled([fetchLeagueSignups(near), fetchRecPickups(near)]).then(([leagues, pickups]) => {
      set({
        ...(leagues.status === 'fulfilled' ? { leagues: leagues.value } : {}),
        ...(pickups.status === 'fulfilled' ? { recPickups: pickups.value } : {}),
      });
    });
    try {
      const openings = await fetchOpenings(near, await tokenOrNull());
      await rec;
      set({ openings, loading: false });
    } catch (error) {
      await rec;
      set({ loading: false, loadError: error instanceof Error ? error.message : 'Could not load openings' });
    }
  },

  addOpening: (opening) =>
    set((s) => ({
      openings: [...s.openings.filter((o) => o.id !== opening.id), opening].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)),
    })),

  setFilters: (patch) => set({ filters: { ...get().filters, ...patch } }),
  resetFilters: () => set({ filters: DEFAULT_OPENING_FILTERS }),

  waitlist: async (id, action) => {
    try {
      const updated = await openingWaitlist(id, action, await tokenOrNull());
      set((s) => ({ openings: s.openings.map((o) => (o.id === id ? updated : o)) }));
      return null;
    } catch (error) {
      return error instanceof ClaimError ? error.code : 'unknown';
    }
  },

  claim: async (id, acceptWaivers) => {
    const before = get().openings.find((o) => o.id === id);
    if (!before || get().claiming[id]) return null;
    // Optimistic: the card shows the spot taken right away.
    set((s) => ({
      claiming: { ...s.claiming, [id]: true },
      openings: s.openings.map((o) => (o.id === id ? withClaim(o) : o)),
    }));
    const done = (openings: (list: SportOpening[]) => SportOpening[]) =>
      set((s) => {
        const { [id]: _, ...claiming } = s.claiming;
        return { claiming, openings: openings(s.openings) };
      });
    try {
      const updated = await claimOpening(id, acceptWaivers, await tokenOrNull());
      done((list) => list.map((o) => (o.id === id ? updated : o)));
      useWaiverStore.getState().add(acceptWaivers);
      return null;
    } catch (error) {
      // Put it back as it was.
      done((list) => list.map((o) => (o.id === id ? before : o)));
      return error instanceof ClaimError ? error.code : 'unknown';
    }
  },
}));
