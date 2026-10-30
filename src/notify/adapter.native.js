import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { IOS_BUDGET, ANDROID_BUDGET } from '../core/budget';
import { CATEGORY } from './constants';
import { getBatteryUnrestricted } from './reliability';

/** iOS + Android delivery through expo-notifications. The alert key doubles as the OS identifier. */
export const adapter = {
  budget: Platform.OS === 'ios' ? IOS_BUDGET : ANDROID_BUDGET,

  async pendingKeys() {
    return (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  },

  async schedule(a) {
    const isTask = !!a.reminderId;
    await Notifications.scheduleNotificationAsync({
      identifier: a.key,
      content: {
        title: a.title,
        body: a.body,
        data: { key: a.key, reminderId: a.reminderId, scheduledAt: a.fireAt.toISOString() },
        categoryIdentifier: isTask ? CATEGORY : undefined,
        sound: a.channel === 'nudge.digest' ? undefined : 'default',
        interruptionLevel: a.channel === 'nudge.high' ? 'timeSensitive' : a.channel === 'nudge.digest' ? 'passive' : 'active',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: a.fireAt,
        channelId: a.channel,
        // setAlarmClock is immune to Doze/OEM deferral; reserve it for the first alert of high-priority items.
        ...(Platform.OS === 'android' && a.channel === 'nudge.high' && a.step === 0 ? { delivery: 'alarmClock' } : {}),
      },
    });
  },

  async cancel(key) {
    await Notifications.cancelScheduledNotificationAsync(key);
  },

  /** Notifications sitting in the tray, with their real delivery time, for the on-time log. */
  async presented() {
    const shown = await Notifications.getPresentedNotificationsAsync();
    return shown
      .filter((n) => n.request.content.data?.scheduledAt)
      .map((n) => ({ key: n.request.content.data.key, scheduledAt: n.request.content.data.scheduledAt, deliveredAt: new Date(n.date).toISOString() }));
  },

  // Each check fails closed: if we can't confirm a setting, the user should see the risk banner.
  async capability() {
    const safe = (fn) => fn().then((v) => !!v, () => false);
    const [notifications, exactAlarms, batteryUnrestricted] = await Promise.all([
      safe(async () => {
        const perm = await Notifications.getPermissionsAsync();
        return perm.granted || perm.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
      }),
      Platform.OS === 'android' ? safe(async () => (await Notifications.getExactAlarmPermissionsAsync()).granted) : true,
      safe(getBatteryUnrestricted),
    ]);
    return { notifications, exactAlarms, batteryUnrestricted };
  },
};
