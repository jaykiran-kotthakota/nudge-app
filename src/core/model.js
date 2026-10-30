import { v7 as uuidv7 } from 'uuid';

/**
 * @typedef {'high'|'normal'|'low'} Priority
 * @typedef {{ freq: 'daily'|'weekly'|'monthly'|'cycle', interval: number, byWeekday?: number[], on?: number, off?: number } | null} Recurrence
 * @typedef {{
 *   id: string, title: string, notes?: string,
 *   dueLocal: string|null,            // 'YYYY-MM-DDTHH:mm' wall-clock
 *   tz: string, tzMode: 'floating'|'fixed',
 *   recurrence: Recurrence, priority: Priority, nag: boolean,
 *   status: 'open'|'done', snoozedUntil?: string, // UTC ISO
 *   doneThrough?: string,             // recurring: occurrences up to this instant are complete
 *   completions: string[],            // UTC ISO of each completion (habits/streaks)
 *   createdAt: string, updatedAt: string,
 * }} Reminder
 */

export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** @returns {Reminder} */
export function makeReminder(fields) {
  const now = new Date().toISOString();
  return {
    id: uuidv7(),
    title: '',
    dueLocal: null,
    tz: deviceTz(),
    tzMode: 'floating',
    recurrence: null,
    priority: 'normal',
    nag: true,
    status: 'open',
    completions: [],
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
}
