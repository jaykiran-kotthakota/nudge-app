import AsyncStorage from '@react-native-async-storage/async-storage';

const REMINDERS = 'nudge.reminders';
const DELIVERIES = 'nudge.deliveries';
const SETTINGS = 'nudge.settings';
const MAX_DELIVERIES = 500;
// A reminder delivered within 2 minutes of its scheduled time counts as on time.
const ON_TIME_MS = 2 * 60000;

export const DEFAULT_SETTINGS = {
  digestTime: '08:30',
  planTomorrowTime: '21:00',
  planTomorrow: true,
  defaultNag: true,
};

const read = async (key, fallback) => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => AsyncStorage.setItem(key, JSON.stringify(value));

// Foreground UI, background tasks and notification actions all write here; serialize read-modify-write.
let lock = Promise.resolve();
const exclusive = (fn) => {
  const run = lock.then(fn, fn);
  lock = run.catch(() => {});
  return run;
};

/** Local-first store. Every write is an idempotent upsert keyed by the device-generated id. */
export function createRepo() {
  return {
    async all() {
      return Object.values(await read(REMINDERS, {}));
    },
    async get(id) {
      return (await read(REMINDERS, {}))[id] || null;
    },
    upsert(r) {
      return exclusive(async () => {
      const map = await read(REMINDERS, {});
      map[r.id] = { ...r, updatedAt: new Date().toISOString() };
      await write(REMINDERS, map);
      });
    },
    remove(id) {
      return exclusive(async () => {
      const map = await read(REMINDERS, {});
      delete map[id];
      await write(REMINDERS, map);
      });
    },
    async settings() {
      return { ...DEFAULT_SETTINGS, ...(await read(SETTINGS, {})) };
    },
    saveSettings(patch) {
      return exclusive(async () => {
      await write(SETTINGS, { ...DEFAULT_SETTINGS, ...(await read(SETTINGS, {})), ...patch });
      });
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
