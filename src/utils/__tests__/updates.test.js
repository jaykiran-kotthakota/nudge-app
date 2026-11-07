import { compareRelease } from '../updates';

const remote = { version: '1.1.0', versionCode: 5, apkUrl: 'https://expo.dev/a.apk', notes: 'Time picker' };

test('newer versionCode → available with details', () => {
  expect(compareRelease(remote, '4')).toEqual({ available: true, version: '1.1.0', apkUrl: 'https://expo.dev/a.apk', notes: 'Time picker' });
});

test('same or older → not available', () => {
  expect(compareRelease(remote, '5')).toEqual({ available: false });
  expect(compareRelease(remote, 9)).toEqual({ available: false });
});

test('missing or malformed remote → not available', () => {
  expect(compareRelease(undefined, '1')).toEqual({ available: false });
  expect(compareRelease({ versionCode: 'x', apkUrl: 'u' }, '1')).toEqual({ available: false });
  expect(compareRelease({ versionCode: 9 }, '1')).toEqual({ available: false });
});

test('unknown local build number (dev / web) → not available', () => {
  expect(compareRelease(remote, null)).toEqual({ available: false });
});
