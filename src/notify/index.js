import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { adapter } from './adapter';
import { repo } from '../data/repo';
import { deviceTz } from '../core/model';
import { resync as resyncWith, handleAction as handleActionWith, recordDeliveries } from './engine';
import { ACTIONS, CATEGORY, CHANNELS } from './constants';

export { adapter };
const ctx = () => ({ repo, adapter, now: new Date(), zone: deviceTz() });

// Serialize resyncs so a burst of edits can't interleave schedule/cancel calls.
let queue = Promise.resolve();
export function resync() {
  queue = queue.then(async () => {
    await recordDeliveries(repo, await adapter.presented()).catch(() => {});
    return resyncWith(ctx());
  }).catch((e) => console.warn('resync failed', e));
  return queue;
}

export const handleAction = (actionId, key) => handleActionWith(actionId, key, ctx());

export const capability = () => adapter.capability();

export async function requestPermission() {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return (await Notification.requestPermission()) === 'granted';
  }
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true, allowTimeSensitive: true },
  });
  return res.granted;
}

const ACTION_IDS = new Set(ACTIONS.map((a) => a.identifier));

/** Route a notification response: action buttons mutate the reminder, plain taps open the app. */
export async function handleResponse(response, { onOpenAdd } = {}) {
  const { actionIdentifier } = response;
  const key = response.notification?.request?.content?.data?.key;
  if (!key) return;
  if (ACTION_IDS.has(actionIdentifier)) {
    await handleAction(actionIdentifier, key);
  } else if (key.startsWith('plan:')) {
    onOpenAdd?.();
  }
}

/** One-time native setup: foreground presentation, channels, action buttons. */
export async function initNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    for (const [id, ch] of Object.entries(CHANNELS)) {
      await Notifications.setNotificationChannelAsync(id, {
        name: ch.name,
        importance: Notifications.AndroidImportance[ch.importance],
        sound: ch.importance === 'LOW' ? null : 'default',
        vibrationPattern: ch.importance === 'LOW' ? undefined : [0, 250, 150, 250],
      });
    }
  }
  await Notifications.setNotificationCategoryAsync(
    CATEGORY,
    ACTIONS.map((a) => ({ ...a, options: { opensAppToForeground: false } })),
  );
}
