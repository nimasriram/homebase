// Moments: the morning, evening, car and social pass screens that NFC tags open.
import { h, icon, minutesLabel } from '../ui.js';
import { A, S, tz, today, ci, commit, save, go, toast, field, textInput, checkRow, pageHead, backLink, shareBlock, parseDuration, visibleCalendars, setMode } from '../core.js';
import { pickToday, sortByScore, dueLabel } from '../shared/tasks.js';
import { eventsForDay, dayMessage, carMessage, homeMessage } from '../shared/messages.js';
import { addDays, diffDays, weekStart, dayOf, dateStr, isSunday } from '../shared/time.js';
import { doneCount } from '../shared/game.js';
import { eventItem } from '../components.js';

const MOMENTS = [
  ['morning', 'Morning', 'A gentle start', 'sunrise', 'yellow'],
  ['evening', 'Evening', 'Wrap up softly', 'moon', 'purple'],
  ['car', 'In the car', 'Tell your family', 'car', 'blue'],
  ['pass', 'Social pass', 'Scroll on purpose', 'timer', 'pink'],
];

export function viewMoments() {
  return [
    pageHead('Moments', 'Small rituals for the edges of your day.'),
    h('div', { class: 'tiles' }, MOMENTS.map(([r, label, sub, ic, hue]) => h('button', { class: `tile hue-${hue}`, onclick: () => go(r) }, icon(ic), h('strong', null, label), h('span', { class: 'sub' }, sub)))),
  ];
}

export function viewMorning() {
  const day = today(), c = ci(day);
  const ticked = new Set(c.routine || []);
  const focus = A.tasks ? pickToday(A.tasks, A.state, day, tz()) : [];
  const evs = eventsForDay(A.events, day, tz(), visibleCalendars());
  const msg = dayMessage({ events: A.events, now: new Date(), tz: tz(), include: S().family.calendars, label: S().family.label || 'everyone' });
  return [
    pageHead('Good morning', 'A few minutes, then you are set.'),
    h('section', { class: 'card' }, h('h3', null, 'Start gently'),
      S().routine.map((r) => checkRow(r.label, ticked.has(r.id), (on) => { const set = new Set(c.routine || []); on ? set.add(r.id) : set.delete(r.id); c.routine = [...set]; commit(); }))),
    h('section', { class: 'card' }, h('h3', null, 'How is your energy?'),
      h('div', { class: 'row wrap' }, [['low', 'Low'], ['ok', 'Okay'], ['good', 'Good']].map(([v, l]) => h('button', { class: 'chip', 'aria-pressed': c.energy === v, onclick: () => { c.energy = v; commit(); } }, l))),
      c.energy === 'low' && S().mode !== 'gentle' ? h('div', { class: 'notice' }, h('span', null, 'Low energy? Gentle mode keeps it small.'), h('button', { class: 'btn small', onclick: () => { setMode('gentle'); } }, 'Switch to gentle')) : null),
    focus.length ? h('section', { class: 'card' }, h('h3', null, 'Focus today'),
      focus.map((t) => h('div', { class: 'row' }, h('span', { class: 'grow' }, t.name), h('span', { class: 'small muted' }, dueLabel(t.due, day, tz()))))) : null,
    evs.length ? h('section', { class: 'card' }, h('h3', null, 'On your calendar'), h('div', { class: 'ev-list' }, evs.map((e) => eventItem(e)))) : null,
    S().family.calendars.length || A.cfg.google ? h('section', { class: 'card' }, h('h3', null, 'Tell your family your day'), shareBlock(msg, 'Share')) : null,
    h('button', { class: 'btn big', onclick: () => { c.morningAt = Date.now(); commit(); toast("You're set. Have a good one."); go('today'); } }, c.morningAt ? 'Back to today' : 'Start my day'),
    backLink(),
  ];
}

