// Every error the user sees says what failed, why (when known) and what to do next.
const OFFLINE = "you're offline. Changes are kept on this phone and will sync when you reconnect.";
const NO_NET = 'no internet connection. Check your connection and try again.';

const BY_CODE = {
  'auth/popup-closed-by-user': () => 'Google sign-in was cancelled.',
  'auth/cancelled-popup-request': () => 'Google sign-in was cancelled.',
  'auth/popup-blocked': () => 'Google sign-in was blocked by the browser. Allow pop-ups for this site and try again.',
  'auth/network-request-failed': (ctx) => `${ctx} failed — ${NO_NET}`,
  'auth/too-many-requests': (ctx) => `${ctx} failed — too many attempts. Wait a minute and try again.`,
  'auth/user-disabled': () => 'This account has been disabled.',
  unavailable: (ctx) => `${ctx} failed — ${OFFLINE}`,
  'permission-denied': (ctx) => `${ctx} failed — your account doesn’t have access. Sign out and back in to fix it.`,
  'resource-exhausted': (ctx) => `${ctx} failed — the server is busy. It will retry automatically.`,
};

/** @param {unknown} err  @param {string} context  e.g. "Sign-in", "Export", "Sync" */
export function describeError(err, context) {
  if (!err) return `${context} failed for an unknown reason.`;
  const code = String(err.code || '').replace(/^firestore\//, '');
  if (BY_CODE[code]) return BY_CODE[code](context);
  if (/network request failed|failed to fetch|networkerror/i.test(err.message || '')) return `${context} failed — ${NO_NET}`;
  return `${context} failed: ${err.message || String(err)}`;
}
