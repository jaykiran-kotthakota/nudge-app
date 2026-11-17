import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { adapter } from './adapter';
import { repo } from '../data/repo';
import { deviceTz } from '../core/model';
import { resync as resyncWith, handleAction as handleActionWith, recordDeliveries } from './engine';
import { ACTIONS, CATEGORY, CHANNELS } from './constants';
import { refreshWidgets } from '../widgets/refresh';

export { adapter };
const ctx = () => ({ repo, adapter, now: new Date(), zone: deviceTz() });

// Serialize resyncs so a burst of edits can't interleave schedule/cancel calls.
let queue = Promise.resolve();
const enqueue = (fn) => {
  const run = queue.then(fn);
  queue = run.catch((e) => console.warn('notify task failed', e));
  return queue;
};

export const resync = () => enqueue(async () => {
  await recordDeliveries(repo, await adapter.presented()).catch(() => {});
  return resyncWith(ctx());
});

// Home-screen widgets show the same reminders, so redraw them after every action.
export const handleAction = (actionId, key) => enqueue(async () => {
  await handleActionWith(actionId, key, ctx());
  await refreshWidgets().catch(() => {});
});

// The same response can arrive twice (background task, then cold-start replay); apply it once.
const HANDLED_KEY = 'nudge.handled_responses';
async function firstTime(response) {
  const n = response.notification;
  const id = `${n?.request?.identifier}|${response.actionIdentifier}|${n?.date}`;
  const seen = JSON.parse((await AsyncStorage.getItem(HANDLED_KEY)) || '[]');
  if (seen.includes(id)) return false;
  await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...seen, id].slice(-100)));
  return true;
}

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
  if (!(await firstTime(response))) return;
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
        // No custom sound: channels use the system notification sound ("default" means a bundled file in SDK 58).
        sound: ch.importance === 'LOW' ? null : undefined,
        vibrationPattern: ch.importance === 'LOW' ? undefined : [0, 250, 150, 250],
      });
    }
  }
  await Notifications.setNotificationCategoryAsync(
    CATEGORY,
    ACTIONS.map((a) => ({ ...a, options: { opensAppToForeground: false } })),
  );
}
