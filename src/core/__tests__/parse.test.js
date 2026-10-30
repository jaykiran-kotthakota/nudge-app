import { parseQuickAdd } from '../parse';

// Friday 2026-10-30 10:00 in Kolkata
const now = new Date('2026-10-30T04:30:00Z');
const tz = 'Asia/Kolkata';
const p = (s) => parseQuickAdd(s, now, tz);

test('tomorrow 7pm', () => {
  expect(p('call mom tomorrow 7pm')).toMatchObject({ title: 'call mom', dueLocal: '2026-10-31T19:00', recurrence: null, priority: 'normal' });
});

test('every mon wed 6:30am', () => {
  expect(p('gym every mon wed 6:30am')).toMatchObject({
    title: 'gym', dueLocal: '2026-11-02T06:30', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] },
  });
});

test('!high and date without time defaults to 09:00', () => {
  expect(p('pay rent !high on 1st')).toMatchObject({ title: 'pay rent', dueLocal: '2026-11-01T09:00', priority: 'high' });
});

test('daily with no time defaults to 09:00 next', () => {
  expect(p('water plants daily')).toMatchObject({ title: 'water plants', dueLocal: '2026-10-31T09:00', recurrence: { freq: 'daily', interval: 1 } });
});

test('every day 8pm today', () => {
  expect(p('every day read 8pm')).toMatchObject({ title: 'read', dueLocal: '2026-10-30T20:00', recurrence: { freq: 'daily', interval: 1 } });
});

test('no date', () => {
  expect(p('buy milk')).toMatchObject({ title: 'buy milk', dueLocal: null, recurrence: null });
});

test('relative minutes', () => {
  expect(p('in 20 min stretch')).toMatchObject({ title: 'stretch', dueLocal: '2026-10-30T10:20' });
});

test('!low', () => {
  expect(p('tidy desk !low')).toMatchObject({ title: 'tidy desk', priority: 'low' });
});

test('empty title falls back to raw text', () => {
  expect(p('tomorrow 9am').title).toBe('tomorrow 9am');
});

test('every 3 days / every other day', () => {
  expect(p('water cactus every 3 days').recurrence).toEqual({ freq: 'daily', interval: 3 });
  expect(p('run every other day 7am').recurrence).toEqual({ freq: 'daily', interval: 2 });
});

test('every 2 weeks / every month', () => {
  expect(p('payday every 2 weeks').recurrence).toEqual({ freq: 'weekly', interval: 2 });
  expect(p('bills every month').recurrence).toEqual({ freq: 'monthly', interval: 1 });
});

test('2 days on 1 day off', () => {
  expect(p('workout 2 days on 1 day off 6am')).toMatchObject({ title: 'workout', recurrence: { freq: 'cycle', interval: 1, on: 2, off: 1 }, dueLocal: '2026-10-31T06:00' });
});
