// Month grid and class-attendance helpers. Pure, so they are easy to test.
import { addDays, dayOf } from './time.js';

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function monthLabel(ymd) {
  const [y, m] = ymd.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function monthStartOf(ymd) {
  return `${ymd.slice(0, 7)}-01`;
}

export function shiftMonth(ymd, n) {
  const [y, m] = ymd.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`;
}

/** Sunday-first grid covering the whole month. */
export function monthGrid(anyDayInMonth) {
  const first = monthStartOf(anyDayInMonth);
  const [y, m] = first.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const rows = Math.ceil((dow + dim) / 7);
  const start = addDays(first, -dow);
  const days = Array.from({ length: rows * 7 }, (_, i) => {
    const date = addDays(start, i);
    return { date, inMonth: date.slice(0, 7) === first.slice(0, 7), n: Number(date.slice(8)) };
  });
  return { first, start, end: addDays(start, rows * 7), days, rows, label: monthLabel(first) };
}

// ---------- attendance ----------
// By default, calendars that look like classes are tracked. Saving the calendar list in Settings makes it explicit.
export const AUTO_TRACK = /class|lecture|course|school|\buni\b|university|\blab\b/i;

export function isTracked(settings, calendarName) {
  const list = settings?.attendCalendars;
  return Array.isArray(list) ? list.includes(calendarName) : AUTO_TRACK.test(calendarName || '');
}

/** Tracked, timed events that fall between two days (end exclusive). */
export function trackedEvents(events, settings, fromDay, toDay, tz) {
  return events
    .filter((e) => !e.allDay && isTracked(settings, e.calendar))
    .filter((e) => {
      const d = dayOf(e.start, tz);
      return d && d >= fromDay && d < toDay;
    })
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}

/** Where each tracked event stands: went, missed (started, not marked) or ahead. */
export function attendanceReport(events, attended, settings, fromDay, toDay, tz, now = new Date()) {
  const list = trackedEvents(events, settings, fromDay, toDay, tz).map((e) => {
    const started = new Date(e.start) <= now;
    const status = attended[e.id] ? 'went' : started ? 'missed' : 'ahead';
    return { id: e.id, title: e.title, start: e.start, status };
  });
  const past = list.filter((x) => x.status !== 'ahead');
  return { list, total: past.length, went: past.filter((x) => x.status === 'went').length, ahead: list.length - past.length };
}
