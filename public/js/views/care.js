// Care: a dashboard of tools, this week at a glance, and a history of what you used.
import { h, icon, copyText, shareText } from '../ui.js';
import { A, S, tz, today, ci, commit, render, toast, logCare, unlogCare, usedToday, field, select, checkRow, pageHead, zonedTimestamp } from '../core.js';
import { CARE_TOOLS, TOOL_BY_ID, QUICK_TOOLS, TOOL_PROMPT, toolFor, toolLabel, careHistory, groupByDay, countSince } from '../shared/care.js';
import { addDays, weekStart, fmtDay, fmtTime } from '../shared/time.js';

const openSheet = (id) => { A.sheet = id; render(true); };
export const closeSheet = () => { A.sheet = null; A.hold = false; clearInterval(breathTimer); render(true); };

function tile(t) {
  return h('button', { class: `tile hue-${t.hue}${usedToday(t.id) ? ' used' : ''}`, onclick: () => openSheet(t.id) },
    icon(t.icon), h('strong', null, t.label), h('span', { class: 'sub' }, t.blurb));
}

function weekCard() {
  const day = today();
  const ws = weekStart(day);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const items = careHistory(A.state, { days: 14, today: day });
  const counts = days.map((d) => items.filter((i) => i.day === d && i.kind !== 'noticed').length);
  const max = Math.max(1, ...counts);
  const total = countSince(items, ws);
  return h('section', { class: 'card' },
    h('h3', { class: 'center' }, 'This week'),
    h('div', { class: 'center' }, h('div', { class: 'stat-big' }, total), h('div', { class: 'muted small' }, total === 1 ? 'care moment' : 'care moments')),
    h('div', { class: 'week', role: 'img', 'aria-label': `Care moments each day: ${counts.join(', ')}` },
      days.map((d, i) => h('div', { class: d === day ? 'today' : '' }, h('i', { style: `height:${Math.max(4, (counts[i] / max) * 56)}px` }), h('span', null, 'MTWTFSS'[i])))));
}

function signsCard() {
  const c = ci(today());
  const signs = new Set(c.signs || []);
  return h('section', { class: 'card' }, h('h3', null, 'What are you noticing?'),
    S().signs.map((s) => checkRow(s, signs.has(s), (on) => { const set = new Set(c.signs || []); on ? set.add(s) : set.delete(s); c.signs = [...set]; c.signsAt = Date.now(); commit(); })),
    signs.size >= 2 && S().mode !== 'gentle' ? h('div', { class: 'notice' }, h('span', null, 'A few at once. A smaller list might help.'), h('button', { class: 'btn small', onclick: () => { S().mode = 'gentle'; commit(); } }, 'Try gentle mode')) : null);
}

function historyCard() {
  const items = careHistory(A.state, { days: A.historyDays, today: today() });
  const groups = groupByDay(items);
  return h('section', { class: 'card' },
    h('div', { class: 'row between wrap' }, h('h3', null, 'What you used'),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': 'Range' },
        [[7, '7 days'], [30, '30 days']].map(([n, l]) => h('button', { 'aria-pressed': A.historyDays === n, onclick: () => { A.historyDays = n; render(true); } }, l)))),
    !groups.length ? h('p', { class: 'muted center' }, 'Nothing yet. Anything you try shows up here.')
      : groups.map((g) => h('div', null,
        h('div', { class: 'hist-day' }, g.day === today() ? 'Today' : g.day === addDays(today(), -1) ? 'Yesterday' : fmtDay(g.day)),
        g.items.map((it) => {
          const t = toolFor(it.kind);
          return h('div', { class: `hist-item hue-${t ? t.hue : 'gray'}` },
            icon(t ? t.icon : 'eye'),
            h('div', null, h('div', { class: 'what' }, it.kind === 'noticed' ? 'Noticed' : toolLabel(it.kind)), it.detail ? h('div', { class: 'detail' }, it.detail) : null),
            it.timed ? h('time', null, fmtTime(new Date(it.at), tz())) : null);
        }))));
}

export function viewCare() {
  return [
    pageHead('Care', 'Pick one. None of this is a test.'),
    h('div', { class: 'care-grid' },
      h('div', { class: 'col' }, h('div', { class: 'tiles' }, CARE_TOOLS.map(tile)), signsCard()),
      h('div', { class: 'col' }, weekCard(), historyCard())),
  ];
}

// ---------- the little panel for each tool ----------
let breathTimer;
function startBreath(btn) {
  clearInterval(breathTimer);
  A.hold = true;
  let t = 0;
  const step = () => {
    const el = document.getElementById('breath');
    if (!el) { clearInterval(breathTimer); return; }
    el.classList.add('go');
    const p = t % 10;
    el.textContent = p < 4 ? 'Breathe in' : 'Out, slowly';
    if (t >= 60) { clearInterval(breathTimer); A.hold = false; el.classList.remove('go'); el.textContent = 'Nice'; A.sheet = null; logCare('breath', 'One minute', 'A minute of calm. Rest counts.'); }
    t++;
  };
  step(); breathTimer = setInterval(step, 1000);
  btn.textContent = 'Restart';
}

function done(kind, detail, msg) { A.sheet = null; A.hold = false; logCare(kind, detail, msg); }

function quickBody(id) {
  return h('div', { class: 'stack' },
    h('p', { class: 'center muted' }, TOOL_PROMPT[id]),
    usedToday(id)
      ? h('div', { class: 'stack' }, h('p', { class: 'center' }, 'Done today. Lovely.'), h('button', { class: 'link center', onclick: () => { unlogCare(id); A.sheet = null; render(true); } }, 'Undo'))
      : h('button', { class: 'btn big', onclick: () => done(id, '', 'Lovely. Rest counts.') }, 'I did this'));
}

