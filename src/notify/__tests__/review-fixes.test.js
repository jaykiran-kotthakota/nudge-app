import AsyncStorage from '@react-native-async-storage/async-storage';
import { resync, handleAction } from '../engine';
import { createRepo } from '../../data/repo';
import { makeReminder } from '../../core/model';
import { nextOccurrence } from '../../core/time';
import { planAlerts, NAG_LADDER } from '../../core/planner';

const tz = 'UTC';
const now = new Date('2026-10-30T08:00:00Z');
const fake = (over = {}) => {
  const pending = new Map();
  return { budget: null, pending, pendingKeys: async () => [...pending.keys()], schedule: async (a) => pending.set(a.key, a), cancel: async (k) => pending.delete(k), presented: async () => [], ...over };
};
beforeEach(() => AsyncStorage.clear());

test('C2: concurrent upserts do not lose writes', async () => {
  const repo = createRepo();
  const rs = Array.from({ length: 10 }, (_, i) => makeReminder({ title: `r${i}` }));
  await Promise.all(rs.map((r) => repo.upsert(r)));
  expect(await repo.all()).toHaveLength(10);
});

test('I2: one failing schedule does not abort the rest', async () => {
  const repo = createRepo();
  await repo.upsert(makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T10:00', nag: false }));
  await repo.upsert(makeReminder({ title: 'b', tz, dueLocal: '2026-10-30T11:00', nag: false }));
  await repo.saveSettings({ planTomorrow: false });
  const a = fake();
  const base = a.schedule;
  a.schedule = async (x) => { if (x.title === 'a') throw new Error('alarm limit'); return base(x); };
  const res = await resync({ repo, adapter: a, now, zone: tz });
  expect([...a.pending.values()].map((x) => x.title)).toEqual(['b']);
  expect(res.failed).toBe(1);
});

test('I3: snoozing a not-yet-due reminder never makes it fire earlier', () => {
  const r = makeReminder({ title: 'x', tz, dueLocal: '2026-11-06T09:00', snoozedUntil: '2026-11-03T10:00:00.000Z' });
  expect(nextOccurrence(r, new Date('2026-11-03T09:00:00Z'), tz).toISOString()).toBe('2026-11-06T09:00:00.000Z');
});

test('I4: nag ladder keeps going past an hour', () => {
  expect(NAG_LADDER[NAG_LADDER.length - 1]).toBeGreaterThanOrEqual(240);
  const a = planAlerts([makeReminder({ title: 'x', tz, dueLocal: '2026-10-30T06:30' })], now, 1, tz, { digestTime: '08:30', planTomorrowTime: '21:00', planTomorrow: false });
  expect(a.length).toBeGreaterThan(0); // 90 min overdue still nags
});
