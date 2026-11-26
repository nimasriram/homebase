// The care tools, shared by the Care dashboard, the gentle-mode plan on Today, and the history.
import { addDays } from './time.js';

export const CARE_TOOLS = [
  { id: 'breath', label: 'Breathe', blurb: 'One quiet minute', icon: 'wind', hue: 'blue' },
  { id: 'walk', label: 'Take a walk', blurb: 'Fresh air counts', icon: 'mountain', hue: 'green' },
  { id: 'lunch', label: 'Lunch out', blurb: 'Sit somewhere nice', icon: 'cup', hue: 'yellow' },
  { id: 'show', label: 'Watch a show', blurb: 'A favorite, guilt free', icon: 'tv', hue: 'purple' },
  { id: 'color', label: 'Coloring page', blurb: 'Slow and simple', icon: 'palette', hue: 'pink' },
  { id: 'help', label: 'Ask for help', blurb: 'Hand off one thing', icon: 'hand', hue: 'blue' },
  { id: 'boundary', label: 'Set a boundary', blurb: 'Pick a time to look', icon: 'clock', hue: 'green' },
  { id: 'talk', label: 'Talk to someone', blurb: 'A friend or therapist', icon: 'chat', hue: 'purple' },
  { id: 'journal', label: 'Journal', blurb: 'Just for you', icon: 'book', hue: 'pink' },
];

export const TOOL_BY_ID = Object.fromEntries(CARE_TOOLS.map((t) => [t.id, t]));

// These can be ticked off in one tap. The rest open a small panel first.
export const QUICK_TOOLS = new Set(['walk', 'lunch', 'show', 'color']);

export const TOOL_PROMPT = {
  breath: 'One slow minute. In for four, out for six.',
  walk: 'Ten minutes outside is plenty.',
  lunch: 'Sit down. Phone away.',
  show: 'Pick an old favorite. No guilt.',
  color: 'One page. No rules.',
};

// Older versions logged a few extra kinds. Keep their names readable.
const LEGACY = { 'ask-help': 'help', therapy: 'talk' };
export const toolLabel = (kind) => TOOL_BY_ID[LEGACY[kind] || kind]?.label || 'Care moment';
export const toolFor = (kind) => TOOL_BY_ID[LEGACY[kind] || kind] || null;

/** Everything you used, newest first. Rest entries plus signs you noticed. */
export function careHistory(state, { days = 30, today }) {
  const cutoff = addDays(today, -days);
  const items = [];
  for (const [day, list] of Object.entries(state.rest || {})) {
    if (day < cutoff) continue;
    for (const r of list) items.push({ day, at: r.at, timed: true, kind: r.kind, detail: r.detail || '' });
  }
  for (const [day, c] of Object.entries(state.checkins || {})) {
    if (day < cutoff || !c.signs?.length) continue;
    items.push({ day, at: c.signsAt || new Date(`${day}T12:00:00Z`).getTime(), timed: !!c.signsAt, kind: 'noticed', detail: c.signs.join(', ') });
  }
  return items.sort((a, b) => b.at - a.at);
}

export function groupByDay(items) {
  const out = [];
  for (const it of items) {
    const last = out[out.length - 1];
    if (last && last.day === it.day) last.items.push(it);
    else out.push({ day: it.day, items: [it] });
  }
  return out;
}

export function countSince(items, fromDay) {
  return items.filter((i) => i.kind !== 'noticed' && i.day >= fromDay).length;
}
