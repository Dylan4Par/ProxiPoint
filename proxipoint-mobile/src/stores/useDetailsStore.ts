import { create } from 'zustand';
import type { AccountDetails } from '../lib/accountDetails';
import { fetchMyDetails, fetchSharing, saveMyDetails, saveSharing } from '../services/sublinkApi';
import { useAuthStore } from './useAuthStore';

async function token(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

interface State {
  /** Your details from the server; null until loaded or when signed out. */
  details: AccountDetails | null;
  refresh: () => Promise<void>;
  /** Saves and keeps the server's answer; throws DetailsError with words to show. */
  save: (body: { birthDate?: string; gender?: string; phone?: string }) => Promise<void>;
  /** "Help improve SubLink" (activity.go on the server); null until loaded or when signed out. */
  sharing: boolean | null;
  refreshSharing: () => Promise<void>;
  /** Throws DetailsError with words to show. */
  setSharing: (on: boolean) => Promise<void>;
}

/** Your SubLink details: birth date (18+), gender, phone (details.go on the server). */
export const useDetailsStore = create<State>((set) => ({
  details: null,
  refresh: async () => {
    set({ details: await fetchMyDetails(await token()) });
  },
  save: async (body) => {
    set({ details: await saveMyDetails(body, await token()) });
  },
  sharing: null,
  refreshSharing: async () => {
    set({ sharing: await fetchSharing(await token()) });
  },
  setSharing: async (on) => {
    set({ sharing: await saveSharing(on, await token()) });
  },
}));
