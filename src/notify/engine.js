import { planAlerts } from '../core/planner';
import { selectForOS } from '../core/budget';
import { resolveLocal, localString } from '../core/time';

export const HORIZON_DAYS = 7;
const MIN = 60000;

/**
 * @typedef {{
 *   budget: number|null,
 *   pendingKeys(): Promise<string[]>,
 *   schedule(a: import('../core/planner').PlannedAlert): Promise<void>,
 *   cancel(key: string): Promise<void>,
 *   presented(): Promise<{key: string, scheduledAt: string, deliveredAt: string}[]>,
 *   capability(): Promise<{notifications: boolean, exactAlarms: boolean, batteryUnrestricted: boolean}>,
 * }} DeliveryAdapter
 * @typedef {{ repo: ReturnType<import('../data/repo').createRepo>, adapter: DeliveryAdapter, now?: Date, zone: string }} EngineCtx
 */

/** Make the OS queue match the plan: schedule what's missing, cancel what's stale. */
export async function resync({ repo, adapter, now = new Date(), zone }) {
  const [reminders, settings, pending] = await Promise.all([repo.all(), repo.settings(), adapter.pendingKeys()]);
  const wanted = selectForOS(planAlerts(reminders, now, HORIZON_DAYS, zone, settings), adapter.budget, now);
  const wantedKeys = new Set(wanted.map((a) => a.key));
  const pendingKeys = new Set(pending);

  const stale = pending.filter((k) => !wantedKeys.has(k));
  const fresh = wanted.filter((a) => !pendingKeys.has(a.key));
  // One OS rejection (e.g. Android's per-app alarm limit) must not stop the rest from being queued.
  let failed = 0;
  for (const k of stale) await adapter.cancel(k).catch(() => {});
  for (const a of fresh) {
    try {
      await adapter.schedule(a);
    } catch (e) {
      failed++;
    }
  }
  return { scheduled: fresh.length - failed, cancelled: stale.length, failed };
}

export const recordDeliveries = (repo, entries) => repo.logDeliveries(entries);

/** Alert keys look like `${reminderId}:${occurrenceISO}:${step}`. */
export function parseKey(key) {
  const [reminderId, ...rest] = key.split(':');
  const step = rest.pop();
  return { reminderId, occurrence: rest.join(':'), step: Number(step) };
}

/**
 * Apply a notification action (or in-app equivalent) and resync.
 * @param {'done'|'snooze10'|'snooze60'|'tomorrow'} actionId
 * @param {string} alertKey
 * @param {EngineCtx} ctx
 */
export async function handleAction(actionId, alertKey, ctx) {
  const { repo, now = new Date(), zone } = ctx;
  const { reminderId, occurrence } = parseKey(alertKey);
  const r = await repo.get(reminderId);
  if (!r) return;

  let next;
  if (actionId === 'done') {
    const completions = [...(r.completions || []), now.toISOString()];
    const occ = Date.parse(occurrence);
    next = r.recurrence
      ? { ...r, completions, snoozedUntil: undefined, doneThrough: new Date(Number.isNaN(occ) ? now : occ).toISOString() }
      : { ...r, completions, snoozedUntil: undefined, status: 'done' };
  } else if (actionId === 'snooze10' || actionId === 'snooze60') {
    next = { ...r, snoozedUntil: new Date(now.getTime() + (actionId === 'snooze10' ? 10 : 60) * MIN).toISOString() };
  } else if (actionId === 'tomorrow') {
    const today = localString(now, zone).slice(0, 10);
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
    next = { ...r, snoozedUntil: resolveLocal(`${tomorrow}T09:00`, zone).toISOString() };
  } else {
    return;
  }
  await repo.upsert(next);
  await resync(ctx);
}
