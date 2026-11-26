// Small pieces used on more than one screen.
import { h, icon } from './ui.js';
import { A, S, tz, toggleAttended } from './core.js';
import { fmtTime } from './shared/time.js';
import { CATEGORY_LABEL } from './shared/tasks.js';
import { isTracked } from './shared/calendar.js';
import { formatDescription, locationParts, meetingLink } from './shared/richtext.js';

// Five categories, five colors. Clubs count as leadership.
export const CAT_HUE = { school: 'blue', work: 'purple', personal: 'green', club: 'pink', leadership: 'pink', internship: 'yellow', other: 'gray' };
export const catKey = (cat) => (cat === 'club' ? 'leadership' : cat);

export function catPill(cat) {
  if (!cat || cat === 'other') return null;
  const key = catKey(cat);
  return h('span', { class: `pill cat hue-${CAT_HUE[key]}` }, CATEGORY_LABEL[key]);
}

export function priPill(task) {
  if (!task.priority) return h('span', { class: 'faint' }, '–');
  return h('span', { class: `pill pri-${task.priorityRank || 2}` }, task.priority);
}

export function timeRange(e) {
  if (e.allDay) return 'All day';
  const start = fmtTime(new Date(e.start), tz());
  const end = e.end ? fmtTime(new Date(e.end), tz()) : '';
  return end && end !== start ? `${start} – ${end}` : start;
}

function attendControl(e, started, went) {
  return h('button', {
    class: `attend${went ? ' on' : ''}`, 'aria-pressed': went, disabled: !started && !went,
    'aria-label': went ? `Went to ${e.title}. Tap to undo.` : `Mark ${e.title} as went`,
    title: started ? '' : 'You can mark it once it starts',
    onclick: () => toggleAttended(e),
  }, icon('check'), h('span', null, went ? 'Went' : started ? 'Not marked' : 'Upcoming'));
}

/** One calendar event. With detail: true, the full description is shown, tidily wrapped. */
export function eventItem(e, { detail = false } = {}) {
  const tracked = !e.allDay && isTracked(S(), e.calendar);
  const started = !e.allDay && new Date(e.start) <= new Date();
  const went = !!A.state.attended[e.id];
  const loc = locationParts(e.location);
  const meet = meetingLink(e);
  const paras = detail ? formatDescription(e.description) : [];
  return h('article', { class: `ev-card${went ? ' went' : ''}`, style: `--cal:${e.color || 'var(--accent)'}` },
    h('div', { class: 'ev-time' }, timeRange(e)),
    h('div', { class: 'ev-body' },
      h('div', { class: 'ev-title' }, e.title),
      h('div', { class: 'ev-meta' }, e.calendar, loc?.text ? ` · ${loc.text}` : ''),
      meet ? h('a', { class: 'join', href: meet.url, target: '_blank', rel: 'noopener noreferrer' }, icon('link'), meet.label) : null,
      paras.length ? h('div', { class: 'ev-desc' }, paras.map((para) => h('p', null, para.map((line, i) => [
        i ? h('br') : null,
        line.map((part) => (part.t === 'link'
          ? h('a', { href: part.url, target: '_blank', rel: 'noopener noreferrer', title: part.url }, part.label)
          : part.v)),
      ])))) : null),
    tracked ? attendControl(e, started, went) : null);
}
