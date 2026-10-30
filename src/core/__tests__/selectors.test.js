import { groupReminders, dayStreak, weekActivity, habitStreak, formatDue, currentOccurrenceKey } from '../selectors';
import { makeReminder } from '../model';

const tz = 'UTC';
const now = new Date('2026-10-30T12:00:00Z');
const make = (o) => makeReminder({ title: 't', tz, ...o });

test('groups overdue / today / done today / upcoming / someday', () => {
  const rs = [
    make({ title: 'late', dueLocal: '2026-10-30T09:00' }),
    make({ title: 'yesterday', dueLocal: '2026-10-29T09:00' }),
    make({ title: 'later', dueLocal: '2026-10-30T18:00' }),
    make({ title: 'fin', dueLocal: '2026-10-30T08:00', status: 'done', completions: ['2026-10-30T08:05:00.000Z'] }),
    make({ title: 'sat', dueLocal: '2026-10-31T10:00' }),
    make({ title: 'whenever' }),
  ];
  const g = groupReminders(rs, now, tz);
  expect(g.overdue.map((x) => x.title)).toEqual(['yesterday', 'late']);
  expect(g.today.map((x) => x.title)).toEqual(['later']);
  expect(g.doneToday.map((x) => x.title)).toEqual(['fin']);
  expect(Object.keys(g.upcoming)).toEqual(['2026-10-31']);
  expect(g.someday.map((x) => x.title)).toEqual(['whenever']);
});

test('recurring habit due today appears in today until its occurrence is done', () => {
  const h = make({ title: 'h', dueLocal: '2026-10-01T20:00', recurrence: { freq: 'daily', interval: 1 } });
  expect(groupReminders([h], now, tz).today.map((x) => x.title)).toEqual(['h']);
  const done = { ...h, doneThrough: '2026-10-30T20:00:00.000Z', completions: ['2026-10-30T11:00:00.000Z'] };
  const g = groupReminders([done], now, tz);
  expect(g.today).toEqual([]);
  expect(g.doneToday.map((x) => x.title)).toEqual(['h']);
});

test('day streak counts consecutive days with a completion, ending today or yesterday', () => {
  const r = make({ completions: ['2026-10-27T10:00:00Z', '2026-10-28T10:00:00Z', '2026-10-29T10:00:00Z'] });
  expect(dayStreak([r], now, tz)).toBe(3);
  expect(dayStreak([{ ...r, completions: [...r.completions, '2026-10-30T09:00:00Z'] }], now, tz)).toBe(4);
  expect(dayStreak([make({ completions: ['2026-10-27T10:00:00Z'] })], now, tz)).toBe(0);
});

test('week activity: 7 counts, oldest first, today last', () => {
  const r = make({ completions: ['2026-10-30T09:00:00Z', '2026-10-30T10:00:00Z', '2026-10-24T10:00:00Z'] });
  expect(weekActivity([r], now, tz)).toEqual([1, 0, 0, 0, 0, 0, 2]);
});

test('habit streak counts consecutive completed occurrence days', () => {
  const h = make({ dueLocal: '2026-10-01T20:00', recurrence: { freq: 'daily', interval: 1 }, completions: ['2026-10-28T20:01:00Z', '2026-10-29T20:01:00Z'] });
  expect(habitStreak(h, now, tz)).toBe(2);
});

test('formatDue', () => {
  expect(formatDue('2026-10-31T19:00')).toBe('Sat, 31 Oct · 7:00 PM');
  expect(formatDue('2026-11-02T09:05')).toBe('Mon, 2 Nov · 9:05 AM');
  expect(formatDue(null)).toBe('No date');
});

test('currentOccurrenceKey targets the occurrence due today for habits', () => {
  const h = make({ id: 'h1', dueLocal: '2026-10-01T09:00', recurrence: { freq: 'daily', interval: 1 } });
  expect(currentOccurrenceKey(h, now, tz)).toBe('h1:2026-10-30T09:00:00.000Z:0');
});

test('describeRecurrence covers intervals and cycles', () => {
  const { describeRecurrence } = require('../selectors');
  expect(describeRecurrence({ freq: 'daily', interval: 3 })).toBe('Every 3 days');
  expect(describeRecurrence({ freq: 'daily', interval: 2 })).toBe('Every other day');
  expect(describeRecurrence({ freq: 'weekly', interval: 2 })).toBe('Every 2 weeks');
  expect(describeRecurrence({ freq: 'weekly', interval: 1, byWeekday: [1, 4] })).toBe('Every Mon, Thu');
  expect(describeRecurrence({ freq: 'cycle', interval: 1, on: 2, off: 1 })).toBe('2 days on, 1 off');
});
