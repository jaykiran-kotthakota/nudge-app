// Server-side alert planning. Uses the app's own planner so device and server agree on every key.
import { planAlerts } from '../src/core/planner';
import { DEFAULT_SETTINGS } from '../src/core/settings';

export const HORIZON_HOURS = 48;

/** Alert docs for users/{uid}/alerts/{key}, planned in the user's timezone. */
export function planForUser(reminders, profile, now) {
  const tz = profile?.tz || 'UTC';
  const settings = { ...DEFAULT_SETTINGS, ...(profile?.settings || {}) };
  const live = reminders.filter((r) => !r.deleted);
  return planAlerts(live, now, HORIZON_HOURS / 24, tz, settings).map((a) => ({
    key: a.key,
    reminderId: a.reminderId,
    fireAt: a.fireAt,
    title: a.title,
    body: a.body,
    channel: a.channel,
    step: a.step,
    sent: false,
  }));
}

/** What to write so the alerts collection matches the plan. Sent (or in-flight) alerts are never touched. */
export function diffAlerts(existing, wanted, now = new Date()) {
  const have = new Map(existing.map((e) => [e.key, e]));
  const want = new Set(wanted.map((w) => w.key));
  return {
    create: wanted.filter((w) => !have.has(w.key)),
    // Alerts already due belong to the dispatcher (it sends or expires them), never to the planner.
    remove: existing.filter((e) => e.sent === false && !want.has(e.key) && !(e.fireAt && e.fireAt <= now)).map((e) => e.key),
  };
}

/**
 * Reminder writes only flag the user (users/{uid}.replanRequestedAt); this runs the replans once per
 * user per tick. `clear` must only reset the flag if it still holds the value we read.
 */
export async function processReplanRequests({ list, replan, clear }) {
  for (const { uid, requestedAt } of await list()) {
    await replan(uid);
    await clear(uid, requestedAt);
  }
}
