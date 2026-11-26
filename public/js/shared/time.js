// Date helpers shared by the server and the browser. Everything is timezone-aware
// and uses plain "YYYY-MM-DD" strings for calendar days.

const cache = new Map();
function formatter(tz) {
  let f = cache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
    });
    cache.set(tz, f);
  }
  return f;
}

const pad = (n) => String(n).padStart(2, '0');

export function parts(date, tz) {
  const o = {};
  for (const p of formatter(tz).formatToParts(date)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute, wd: o.weekday };
}

export function dateStr(date, tz) {
  const p = parts(date, tz);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

const utc = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

export function addDays(ymd, n) {
  return new Date(utc(ymd) + n * 86400000).toISOString().slice(0, 10);
}

/** Whole days from b to a (a - b). */
export function diffDays(a, b) {
  return Math.round((utc(a) - utc(b)) / 86400000);
}

export function minutesOfDay(date, tz) {
  const p = parts(date, tz);
  return p.h * 60 + p.min;
}

export function parseHM(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

export function inQuiet(minutes, from, to) {
  if (from == null || to == null || from === to) return false;
  return from < to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
}

/** Monday of the week containing ymd. */
export function weekStart(ymd) {
  const dow = new Date(utc(ymd)).getUTCDay(); // 0 = Sunday
  return addDays(ymd, -((dow + 6) % 7));
}

export function isSunday(ymd) {
  return new Date(utc(ymd)).getUTCDay() === 0;
}

export function fmtTime(date, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
}

export function fmtDay(ymd) {
  return new Date(utc(ymd)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Calendar day a due value falls on. Accepts "YYYY-MM-DD" or a full ISO timestamp. */
export function dayOf(value, tz) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : dateStr(d, tz);
}
