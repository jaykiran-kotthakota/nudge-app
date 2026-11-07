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
