import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

/**
 * SubLink doesn't use location in the background: only while the app is open ("While using the
 * app"), to center the map and sort what's nearby. ProxiPoint had a background tracker here; it's
 * gone, and the app no longer asks for "Always" / background location (app.json).
 *
 * What's left only cleans up: a phone that ran an older build may still have the background task
 * registered, so it's defined as a no-op and switched off when the app starts.
 */

export const BACKGROUND_LOCATION_TASK = 'PROXIPOINT_BACKGROUND_LOCATION_TASK';
export const BACKGROUND_TRACKING_TASK = BACKGROUND_LOCATION_TASK;

if (Platform.OS !== 'web') {
  // Defined so the OS can deliver anything still queued for it; it does nothing with it.
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async () => undefined);
  void stopLeftoverBackgroundLocation();
}

/** Stops the old background location task if an earlier build left it running. */
export async function stopLeftoverBackgroundLocation(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch {
    // Not started, or the task isn't known on this phone: nothing to stop.
  }
}

/** Kept for callers from ProxiPoint: background tracking is never turned on; this only stops it. */
export async function syncBackgroundLocationTracking(_enabled: boolean): Promise<void> {
  await stopLeftoverBackgroundLocation();
}

export async function checkBackgroundTaskStatus(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
}
