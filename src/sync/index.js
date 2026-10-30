import { ensureUser, getServices } from './firebase';
import { firestoreRemote } from './remote';
import { startSync } from './engine';

let session = null;

/**
 * Start cloud sync if Firebase is configured and sign-in works; otherwise a no-op.
 * Returns { uid, remote, stop } or null.
 */
export async function startCloudSync({ repo, onChange }) {
  if (session) return session;
  const user = await ensureUser();
  if (!user) return null;
  const remote = firestoreRemote(getServices().db, user.uid);
  const engine = await startSync({ repo, remote, onChange });
  session = { uid: user.uid, user, remote, stop: engine.stop, flush: engine.flush };
  return session;
}

export function stopCloudSync() {
  session?.stop();
  session = null;
}

export const currentSession = () => session;
