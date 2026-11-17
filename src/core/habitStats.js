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

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * One calendar month for the habit page: Sunday-first weeks, padding days null.
 * Days after today are `future` and never count toward scheduled/done/rate.
 */
export function habitMonth(r, year, month0, now, zone) {
  const pad = (n) => String(n).padStart(2, '0');
  const first = `${year}-${pad(month0 + 1)}-01`;
  const daysInMonth = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  const last = `${year}-${pad(month0 + 1)}-${pad(daysInMonth)}`;
  const today = dayOf(now, zone);
  const sched = scheduledDays(r, first, last, zone);
  const doneDays = new Set((r.completions || []).map((c) => dayOf(new Date(c), zone)));

  const cells = Array(new Date(`${first}T12:00:00Z`).getUTCDay()).fill(null).map(() => ({ day: null, scheduled: false, done: false, future: false }));
  let scheduled = 0;
  let done = 0;
  for (let i = 0; i < daysInMonth; i++) {
    const day = shift(first, i);
    const cell = { day, scheduled: sched.has(day), done: doneDays.has(day), future: day > today };
    if (!cell.future && cell.scheduled) {
      scheduled++;
      if (cell.done) done++;
    }
    cells.push(cell);
  }
  while (cells.length % 7) cells.push({ day: null, scheduled: false, done: false, future: false });
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { label: `${MONTH_NAMES[month0]} ${year}`, weeks, done, scheduled, rate: scheduled ? Math.round((done / scheduled) * 100) : 0 };
}
