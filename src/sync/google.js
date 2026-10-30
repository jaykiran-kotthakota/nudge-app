// Optional Google sign-in that upgrades the anonymous account in place (same uid, no data migration).
const IN_USE = new Set(['auth/credential-already-in-use', 'auth/email-already-in-use']);

const summary = (user, linked) => ({ uid: user.uid, email: user.email || null, linked });

/**
 * Link Google to the current anonymous user. If that Google account already has a Nudge uid
 * (signed in on another device), switch to it and restart sync so this device's reminders merge in.
 * @param {object|null} cred   Google credential (native), or null when api.link runs a popup (web)
 * @param {{ auth, api: { link, signIn, credentialFromError? }, restartSync: () => Promise<void> }} deps
 */
export async function upgradeToGoogle(cred, { auth, api, restartSync }) {
  try {
    const { user } = await api.link(auth.currentUser, cred);
    return summary(user, true);
  } catch (e) {
    if (!IN_USE.has(e?.code)) throw e;
    const existing = cred || api.credentialFromError?.(e);
    if (!existing) throw e;
    const { user } = await api.signIn(existing);
    await restartSync();
    return summary(user, false);
  }
}

/** Sign out of Google and continue as a new anonymous user. Local reminders stay on the device. */
export async function downgradeToAnonymous({ auth, api, restartSync }) {
  await api.signOut();
  const { user } = await api.signInAnonymously();
  await restartSync();
  return summary(user, false);
}
