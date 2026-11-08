import { Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import * as Application from 'expo-application';
import { compareRelease, RELEASES_URL } from '../utils/updates';
import { describeError } from '../utils/errors';

const LAST_CHECK_KEY = 'app.last_update_check';
const DAY = 86400000;

// expo-updates reports "nothing to do" situations as errors; they are normal results here.
const QUIET_OTA = /disabled|not enabled|no update|ERR_UPDATES_DISABLED|ERR_NOT_AVAILABLE_IN_DEV_CLIENT|development/i;
const isNetwork = (e) => /network request failed|failed to fetch|networkerror|timed? ?out|unable to resolve host/i.test(e?.message || '');

async function checkOta() {
  if (!Updates.isEnabled) return { ota: 'unsupported' };
  try {
    const res = await Updates.checkForUpdateAsync();
    if (!res.isAvailable) return { ota: 'latest' };
    await Updates.fetchUpdateAsync();
    return { ota: 'downloaded' };
  } catch (e) {
    if (QUIET_OTA.test(`${e?.code || ''} ${e?.message || ''}`)) return { ota: 'latest' };
    return { ota: 'latest', err: e };
  }
}

async function checkApk(appKey) {
  if (Platform.OS !== 'android') return { apk: { available: false } };
  try {
    const r = await fetch(RELEASES_URL, { cache: 'no-store' });
    // Missing file, or the hosting SPA fallback serving index.html, simply means "nothing published".
    if (!r.ok || !String(r.headers?.get?.('content-type') || '').includes('json')) return { apk: { available: false } };
    return { apk: compareRelease((await r.json())[appKey], Application.nativeBuildVersion) };
  } catch (e) {
    return { apk: { available: false }, err: e };
  }
}

/**
 * Checks both update paths independently:
 *  - ota: a newer JS bundle on this build's EAS Update channel (downloaded, applied on restart)
 *  - apk: a newer native build listed in releases.json (Android only, user downloads it)
 * Only a real failure (e.g. offline) yields `error`, and only when neither path produced news.
 * @param {'fintrack'|'nudge'|'leaf'} appKey
 */
export async function checkForUpdates(appKey) {
  const [o, a] = await Promise.all([checkOta(), checkApk(appKey)]);
  const out = { ota: o.ota, apk: a.apk };
  const failure = [o.err, a.err].find(Boolean);
  if (failure && out.ota !== 'downloaded' && !out.apk.available) {
    out.error = isNetwork(failure) ? describeError(new TypeError('Network request failed'), 'Update check') : describeError(failure, 'Update check');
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
