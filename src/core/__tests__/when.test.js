import { applyWhen } from '../when';

const tz = 'UTC';
const now = new Date('2026-11-07T10:00:00Z'); // Saturday 10:00
const parsed = (o) => ({ title: 't', dueLocal: null, recurrence: null, priority: 'normal', ...o });

test('no picks → parsed unchanged', () => {
  const p = parsed({ dueLocal: '2026-11-08T09:00' });
  expect(applyWhen(p, {}, now, tz)).toBe(p);
});

test('picked time only, still ahead today → today at that time', () => {
  expect(applyWhen(parsed(), { time: '18:30' }, now, tz).dueLocal).toBe('2026-11-07T18:30');
});

test('picked time only, already passed today → tomorrow', () => {
  expect(applyWhen(parsed(), { time: '08:00' }, now, tz).dueLocal).toBe('2026-11-08T08:00');
});

test('picked time keeps the typed date', () => {
  expect(applyWhen(parsed({ dueLocal: '2026-11-12T09:00' }), { time: '07:15' }, now, tz).dueLocal).toBe('2026-11-12T07:15');
});

test('picked date only keeps the typed time, or 09:00', () => {
  expect(applyWhen(parsed({ dueLocal: '2026-11-08T21:00' }), { date: '2026-11-20' }, now, tz).dueLocal).toBe('2026-11-20T21:00');
  expect(applyWhen(parsed(), { date: '2026-11-20' }, now, tz).dueLocal).toBe('2026-11-20T09:00');
});

test('habit (recurring) with a picked time starts at the next matching day', () => {
  const p = parsed({ recurrence: { freq: 'weekly', interval: 1, byWeekday: [1] }, dueLocal: '2026-11-09T09:00' });
  expect(applyWhen(p, { time: '06:45' }, now, tz).dueLocal).toBe('2026-11-09T06:45');
  const daily = parsed({ recurrence: { freq: 'daily', interval: 1 }, dueLocal: '2026-11-08T09:00' });
  expect(applyWhen(daily, { time: '20:00' }, now, tz).dueLocal).toBe('2026-11-07T20:00');
});
