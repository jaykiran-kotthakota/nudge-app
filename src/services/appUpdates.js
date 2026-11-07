import { Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import * as Application from 'expo-application';
import { compareRelease, RELEASES_URL } from '../utils/updates';
import { describeError } from '../utils/errors';

const LAST_CHECK_KEY = 'app.last_update_check';
const DAY = 86400000;

/**
 * Checks both update paths:
 *  - ota: a newer JS bundle on this build's EAS Update channel (downloaded, applied on restart)
 *  - apk: a newer native build listed in releases.json (Android only, user downloads it)
 * @param {'fintrack'|'nudge'|'leaf'} appKey
 * @returns {Promise<{ ota: 'downloaded'|'latest'|'unsupported', apk: ReturnType<typeof compareRelease>, error?: string }>}
 */
export async function checkForUpdates(appKey) {
  const out = { ota: 'unsupported', apk: { available: false } };
  try {
    if (Updates.isEnabled) {
      const res = await Updates.checkForUpdateAsync();
      if (res.isAvailable) {
        await Updates.fetchUpdateAsync();
        out.ota = 'downloaded';
      } else {
        out.ota = 'latest';
      }
    }
    if (Platform.OS === 'android') {
      const r = await fetch(RELEASES_URL, { cache: 'no-store' });
      if (r.ok) out.apk = compareRelease((await r.json())[appKey], Application.nativeBuildVersion);
    }
  } catch (e) {
    out.error = describeError(e, 'Update check');
  }
  await AsyncStorage.setItem(LAST_CHECK_KEY, String(Date.now())).catch(() => {});
  return out;
}

/** Launch-time check, at most once a day. Resolves to null when skipped. */
export async function checkForUpdatesIfDue(appKey) {
  const last = Number(await AsyncStorage.getItem(LAST_CHECK_KEY).catch(() => 0)) || 0;
  if (Date.now() - last < DAY) return null;
  return checkForUpdates(appKey);
}

export const restartIntoUpdate = () => Updates.reloadAsync();
export const downloadApk = (url) => Linking.openURL(url);

/** "v1.0.0 (3) · update of 7 Nov" */
export function versionLabel() {
  const base = `v${Application.nativeApplicationVersion || '?'} (${Application.nativeBuildVersion || '?'})`;
  if (!Updates.isEnabled || Updates.isEmbeddedLaunch || !Updates.createdAt) return base;
  return `${base} · update of ${Updates.createdAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}
