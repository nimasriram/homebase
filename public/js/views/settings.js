// Settings: a left-hand list (a drawer on phones) and a Save button that confirms every change.
import { h, icon, copyText } from '../ui.js';
import { A, S, api, commit, render, toast, field, textInput, select, checkRow, applyTheme, discardDraft } from '../core.js';
import { CARE_TOOLS } from '../shared/care.js';
import { isTracked } from '../shared/calendar.js';

const SECTIONS = [
  ['day', 'Your day', 'sun'], ['gentle', 'Gentle mode', 'moon'], ['garden', 'Garden', 'leaf'], ['reminders', 'Reminders', 'bell'],
  ['calendars', 'Calendars', 'plan'], ['family', 'Family message', 'users'], ['screen', 'Screen time', 'phone'],
  ['look', 'Look', 'palette'], ['tags', 'NFC tags', 'nfc'], ['connections', 'Connections', 'link'],
];
const SWATCH = { blue: '#8dbcff', purple: '#b8a1ff', pink: '#ffa6d3', yellow: '#ffdf6e', green: '#8ae2b4' };
const lines = (v) => v.split('\n').map((x) => x.trim()).filter(Boolean);

function urlB64(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((ch) => ch.charCodeAt(0)));
}
export async function enablePush() {
  if (!A.cfg.push) return toast('Push keys are not set on the server yet.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return toast('On iPhone: Share, Add to Home Screen, then open Homebase from there.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return toast('Notifications are off. Change that in your phone settings.');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(A.cfg.vapidPublicKey) }));
  const r = await api('POST', '/api/push/subscribe', { subscription: sub.toJSON() });
  toast(r.ok ? 'Notifications are on for this device.' : "Couldn't turn those on.");
}

export function saveSettings() {
  if (!A.draft) return;
  A.state.settings = A.draft;
  A.draft = null; A.dirty = false;
  applyTheme();
  commit();
  toast('Saved.');
}

