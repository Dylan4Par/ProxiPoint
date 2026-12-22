import { create } from 'zustand';
import type { AccountDetails } from '../lib/accountDetails';
import { fetchMyDetails, saveMyDetails } from '../services/sublinkApi';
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
}));
