import { getReliability, getBatteryUnrestricted, batterySettingsHint } from '../reliability';

test('iOS/web fallback reports everything OK', async () => {
  expect(await getReliability()).toEqual({ batteryUnrestricted: true, manufacturer: 'n/a' });
  expect(await getBatteryUnrestricted()).toBe(true);
});

test('manufacturer-specific battery hints', () => {
  expect(batterySettingsHint('Xiaomi')).toMatch(/Autostart/);
  expect(batterySettingsHint('samsung')).toMatch(/Never sleeping apps/);
  expect(batterySettingsHint('Google')).toMatch(/Unrestricted/);
});