export function viewEvening() {
  const day = today(), c = ci(day);
  const tomorrow = addDays(day, 1);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
  const counts = days.map((d) => doneCount(A.state, d));
  const max = Math.max(1, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  const tasks = A.tasks || [];
  const dueTomorrow = tasks.filter((t) => dayOf(t.due, tz()) === tomorrow);
  const evs = eventsForDay(A.events, tomorrow, tz(), visibleCalendars());
  const pinned = new Set(A.state.plan[tomorrow] || []);
  const candidates = sortByScore(tasks, tomorrow, tz()).slice(0, 6);
  const doneToday = A.state.doneLog.filter((d) => d.day === day);
  return [
    pageHead('Wrap up', `${doneToday.length ? `You finished ${doneToday.length} today.` : 'Rest days count too.'} ${total} this week.`),
    h('section', { class: 'card' }, h('h3', null, 'This week'),
      h('div', { class: 'week', role: 'img', 'aria-label': `Tasks finished each day: ${counts.join(', ')}` },
        days.map((d, i) => h('div', { class: d === day ? 'today' : '' }, h('span', null, counts[i] || ''), h('i', { style: `height:${Math.max(4, (counts[i] / max) * 56)}px` }), h('span', null, 'MTWTFSS'[i]))))),
    doneToday.length ? h('section', { class: 'card' }, h('h3', null, 'Done today'), doneToday.map((d) => h('div', { class: 'small' }, d.name))) : null,
    h('section', { class: 'card' }, h('h3', null, 'One good thing'),
      h('textarea', { rows: 2, placeholder: 'A win, a laugh, something you noticed.', onchange: (e) => { c.win = e.target.value; save(); } }, c.win || '')),
    h('section', { class: 'card' }, h('h3', null, 'Tomorrow'),
      evs.length ? h('div', { class: 'ev-list' }, evs.map((e) => eventItem(e))) : h('p', { class: 'muted small' }, 'No events.'),
      dueTomorrow.length ? h('p', { class: 'small' }, `Due: ${dueTomorrow.map((t) => t.name).join(', ')}`) : null,
      candidates.length ? h('div', { class: 'stack' }, h('p', { class: 'small muted' }, "Pin up to three for tomorrow."),
        h('div', { class: 'row wrap' }, candidates.map((t) => h('button', { class: 'chip', 'aria-pressed': pinned.has(t.id), onclick: () => {
          const cur = new Set(A.state.plan[tomorrow] || []);
          if (cur.has(t.id)) cur.delete(t.id); else if (cur.size < 3) cur.add(t.id); else return toast('Three is plenty.');
          A.state.plan[tomorrow] = [...cur]; commit();
        } }, t.name)))) : null),
    isSunday(day) ? h('div', { class: 'notice' }, h('span', null, "It's Sunday. Log this week's screen time."), h('button', { class: 'btn small', onclick: () => go('pass') }, 'Log it')) : null,
    h('button', { class: 'btn big', onclick: () => { c.eveningAt = Date.now(); commit(); toast(`Day closed. ${S().petName} says goodnight.`); go('today'); } }, c.eveningAt ? 'Back to today' : 'Close the day'),
    backLink(),
  ];
}

export function viewCar() {
  const include = S().family.calendars;
  const msg = carMessage({ events: A.events, now: new Date(), tz: tz(), include });
  const evs = eventsForDay(A.events, today(), tz(), include).filter((e) => !e.allDay && new Date(e.start) > new Date());
  return [
    pageHead('Heading out', "Let your family know."),
    h('section', { class: 'card' }, h('h3', null, "On my way home"), shareBlock(msg, 'Send to family')),
    evs.length ? h('section', { class: 'card' }, h('h3', null, 'Still ahead'), h('div', { class: 'ev-list' }, evs.map((e) => eventItem(e)))) : null,
    h('section', { class: 'card' }, h('h3', null, 'Made it home'), shareBlock(homeMessage(), 'Send')),
    backLink(),
  ];
}

// ---------- social pass ----------
function taperTarget(app) {
  const c = S().screen[app];
  if (c.baselineMin == null) return null;
  const weeks = c.startWeek ? Math.max(0, Math.round(diffDays(weekStart(today()), c.startWeek) / 7)) : 0;
  return Math.max(c.goalMin, Math.round(c.baselineMin * Math.pow(1 - c.weeklyDropPct / 100, weeks)));
}
export function countdownText(endsAt) {
  const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function screenLogForm() {
  return h('form', { class: 'card form', onsubmit: (e) => {
    e.preventDefault();
    const tt = parseDuration(e.target.tiktok.value), ig = parseDuration(e.target.instagram.value);
    if (tt == null && ig == null) return toast('Enter a time like 3h 10m.');
    const wk = weekStart(today());
    const entry = A.state.screenWeeks.find((w) => w.week === wk) || (A.state.screenWeeks.push({ week: wk }), A.state.screenWeeks[A.state.screenWeeks.length - 1]);
    for (const [app, v] of [['tiktok', tt], ['instagram', ig]]) {
      if (v == null) continue;
      entry[app] = v;
      const c = S().screen[app];
      if (c.baselineMin == null) { c.baselineMin = v; c.startWeek = wk; }
    }
    A.state.screenWeeks.sort((a, b) => a.week.localeCompare(b.week));
    commit(); toast('Logged. Small drops add up.');
  } },
    h('h3', null, "This week's screen time"),
    h('p', { class: 'muted small' }, 'Settings, Screen Time, See All Activity. Read the daily average.'),
    h('div', { class: 'two' }, field('TikTok a day', h('input', { type: 'text', name: 'tiktok', placeholder: '3h 10m' })), field('Instagram a day', h('input', { type: 'text', name: 'instagram', placeholder: '1h 5m' }))),
    h('button', { class: 'btn soft', type: 'submit' }, 'Save this week'));
}

export function viewPass() {
  const p = A.state.activePass;
  const out = [pageHead('Social pass', 'Scrolling as a choice, not a slide.')];
  if (p && p.endsAt > Date.now()) {
    out.push(h('section', { class: 'card' }, h('div', { class: 'countdown', id: 'countdown' }, countdownText(p.endsAt)), h('p', { class: 'muted center' }, "Enjoy it. I'll nudge you when it's up."),
      h('button', { class: 'btn ghost', onclick: () => { A.state.activePass = null; A.state.passes.push({ ...p, endedEarly: true }); commit(); } }, 'End early')));
  } else {
    if (p) { A.state.passes.push(p); A.state.activePass = null; save(); }
    out.push(h('section', { class: 'card' },
      h('button', { class: 'btn big', onclick: () => { const now = Date.now(); A.state.activePass = { startAt: now, endsAt: now + S().pass.minutes * 60000 }; commit(); } }, `Start a ${minutesLabel(S().pass.minutes)} pass`),
      h('p', { class: 'muted small center' }, 'A commitment timer. iPhone Screen Time does the blocking.')));
  }
  const wk = weekStart(today());
  const used = A.state.passes.filter((x) => dateStr(new Date(x.startAt), tz()) >= wk).length;
  out.push(h('p', { class: 'muted small center' }, `${used} ${used === 1 ? 'pass' : 'passes'} this week`));
  for (const app of ['tiktok', 'instagram']) {
    const c = S().screen[app], t = taperTarget(app);
    const last = [...A.state.screenWeeks].reverse().find((w) => w[app] != null);
    out.push(h('section', { class: 'card' }, h('h3', null, app === 'tiktok' ? 'TikTok' : 'Instagram'),
      t == null ? h('p', { class: 'muted' }, 'Log a week below to set a starting point.')
        : h('div', { class: 'stack' },
          h('div', null, h('strong', null, `This week: ${minutesLabel(t)} a day`), h('span', { class: 'muted' }, ` (from ${minutesLabel(c.baselineMin)}, toward ${minutesLabel(c.goalMin)})`)),
          last ? h('div', { class: 'small muted' }, `Last logged: ${minutesLabel(last[app])} a day`) : null,
          h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, Math.round(((c.baselineMin - t) / Math.max(1, c.baselineMin - c.goalMin)) * 100))}%` })))));
  }
  out.push(screenLogForm());
  out.push(backLink());
  return out;
}
