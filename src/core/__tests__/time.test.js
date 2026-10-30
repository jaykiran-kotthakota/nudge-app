import { nextOccurrence } from '../time';
import { makeReminder } from '../model';

const make = (o) => makeReminder({ title: 't', ...o });

test('floating 09:00 fires at 09:00 in the device tz', () => {
  const r = make({ dueLocal: '2026-11-02T09:00', tz: 'Asia/Kolkata', tzMode: 'floating' });
  expect(nextOccurrence(r, new Date('2026-11-01T00:00Z'), 'America/New_York').toISOString())
    .toBe('2026-11-02T14:00:00.000Z');
});

test('fixed instant ignores device tz', () => {
  const r = make({ dueLocal: '2026-11-02T09:00', tz: 'Asia/Kolkata', tzMode: 'fixed' });
  expect(nextOccurrence(r, new Date('2026-11-01T00:00Z'), 'America/New_York').toISOString())
    .toBe('2026-11-02T03:30:00.000Z');
});

test('daily floating 09:00 across US DST end fires at 09:00 local', () => {
  const r = make({ dueLocal: '2026-10-31T09:00', tz: 'America/New_York', tzMode: 'floating', recurrence: { freq: 'daily', interval: 1 } });
  expect(nextOccurrence(r, new Date('2026-10-31T13:00:01Z'), 'America/New_York').toISOString())
    .toBe('2026-11-01T14:00:00.000Z');
});

test('daily floating 09:00 across US DST start fires at 09:00 local', () => {
  const r = make({ dueLocal: '2026-03-07T09:00', tz: 'America/New_York', tzMode: 'floating', recurrence: { freq: 'daily', interval: 1 } });
  expect(nextOccurrence(r, new Date('2026-03-07T14:00:01Z'), 'America/New_York').toISOString())
    .toBe('2026-03-08T13:00:00.000Z');
});

test('weekly byWeekday [1,3] from Tuesday returns Wednesday', () => {
  // 2026-11-03 is a Tuesday
  const r = make({ dueLocal: '2026-11-02T07:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] } });
  expect(nextOccurrence(r, new Date('2026-11-03T12:00Z'), 'UTC').toISOString()).toBe('2026-11-04T07:00:00.000Z');
});

test('monthly recurrence advances one month', () => {
  const r = make({ dueLocal: '2026-10-01T09:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'monthly', interval: 1 } });
  expect(nextOccurrence(r, new Date('2026-10-30T00:00Z'), 'UTC').toISOString()).toBe('2026-11-01T09:00:00.000Z');
});

test('past non-recurring still returns its instant (overdue), done returns null', () => {
  const r = make({ dueLocal: '2026-10-01T09:00', tz: 'UTC', tzMode: 'floating' });
  expect(nextOccurrence(r, new Date('2026-10-30T00:00Z'), 'UTC').toISOString()).toBe('2026-10-01T09:00:00.000Z');
  expect(nextOccurrence({ ...r, status: 'done' }, new Date('2026-10-30T00:00Z'), 'UTC')).toBeNull();
});

test('no due date returns null', () => {
  expect(nextOccurrence(make({ dueLocal: null }), new Date(), 'UTC')).toBeNull();
});

test('snoozedUntil later than the due time pushes it back', () => {
  const r = make({ dueLocal: '2026-11-01T08:00', tz: 'UTC', tzMode: 'floating', snoozedUntil: '2026-11-01T10:00:00.000Z' });
  expect(nextOccurrence(r, new Date('2026-11-01T00:00Z'), 'UTC').toISOString()).toBe('2026-11-01T10:00:00.000Z');
});

test('makeReminder assigns uuid and defaults', () => {
  const r = makeReminder({ title: 'x' });
  expect(r.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(r).toMatchObject({ priority: 'normal', nag: true, status: 'open', tzMode: 'floating', recurrence: null });
});

test('every 3 days', () => {
  const r = make({ dueLocal: '2026-10-30T09:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'daily', interval: 3 } });
  expect(nextOccurrence(r, new Date('2026-10-30T10:00Z'), 'UTC').toISOString()).toBe('2026-11-02T09:00:00.000Z');
});

test('cycle 2 days on, 1 day off', () => {
  const r = make({ dueLocal: '2026-10-30T09:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'cycle', interval: 1, on: 2, off: 1 } });
  const seq = [];
  let at = new Date('2026-10-30T00:00Z');
  for (let i = 0; i < 4; i++) { at = nextOccurrence(r, at, 'UTC'); seq.push(at.toISOString().slice(0, 10)); }
  expect(seq).toEqual(['2026-10-30', '2026-10-31', '2026-11-02', '2026-11-03']);
});
