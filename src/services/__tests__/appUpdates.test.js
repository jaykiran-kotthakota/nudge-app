const mockUpdates = { isEnabled: true, checkForUpdateAsync: jest.fn(), fetchUpdateAsync: jest.fn() };
// Getters so per-test changes reach the module (namespace imports copy descriptors once).
jest.mock('expo-updates', () => ({
  get isEnabled() { return mockUpdates.isEnabled; },
  checkForUpdateAsync: (...a) => mockUpdates.checkForUpdateAsync(...a),
  fetchUpdateAsync: (...a) => mockUpdates.fetchUpdateAsync(...a),
}));
jest.mock('expo-application', () => ({ nativeBuildVersion: '3', nativeApplicationVersion: '1.0.0' }));
import { Platform } from 'react-native';
import { checkForUpdates } from '../appUpdates';

Platform.OS = 'android';

const json = (body) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => body });
beforeEach(() => {
  mockUpdates.isEnabled = true;
  mockUpdates.checkForUpdateAsync.mockReset().mockResolvedValue({ isAvailable: false });
  global.fetch = jest.fn().mockResolvedValue(json({ nudge: { versionCode: 3, apkUrl: 'u', version: '1.0.0' } }));
});

test('dev / disabled updates → unsupported, no error', async () => {
  mockUpdates.isEnabled = false;
  expect(await checkForUpdates('nudge')).toEqual({ ota: 'unsupported', apk: { available: false } });
});

test('"updates disabled" / "no update" errors are normal results, not errors', async () => {
  mockUpdates.checkForUpdateAsync.mockRejectedValue(Object.assign(new Error('Cannot check for updates when updates are disabled'), { code: 'ERR_UPDATES_DISABLED' }));
  expect((await checkForUpdates('nudge')).error).toBeUndefined();
  mockUpdates.checkForUpdateAsync.mockRejectedValue(new Error('No update available for this runtime version'));
  expect((await checkForUpdates('nudge')).error).toBeUndefined();
});

test('releases.json 404 HTML page → no APK, no error', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 404, headers: { get: () => 'text/html' }, json: async () => { throw new SyntaxError('Unexpected token <'); } });
  const r = await checkForUpdates('nudge');
  expect(r.apk).toEqual({ available: false });
  expect(r.error).toBeUndefined();
});

test('200 but HTML (SPA fallback) → no APK, no error', async () => {
  global.fetch.mockResolvedValue({ ok: true, headers: { get: () => 'text/html' }, json: async () => { throw new SyntaxError('Unexpected token <'); } });
  expect((await checkForUpdates('nudge')).error).toBeUndefined();
});

test('an APK error does not hide a downloaded OTA update', async () => {
  mockUpdates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
  global.fetch.mockRejectedValue(new TypeError('Network request failed'));
  const r = await checkForUpdates('nudge');
  expect(r.ota).toBe('downloaded');
});

test('real network failure everywhere → specific message', async () => {
  mockUpdates.checkForUpdateAsync.mockRejectedValue(new TypeError('Network request failed'));
  global.fetch.mockRejectedValue(new TypeError('Network request failed'));
  expect((await checkForUpdates('nudge')).error).toBe('Update check failed — no internet connection. Check your connection and try again.');
});

test('newer APK listed → available', async () => {
  global.fetch.mockResolvedValue(json({ nudge: { versionCode: 4, apkUrl: 'https://x/a.apk', version: '1.1.0', notes: 'n' } }));
  expect((await checkForUpdates('nudge')).apk).toMatchObject({ available: true, version: '1.1.0' });
});
