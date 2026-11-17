import { habitHistory, habitStats } from '../habitStats';
import { makeReminder } from '../model';

const tz = 'UTC';
const now = new Date('2026-11-07T12:00:00Z'); // Saturday
const day = (d) => `2026-11-${String(d).padStart(2, '0')}T08:00:00.000Z`;
const habit = (o) => makeReminder({ title: 'h', tz, dueLocal: '2026-10-01T07:00', recurrence: { freq: 'daily', interval: 1 }, ...o });

test('history marks each day scheduled / done, oldest first, ending today', () => {
  const h = habitHistory(habit({ completions: [day(5), day(6)] }), now, tz, 7);
  expect(h.map((d) => d.day)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']);
  expect(h.map((d) => d.done)).toEqual([false, false, false, false, true, true, false]);
  expect(h.every((d) => d.scheduled)).toBe(true);
});

test('weekly habit: only its weekdays are scheduled', () => {
  const h = habitHistory(habit({ recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3, 5] } }), now, tz, 7);
  expect(h.filter((d) => d.scheduled).map((d) => d.day)).toEqual(['2026-11-02', '2026-11-04', '2026-11-06']);
});

test('days before the habit started are not scheduled', () => {
  const h = habitHistory(habit({ dueLocal: '2026-11-05T07:00' }), now, tz, 7);
  expect(h.filter((d) => d.scheduled).map((d) => d.day)).toEqual(['2026-11-05', '2026-11-06', '2026-11-07']);
});

test('stats: current streak, best streak, 30-day rate, totals', () => {
  const completions = [1, 2, 3, 4, 6, 7].map(day).concat(['2026-10-20T08:00:00.000Z']);
  expect(habitStats(habit({ completions }), now, tz)).toEqual({ current: 2, best: 4, rate30: Math.round((7 / 30) * 100), total: 7, doneToday: true });
});

test('stats: today still pending does not break the current streak', () => {
  expect(habitStats(habit({ completions: [day(5), day(6)] }), now, tz)).toMatchObject({ current: 2, doneToday: false });
});

describe('habitMonth', () => {
  const { habitMonth } = require('../habitStats');
  const today = new Date('2026-11-17T12:00:00Z');
  const nov = (d) => `2026-11-${String(d).padStart(2, '0')}T08:00:00.000Z`;
  const cells = (m) => m.weeks.flat().filter((c) => c.day);

  test('daily habit, Nov 2026, today the 17th, done Nov 1-10', () => {
    const m = habitMonth(habit({ completions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(nov) }), 2026, 10, today, tz);
    expect(m.label).toBe('November 2026');
    expect(m).toMatchObject({ scheduled: 17, done: 10, rate: 59 });
    const future = cells(m).filter((c) => c.future).map((c) => c.day);
    expect(future[0]).toBe('2026-11-18');
    expect(future).toHaveLength(13);
  });

  test('weeks start on Sunday; Nov 1 2026 is the first cell; padding is null', () => {
    const m = habitMonth(habit(), 2026, 10, today, tz);
    expect(m.weeks[0][0].day).toBe('2026-11-01');
    m.weeks.forEach((w) => expect(w).toHaveLength(7));
    expect(m.weeks.length).toBeGreaterThanOrEqual(4);
    expect(m.weeks.length).toBeLessThanOrEqual(6);
    expect(m.weeks[m.weeks.length - 1].filter((c) => c.day === null).length).toBe(5); // Nov 29 Sun, Nov 30 Mon
  });

  test('Mon/Wed/Fri habit: only those weekdays are scheduled', () => {
    const m = habitMonth(habit({ recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3, 5] } }), 2026, 10, today, tz);
    const dows = new Set(cells(m).filter((c) => c.scheduled).map((c) => new Date(`${c.day}T12:00:00Z`).getUTCDay()));
    expect([...dows].sort()).toEqual([1, 3, 5]);
  });

  test('a past month has no future days and no scheduled days with zero rate', () => {
    const m = habitMonth(habit({ dueLocal: '2026-11-05T07:00' }), 2026, 9, today, tz);
    expect(m.label).toBe('October 2026');
    expect(m).toMatchObject({ scheduled: 0, done: 0, rate: 0 });
    expect(cells(m).some((c) => c.future)).toBe(false);
  });
});
