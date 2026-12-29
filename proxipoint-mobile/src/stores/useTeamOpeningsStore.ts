import { create } from 'zustand';
import { askToJoinTeam, fetchTeamOpenings, withdrawJoinAsk } from '../services/sublinkApi';
import type { TeamOpening } from '../lib/teamOpenings';
import { useAuthStore } from './useAuthStore';

async function token(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

/** Where Discover or the map sent someone on the Teams page: a league's teams, or one request. */
export type TeamsFocus = { leagueId: string; leagueName: string } | { openingId: string } | null;

interface State {
  openings: TeamOpening[];
  loaded: boolean;
  /** The last place loaded around (Discover's place). */
  center: { latitude: number; longitude: number } | null;
  focus: TeamsFocus;
  load: (center?: { latitude: number; longitude: number } | null) => Promise<void>;
  setFocus: (focus: TeamsFocus) => void;
  ask: (openingId: string, note: string) => Promise<void>;
  withdraw: (openingId: string) => Promise<void>;
}

/**
 * Teams looking for players (Need Players), shared by Discover (league badges), the map (requests
 * with a league typed in) and the Teams page, which they send people to with `focus`.
 */
export const useTeamOpeningsStore = create<State>((set, get) => ({
  openings: [],
  loaded: false,
  center: null,
  focus: null,
  load: async (center) => {
    const at = center === undefined ? get().center : center;
    try {
      const openings = await fetchTeamOpenings(at, await token());
      set({ openings, loaded: true, center: at });
    } catch {
      set({ loaded: true, center: at });
    }
  },
  setFocus: (focus) => set({ focus }),
  ask: async (openingId, note) => {
    await askToJoinTeam(openingId, note, await token());
    await get().load();
  },
  withdraw: async (openingId) => {
    await withdrawJoinAsk(openingId, await token());
    await get().load();
  },
}));
