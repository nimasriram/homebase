// Plain-text messages built from the calendar. Used by the app and by the
// /api/message endpoint (for an iPhone Shortcut that can send them automatically).
import { dayOf, diffDays, fmtTime, dateStr } from './time.js';

export function eventsForDay(events, day, tz, includeCalendars = []) {
  return events
    .filter((e) => !includeCalendars.length || includeCalendars.includes(e.calendar))
    .filter((e) => {
      if (e.allDay) {
        const start = e.start, end = e.end || e.start;
        return diffDays(day, start) >= 0 && diffDays(end, day) > 0;
      }
      return dayOf(e.start, tz) === day;
    })
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}

function line(e, tz) {
  return e.allDay ? e.title : `${e.title} at ${fmtTime(new Date(e.start), tz)}`;
}

function list(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function dayMessage({ events, now, tz, include, label = 'everyone' }) {
  const today = dateStr(now, tz);
  const todays = eventsForDay(events, today, tz, include).filter((e) => !e.allDay);
  if (!todays.length) return `Hi ${label}! Nothing scheduled on my calendar today, so a calm one. Love you!`;
  return `Hi ${label}! My day: ${list(todays.map((e) => line(e, tz)))}. Love you!`;
}

export function carMessage({ events, now, tz, include }) {
  const today = dateStr(now, tz);
  const left = eventsForDay(events, today, tz, include)
    .filter((e) => !e.allDay && new Date(e.start) > now);
  const tail = left.length
    ? `Still on my calendar today: ${list(left.map((e) => line(e, tz)))}.`
    : 'Nothing else on my calendar today.';
  return `On my way home now. ${tail}`;
}

export function homeMessage() {
  return 'Made it home safe!';
}
