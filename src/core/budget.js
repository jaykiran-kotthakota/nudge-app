// iOS keeps at most 64 pending local notifications; leave 4 slots of headroom.
export const IOS_BUDGET = 60;

/**
 * Pick which planned alerts to hand to the OS right now: future only, soonest first, capped by budget.
 * @param {import('./planner').PlannedAlert[]} alerts
 * @param {number|null} budget  null = unlimited
 */
export function selectForOS(alerts, budget, now = new Date()) {
  const future = alerts.filter((a) => a.fireAt > now).sort((a, b) => a.fireAt - b.fireAt || a.key.localeCompare(b.key));
  return budget == null ? future : future.slice(0, budget);
}
