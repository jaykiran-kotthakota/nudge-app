import { ensureUser, getServices } from './firebase';
import { firestoreRemote } from './remote';
import { startSync } from './engine';

let session = null;
let lastArgs = null;
let starting = null;
const sessionListeners = new Set();
const announce = () => sessionListeners.forEach((fn) => fn(session));

/** Notified whenever sync starts, stops or switches account. */
export function onSession(fn) {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
}

/**
 * Start cloud sync if Firebase is configured and sign-in works; otherwise a no-op.
 * Returns { uid, remote, stop } or null.
 */
export function startCloudSync({ repo, onChange }) {
  if (session) return Promise.resolve(session);
  lastArgs = { repo, onChange };
  // Share one in-flight start: concurrent callers must not each create an anonymous account.
  starting = starting || (async () => {
    const user = await ensureUser();
    if (!user) return null;
    const remote = firestoreRemote(getServices().db, user.uid);
    const engine = await startSync({ repo, remote, onChange });
    session = { uid: user.uid, user, remote, stop: engine.stop, flush: engine.flush };
    announce();
    return session;
  })().finally(() => {
    starting = null;
  });
  return starting;
}

export function stopCloudSync() {
  session?.stop();
  session = null;
  announce();
}

export const currentSession = () => session;

/** Restart under whichever user is now signed in (after switching Google accounts). */
export async function restartCloudSync() {
  if (!lastArgs) return null;
  stopCloudSync();
  return startCloudSync(lastArgs);
}
