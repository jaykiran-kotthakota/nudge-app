import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { setDoc } from 'firebase/firestore';
import { v7 as uuidv7 } from 'uuid';
import { deviceTz } from '../core/model';
import { atRisk } from '../components/RiskBanner';
import { getServices } from './firebase';
import { vapidKey } from './config';

const DEVICE_KEY = 'nudge.device_id';
export const SW_PATH = '/firebase-messaging-sw.js';

export async function deviceId() {
  const existing = await AsyncStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const id = uuidv7();
  await AsyncStorage.setItem(DEVICE_KEY, id);
  return id;
}

/** The users/{uid}/devices/{id} document. Server push only targets web or at-risk devices with a token. */
export function deviceRecord({ caps, token, tokenType = null, platform, tz }) {
  return { platform, token, tokenType, tz, atRisk: atRisk(caps), updatedAt: new Date().toISOString() };
}

// Web: FCM token bound to our service worker. Native: Expo push token (works for iOS + Android).
async function pushToken() {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !('serviceWorker' in navigator) || Notification.permission !== 'granted' || !vapidKey()) return { token: null };
      const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
      if (!(await isSupported())) return { token: null };
      const registration = await navigator.serviceWorker.register(SW_PATH);
      const token = await getToken(getMessaging(getServices().app), { vapidKey: vapidKey(), serviceWorkerRegistration: registration });
      return { token, tokenType: 'fcm' };
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId || !(await Notifications.getPermissionsAsync()).granted) return { token: null };
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data, tokenType: 'expo' };
  } catch (e) {
    console.warn('push token unavailable', e?.code || e);
    return { token: null };
  }
}

/** Upsert this install's device doc. No-op without a sync session. */
export async function registerDevice({ remote, caps }) {
  if (!remote) return;
  const { token, tokenType } = await pushToken();
  const record = deviceRecord({ caps, token, tokenType, platform: Platform.OS, tz: deviceTz() });
  await setDoc(remote.deviceRef(await deviceId()), record, { merge: true });
}
