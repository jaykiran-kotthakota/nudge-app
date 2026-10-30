import { mergeAll } from './merge';
import { deviceTz } from '../core/model';

/**
 * @typedef {{
 *   pull(): Promise<Record<string, object>>,
 *   push(reminders: object[]): Promise<void>,
 *   subscribe(cb: (map: Record<string, object>) => void): () => void,
 *   setProfile(p: { tz: string, settings: object }): Promise<void>,
 * }} Remote
 */

/**
 * Two-way sync between the local repo and a Remote. Local stays the source of truth for the UI:
 * remote snapshots are merged in, local writes are pushed (debounced). Offline failures are
 * retried on the next write or snapshot. Returns { stop, flush }.
 */
export async function startSync({ repo, remote, onChange = () => {}, debounceMs = 1000 }) {
  const dirty = new Set();
  let timer = null;
  let running = Promise.resolve();
  const serial = (fn) => (running = running.then(fn).catch((e) => console.warn('sync', e?.code || e)));

  const pushProfile = async () => remote.setProfile({ tz: deviceTz(), settings: await repo.settings() });

  const reconcile = async (remoteMap) => {
    const { merged, toPush } = mergeAll(await repo.raw(), remoteMap);
    await repo.applyRemote(merged);
    if (toPush.length) await remote.push(toPush);
    toPush.forEach((r) => dirty.delete(r.id));
    onChange();
  };

  const pushDirty = async () => {
    const ids = [...dirty];
    if (!ids.length) return;
    const raw = await repo.raw();
    const docs = ids.map((id) => raw[id]).filter(Boolean);
    await remote.push(docs);
    ids.forEach((id) => dirty.delete(id));
  };

  const offWrite = repo.onWrite((ids) => {
    if (ids.includes('settings')) {
      serial(pushProfile);
      return;
    }
    ids.forEach((id) => dirty.add(id));
    clearTimeout(timer);
    timer = setTimeout(() => serial(pushDirty), debounceMs);
  });

  await serial(async () => {
    await pushProfile();
    await reconcile(await remote.pull());
  });
  const offRemote = remote.subscribe((map) => serial(() => reconcile(map)));

  return {
    stop() {
      clearTimeout(timer);
      offWrite();
      offRemote();
    },
    /** Push pending writes now and wait for in-flight work (tests, app background). */
    async flush() {
      clearTimeout(timer);
      await serial(pushDirty);
      await running;
    },
  };
}
