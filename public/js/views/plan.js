// Plan: a real month grid, the picked day's agenda, and a full day view.
import { h, icon } from '../ui.js';
import { A, S, tz, today, go, render, refreshEvents, pageHead, backLink, visibleCalendars } from '../core.js';
import { monthGrid, monthStartOf, shiftMonth, attendanceReport } from '../shared/calendar.js';
import { eventsForDay } from '../shared/messages.js';
import { fmtDay, dayOf, addDays } from '../shared/time.js';
import { dueLabel } from '../shared/tasks.js';
import { eventItem } from '../components.js';
import { calError } from './today.js';

const loaded = new Set();
function ensureMonth(grid) {
  if (!A.cfg.google || loaded.has(grid.first)) return;
  loaded.add(grid.first);
  refreshEvents([grid.start, grid.end]);
}
export const forgetMonths = () => loaded.clear();

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const dueOn = (day) => (A.tasks || []).filter((t) => dayOf(t.due, tz()) === day);

function dayTasks(day) {
  const due = dueOn(day);
  if (!due.length) return null;
  return h('div', { class: 'stack' }, h('h3', null, 'Due'), due.map((t) => h('div', { class: 'small' }, `${t.name} · ${dueLabel(t.due, today(), tz())}`)));
}

function attendLine(day) {
  const att = attendanceReport(A.events, A.state.attended, S(), day, addDays(day, 1), tz());
  return att.list.length ? h('span', { class: 'pill count' }, `${att.went} of ${att.total || 0} went`) : null;
}

export function viewPlan() {
  const day = today();
  if (!A.planMonth) A.planMonth = monthStartOf(day);
  if (!A.planSel) A.planSel = day;
  const grid = monthGrid(A.planMonth);
  ensureMonth(grid);
  const include = visibleCalendars();
  const sel = A.planSel;
  const selEvents = eventsForDay(A.events, sel, tz(), include);
  const move = (n) => { A.planMonth = shiftMonth(A.planMonth, n); A.planSel = A.planMonth === monthStartOf(day) ? day : A.planMonth; render(true); };

  const cells = grid.days.map((d) => {
    const evs = eventsForDay(A.events, d.date, tz(), include);
    const due = dueOn(d.date).length;
    return h('button', { class: `cal-cell${d.inMonth ? '' : ' out'}${d.date === day ? ' is-today' : ''}`, 'aria-pressed': d.date === sel, 'aria-label': `${fmtDay(d.date)}, ${evs.length} events`, onclick: () => { A.planSel = d.date; render(true); } },
      h('span', { class: 'n' }, d.n),
      h('span', { class: 'dots' }, evs.slice(0, 3).map((e) => h('i', { style: `background:${e.color || 'var(--accent)'}` })), due ? h('b') : null),
      h('span', { class: 'chips' }, evs.slice(0, 3).map((e) => h('em', { style: `--cal:${e.color || 'var(--accent)'}` }, e.title)), evs.length > 3 ? h('small', null, `+${evs.length - 3} more`) : null));
  });

  return [
    pageHead('Plan'),
    !A.cfg.google ? h('div', { class: 'card empty' }, h('h3', null, 'Connect Google Calendar'), h('p', null, 'Add your Google details in the server settings.')) : null,
    A.calErr ? calError() : null,
    h('div', { class: 'cal-bar' },
      h('button', { class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => move(-1) }, h('span', { style: 'font-size:1.3rem' }, '‹')),
      h('h2', null, grid.label),
      h('button', { class: 'icon-btn', 'aria-label': 'Next month', onclick: () => move(1) }, h('span', { style: 'font-size:1.3rem' }, '›')),
      h('button', { class: 'chip', onclick: () => { A.planMonth = monthStartOf(day); A.planSel = day; render(true); } }, 'Today')),
    h('div', { class: 'cal-grid' }, DOW.map((x) => h('div', { class: 'cal-dow' }, x)), cells),
    h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h3', null, sel === day ? 'Today' : fmtDay(sel)), attendLine(sel)),
      selEvents.length ? h('div', { class: 'ev-list' }, selEvents.map((e) => eventItem(e))) : h('p', { class: 'muted center' }, 'Nothing scheduled.'),
      dayTasks(sel),
      h('button', { class: 'btn', onclick: () => go('day', { date: sel }) }, sel === day ? 'Open today' : 'Open this day')),
  ];
}

export function viewDay() {
  const day = A.planSel || today();
  const evs = eventsForDay(A.events, day, tz(), visibleCalendars());
  const step = (n) => { A.planSel = addDays(day, n); A.planMonth = monthStartOf(A.planSel); render(true); };
  return [
    pageHead(day === today() ? 'Today' : fmtDay(day), day === today() ? fmtDay(day) : ''),
    h('div', { class: 'day-nav' },
      h('button', { class: 'icon-btn', 'aria-label': 'Previous day', onclick: () => step(-1) }, h('span', { style: 'font-size:1.3rem' }, '‹')),
      attendLine(day),
      h('button', { class: 'icon-btn', 'aria-label': 'Next day', onclick: () => step(1) }, h('span', { style: 'font-size:1.3rem' }, '›'))),
    evs.length ? h('div', { class: 'ev-list' }, evs.map((e) => eventItem(e, { detail: true }))) : h('div', { class: 'card empty' }, h('h3', null, 'Nothing scheduled'), h('p', null, 'A clear day.')),
    dueOn(day).length ? h('section', { class: 'card' }, dayTasks(day)) : null,
    backLink('plan', 'Back to plan'),
  ];
}