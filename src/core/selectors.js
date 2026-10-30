import { nextOccurrence, resolveLocal, localString } from './time';

const DAY = 86400000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayOf = (date, zone) => localString(date, zone).slice(0, 10);
const shiftDay = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const startOfDay = (day, zone) => new Date(resolveLocal(`${day}T00:00`, zone).getTime() - 1);

/** The occurrence that "counts" for today's list: from the start of today onward. */
export function currentOccurrence(r, now, zone) {
  return nextOccurrence(r, startOfDay(dayOf(now, zone), zone), zone);
}

export function currentOccurrenceKey(r, now, zone) {
  const occ = currentOccurrence(r, now, zone) || now;
  return `${r.id}:${occ.toISOString()}:0`;
}

const completedOn = (r, day, zone) => (r.completions || []).some((c) => dayOf(new Date(c), zone) === day);

/**
 * Buckets for the Today and Upcoming screens. Each item is { ...reminder, at: Date|null }.
 */
export function groupReminders(reminders, now, zone) {
  const today = dayOf(now, zone);
  const g = { overdue: [], today: [], doneToday: [], upcoming: {}, someday: [] };

  for (const r of reminders) {
    if (completedOn(r, today, zone)) g.doneToday.push({ ...r, at: null });
    if (r.status === 'done') continue;
    if (!r.dueLocal) {
      g.someday.push({ ...r, at: null });
      continue;
    }
    const at = r.recurrence ? currentOccurrence(r, now, zone) : nextOccurrence(r, now, zone);
    if (!at) continue;
    const item = { ...r, at };
    const day = dayOf(at, zone);
    if (at <= now) g.overdue.push(item);
    else if (day === today) g.today.push(item);
    else (g.upcoming[day] = g.upcoming[day] || []).push(item);
  }

  const byAt = (a, b) => a.at - b.at;
  g.overdue.sort(byAt);
  g.today.sort(byAt);
  Object.values(g.upcoming).forEach((list) => list.sort(byAt));
  g.upcoming = Object.fromEntries(Object.entries(g.upcoming).sort(([a], [b]) => a.localeCompare(b)));
  g.someday.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return g;
}

const completionDays = (reminders, zone) =>
  new Set(reminders.flatMap((r) => (r.completions || []).map((c) => dayOf(new Date(c), zone))));

/** Consecutive days (ending today, or yesterday if today has none yet) with at least one completion. */
export function dayStreak(reminders, now, zone) {
  const days = completionDays(reminders, zone);
  let day = dayOf(now, zone);
  if (!days.has(day)) day = shiftDay(day, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = shiftDay(day, -1);
  }
  return n;
}

/** Completions per day for the last 7 days, oldest first. */
export function weekActivity(reminders, now, zone) {
  const today = dayOf(now, zone);
  const counts = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [shiftDay(today, i - 6), 0]));
  for (const r of reminders) {
    for (const c of r.completions || []) {
      const d = dayOf(new Date(c), zone);
      if (d in counts) counts[d]++;
    }
  }
  return Object.values(counts);
}

/** Consecutive completed occurrences of a habit, not breaking on today's still-pending one. */
export function habitStreak(r, now, zone) {
  if (!r.recurrence) return 0;
  const plain = { ...r, doneThrough: undefined, snoozedUntil: undefined, status: 'open' };
  const days = [];
  for (let occ = nextOccurrence(plain, new Date(now.getTime() - 120 * DAY), zone); occ && occ <= now; occ = nextOccurrence(plain, occ, zone)) {
    days.push(dayOf(occ, zone));
  }
  const today = dayOf(now, zone);
  let n = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (completedOn(r, days[i], zone)) n++;
    else if (days[i] !== today) break;
  }
  return n;
}

/** 'YYYY-MM-DDTHH:mm' → 'Sat, 31 Oct · 7:00 PM' */
export function formatDue(local) {
  if (!local) return 'No date';
  const d = new Date(`${local}:00Z`);
  const h = d.getUTCHours();
  const time = `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} · ${time}`;
}

export const formatTime = (date, zone) => formatDue(localString(date, zone)).split(' · ')[1];
export const formatDayHeading = (day) => formatDue(`${day}T00:00`).split(' · ')[0];
export const describeRecurrence = (rec) => {
  if (!rec) return null;
  const n = rec.interval || 1;
  if (rec.freq === 'cycle') return `${rec.on} day${rec.on === 1 ? '' : 's'} on, ${rec.off} off`;
  if (rec.freq === 'daily') return n === 1 ? 'Every day' : n === 2 ? 'Every other day' : `Every ${n} days`;
  if (rec.freq === 'monthly') return n === 1 ? 'Every month' : `Every ${n} months`;
  if (rec.byWeekday?.length) return `Every ${rec.byWeekday.map((d) => WEEKDAYS[d]).join(', ')}`;
  return n === 1 ? 'Every week' : `Every ${n} weeks`;
};
