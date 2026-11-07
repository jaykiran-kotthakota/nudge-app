export const RELEASES_URL = 'https://nudge-e8f56.web.app/releases.json';

/**
 * Is a newer native build (APK) published for this app?
 * @param {{ version?: string, versionCode?: number, apkUrl?: string, notes?: string }|undefined} remote
 * @param {string|number|null} localVersionCode  Application.nativeBuildVersion
 */
export function compareRelease(remote, localVersionCode) {
  const remoteCode = Number(remote?.versionCode);
  const local = Number(localVersionCode);
  if (!remote?.apkUrl || !Number.isFinite(remoteCode) || localVersionCode == null || !Number.isFinite(local)) return { available: false };
  if (remoteCode <= local) return { available: false };
  return { available: true, version: remote.version, apkUrl: remote.apkUrl, notes: remote.notes };
}
