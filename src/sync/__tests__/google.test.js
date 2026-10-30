import { upgradeToGoogle, downgradeToAnonymous } from '../google';

const cred = { providerId: 'google.com', idToken: 'tok' };

function fakeAuth({ anonUid = 'anon-1', googleUid = 'g-1', alreadyInUse = false } = {}) {
  const auth = { currentUser: { uid: anonUid, isAnonymous: true, email: null } };
  const api = {
    link: jest.fn(async (user) => {
      if (alreadyInUse) throw Object.assign(new Error('in use'), { code: 'auth/credential-already-in-use' });
      auth.currentUser = { ...user, isAnonymous: false, email: 'jay@example.com' };
      return { user: auth.currentUser };
    }),
    signIn: jest.fn(async () => {
      auth.currentUser = { uid: googleUid, isAnonymous: false, email: 'jay@example.com' };
      return { user: auth.currentUser };
    }),
    signOut: jest.fn(async () => { auth.currentUser = null; }),
    signInAnonymously: jest.fn(async () => {
      auth.currentUser = { uid: 'anon-2', isAnonymous: true, email: null };
      return { user: auth.currentUser };
    }),
  };
  return { auth, api };
}

test('anonymous user links Google and keeps the same uid', async () => {
  const { auth, api } = fakeAuth();
  const restartSync = jest.fn();
  const res = await upgradeToGoogle(cred, { auth, api, restartSync });
  expect(res).toEqual({ uid: 'anon-1', email: 'jay@example.com', linked: true });
  expect(api.signIn).not.toHaveBeenCalled();
  expect(restartSync).not.toHaveBeenCalled(); // same uid: sync keeps running
});

test('Google account already used elsewhere: switch to it and push local reminders up', async () => {
  const { auth, api } = fakeAuth({ alreadyInUse: true });
  const restartSync = jest.fn(async () => {});
  const res = await upgradeToGoogle(cred, { auth, api, restartSync });
  expect(res).toEqual({ uid: 'g-1', email: 'jay@example.com', linked: false });
  expect(api.signIn).toHaveBeenCalledWith(cred);
  // restarting sync under the new uid merges this device's local data into that account
  expect(restartSync).toHaveBeenCalled();
});

test('other errors propagate', async () => {
  const { auth, api } = fakeAuth();
  api.link.mockRejectedValueOnce(Object.assign(new Error('popup closed'), { code: 'auth/popup-closed-by-user' }));
  await expect(upgradeToGoogle(cred, { auth, api, restartSync: jest.fn() })).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' });
});

test('sign out returns to a fresh anonymous account, local data untouched', async () => {
  const { auth, api } = fakeAuth();
  await upgradeToGoogle(cred, { auth, api, restartSync: jest.fn() });
  const restartSync = jest.fn(async () => {});
  const res = await downgradeToAnonymous({ auth, api, restartSync });
  expect(res.uid).toBe('anon-2');
  expect(restartSync).toHaveBeenCalled();
});
