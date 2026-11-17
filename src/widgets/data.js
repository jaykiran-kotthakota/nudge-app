import { groupReminders, currentOccurrenceKey, habitStreak, formatTime, formatDue } from '../core/selectors';
import { habitHistory } from '../core/habitStats';
import { localString } from '../core/time';

/** Rows per list widget before "+N more". */
export const MAX_ROWS = 6;

const cap = (list) => ({ items: list.slice(0, MAX_ROWS), more: Math.max(0, list.length - MAX_ROWS) });

/** Today widget: overdue first, then today's by time. */
export function todayWidgetData(reminders, now, tz) {
  const g = groupReminders(reminders, now, tz);
  const rows = [...g.overdue, ...g.today].map((r) => ({
    id: r.id,
    key: currentOccurrenceKey(r, now, tz),
    title: r.title,
    time: formatTime(r.at, tz),
    overdue: r.at <= now,
    priority: r.priority,
  }));
  const doneCount = g.doneToday.length;
  return { ...cap(rows), doneCount, totalCount: doneCount + rows.length, empty: rows.length === 0 && doneCount === 0 };
}

/** Habits widget: recurring reminders scheduled today, with streaks. */
export function habitsWidgetData(reminders, now, tz) {
  const rows = reminders
    .filter((r) => r.recurrence && r.status !== 'done' && r.dueLocal && habitHistory(r, now, tz, 1)[0].scheduled)
    .map((r) => {
      const [today] = habitHistory(r, now, tz, 1);
      return {
        id: r.id,
        key: currentOccurrenceKey(r, now, tz),
        title: r.title,
        time: formatTime(new Date(`${today.day}T${r.dueLocal.slice(11)}:00Z`), 'UTC'),
        doneToday: today.done,
        streak: habitStreak(r, now, tz),
        at: r.dueLocal.slice(11),
      };
    })
    .sort((a, b) => Number(a.doneToday) - Number(b.doneToday) || a.at.localeCompare(b.at))
    .map(({ at, ...row }) => row);
  return { ...cap(rows), empty: rows.length === 0 };
}

/** Next-up widget: the soonest pending dated reminder. */
export function nextUpWidgetData(reminders, now, tz) {
  const g = groupReminders(reminders, now, tz);
  const pending = [...g.overdue, ...g.today, ...Object.values(g.upcoming).flat()];
  const n = pending[0];
  const today = localString(now, tz).slice(0, 10);
  const next = n
    ? { id: n.id, title: n.title, whenLabel: localString(n.at, tz).slice(0, 10) === today ? formatTime(n.at, tz) : formatDue(localString(n.at, tz)) }
    : null;
  return { next, countToday: g.overdue.length + g.today.length };
}
