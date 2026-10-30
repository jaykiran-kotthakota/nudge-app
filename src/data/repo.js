import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS } from '../core/settings';

const REMINDERS = 'nudge.reminders';
const DELIVERIES = 'nudge.deliveries';
const SETTINGS = 'nudge.settings';
const MAX_DELIVERIES = 500;
// A reminder delivered within 2 minutes of its scheduled time counts as on time.
const ON_TIME_MS = 2 * 60000;

export { DEFAULT_SETTINGS };


// Foreground UI, background tasks and notification actions all write here; serialize read-modify-write.
let lock = Promise.resolve();
const exclusive = (fn) => {
  const run = lock.then(fn, fn);
  lock = run.catch(() => {});
  return run;
};

/**
 * Local-first store. Every write is an idempotent upsert keyed by the device-generated id.
 * Deletes leave a tombstone so sync can propagate them; `all()` hides tombstones.
 */
export function createRepo(storage = AsyncStorage) {
  const read = async (key, fallback) => {
    try {
      const raw = await storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => storage.setItem(key, JSON.stringify(value));
  const listeners = new Set();
  const emit = (ids) => listeners.forEach((fn) => fn(ids));

  return {
    async all() {
      return Object.values(await read(REMINDERS, {})).filter((r) => !r.deleted);
    },
    async get(id) {
      const r = (await read(REMINDERS, {}))[id];
      return r && !r.deleted ? r : null;
    },
    /** Every reminder including tombstones, keyed by id (for sync). */
    raw() {
      return read(REMINDERS, {});
    },
    async upsert(r) {
      await exclusive(async () => {
        const map = await read(REMINDERS, {});
        map[r.id] = { ...r, updatedAt: new Date().toISOString() };
        await write(REMINDERS, map);
      });
      emit([r.id]);
    },
    async remove(id) {
      await exclusive(async () => {
        const map = await read(REMINDERS, {});
        map[id] = { id, deleted: true, completions: [], updatedAt: new Date().toISOString() };
        await write(REMINDERS, map);
      });
      emit([id]);
    },
    /** Replace local state with an already-merged map (sync); does not notify write listeners. */
    applyRemote(map) {
      return exclusive(() => write(REMINDERS, map));
    },
    /** Read-merge-write under the lock so a concurrent local edit can't be overwritten. Returns docs to push. */
    mergeRemote(remoteMap, mergeAll) {
      return exclusive(async () => {
        const { merged, toPush } = mergeAll(await read(REMINDERS, {}), remoteMap);
        await write(REMINDERS, merged);
        return toPush;
      });
    },
    /** Forget every reminder on this device (Google sign-out on a shared device). */
    clearReminders() {
      return exclusive(() => write(REMINDERS, {}));
    },
    /** Subscribe to local writes; returns an unsubscribe function. */
    onWrite(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async settings() {
      return { ...DEFAULT_SETTINGS, ...(await read(SETTINGS, {})) };
    },
    async saveSettings(patch) {
      await exclusive(async () => {
        await write(SETTINGS, { ...DEFAULT_SETTINGS, ...(await read(SETTINGS, {})), ...patch });
      });
      emit(['settings']);
    },
    /** @param {{key: string, scheduledAt: string, deliveredAt: string}[]} entries */
    logDeliveries(entries) {
      return exclusive(async () => {
        const log = await read(DELIVERIES, []);
        const seen = new Set(log.map((e) => e.key));
        const fresh = entries.filter((e) => !seen.has(e.key) && seen.add(e.key));
        if (fresh.length) await write(DELIVERIES, [...log, ...fresh].slice(-MAX_DELIVERIES));
      });
    },
    /** Share of deliveries in the last `days` that arrived on time, or null with no data. */
    async onTimeRate(days, now = new Date()) {
      const since = now.getTime() - days * 86400000;
      const recent = (await read(DELIVERIES, [])).filter((e) => new Date(e.deliveredAt).getTime() >= since);
      if (!recent.length) return null;
      const onTime = recent.filter((e) => new Date(e.deliveredAt) - new Date(e.scheduledAt) <= ON_TIME_MS).length;
      return onTime / recent.length;
    },
  };
}

export const repo = createRepo();
