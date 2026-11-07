import { nextOccurrence, localString } from './time';
import { habitStreak } from './selectors';

const DAY = 86400000;
const dayOf = (date, zone) => localString(date, zone).slice(0, 10);
const shift = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Days on which the habit is scheduled within [fromDay, toDay]. */
function scheduledDays(r, fromDay, toDay, zone) {
  const plain = { ...r, doneThrough: undefined, snoozedUntil: undefined, status: 'open' };
  const out = new Set();
  const until = new Date(Date.parse(`${shift(toDay, 1)}T12:00:00Z`));
  for (let occ = nextOccurrence(plain, new Date(Date.parse(`${shift(fromDay, -1)}T12:00:00Z`)), zone); occ && occ < until; occ = nextOccurrence(plain, occ, zone)) {
    const d = dayOf(occ, zone);
    if (d >= fromDay && d <= toDay) out.add(d);
  }
  return out;
}

/** Last `days` days (oldest first, ending today): { day, scheduled, done }. */
export function habitHistory(r, now, zone, days) {
  const today = dayOf(now, zone);
  const from = shift(today, -(days - 1));
  const sched = scheduledDays(r, from, today, zone);
  const done = new Set((r.completions || []).map((c) => dayOf(new Date(c), zone)));
  return Array.from({ length: days }, (_, i) => {
    const d = shift(from, i);
    return { day: d, scheduled: sched.has(d), done: done.has(d) };
  });
}

/** Tracker numbers for the habit page. */
export function habitStats(r, now, zone) {
  const year = habitHistory(r, now, zone, 365);
  let best = 0;
  let run = 0;
  for (const d of year) {
    if (!d.scheduled) continue;
    if (d.done) best = Math.max(best, ++run);
    else if (d.day !== year[year.length - 1].day) run = 0;
  }
  const last30 = year.slice(-30);
  const scheduled30 = last30.filter((d) => d.scheduled).length;
  const done30 = last30.filter((d) => d.scheduled && d.done).length;
  return {
    current: habitStreak(r, now, zone),
    best,
    rate30: scheduled30 ? Math.round((done30 / scheduled30) * 100) : 0,
    total: new Set((r.completions || []).map((c) => dayOf(new Date(c), zone))).size,
    doneToday: year[year.length - 1].done,
  };
}
