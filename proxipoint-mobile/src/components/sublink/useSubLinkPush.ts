import { useEffect } from 'react';
import { FEATURES } from '../../lib/brand';
import { onNotificationTap, registerPushToken } from '../../services/notifications';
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
  useEffect(() => {
    if (!FEATURES.sublinkDiscover) return;
    let stop: (() => void) | null = null;
    let live = true;
    void onNotificationTap((data) => {
      const target = targetFromData(data);
      if (target) usePushTargetStore.getState().open(target);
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
