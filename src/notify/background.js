// Imported from index.js so tasks are defined at module scope, before the app mounts.
import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { BACKGROUND_NOTIFICATION, BACKGROUND_RESYNC } from './constants';
import { resync, handleResponse } from './index';

if (Platform.OS !== 'web') {
  try {
    // Periodic refill of the OS queue (iOS 60-cap) and recovery after reboot/OS purges.
    TaskManager.defineTask(BACKGROUND_RESYNC, async () => {
      try {
        await resync();
        return BackgroundTask.BackgroundTaskResult.Success;
      } catch {
        return BackgroundTask.BackgroundTaskResult.Failed;
      }
    });

    // Action buttons (Done / Snooze) tapped while the app isn't in the foreground.
    TaskManager.defineTask(BACKGROUND_NOTIFICATION, async ({ data }) => {
      if (data?.actionIdentifier) await handleResponse(data);
    });
  } catch (e) {
    console.warn('background task definition failed', e);
  }
}

export async function registerBackgroundTasks() {
  if (Platform.OS === 'web') return;
  try {
    await BackgroundTask.registerTaskAsync(BACKGROUND_RESYNC, { minimumInterval: 15 });
    await Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION);
  } catch (e) {
    console.warn('background registration failed', e);
  }
}
