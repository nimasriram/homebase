// Today: a real task table on the left, the day's schedule on the right.
import { h, icon } from '../ui.js';
import { A, S, tz, today, api, commit, render, go, toast, setMode, completeTask, addTask, refreshTasks, refreshEvents, field, select, pageHead, visibleCalendars } from '../core.js';
import { pickToday, sortByScore, dueLabel, shortDue, categoryOf, templateSteps, CATEGORIES, CATEGORY_LABEL } from '../shared/tasks.js';
import { goalFor, goalReached, doneCount } from '../shared/game.js';
import { eventsForDay } from '../shared/messages.js';
import { attendanceReport } from '../shared/calendar.js';
import { fmtDay, addDays } from '../shared/time.js';
import { CARE_TOOLS, TOOL_BY_ID, toolFor } from '../shared/care.js';
import { usedToday } from '../core.js';
import { catPill, priPill, catKey, eventItem, CAT_HUE } from '../components.js';

const FILTERS = [['all', 'All'], ['school', 'School'], ['work', 'Work'], ['personal', 'Personal'], ['leadership', 'Leadership'], ['internship', 'Internship']];

function detail(t, cat, pin) {
  const steps = A.state.steps[t.id] || [];
  const setSteps = (next) => { A.state.steps[t.id] = next; commit(); };
  return h('tr', { class: 'detail-row' }, h('td', { colspan: 4 },
    h('div', { class: 'steps' },
      steps.map((s, i) => h('label', { class: `step${s.d ? ' done' : ''}` },
        h('input', { type: 'checkbox', checked: s.d, onchange: (e) => setSteps(steps.map((x, j) => (j === i ? { ...x, d: e.target.checked } : x))) }),
        h('span', null, s.t))),
      !steps.length ? h('p', { class: 'muted small' }, 'Small pieces are easier.') : null,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn soft small', onclick: () => setSteps(templateSteps(t, cat)) }, steps.length ? 'Redo steps' : 'Break it down'),
        A.cfg.claude ? h('button', { class: 'btn soft small', onclick: async () => {
          toast('Thinking of tiny steps…');
          const r = await api('POST', '/api/steps', { title: t.name, category: cat });
          if (r.ok) setSteps(r.data.steps); else toast("Couldn't get steps. Try the quick version.");
        } }, 'Ask Claude') : null,
        pin ? h('button', { class: 'btn soft small', onclick: () => { (A.state.plan[today()] ||= []).push(t.id); commit(); toast('Added to today.'); } }, 'Do this today') : null,
        steps.length ? h('button', { class: 'link small', onclick: () => setSteps([]) }, 'Clear') : null),
      h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); const v = e.target.step.value.trim(); if (v) setSteps([...steps, { t: v, d: false }]); } },
        h('input', { type: 'text', name: 'step', placeholder: 'Add a tiny step', 'aria-label': 'Add a step' }), h('button', { class: 'btn soft small', type: 'submit' }, 'Add')),
      field('Category', select([['', 'Guess from the name'], ...CATEGORIES.map((c) => [c, CATEGORY_LABEL[c]])], A.state.catOverride[t.id] || '', (v) => {
        if (v) A.state.catOverride[t.id] = v; else delete A.state.catOverride[t.id];
        commit();
      })))));
}

function taskRows(t, { pin = false, muted = false } = {}) {
  const day = today();
  const cat = categoryOf(t, A.state.catOverride);
  const steps = A.state.steps[t.id] || [];
  const open = A.open === t.id;
  const label = dueLabel(t.due, day, tz());
  const late = label.includes('overdue') || label === 'due yesterday';
  const rows = [h('tr', { class: `trow${muted ? ' muted-row' : ''}${open ? ' open' : ''}` },
    h('td', { class: 'c-check' }, h('button', { class: 'check', role: 'checkbox', 'aria-checked': 'false', 'aria-label': `Done: ${t.name}`, onclick: () => completeTask(t) }, icon('check'))),
    h('td', null, h('button', { class: 'task-name', 'aria-expanded': open, onclick: () => { A.open = open ? null : t.id; render(true); } },
      h('span', { class: 't' }, t.name),
      h('span', { class: 'sub' }, catPill(cat), steps.length ? h('span', { class: 'muted' }, `${steps.filter((s) => s.d).length}/${steps.length} steps`) : null))),
    h('td', { class: 'c-pri' }, priPill(t)),
    h('td', { class: `c-due${late ? ' late' : ''}` }, shortDue(t.due, day, tz()) || h('span', { class: 'faint' }, '–')))];
  if (open) rows.push(detail(t, cat, pin));
  return rows;
}