function helpBody() {
  const tasks = A.tasks || [];
  const helpers = S().helpers;
  let who = helpers[0] || '', what = tasks[0]?.name || '';
  const draft = () => `Hi${who ? ` ${who}` : ''}, I'm stretched thin right now. Could you take "${what || 'one thing'}" off my plate, or help me with it this week? Thank you.`;
  const preview = h('div', { class: 'say' }, draft());
  const refresh = () => { preview.textContent = draft(); };
  return h('div', { class: 'stack' },
    helpers.length ? field('Who could help?', select(helpers, who, (v) => { who = v; refresh(); })) : h('p', { class: 'muted small center' }, 'Add names in Settings.'),
    tasks.length ? field('Which task?', select(tasks.map((t) => t.name), what, (v) => { what = v; refresh(); })) : null,
    preview,
    h('div', { class: 'row wrap center' },
      h('button', { class: 'btn', onclick: async () => { await shareText(draft()); done('help', what ? `Asked about ${what}` : '', 'Asking is strong. Rest counts.'); } }, 'Share'),
      h('button', { class: 'btn ghost', onclick: async () => toast((await copyText(draft())) ? 'Copied.' : "Couldn't copy that.") }, 'Copy')));
}

function boundaryBody() {
  const tasks = A.tasks || [];
  const list = A.state.boundaries.filter((b) => !b.doneAt);
  return h('div', { class: 'stack' },
    list.map((b) => h('div', { class: 'row' },
      h('span', { class: 'grow small' }, `${b.title} · ${new Date(b.at).toLocaleString('en-US', { timeZone: tz(), weekday: 'short', hour: 'numeric', minute: '2-digit' })}`),
      h('button', { class: 'btn soft small', onclick: () => { b.doneAt = Date.now(); done('boundary', b.title, 'You showed up. That counts.'); } }, 'I did it'),
      h('button', { class: 'link small', onclick: () => { A.state.boundaries = A.state.boundaries.filter((x) => x !== b); commit(); } }, 'Remove'))),
    h('form', { class: 'form', onsubmit: (e) => {
      e.preventDefault();
      const f = e.target, title = (f.title.value || f.pick.value).trim(), d = f.date.value, t = f.time.value;
      if (!title || !d || !t) return toast('Pick the task, a day and a time.');
      A.state.boundaries.push({ id: `b${Date.now()}`, title, step: f.step.value.trim(), at: zonedTimestamp(d, t), doneAt: null });
      commit(); toast("Set. I'll remind you then.");
    } },
      field('Task', h('select', { name: 'pick' }, h('option', { value: '' }, 'Something else…'), tasks.map((t) => h('option', { value: t.name }, t.name)))),
      field('Or type it', h('input', { type: 'text', name: 'title' })),
      h('div', { class: 'two' }, field('Day', h('input', { type: 'date', name: 'date', value: today() })), field('Time', h('input', { type: 'time', name: 'time', value: '16:00' }))),
      field('First tiny step', h('input', { type: 'text', name: 'step', placeholder: 'Open it and read the first line' })),
      h('button', { class: 'btn soft', type: 'submit' }, 'Set boundary')));
}

function talkBody() {
  const text = "Hey, I've had a lot going on. Do you have time to talk this week?";
  return h('div', { class: 'stack' }, h('p', { class: 'center muted' }, 'A friend, a therapist, anyone safe.'),
    h('div', { class: 'say' }, text),
    h('div', { class: 'row wrap center' },
      h('button', { class: 'btn', onclick: async () => { await shareText(text); done('talk', 'Reached out', 'Reaching out is a real step.'); } }, 'Text someone'),
      h('button', { class: 'btn soft', onclick: () => done('talk', 'Had a session', 'Good for you. Rest counts.') }, 'I had a session')));
}

function journalBody() {
  const entries = [...A.state.journal].reverse().slice(0, 3);
  return h('div', { class: 'stack' },
    h('form', { class: 'form', onsubmit: (e) => {
      e.preventDefault();
      const v = e.target.entry.value.trim();
      if (!v) return;
      A.state.journal.push({ at: Date.now(), text: v });
      A.state.journal = A.state.journal.slice(-60);
      done('journal', '', 'Saved. Rest counts.');
    } },
      h('textarea', { name: 'entry', placeholder: 'Just for you.', 'aria-label': 'Journal entry' }),
      h('button', { class: 'btn', type: 'submit' }, 'Save')),
    entries.map((en) => h('div', { class: 'say small' }, h('div', { class: 'muted' }, new Date(en.at).toLocaleDateString('en-US', { timeZone: tz(), weekday: 'short', month: 'short', day: 'numeric' })), en.text)));
}

export function careSheet() {
  const t = TOOL_BY_ID[A.sheet];
  if (!t) return null;
  let body;
  if (t.id === 'breath') body = h('div', { class: 'stack' }, h('div', { class: 'breath', id: 'breath' }, 'Ready'), h('button', { class: 'btn big', onclick: (e) => startBreath(e.currentTarget) }, 'Start'));
  else if (QUICK_TOOLS.has(t.id)) body = quickBody(t.id);
  else body = { help: helpBody, boundary: boundaryBody, talk: talkBody, journal: journalBody }[t.id]();
  return h('div', { class: 'scrim', onclick: (e) => { if (e.target === e.currentTarget) closeSheet(); } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t.label },
      h('div', { class: 'sheet-head' }, h('h2', { class: 'center' }, t.label), h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: closeSheet }, icon('x'))),
      body));
}
