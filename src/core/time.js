import { fromZonedTime } from 'date-fns-tz';

const DAY = 86400000;

// Wall-clock strings are handled as naive UTC dates so calendar stepping never sees DST.
const naive = (local) => new Date(`${local}:00Z`);
const toLocalString = (d) => d.toISOString().slice(0, 16);

/** Resolve a wall-clock 'YYYY-MM-DDTHH:mm' in an IANA zone to an instant. */
export const resolveLocal = (local, zone) => fromZonedTime(`${local}:00`, zone);

function addMonths(d, n) {
  const day = d.getUTCDate();
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1, d.getUTCHours(), d.getUTCMinutes()));
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  return r;
}

// Yields wall-clock occurrences (naive dates) starting near `fromNaive`.
function* occurrences(base, rec, fromNaive) {
  const interval = Math.max(1, rec.interval || 1);
  if (rec.freq === 'monthly') {
    for (let k = 0; ; k += interval) yield addMonths(base, k);
  }
  const days = Math.max(0, Math.floor((fromNaive - base) / DAY) - 7);
  if (rec.freq === 'cycle') {
    // e.g. 2 days on, 1 day off: active on the first `on` days of every (on + off)-day block
    const period = Math.max(1, (rec.on || 1) + (rec.off || 0));
    for (let k = days; ; k++) if (k % period < (rec.on || 1)) yield new Date(base.getTime() + k * DAY);
  }
  if (rec.freq === 'daily') {
    for (let k = Math.floor(days / interval) * interval; ; k += interval) yield new Date(base.getTime() + k * DAY);
  }
  // weekly: every day whose weekday is selected, in weeks that match the interval
  const weekdays = rec.byWeekday?.length ? rec.byWeekday : [base.getUTCDay()];
  for (let k = days; ; k++) {
    const d = new Date(base.getTime() + k * DAY);
    if (Math.floor(k / 7) % interval === 0 && weekdays.includes(d.getUTCDay())) yield d;
  }
}

/**
 * Next instant this reminder should fire strictly after `after`.
 * Non-recurring reminders return their (possibly past) instant so callers can show them as overdue.
 * @returns {Date|null}
 */
export function nextOccurrence(r, after, deviceZone) {
  if (r.status === 'done' || !r.dueLocal) return null;
  // Recurring occurrences at or before doneThrough were already completed.
  if (r.doneThrough && new Date(r.doneThrough) > after) after = new Date(r.doneThrough);
  const zone = r.tzMode === 'fixed' ? r.tz : deviceZone;
  if (r.snoozedUntil && new Date(r.snoozedUntil) > after) {
    // A snooze only ever pushes a reminder later, never earlier than its scheduled time.
    const snooze = new Date(r.snoozedUntil);
    const regular = nextOccurrence({ ...r, snoozedUntil: undefined }, after, deviceZone);
    return regular && regular > snooze ? regular : snooze;
  }
  if (!r.recurrence) return resolveLocal(r.dueLocal, zone);

  const base = naive(r.dueLocal);
  const fromNaive = naive(toLocalString(after));
  let guard = 0;
  for (const occ of occurrences(base, r.recurrence, fromNaive)) {
    if (occ < base) continue;
    const at = resolveLocal(toLocalString(occ), zone);
    if (at > after) return at;
    if (++guard > 5000) return null;
  }
  return null;
}

/** Wall-clock string for an instant in a zone, e.g. for "tomorrow 09:00". */
export function localString(date, zone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).reduce((a, p) => ({ ...a, [p.type]: p.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
