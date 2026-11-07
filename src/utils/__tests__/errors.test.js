import { describeError } from '../errors';

test('known codes become specific sentences', () => {
  expect(describeError({ code: 'auth/popup-closed-by-user' }, 'Sign-in')).toBe('Google sign-in was cancelled.');
  expect(describeError({ code: 'auth/network-request-failed' }, 'Sign-in')).toBe("Sign-in failed — no internet connection. Check your connection and try again.");
  expect(describeError({ code: 'unavailable' }, 'Sync')).toBe("Sync failed — you're offline. Changes are kept on this phone and will sync when you reconnect.");
  expect(describeError({ code: 'permission-denied' }, 'Sync')).toBe('Sync failed — your account doesn’t have access. Sign out and back in to fix it.');
});

test('network errors from fetch', () => {
  expect(describeError(new TypeError('Network request failed'), 'Update check')).toBe("Update check failed — no internet connection. Check your connection and try again.");
});

test('unknown errors keep the context and the real message', () => {
  expect(describeError(new Error('disk full'), 'Export')).toBe('Export failed: disk full');
  expect(describeError(undefined, 'Export')).toBe('Export failed for an unknown reason.');
});
