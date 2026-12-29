import { useEffect } from 'react';
import { AppState } from 'react-native';
import { isSubRequestPush } from '../../lib/subRequests';
import { useSubRequestsStore } from '../../stores/useSubRequestsStore';
import { FEATURES } from '../../lib/brand';
import { onNotificationReceived, onNotificationTap, registerPushToken } from '../../services/notifications';
import { savePushToken } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { targetFromData, usePushTargetStore } from '../../stores/usePushTargetStore';

/** Registers this phone for SubLink's notifications (no prompt; Profile asks). */
export async function registerSubLinkPush(): Promise<string | null> {
  return registerPushToken(async (pushToken, platform) => {
    const token = await useAuthStore.getState().accessToken().catch(() => null);
    await savePushToken(pushToken, platform, token);
  });
}

/**
 * While signed in: register this phone's push token (waitlist offers, first dibs), and send taps
 * on SubLink notifications to where they lead (usePushTargetStore). Without an Expo project in the
 * build or with notifications off, nothing happens and the player still gets the emails.
 */
export function useSubLinkPush(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn');
  useEffect(() => {
    if (signedIn && FEATURES.sublinkDiscover) void registerSubLinkPush();
  }, [signedIn]);
  // Sub requests for me (the Teams tab's badge and list): now, whenever the app comes back to
  // the front, and whenever a sub-request notification arrives while it's open.
  useEffect(() => {
    if (!signedIn || !FEATURES.sublinkDiscover) return;
    const load = () => void useSubRequestsStore.getState().load();
    load();
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') load();
    });
    let stop: (() => void) | null = null;
    let live = true;
    void onNotificationReceived((data) => {
      if (isSubRequestPush(data)) load();
    }).then((s) => {
      if (live) stop = s;
      else s();
    });
    return () => {
      live = false;
      app.remove();
      stop?.();
    };
  }, [signedIn]);
  useEffect(() => {
    if (!FEATURES.sublinkDiscover) return;
    let stop: (() => void) | null = null;
    let live = true;
    void onNotificationTap((data) => {
      const target = targetFromData(data);
      if (target) usePushTargetStore.getState().open(target);
      if (isSubRequestPush(data)) void useSubRequestsStore.getState().load();
    }).then((s) => {
      if (live) stop = s;
      else s();
    });
    return () => {
      live = false;
      stop?.();
    };
  }, []);
}
