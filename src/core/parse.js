import * as chrono from 'chrono-node';
import { localString } from './time';

const DAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const DAY_WORD = '(?:sun|mon(?!th)|tue|wed|thu|fri|sat)[a-z]*';
const WEEKDAYS_RE = new RegExp(`\\bevery\\s+(${DAY_WORD}(?:(?:\\s*,\\s*|\\s+and\\s+|\\s+)${DAY_WORD})*)`, 'i');
const DEFAULT_TIME = '09:00';

const pad = (n) => String(n).padStart(2, '0');
const naiveString = (d) => d.toISOString().slice(0, 16);
const addDays = (local, n) => naiveString(new Date(new Date(`${local}:00Z`).getTime() + n * 86400000));

function extractRecurrence(text) {
  const weekly = text.match(WEEKDAYS_RE);
  if (weekly) {
    const byWeekday = [...new Set(weekly[1].match(new RegExp(DAY_WORD, 'gi')).map((w) => DAYS[w.slice(0, 3).toLowerCase()]))].sort();
    return { recurrence: { freq: 'weekly', interval: 1, byWeekday }, text: text.replace(weekly[0], ' ') };
  }
  const cycle = text.match(/\b(\d+)\s+days?\s+on[,\s]+(\d+)\s+days?\s+off\b/i);
  if (cycle) {
    return { recurrence: { freq: 'cycle', interval: 1, on: Number(cycle[1]), off: Number(cycle[2]) }, text: text.replace(cycle[0], ' ') };
  }
  if (/\bevery\s+other\s+day\b/i.test(text)) {
    return { recurrence: { freq: 'daily', interval: 2 }, text: text.replace(/\bevery\s+other\s+day\b/i, ' ') };
  }
  const every = text.match(/\bevery\s+(\d+)\s+(day|week|month)s?\b/i);
  if (every) {
    const freq = { day: 'daily', week: 'weekly', month: 'monthly' }[every[2].toLowerCase()];
    return { recurrence: { freq, interval: Number(every[1]) }, text: text.replace(every[0], ' ') };
  }
  const simple = [
    [/\b(every\s+day|daily)\b/i, 'daily'],
    [/\b(every\s+week|weekly)\b/i, 'weekly'],
    [/\b(every\s+month|monthly)\b/i, 'monthly'],
  ];
  for (const [re, freq] of simple) {
    if (re.test(text)) return { recurrence: { freq, interval: 1 }, text: text.replace(re, ' ') };
  }
  return { recurrence: null, text };
}

/** First wall-clock time a new recurring reminder should start at: not in the past, on an allowed weekday. */
function firstDue(recurrence, dueLocal, nowLocal) {
  const time = dueLocal ? dueLocal.slice(11) : DEFAULT_TIME;
  let candidate = `${(dueLocal || nowLocal).slice(0, 10)}T${time}`;
  const wanted = recurrence.byWeekday?.length ? recurrence.byWeekday : null;
  for (let i = 0; i < 8; i++) {
    const dow = new Date(`${candidate}:00Z`).getUTCDay();
    if (candidate > nowLocal && (!wanted || wanted.includes(dow))) break;
    candidate = addDays(candidate, 1);
  }
  return candidate;
}

/** Apply a recurrence picked in the UI to already-parsed text. */
export function withRecurrence(parsed, recurrence, now, tz) {
  if (!recurrence) return parsed;
  return { ...parsed, recurrence, dueLocal: firstDue(recurrence, parsed.dueLocal, localString(now, tz)) };
}

/**
 * Parse quick-add text like "gym every mon wed 6:30am !high".
 * @returns {{ title: string, dueLocal: string|null, recurrence: import('./model').Recurrence, priority: import('./model').Priority }}
 */
export function parseQuickAdd(raw, now, tz) {
  let text = ` ${raw} `;
  let priority = 'normal';
  const pri = text.match(/\s!(high|low)\b/i);
  if (pri) {
    priority = pri[1].toLowerCase();
    text = text.replace(pri[0], ' ');
  }

  const rec = extractRecurrence(text);
  text = rec.text;
  const { recurrence } = rec;

  // chrono runs on a naive "local as UTC" clock so the user's zone never leaks into parsing.
  const nowLocal = localString(now, tz);
  const ref = new Date(`${nowLocal}:00Z`);
  const [hit] = chrono.parse(text, { instant: ref, timezone: 0 }, { forwardDate: true });

  let dueLocal = null;
  const ordinal = !hit && text.match(/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i);
  if (ordinal) {
    // "on 1st" → next calendar day with that day-of-month (chrono doesn't handle bare ordinals)
    const day = Number(ordinal[1]);
    const m = ref.getUTCMonth() + (day < ref.getUTCDate() ? 1 : 0);
    const d = new Date(Date.UTC(ref.getUTCFullYear(), m, day));
    dueLocal = `${naiveString(d).slice(0, 10)}T${DEFAULT_TIME}`;
    text = text.replace(ordinal[0], ' ');
  }
  if (hit) {
    const d = hit.start.date();
    const datePart = naiveString(d).slice(0, 10);
    const timePart = hit.start.isCertain('hour') ? `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` : DEFAULT_TIME;
    dueLocal = `${datePart}T${timePart}`;
    text = text.replace(new RegExp(`\\b(on|at|by)\\s+${hit.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'), ' ').replace(hit.text, ' ');
  }

  if (recurrence) dueLocal = firstDue(recurrence, dueLocal, nowLocal);

  const title = text.replace(/\s+/g, ' ').replace(/^\s*(to|on|at)\s+/i, '').trim();
  return { title: title || raw.trim(), dueLocal, recurrence, priority };
}
