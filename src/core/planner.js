import { nextOccurrence, resolveLocal, localString } from './time';

// Escalating repeats, then a long tail so an ignored reminder isn't silently dropped after an hour.
export const NAG_LADDER = [1, 5, 15, 30, 60, 120, 240];
const MIN = 60000;
// Nags run up to 60 min after the main alert, so look back that far for alerts still pending.
const LOOKBACK = (NAG_LADDER[NAG_LADDER.length - 1] + 1) * MIN;

/**
 * @typedef {{ key: string, reminderId: string|null, fireAt: Date, step: number,
 *   channel: 'nudge.high'|'nudge.default'|'nudge.digest', title: string, body: string }} PlannedAlert
 * @typedef {{ digestTime: string, planTomorrowTime: string, planTomorrow: boolean }} PlanOptions
 */

const nagBody = (step) => (step === 0 ? 'Due now' : `Still on your list · nudge ${step} of ${NAG_LADDER.length}`);

function occurrencesWithin(r, from, until, zone) {
  if (!r.recurrence) {
    // One-off: a single instant (the snooze, if active), possibly overdue.
    const occ = nextOccurrence(r, from, zone);
    return occ && occ > from && occ <= until ? [occ] : [];
  }
  const out = [];
  for (let occ = nextOccurrence(r, from, zone); occ && occ <= until; occ = nextOccurrence(r, occ, zone)) out.push(occ);
  return out;
}

function datesInHorizon(now, horizonDays, zone) {
  const first = new Date(`${localString(now, zone).slice(0, 10)}T00:00:00Z`);
  return Array.from({ length: horizonDays }, (_, i) => new Date(first.getTime() + i * 86400000).toISOString().slice(0, 10));
}

/**
 * Every alert the OS should deliver within the horizon, sorted by fire time.
 * @param {import('./model').Reminder[]} reminders
 * @param {PlanOptions} opts
 * @returns {PlannedAlert[]}
 */
export function planAlerts(reminders, now, horizonDays, zone, opts) {
  const until = new Date(now.getTime() + horizonDays * 86400000);
  const from = new Date(now.getTime() - LOOKBACK);
  const alerts = [];
  const lowByDay = {};
  const countByDay = {};

  for (const r of reminders) {
    for (const occ of occurrencesWithin(r, from, until, zone)) {
      const day = localString(occ, zone).slice(0, 10);
      countByDay[day] = (countByDay[day] || 0) + 1;
      if (r.priority === 'low') {
        (lowByDay[day] = lowByDay[day] || []).push(r.title);
        continue;
      }
      const steps = r.nag ? [0, ...NAG_LADDER] : [0];
      steps.forEach((offset, step) => {
        alerts.push({
          key: `${r.id}:${occ.toISOString()}:${step}`,
          reminderId: r.id,
          fireAt: new Date(occ.getTime() + offset * MIN),
          step,
          channel: r.priority === 'high' ? 'nudge.high' : 'nudge.default',
          title: r.title,
          body: nagBody(step),
        });
      });
    }
  }

  for (const [day, titles] of Object.entries(lowByDay)) {
    alerts.push({
      key: `digest:${day}`, reminderId: null, step: 0, channel: 'nudge.digest',
      fireAt: resolveLocal(`${day}T${opts.digestTime}`, zone),
      title: 'Your low-key list',
      body: `${titles.length} thing${titles.length === 1 ? '' : 's'} today: ${titles.join(', ')}`,
    });
  }

  if (opts.planTomorrow) {
    for (const day of datesInHorizon(now, horizonDays, zone)) {
      const next = new Date(new Date(`${day}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
      const n = countByDay[next] || 0;
      alerts.push({
        key: `plan:${day}`, reminderId: null, step: 0, channel: 'nudge.digest',
        fireAt: resolveLocal(`${day}T${opts.planTomorrowTime}`, zone),
        title: 'Plan tomorrow',
        body: n ? `${n} thing${n === 1 ? '' : 's'} lined up. Add anything else?` : 'Nothing planned yet — add one thing.',
      });
    }
  }

  return alerts.filter((a) => a.fireAt > now).sort((a, b) => a.fireAt - b.fireAt || a.key.localeCompare(b.key));
}
