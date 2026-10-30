import AsyncStorage from '@react-native-async-storage/async-storage';
import { deviceId, deviceRecord } from '../devices';

const ok = { notifications: true, exactAlarms: true, batteryUnrestricted: true };
beforeEach(() => AsyncStorage.clear());

test('deviceId is stable across calls', async () => {
  const a = await deviceId();
  expect(a).toMatch(/^[0-9a-f-]{36}$/);
  expect(await deviceId()).toBe(a);
});

test('atRisk when any capability is off', () => {
  expect(deviceRecord({ caps: ok, token: 't', platform: 'android', tz: 'UTC' }).atRisk).toBe(false);
  expect(deviceRecord({ caps: { ...ok, exactAlarms: false }, token: 't', platform: 'android', tz: 'UTC' }).atRisk).toBe(true);
});

test('null token still produces a record', () => {
  expect(deviceRecord({ caps: ok, token: null, platform: 'web', tz: 'Asia/Kolkata' })).toMatchObject({ token: null, platform: 'web', tz: 'Asia/Kolkata', atRisk: false, updatedAt: expect.any(String) });
});
