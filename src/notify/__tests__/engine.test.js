import AsyncStorage from '@react-native-async-storage/async-storage';
import { resync, handleAction, recordDeliveries } from '../engine';
import { createRepo } from '../../data/repo';
import { makeReminder } from '../../core/model';

const tz = 'UTC';
const now = new Date('2026-10-30T08:00:00Z');

function fakeAdapter(budget = null) {
  const pending = new Map();
  return {
    budget,
    pending,
    pendingKeys: async () => [...pending.keys()],
    schedule: async (a) => { pending.set(a.key, a); },
    cancel: async (key) => { pending.delete(key); },
    presented: async () => [],
    capability: async () => ({ notifications: true, exactAlarms: true, batteryUnrestricted: true }),
  };
}

let repo;
beforeEach(async () => {
  await AsyncStorage.clear();
  repo = createRepo();
});

const ctx = (adapter, at = now) => ({ repo, adapter, now: at, zone: tz });

test('resync is idempotent', async () => {
  await repo.upsert(makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T10:00' }));
  const adapter = fakeAdapter();
  // main + 7 nags, plus a plan-tomorrow prompt on each of the 7 horizon days
  expect((await resync(ctx(adapter))).scheduled).toBe(8 + 7);
  expect(await resync(ctx(adapter))).toEqual({ scheduled: 0, cancelled: 0, failed: 0 });
});

test('editing time cancels old keys and schedules new', async () => {
  const r = makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T10:00', nag: false });
  await repo.upsert(r);
  const adapter = fakeAdapter();
  await resync(ctx(adapter));
  await repo.upsert({ ...r, dueLocal: '2026-10-30T11:00' });
  const res = await resync(ctx(adapter));
  expect(res).toEqual({ scheduled: 1, cancelled: 1, failed: 0 });
  expect([...adapter.pending.keys()].some((k) => k.includes('T11:00'))).toBe(true);
});

test('done cancels all pending nags of that reminder', async () => {
  const r = makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T07:59' });
  await repo.upsert(r);
  const adapter = fakeAdapter();
  await resync(ctx(adapter));
  const key = [...adapter.pending.keys()].find((k) => k.startsWith(r.id));
  await handleAction('done', key, ctx(adapter));
  expect([...adapter.pending.keys()].filter((k) => k.startsWith(r.id))).toEqual([]);
  const saved = await repo.get(r.id);
  expect(saved.status).toBe('done');
  expect(saved.completions).toHaveLength(1);
});

test('done on a recurring occurrence moves to next occurrence', async () => {
  const r = makeReminder({ title: 'h', tz, dueLocal: '2026-10-30T07:59', recurrence: { freq: 'daily', interval: 1 } });
  await repo.upsert(r);
  const adapter = fakeAdapter();
  await resync(ctx(adapter));
  const key = `${r.id}:2026-10-30T07:59:00.000Z:1`;
  await handleAction('done', key, ctx(adapter));
  const keys = [...adapter.pending.keys()].filter((k) => k.startsWith(r.id));
  expect(keys.every((k) => k.includes('2026-10-31') || k.includes('2026-11'))).toBe(true);
  expect((await repo.get(r.id)).status).toBe('open');
});

test('snooze10 restarts ladder at now+10m', async () => {
  const r = makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T07:59' });
  await repo.upsert(r);
  const adapter = fakeAdapter();
  await handleAction('snooze10', `${r.id}:x:0`, ctx(adapter));
  const mine = [...adapter.pending.values()].filter((a) => a.reminderId === r.id);
  expect(mine[0].fireAt.toISOString()).toBe('2026-10-30T08:10:00.000Z');
  expect(mine).toHaveLength(8);
});

test('tomorrow snoozes to 09:00 local tomorrow', async () => {
  const r = makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T07:59', nag: false });
  await repo.upsert(r);
  const adapter = fakeAdapter();
  await handleAction('tomorrow', `${r.id}:x:0`, ctx(adapter));
  expect((await repo.get(r.id)).snoozedUntil).toBe('2026-10-31T09:00:00.000Z');
});

test('reboot: empty OS queue is fully restored by resync', async () => {
  await repo.upsert(makeReminder({ title: 'a', tz, dueLocal: '2026-10-30T10:00' }));
  const a1 = fakeAdapter();
  await resync(ctx(a1));
  const a2 = fakeAdapter();
  await resync(ctx(a2));
  expect([...a2.pending.keys()].sort()).toEqual([...a1.pending.keys()].sort());
});

test('iOS budget caps queue and refills as time passes', async () => {
  for (let i = 0; i < 20; i++) await repo.upsert(makeReminder({ title: `r${i}`, tz, dueLocal: `2026-10-30T${String(9 + (i % 10)).padStart(2, '0')}:${i < 10 ? '00' : '30'}` }));
  const adapter = fakeAdapter(60);
  await resync(ctx(adapter));
  expect(adapter.pending.size).toBe(60);
  const later = new Date('2026-10-30T13:00:00Z');
  await resync(ctx(adapter, later));
  expect(adapter.pending.size).toBe(60);
  expect([...adapter.pending.values()].every((a) => a.fireAt > later)).toBe(true);
});

test('delivery log computes on-time rate', async () => {
  await recordDeliveries(repo, [
    { key: 'a', scheduledAt: '2026-10-30T08:00:00.000Z', deliveredAt: '2026-10-30T08:00:30.000Z' },
    { key: 'b', scheduledAt: '2026-10-30T08:00:00.000Z', deliveredAt: '2026-10-30T08:09:00.000Z' },
    { key: 'a', scheduledAt: '2026-10-30T08:00:00.000Z', deliveredAt: '2026-10-30T08:00:30.000Z' },
  ]);
  expect(await repo.onTimeRate(30, now)).toBe(0.5);
});