export function viewSettings() {
  if (!A.draft) A.draft = structuredClone(S());
  const d = A.draft;
  const touch = (fn) => { fn(); A.dirty = true; applyTheme(d); render(true); };
  const num = (v, lo, hi, dflt) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) && v !== '' ? Number(v) : dflt));
  const sec = A.settingsSection;
  const cals = [...new Set([...A.calList, ...A.events.map((e) => e.calendar)])];
  const body = [];
  const card = (title, ...kids) => h('section', { class: 'card form' }, h('h2', { class: 'center' }, title), ...kids);

  if (sec === 'day') body.push(card('Your day',
    h('div', { class: 'two' },
      field('Tasks to show', textInput(d.topN, (v) => touch(() => { d.topN = num(v, 1, 8, 5); }), 'number', { min: 1, max: 8 })),
      field('Daily goal', textInput(d.dailyGoal, (v) => touch(() => { d.dailyGoal = num(v, 1, 10, 3); }), 'number', { min: 1, max: 10 }))),
    field('Morning routine (one per line)', h('textarea', { onchange: (e) => touch(() => { d.routine = lines(e.target.value).map((label, i) => ({ id: `r${i + 1}`, label })); }) }, d.routine.map((r) => r.label).join('\n'))),
    field('Signs to watch (one per line)', h('textarea', { onchange: (e) => touch(() => { d.signs = lines(e.target.value); }) }, d.signs.join('\n'))),
    field('People who can help (commas)', textInput(d.helpers.join(', '), (v) => touch(() => { d.helpers = v.split(',').map((x) => x.trim()).filter(Boolean); })))));

  if (sec === 'gentle') body.push(card('Gentle mode',
    h('p', { class: 'muted small center' }, 'How much shows up when you pick Gentle.'),
    h('div', { class: 'two' },
      field('School and work', textInput(d.gentleCaps.pro, (v) => touch(() => { d.gentleCaps.pro = num(v, 0, 5, 1); }), 'number', { min: 0, max: 5 })),
      field('Personal', textInput(d.gentleCaps.personal, (v) => touch(() => { d.gentleCaps.personal = num(v, 0, 5, 1); }), 'number', { min: 0, max: 5 }))),
    h('h3', null, 'Care plan on Today'),
    CARE_TOOLS.map((t) => checkRow(t.label, d.carePlan.includes(t.id), (on) => touch(() => { d.carePlan = on ? [...d.carePlan, t.id] : d.carePlan.filter((x) => x !== t.id); })))));

  if (sec === 'garden') body.push(card('Garden', field('Plant name', textInput(d.petName, (v) => touch(() => { d.petName = v.trim() || 'Pebble'; })))));

  if (sec === 'reminders') body.push(card('Reminders',
    checkRow('Send me reminders', d.notify.enabled, (on) => touch(() => { d.notify.enabled = on; })),
    h('div', { class: 'two' }, field('Morning plan', textInput(d.notify.morning, (v) => touch(() => { d.notify.morning = v; }), 'time')), field('Evening wrap-up', textInput(d.notify.evening, (v) => touch(() => { d.notify.evening = v; }), 'time'))),
    checkRow('Remind me about deadlines', d.notify.deadlines, (on) => touch(() => { d.notify.deadlines = on; })),
    field('Deadline reminder time', textInput(d.notify.deadlineTime, (v) => touch(() => { d.notify.deadlineTime = v; }), 'time')),
    h('div', { class: 'two' }, field('Quiet from', textInput(d.quiet.from, (v) => touch(() => { d.quiet.from = v; }), 'time')), field('Quiet until', textInput(d.quiet.to, (v) => touch(() => { d.quiet.to = v; }), 'time'))),
    h('div', { class: 'row wrap center' },
      h('button', { class: 'btn soft', onclick: enablePush }, 'Turn on for this device'),
      h('button', { class: 'btn ghost', onclick: async () => { const r = await api('POST', '/api/push/test'); toast(r.ok ? (r.data.delivered ? 'Sent.' : 'No device is subscribed yet.') : r.data.error || "Couldn't send."); } }, 'Send a test'))));

  if (sec === 'calendars') body.push(card('Calendars',
    !cals.length ? h('p', { class: 'muted center' }, 'Connect Google Calendar to choose.') : [
      h('h3', null, 'Show on Plan'),
      cals.map((n) => checkRow(n, !d.hiddenCalendars.includes(n), (on) => touch(() => { d.hiddenCalendars = on ? d.hiddenCalendars.filter((x) => x !== n) : [...d.hiddenCalendars, n]; }))),
      h('h3', null, 'Check off attendance'),
      h('p', { class: 'muted small' }, 'Events here get a Went button. Classes are picked for you until you choose.'),
      cals.map((n) => checkRow(n, isTracked(d, n), (on) => touch(() => {
        const cur = new Set(cals.filter((c) => isTracked(d, c)));
        if (on) cur.add(n); else cur.delete(n);
        d.attendCalendars = [...cur];
      }))),
    ]));

  if (sec === 'family') body.push(card('Family message',
    field('Greeting name', textInput(d.family.label, (v) => touch(() => { d.family.label = v.trim(); }))),
    h('p', { class: 'muted small' }, 'Calendars that may appear in messages.'),
    cals.length ? cals.map((n) => checkRow(n, d.family.calendars.includes(n), (on) => touch(() => { d.family.calendars = on ? [...d.family.calendars, n] : d.family.calendars.filter((x) => x !== n); }))) : h('p', { class: 'muted small' }, 'Connect Google Calendar to choose.')));

  if (sec === 'screen') body.push(card('Screen time',
    field('Pass length (minutes)', textInput(d.pass.minutes, (v) => touch(() => { d.pass.minutes = num(v, 5, 600, 120); }), 'number', { min: 5, step: 5 })),
    ['tiktok', 'instagram'].map((app) => h('div', { class: 'two' },
      field(`${app === 'tiktok' ? 'TikTok' : 'Instagram'} goal (min a day)`, textInput(d.screen[app].goalMin, (v) => touch(() => { d.screen[app].goalMin = num(v, 0, 600, 60); }), 'number', { min: 0, step: 5 })),
      field('Drop a week (%)', textInput(d.screen[app].weeklyDropPct, (v) => touch(() => { d.screen[app].weeklyDropPct = num(v, 0, 50, 10); }), 'number', { min: 0, max: 50 })))))); 

  if (sec === 'look') body.push(card('Look',
    h('h3', null, 'Theme'),
    h('div', { class: 'row center' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'Theme' },
      [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']].map(([v, l]) => h('button', { 'aria-pressed': d.theme === v, onclick: () => touch(() => { d.theme = v; }) }, l)))),
    h('h3', null, 'Accent color'),
    h('div', { class: 'swatches', style: 'justify-content:center' }, Object.entries(SWATCH).map(([k, c]) => h('button', { class: 'swatch', style: `--c:${c}`, 'aria-pressed': d.accent === k, 'aria-label': k, onclick: () => touch(() => { d.accent = k; }) })))));

  if (sec === 'tags') body.push(card('NFC tags',
    h('p', { class: 'muted small center' }, 'Write each link to its own tag. Each one signs you in. Keep them private.'),
    !A.tags ? h('p', { class: 'muted center' }, 'Loading…') : A.tags.map((t) => h('div', { class: 'tag-row' }, icon('nfc'),
      h('div', null, h('strong', null, t.label), h('div', { class: 'small muted' }, t.hint)),
      h('button', { class: 'btn soft small', onclick: async () => toast((await copyText(t.url)) ? `Copied ${t.label}.` : "Couldn't copy that.") }, 'Copy link')))));

  if (sec === 'connections') body.push(card('Connections',
    h('div', null, `Notion: ${A.cfg.notion ? 'connected' : 'not set up'}`),
    h('div', null, `Google Calendar: ${A.cfg.google ? 'connected' : A.cfg.googleConfigured ? 'ready to connect' : 'not set up'}`),
    A.cfg.googleConfigured && !A.cfg.google ? h('a', { class: 'btn soft', href: '/api/setup/google/start' }, 'Connect Google Calendar') : null,
    h('div', null, `Notifications: ${A.cfg.push ? 'ready' : 'not set up'}`),
    h('button', { class: 'link', onclick: async () => { await api('POST', '/api/logout'); try { localStorage.removeItem('hb_state'); } catch { /* ignore */ } location.reload(); } }, 'Sign out of this device')));

  const label = SECTIONS.find((s) => s[0] === sec)?.[1];
  const nav = h('nav', { class: `set-nav${A.navOpen ? ' open' : ''}`, 'aria-label': 'Settings' },
    h('div', { class: 'set-head' }, h('span', null, 'Settings'), h('button', { class: 'icon-btn', 'aria-label': 'Close menu', onclick: () => { A.navOpen = false; render(true); } }, icon('x'))),
    SECTIONS.map(([id, l, ic]) => h('button', { class: 'set-item', 'aria-current': sec === id, onclick: () => { A.settingsSection = id; A.navOpen = false; render(true); window.scrollTo(0, 0); } }, icon(ic), l)));

  return [
    h('header', { class: 'page-head' }, h('h1', null, 'Settings')),
    h('div', { class: 'settings' },
      A.navOpen ? h('div', { class: 'set-scrim', onclick: () => { A.navOpen = false; render(true); } }) : null,
      nav,
      h('div', { class: 'set-body' },
        h('div', { class: 'set-top' }, h('button', { class: 'btn soft', 'aria-label': 'Open settings menu', onclick: () => { A.navOpen = true; render(true); } }, icon('menu'), label)),
        body)),
    A.dirty ? h('div', { class: 'savebar', role: 'status' }, h('span', null, 'Unsaved changes'),
      h('button', { class: 'btn ghost small', onclick: () => { discardDraft(); render(true); } }, 'Discard'),
      h('button', { class: 'btn small', onclick: saveSettings }, 'Save')) : null,
  ];
}
