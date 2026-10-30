import { firebaseConfig } from '../config';

const full = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'k',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'nudge-x',
  EXPO_PUBLIC_FIREBASE_APP_ID: 'app',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1',
};

test('missing keys → null (app stays local-only)', () => {
  expect(firebaseConfig({})).toBeNull();
  expect(firebaseConfig({ ...full, EXPO_PUBLIC_FIREBASE_APP_ID: '' })).toBeNull();
});

test('complete env → config with defaults', () => {
  expect(firebaseConfig(full)).toEqual({
    apiKey: 'k', projectId: 'nudge-x', appId: 'app', messagingSenderId: '1',
    authDomain: 'nudge-x.firebaseapp.com', storageBucket: 'nudge-x.firebasestorage.app',
  });
});
