import { planAlerts, NAG_LADDER } from '../planner';
import { makeReminder } from '../model';

const tz = 'UTC';
const now = new Date('2026-10-30T08:00:00Z');
const opts = { digestTime: '08:30', planTomorrowTime: '21:00', planTomorrow: false };
const make = (o) => makeReminder({ title: 'Task', tz, ...o });
const mins = (a, b) => (b - a) / 60000;

test("nag ladder is [1,5,15,30,60,120,240]", () => {
  expect(NAG_LADDER).toEqual([1, 5, 15, 30, 60, 120, 240]);
});

test('normal reminder with nag → main + 7 nags', () => {
  const r = make({ dueLocal: '2026-10-30T10:00' });
  const a = planAlerts([r], now, 2, tz, opts);
  expect(a).toHaveLength(8);
  const main = new Date('2026-10-30T10:00:00Z');
  expect(a.map((x) => mins(main, x.fireAt))).toEqual([0, 1, 5, 15, 30, 60, 120, 240]);
  expect(a.map((x) => x.step)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(a[0]).toMatchObject({ reminderId: r.id, channel: 'nudge.default', title: 'Task' });
});

test('nag:false → single alert', () => {
  expect(planAlerts([make({ dueLocal: '2026-10-30T10:00', nag: false })], now, 2, tz, opts)).toHaveLength(1);
});

test('high priority uses nudge.high', () => {
  expect(planAlerts([make({ dueLocal: '2026-10-30T10:00', priority: 'high', nag: false })], now, 2, tz, opts)[0].channel).toBe('nudge.high');
});

test('overdue reminder keeps only its future nags', () => {
  const a = planAlerts([make({ dueLocal: '2026-10-30T07:50' })], now, 2, tz, opts);
  expect(a.map((x) => x.step)).toEqual([3, 4, 5, 6, 7]);
});

test('low reminders roll into one digest per day', () => {
  const lows = ['a', 'b', 'c'].map((t) => make({ title: t, dueLocal: '2026-10-30T15:00', priority: 'low' }));
  const a = planAlerts(lows, now, 1, tz, opts);
  expect(a).toHaveLength(1);
  expect(a[0]).toMatchObject({ key: 'digest:2026-10-30', channel: 'nudge.digest', body: '3 things today: a, b, c', reminderId: null });
  expect(a[0].fireAt.toISOString()).toBe('2026-10-30T08:30:00.000Z');
});

test('daily recurring with horizon 3 → 3 main alerts', () => {
  const r = make({ dueLocal: '2026-10-30T09:00', recurrence: { freq: 'daily', interval: 1 }, nag: false });
  expect(planAlerts([r], now, 3, tz, opts).map((x) => x.fireAt.toISOString())).toEqual([
    '2026-10-30T09:00:00.000Z', '2026-10-31T09:00:00.000Z', '2026-11-01T09:00:00.000Z',
  ]);
});

test('recurring occurrence done (doneThrough) is skipped', () => {
  const r = make({ dueLocal: '2026-10-30T09:00', recurrence: { freq: 'daily', interval: 1 }, nag: false, doneThrough: '2026-10-30T09:00:00.000Z' });
  expect(planAlerts([r], now, 2, tz, opts)[0].fireAt.toISOString()).toBe('2026-10-31T09:00:00.000Z');
});

test('snoozed reminder restarts ladder from snooze', () => {
  const r = make({ dueLocal: '2026-10-30T07:30', snoozedUntil: '2026-10-30T08:10:00.000Z' });
  const a = planAlerts([r], now, 1, tz, opts);
  expect(a[0].fireAt.toISOString()).toBe("2026-10-30T08:10:00.000Z");
  expect(a).toHaveLength(8);
});

test('done and undated reminders produce nothing', () => {
  expect(planAlerts([make({ dueLocal: '2026-10-30T10:00', status: 'done' }), make({})], now, 2, tz, opts)).toEqual([]);
});

test('plan-tomorrow prompt each evening when enabled', () => {
  const r = make({ dueLocal: '2026-10-31T10:00', nag: false });
  const a = planAlerts([r], now, 2, tz, { ...opts, planTomorrow: true });
  const plan = a.filter((x) => x.key.startsWith('plan:'));
  expect(plan.map((x) => x.key)).toEqual(['plan:2026-10-30', 'plan:2026-10-31']);
  expect(plan[0]).toMatchObject({ channel: 'nudge.digest', title: 'Plan tomorrow', body: '1 thing lined up. Add anything else?' });
  expect(plan[1].body).toBe('Nothing planned yet — add one thing.');
});

test('keys are deterministic and output sorted by time', () => {
  const rs = [make({ dueLocal: '2026-10-30T12:00' }), make({ dueLocal: '2026-10-30T09:00' })];
  const a = planAlerts(rs, now, 1, tz, opts);
  expect(planAlerts(rs, now, 1, tz, opts).map((x) => x.key)).toEqual(a.map((x) => x.key));
  expect([...a].sort((x, y) => x.fireAt - y.fireAt)).toEqual(a);
});