function table(list, opts) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' },
    h('thead', null, h('tr', null, h('th', { class: 'c-check' }, h('span', { class: 'sr' }, 'Done')), h('th', null, 'Task'), h('th', { class: 'c-pri' }, 'Priority'), h('th', { class: 'c-due' }, 'Due'))),
    h('tbody', null, list.map((t) => taskRows(t, opts)))));
}

function addForm() {
  const pri = A.schema.priorities;
  return h('form', { class: 'card form', onsubmit: (e) => { e.preventDefault(); addTask(e.target); } },
    h('h3', null, 'New task'),
    field('What needs doing?', h('input', { type: 'text', name: 'name', required: true, autocomplete: 'off' })),
    h('div', { class: 'two' },
      field('Priority', h('select', { name: 'priority' }, h('option', { value: '' }, 'None'), pri.map((p) => h('option', { value: p, selected: /med|normal/i.test(p) }, p)))),
      field('Due', h('input', { type: 'date', name: 'due' }))),
    A.schema.hasCategory ? field('Category', h('select', { name: 'category' }, h('option', { value: '' }, 'Guess for me'), A.schema.categories.map((c) => h('option', { value: c }, c)))) : null,
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit' }, 'Add to Notion'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { A.adding = false; render(true); } }, 'Cancel')));
}

function carePlan() {
  const ids = (S().carePlan || []).filter((id) => TOOL_BY_ID[id]);
  return h('section', { class: 'card tint-green' },
    h('h3', { class: 'center' }, 'Your care plan'),
    h('div', { class: 'stack' }, ids.map((id) => {
      const t = toolFor(id), used = usedToday(id);
      return h('button', { class: `plan-row hue-${t.hue}${used ? ' done' : ''}`, onclick: () => go('care', { sheet: id }) },
        icon(t.icon), h('span', null, h('strong', null, t.label), h('span', { class: 'sub' }, used ? 'Done today' : t.blurb)));
    })));
}

export function calError() {
  return h('div', { class: 'notice' },
    h('strong', null, "Couldn't load your calendar"),
    h('span', { class: 'small' }, A.calErr),
    /expired|invalid_grant|revoked|bad request|unauthorized|401/i.test(A.calErr) ? h('span', { class: 'small' }, 'Google sign-in has likely expired. Open Settings, then Connections, and connect again.') : null,
    h('a', { class: 'btn soft small', href: '/api/setup/google/start' }, 'Reconnect Google'),
    h('button', { class: 'btn small', onclick: async () => { await refreshEvents(); toast(A.calErr ? 'Still not working.' : 'Calendar loaded.'); } }, 'Try again'));
}

function schedule(day) {
  const evs = eventsForDay(A.events, day, tz(), visibleCalendars());
  const att = attendanceReport(A.events, A.state.attended, S(), day, addDays(day, 1), tz());
  const shown = evs.slice(0, 6);
  return h('section', { class: 'card' },
    h('div', { class: 'row between' },
      h('h3', null, 'Schedule'),
      att.list.length ? h('span', { class: 'pill count' }, `${att.went} of ${att.total || 0} went`) : null),
    !A.cfg.google ? h('p', { class: 'muted small' }, 'Connect Google Calendar to see your day.')
      : A.calErr ? calError()
      : !evs.length ? h('p', { class: 'muted center' }, visibleCalendars()[0] === '__none__' ? 'All calendars are hidden. Turn some on in Settings.' : 'A clear day.')
        : h('div', { class: 'ev-list' }, shown.map((e) => eventItem(e))),
    evs.length > shown.length ? h('p', { class: 'muted small center' }, `+${evs.length - shown.length} more`) : null,
    h('button', { class: 'btn soft', onclick: () => go('day', { date: day }) }, 'Open today'));
}

export function viewToday() {
  const day = today();
  const gentle = S().mode === 'gentle';
  const reached = goalReached(A.state, day);
  const done = doneCount(A.state, day);
  const goal = goalFor(A.state);
  const open = A.tasks || [];
  const focus = A.tasks ? pickToday(A.tasks, A.state, day, tz()) : [];
  const matches = (t) => A.filter === 'all' || catKey(categoryOf(t, A.state.catOverride)) === A.filter;
  const focusIds = new Set(focus.map((t) => t.id));
  const rest = sortByScore(open.filter((t) => !focusIds.has(t.id)), day, tz());
  let shown = reached && !A.bonus ? (gentle ? [] : focus) : focus;
  if (gentle && A.bonus) shown = rest.slice(0, 1);
  if (!gentle) shown = shown.filter(matches);
  const others = gentle ? [] : rest.filter(matches);

  const left = [];
  left.push(h('div', { class: 'row center' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' },
    h('button', { 'aria-pressed': !gentle, onclick: () => { setMode('normal'); toast('Normal mode.'); } }, 'Normal'),
    h('button', { 'aria-pressed': gentle, onclick: () => { setMode('gentle'); toast('Gentle mode. Just a little today.'); } }, 'Gentle'))));
  left.push(h('p', { class: 'status' }, goal ? `${done} of ${goal} done` : ''));
  if (!gentle && open.length) left.push(h('div', { class: 'filters', role: 'group', 'aria-label': 'Category' },
    FILTERS.map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': A.filter === k, onclick: () => { A.filter = k; render(true); } }, l))));

  if (!A.cfg.notion) left.push(h('div', { class: 'card empty' }, h('h3', null, 'Connect Notion'), h('p', null, 'Add your Notion details in the server settings.')));
  else if (A.loadErr && !A.tasks) left.push(h('div', { class: 'card empty' }, h('h3', null, "Couldn't load tasks"), h('p', null, A.loadErr), h('button', { class: 'btn', onclick: () => refreshTasks(true) }, 'Try again')));
  else if (!A.tasks) left.push(h('div', { class: 'empty' }, 'Loading…'));
  else {
    if (reached && !A.bonus) {
      left.push(h('div', { class: 'notice' }, h('strong', null, gentle ? "That's your day." : 'Goal reached.'), h('span', null, `${S().petName} is resting. More tasks won't add growth.`),
        gentle && rest.length ? h('button', { class: 'link', onclick: () => { A.bonus = true; render(true); } }, 'One more, gently') : null));
    }
    if (shown.length) left.push(table(shown));
    else if (!(reached && !A.bonus)) left.push(open.length
      ? h('div', { class: 'card empty' }, h('h3', null, A.filter !== 'all' && !gentle ? 'Nothing here' : 'Slots are filled'), h('p', null, 'The rest can wait.'))
      : h('div', { class: 'card empty' }, h('h3', null, 'All clear'), h('p', null, 'Add a task, or enjoy the quiet.')));
    left.push(A.adding ? addForm() : h('div', { class: 'row center wrap' },
      h('button', { class: 'btn soft', onclick: () => { A.adding = true; render(true); } }, 'Add a task'),
      h('button', { class: 'link', onclick: async () => { await refreshTasks(true); toast('Synced.'); } }, 'Sync')));
    if (gentle && rest.length && !A.bonus) left.push(h('p', { class: 'muted small center' }, `${rest.length} more can wait.`));
    if (!gentle && others.length) left.push(h('details', { class: 'card', open: A.showMore, ontoggle: (e) => { A.showMore = e.target.open; } },
      h('summary', null, `Everything else (${others.length})`),
      h('div', { style: 'margin-top:12px' }, table(others, { pin: true, muted: true }))));
  }

  const right = [];
  if (gentle) right.push(carePlan());
  right.push(schedule(day));
  return [pageHead('Today', fmtDay(day)), h('div', { class: 'today-grid' }, h('div', { class: 'col' }, left), h('div', { class: 'col' }, right))];
}