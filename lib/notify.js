// Decides which gentle notifications are due right now. Pure, so it is easy to test.
import { dateStr, minutesOfDay, parseHM, inQuiet, dayOf, diffDays, isSunday } from '../public/js/shared/time.js';
import { pickToday } from '../public/js/shared/tasks.js';

const WINDOW_MIN = 60; // still send if the server woke up up to an hour late

export function planNotifications({ now, tz, state, tasks = [], events = [], sent = {} }) {
  const s = state.settings;
  const out = [];
  if (!s.notify.enabled) return out;
  const today = dateStr(now, tz);
  const mins = minutesOfDay(now, tz);
  if (inQuiet(mins, parseHM(s.quiet.from), parseHM(s.quiet.to))) return out;

  const reached = (hhmm) => {
    const t = parseHM(hhmm);
    return t != null && mins >= t && mins < t + WINDOW_MIN;
  };
  const add = (key, title, body, url) => { if (!sent[key]) out.push({ key, title, body, url }); };
  const checkin = state.checkins?.[today] || {};

  if (reached(s.notify.morning) && !checkin.morningAt) {
    const focus = pickToday(tasks, state, today, tz);
    const gentle = s.mode === 'gentle';
    const body = focus.length
      ? (gentle ? `A small day today: ${focus.length} thing${focus.length > 1 ? 's' : ''} is plenty. Take a look when you're ready.` : `Ready to pick today's ${focus.length}? It takes a minute.`)
      : 'Nothing urgent on the list. Want to check in with yourself?';
    add(`${today}:morning`, 'Good morning', body, '/?go=morning');
  }

  if (reached(s.notify.evening) && !checkin.eveningAt) {
    const sunday = isSunday(today);
    add(`${today}:evening`, 'Time to wrap up',
      sunday ? "See how your week went, and log this week's screen time." : 'See how today went and get tomorrow ready.',
      '/?go=evening');
  }

  if (s.notify.deadlines && reached(s.notify.deadlineTime)) {
    const soon = tasks.filter((t) => {
      const d = dayOf(t.due, tz);
      return d && diffDays(d, today) <= 1;
    });
    if (soon.length) {
      const names = soon.slice(0, 2).map((t) => t.name).join(', ');
      const more = soon.length > 2 ? ` and ${soon.length - 2} more` : '';
      add(`${today}:deadlines`, 'Coming up',
        s.mode === 'gentle' ? `Due soon: ${names}${more}. One small step is enough.` : `Due today or tomorrow: ${names}${more}.`,
        '/?go=today');
    }
  }

  for (const b of state.boundaries || []) {
    if (b.doneAt || !b.at) continue;
    if (now.getTime() >= b.at && now.getTime() < b.at + 6 * 3600000) {
      add(`b:${b.id}`, 'You set a time for this', `${b.title}. Just the first step: ${b.step || 'open it and look'}.`, '/?go=today');
    }
  }

  const pass = state.activePass;
  if (pass && pass.endsAt && now.getTime() >= pass.endsAt && now.getTime() < pass.endsAt + 3 * 3600000) {
    add(`pass:${pass.startAt}`, 'Your pass is up', 'Time to put the phone down for a bit.', '/?go=pass');
  }

  return out;
}
