import { todayWidgetData, habitsWidgetData, nextUpWidgetData, MAX_ROWS } from '../data';
import { makeReminder } from '../../core/model';
import { groupReminders, currentOccurrenceKey } from '../../core/selectors';

const tz = 'UTC';
const now = new Date('2026-11-17T09:00:00Z');
const one = (o) => makeReminder({ title: 't', tz, ...o });

test('overdue first, then later today; done items not listed; counts match groupReminders', () => {
  const late = one({ id: 'late', title: 'late', dueLocal: '2026-11-17T15:00' });
  const over = one({ id: 'over', title: 'over', dueLocal: '2026-11-17T07:00', priority: 'high' });
  const done = one({ id: 'done', title: 'done', dueLocal: '2026-11-17T10:00', status: 'done', completions: ['2026-11-17T08:30:00Z'] });
  const list = [late, over, done];
  const d = todayWidgetData(list, now, tz);
  expect(d.items.map((i) => i.id)).toEqual(['over', 'late']);
  expect(d.items[0]).toMatchObject({ overdue: true, priority: 'high', title: 'over', key: currentOccurrenceKey(over, now, tz) });
  expect(d.items[1].overdue).toBe(false);
  expect(typeof d.items[1].time).toBe('string');
  const g = groupReminders(list, now, tz);
  expect(d.doneCount).toBe(g.doneToday.length);
  expect(d.totalCount).toBe(g.doneToday.length + g.overdue.length + g.today.length);
  expect(d.empty).toBe(false);
});

test('caps at 6 rows and reports the rest as more', () => {
  const list = Array.from({ length: 8 }, (_, i) => one({ dueLocal: `2026-11-17T1${i}:00` }));
  const d = todayWidgetData(list, now, tz);
  expect(MAX_ROWS).toBe(6);
  expect(d.items).toHaveLength(6);
  expect(d.more).toBe(2);
});

test('habits: only recurrences scheduled today; doneToday after completion today', () => {
  const daily = one({ id: 'daily', dueLocal: '2026-11-01T07:00', recurrence: { freq: 'daily', interval: 1 } });
  // 2026-11-17 is a Tuesday; Mon/Wed only is not scheduled today.
  const mw = one({ id: 'mw', dueLocal: '2026-11-02T07:00', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] } });
  const plain = one({ id: 'plain', dueLocal: '2026-11-17T12:00' });
  const doneDaily = one({ id: 'dd', dueLocal: '2026-11-01T08:00', recurrence: { freq: 'daily', interval: 1 }, completions: ['2026-11-16T08:05:00Z', '2026-11-17T08:05:00Z'], doneThrough: '2026-11-17T08:00:00.000Z' });
  const d = habitsWidgetData([daily, mw, plain, doneDaily], now, tz);
  expect(d.items.map((i) => i.id).sort()).toEqual(['daily', 'dd']);
  const dd = d.items.find((i) => i.id === 'dd');
  expect(dd.doneToday).toBe(true);
  expect(dd.streak).toBe(2);
  expect(d.items.find((i) => i.id === 'daily').doneToday).toBe(false);
  expect(d.empty).toBe(false);
});

test('next up with nothing upcoming', () => {
  expect(nextUpWidgetData([one({ status: 'done', dueLocal: '2026-11-17T12:00' })], now, tz)).toEqual({ next: null, countToday: 0 });
});

test('next up picks the soonest pending item', () => {
  const d = nextUpWidgetData([one({ id: 'b', title: 'B', dueLocal: '2026-11-17T15:00' }), one({ id: 'a', title: 'A', dueLocal: '2026-11-17T11:00' })], now, tz);
  expect(d.next).toMatchObject({ id: 'a', title: 'A' });
  expect(d.next.whenLabel).toMatch(/11:00 AM/);
  expect(d.countToday).toBe(2);
});

test('empty reminders give empty everywhere', () => {
  expect(todayWidgetData([], now, tz)).toMatchObject({ items: [], more: 0, empty: true });
  expect(habitsWidgetData([], now, tz)).toMatchObject({ items: [], more: 0, empty: true });
  expect(nextUpWidgetData([], now, tz)).toEqual({ next: null, countToday: 0 });
});
