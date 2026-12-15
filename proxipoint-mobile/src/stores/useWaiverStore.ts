import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { mergeVersions } from '../lib/sublinkWaiver';
import { fetchMyWaivers } from '../services/sublinkApi';
import { useAuthStore } from './useAuthStore';

/**
 * The accepted waiver versions, kept on the phone per account so the join screen knows without
 * waiting (another account signing in on the same phone starts from its own list).
 */
const keyFor = (userId: string) => `sublink.acceptedWaivers.v1.${userId}`;
const currentUser = (): string | null => useAuthStore.getState().session?.account.userId ?? null;

interface State {
  /** Waiver versions this account accepted (SubLink's, and leagues'). */
  accepted: string[];
  /** Load from the phone, then the server (which also knows what was accepted on sublink.team). */
  refresh: () => Promise<void>;
  /** After a successful claim: these versions are now accepted. */
  add: (versions: string[]) => void;
}

/**
 * Which waivers you've accepted, so SubLink's waiver is asked for once per account (and again
 * only when its version changes), not on every join.
 */
export const useWaiverStore = create<State>((set, get) => {
  let owner: string | null = null; // whose list `accepted` is
  const save = (accepted: string[]) => {
    set({ accepted });
    if (owner) void AsyncStorage.setItem(keyFor(owner), JSON.stringify(accepted)).catch(() => undefined);
  };
  return {
    accepted: [],
    refresh: async () => {
      const user = currentUser();
      if (user !== owner) {
        owner = user;
        set({ accepted: [] });
      }
      if (!user) return;
      try {
        const raw = await AsyncStorage.getItem(keyFor(user));
        if (raw) set({ accepted: mergeVersions(get().accepted, JSON.parse(raw) as string[]) });
      } catch {
        // Nothing saved yet.
      }
      let token: string | null = null;
      try {
        token = await useAuthStore.getState().accessToken();
      } catch {
        token = null;
      }
      const fromServer = await fetchMyWaivers(token);
      // The server is the record; a version accepted here but not sent yet stays until it is.
      if (fromServer) save(mergeVersions(fromServer, get().accepted));
    },
    add: (versions) => {
      if (currentUser() === owner) save(mergeVersions(get().accepted, versions));
    },
  };
});
