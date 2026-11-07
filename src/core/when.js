import { localString } from './time';
import { withRecurrence } from './parse';

const DEFAULT_TIME = '09:00';
const addDay = (date) => new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

/**
 * Merge an explicitly picked date and/or time (from the pickers) into parsed quick-add text.
 * Picks win over typed text; a time alone means the next time that clock time comes round.
 * @param {{ date?: string, time?: string }} picks  'YYYY-MM-DD' / 'HH:mm'
 */
export function applyWhen(parsed, picks, now, tz) {
  if (!picks?.date && !picks?.time) return parsed;
  const nowLocal = localString(now, tz);
  const time = picks.time || (parsed.dueLocal ? parsed.dueLocal.slice(11) : DEFAULT_TIME);
  let date = picks.date || (parsed.dueLocal && !parsed.recurrence ? parsed.dueLocal.slice(0, 10) : nowLocal.slice(0, 10));
  if (!picks.date && !parsed.recurrence && !(parsed.dueLocal) && `${date}T${time}` <= nowLocal) date = addDay(date);
  const next = { ...parsed, dueLocal: `${date}T${time}` };
  // Habits: re-align to the first allowed day at or after the picked time.
  return parsed.recurrence ? withRecurrence({ ...next }, parsed.recurrence, now, tz) : next;
}
