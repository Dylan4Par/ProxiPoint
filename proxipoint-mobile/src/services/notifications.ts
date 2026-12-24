import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { claimNotificationSlot } from '../lib/notificationCooldown';
import { formatDistanceIn, getUnits } from '../lib/units';
import type { ProximityAlertEvent } from '../types/telemetry';

const PROXIMITY_CHANNEL_ID = 'proximity';
const recentAlertCache = new Map<string, number>();

let handlerReady = false;

async function loadNotifications() {
  return import('expo-notifications');
}

async function ensureNotificationHandler() {
  if (handlerReady || Platform.OS === 'web') return;
  const Notifications = await loadNotifications();
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(PROXIMITY_CHANNEL_ID, {
      name: 'Proximity alerts',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
  handlerReady = true;
}

/** True when the phone already lets the app show notifications (asks nothing). */
export async function notificationsAllowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const Notifications = await loadNotifications();
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureNotificationHandler();
  const Notifications = await loadNotifications();
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === 'granted';
}

export async function notifyProximityBreach(alert: ProximityAlertEvent) {
  if (Platform.OS === 'web') return;

  const now = Date.now();
  if (!claimNotificationSlot(recentAlertCache, alert.targetEntityId, now)) {
    return;
  }

  try {
    await ensureNotificationHandler();
    const Notifications = await loadNotifications();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⚠️ Proximity Alert',
        body: `${alert.targetName || alert.targetEntityId} is within ${formatDistanceIn(alert.distanceMeters, getUnits())}!`,
        data: { targetEntityId: alert.targetEntityId, lat: alert.latitude, lon: alert.longitude },
        sound: 'default',
      },
      trigger: Platform.OS === 'android' ? { channelId: PROXIMITY_CHANNEL_ID } : null,
    });
  } catch (err) {
    console.warn('Proximity notification failed:', err);
  }
}

// ---- SubLink push notifications (the server's push.go) ----------------------------------------

/**
 * The Expo project this build belongs to (app.json's extra.eas.projectId, set by `eas init`).
 * Without it the phone can't get a push token, and SubLink falls back to email.
 */
export function pushProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId ?? null;
}

let lastPushToken: string | null = null;

/** The token this phone last registered (to turn it off at sign-out). */
export function registeredPushToken(): string | null {
  return lastPushToken;
}

/**
 * Gets this phone's Expo push token, if notifications are allowed and the build has an Expo
 * project, and hands it to `send` (the server). Asks for nothing. Null when push isn't possible.
 */
export async function registerPushToken(send: (token: string, platform: 'ios' | 'android') => Promise<void>): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const projectId = pushProjectId();
  if (!projectId || !(await notificationsAllowed())) return null;
  try {
    await ensureNotificationHandler();
    const Notifications = await loadNotifications();
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Spots and teams',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
      });
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await send(token, Platform.OS === 'ios' ? 'ios' : 'android');
    lastPushToken = token;
    return token;
  } catch {
    return null;
  }
}

/** Calls `onTap` with each tapped notification's data, including the one that opened the app. */
export async function onNotificationTap(onTap: (data: Record<string, unknown>) => void): Promise<() => void> {
  if (Platform.OS === 'web') return () => undefined;
  const Notifications = await loadNotifications();
  const last = await Notifications.getLastNotificationResponseAsync().catch(() => null);
  if (last) onTap((last.notification.request.content.data ?? {}) as Record<string, unknown>);
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    onTap((r.notification.request.content.data ?? {}) as Record<string, unknown>);
  });
  return () => sub.remove();
}
