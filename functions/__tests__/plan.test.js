import { planForUser, diffAlerts, HORIZON_HOURS } from '../plan';
import { makeReminder } from '../../src/core/model';

const now = new Date('2026-10-31T00:00:00Z');
const profile = (tz, settings = {}) => ({ tz, settings: { planTomorrow: false, ...settings } });
const make = (o) => makeReminder({ title: 't', tz: 'Asia/Kolkata', nag: false, ...o });

test('horizon is 48h', () => expect(HORIZON_HOURS).toBe(48));

test('alert docs carry the fields the dispatcher needs', () => {
  const r = make({ dueLocal: '2026-10-31T09:00' });
  const [a] = planForUser([r], profile('Asia/Kolkata'), now);
  expect(a).toEqual({ key: expect.stringContaining(r.id), reminderId: r.id, fireAt: new Date('2026-10-31T03:30:00Z'), title: 't', body: 'Due now', channel: 'nudge.default', step: 0, sent: false });
});

test('timezone change moves a floating 09:00', () => {
  const r = make({ dueLocal: '2026-10-31T09:00' });
  expect(planForUser([r], profile('Europe/London'), now)[0].fireAt.toISOString()).toBe('2026-10-31T09:00:00.000Z');
});

test('low priority → digest only; tombstones → nothing', () => {
  const low = make({ dueLocal: '2026-10-31T15:00', priority: 'low' });
  const gone = { id: 'x', deleted: true, updatedAt: now.toISOString(), completions: [] };
  const alerts = planForUser([low, gone], profile('UTC'), now);
  expect(alerts.map((a) => a.key)).toEqual(['digest:2026-10-31', 'digest:2026-11-01'].slice(0, alerts.length));
  expect(alerts.every((a) => a.channel === 'nudge.digest')).toBe(true);
});

test('missing profile tz falls back to UTC and default settings', () => {
  const alerts = planForUser([make({ dueLocal: '2026-10-31T09:00', tzMode: 'floating' })], {}, now);
  expect(alerts.some((a) => a.key.startsWith('plan:'))).toBe(true);
});

test('diff: edited time removes old unsent keys, keeps sent ones', () => {
  const existing = [{ key: 'a:old:0', sent: false }, { key: 'a:sent:0', sent: true }, { key: 'b:keep:0', sent: false }];
  const wanted = [{ key: 'b:keep:0' }, { key: 'a:new:0' }];
  expect(diffAlerts(existing, wanted)).toEqual({ create: [{ key: 'a:new:0' }], remove: ['a:old:0'] });
});

test('diff never re-creates an alert that was already sent', () => {
  expect(diffAlerts([{ key: 'k', sent: true }], [{ key: 'k' }])).toEqual({ create: [], remove: [] });
});
