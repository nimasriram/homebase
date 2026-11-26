// Shared app state, network calls and small helpers used by every screen.
import { h, copyText, shareText } from './ui.js';
import { normalizeState } from './shared/defaults.js';
import { dateStr, addDays } from './shared/time.js';
import { categoryOf, groupOf } from './shared/tasks.js';
import { award } from './shared/game.js';

export const A = {
  cfg: null, state: null, tasks: null, schema: { priorities: [], categories: [], hasCategory: false },
  events: [], calList: [], route: 'today', open: null, adding: false, showMore: false, bonus: false,
  toastMsg: '', pending: false, loadErr: '', completing: new Set(), tags: null,
  filter: 'all', planMonth: null, planSel: null, sheet: null, gardenOpen: false, pulse: 0,
  draft: null, dirty: false, settingsSection: 'day', historyDays: 7, careNote: '', hold: false, onLogin: null, calErr: '',
};

export const ROUTES = ['today', 'plan', 'day', 'care', 'moments', 'settings', 'morning', 'evening', 'car', 'pass'];
export const TAB_FOR = { day: 'plan', morning: 'moments', evening: 'moments', car: 'moments', pass: 'moments' };

export const tz = () => A.cfg?.tz || 'America/Chicago';
export const today = () => dateStr(new Date(), tz());
export const S = () => A.state.settings;
export const ci = (day) => (A.state.checkins[day] ||= {});

// The shell registers how to draw everything, so screens can ask for a redraw without importing it.
let renderer = () => {};
export const setRenderer = (fn) => { renderer = fn; };
export const render = (force) => renderer(force);

// ---------- network ----------
export async function api(method, url, body) {
  try {
    const res = await fetch(url, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    if (res.status === 401 && url !== '/api/login') A.onLogin?.();
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: 'You look offline.' } };
  }
}

// ---------- theme ----------
export function resolvedTheme(settings = S()) {
  if (settings.theme === 'auto') return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  return settings.theme === 'dark' ? 'dark' : 'light';
}
export function applyTheme(settings = S()) {
  const el = document.documentElement;
  const theme = resolvedTheme(settings);
  el.dataset.theme = theme;
  el.dataset.accent = settings.accent || 'purple';
  el.dataset.mode = A.state ? S().mode : 'normal';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#2a2a4d' : '#f5f2ff');
  try { localStorage.setItem('hb_prefs', JSON.stringify({ theme: settings.theme, accent: settings.accent, mode: el.dataset.mode })); } catch { /* private mode */ }
}
export function toggleTheme() {
  const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
  S().theme = next;
  if (A.draft) A.draft.theme = next;
  applyTheme(A.draft || S());
  commit();
}
export function setMode(mode) {
  S().mode = mode;
  A.bonus = false;
  applyTheme(A.draft || S());
  commit();
}

// ---------- state ----------
let saveTimer;
export function save() {
  A.state.updatedAt = Date.now();
  try { localStorage.setItem('hb_state', JSON.stringify(A.state)); } catch { /* private mode */ }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(pushState, 700);
}
async function pushState() {
  const r = await api('PUT', '/api/state', { state: A.state });
  if (r.status === 409 && r.data?.state) { A.state = normalizeState(r.data.state); applyTheme(); render(); }
}
export function commit() { save(); render(true); }

export async function loadState() {
  let local = null;
  try { local = JSON.parse(localStorage.getItem('hb_state') || 'null'); } catch { /* ignore */ }
  const r = await api('GET', '/api/state');
  const server = r.ok ? r.data.state : null;
  const pick = (server?.updatedAt || 0) >= (local?.updatedAt || 0) ? server : local;
  A.state = normalizeState(pick);
  applyTheme();
  const outdated = pick && (pick.v || 1) < A.state.v;
  if (outdated || (local && (local.updatedAt || 0) > (server?.updatedAt || 0)) || !pick) save();
}

export function toast(msg) {
  A.toastMsg = msg;
  render(true);
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { A.toastMsg = ''; render(); }, 3400);
}

// ---------- tasks ----------
export function logDone(task, source) {
  const day = today();
  const xp = award(A.state, task, day);
  A.state.xp += xp;
  if (xp) A.pulse = Date.now();
  A.state.doneLog.push({ id: task.id, day, name: task.name, xp, at: Date.now(), g: groupOf(categoryOf(task, A.state.catOverride)), source });
  const cutoff = addDays(day, -120);
  A.state.doneLog = A.state.doneLog.filter((d) => d.day >= cutoff);
  return xp;
}

export async function refreshTasks(force) {
  if (!A.cfg?.notion) return;
  const r = await api('GET', `/api/tasks${force ? '?refresh=1' : ''}`);
  if (!r.ok) { A.loadErr = r.data?.error || 'Could not reach Notion.'; render(); return; }
  A.loadErr = '';
  const prev = A.tasks;
  const next = r.data.tasks.filter((t) => !A.completing.has(t.id));
  A.schema = r.data.schema;
  if (prev) {
    // Checked off in Notion? It leaves the open list, so credit it here.
    const still = new Set(next.map((t) => t.id));
    const day = today();
    let changed = false;
    for (const t of prev) {
      if (!still.has(t.id) && !A.completing.has(t.id) && !A.state.doneLog.some((d) => d.id === t.id && d.day === day)) {
        logDone(t, 'notion'); changed = true;
      }
    }
    A.tasks = next;
    if (changed) save();
  } else A.tasks = next;
  render();
}

export async function completeTask(task) {
  A.completing.add(task.id);
  const xp = logDone(task, 'app');
  A.tasks = A.tasks.filter((t) => t.id !== task.id);
  if (A.open === task.id) A.open = null;
  save();
  toast(xp ? `+${xp}. ${S().petName} grew a little.` : 'Done. Well done.');
  const r = await api('PATCH', `/api/tasks/${task.id}`, { done: true });
  A.completing.delete(task.id);
  if (!r.ok) {
    A.tasks.push(task);
    A.state.xp -= xp;
    A.state.doneLog = A.state.doneLog.filter((d) => !(d.id === task.id && d.day === today()));
    commit();
    toast("Couldn't update Notion. The task is back.");
  }
}

export async function addTask(form) {
  const f = new FormData(form);
  const name = String(f.get('name') || '').trim();
  if (!name) return;
  const r = await api('POST', '/api/tasks', { name, priority: f.get('priority') || undefined, due: f.get('due') || null, category: f.get('category') || undefined });
  if (r.ok) { A.tasks.push(r.data.task); A.adding = false; commit(); toast('Added to Notion.'); }
  else toast(r.data?.error || "Couldn't add that.");
}

// ---------- care ----------
/** Record that you used a care tool. This is what the Care history shows. */
export function logCare(kind, detail = '', msg = 'Noted. Rest counts.') {
  (A.state.rest[today()] ||= []).push({ kind, at: Date.now(), detail });
  const cutoff = addDays(today(), -120);
  for (const d of Object.keys(A.state.rest)) if (d < cutoff) delete A.state.rest[d];
  commit();
  if (msg) toast(msg);
}
export function unlogCare(kind) {
  const list = A.state.rest[today()] || [];
  const i = list.map((x) => x.kind).lastIndexOf(kind);
  if (i >= 0) { list.splice(i, 1); commit(); }
}
export const usedToday = (kind) => (A.state.rest[today()] || []).some((r) => r.kind === kind);

// ---------- calendar ----------
export async function refreshEvents(range) {
  if (!A.cfg?.google) return;
  const d = today();
  const ranges = range ? [range] : [[addDays(d, -7), addDays(d, 9)]];
  if (!range && A.planMonth) ranges.push([addDays(A.planMonth, -8), addDays(A.planMonth, 40)]);
  for (const [from, to] of ranges) {
    const q = new URLSearchParams({ from: `${addDays(from, -1)}T00:00:00Z`, to: `${addDays(to, 1)}T00:00:00Z` });
    const r = await api('GET', `/api/events?${q}`);
    if (!r.ok) { A.calErr = r.data?.error || 'Could not reach Google Calendar.'; continue; }
    A.calErr = '';
    // Replace what we had for these days, so events moved or deleted in Google disappear here too.
    const inRange = (e) => { const day = String(e.start).slice(0, 10); return day >= from && day <= to; };
    const byId = new Map(A.events.filter((e) => !inRange(e)).map((e) => [e.id, e]));
    for (const e of r.data.events) byId.set(e.id, e);
    const cutoff = addDays(d, -70);
    A.events = [...byId.values()].filter((e) => String(e.end || e.start).slice(0, 10) >= cutoff);
  }
  render();
}

export function toggleAttended(ev) {
  const on = !A.state.attended[ev.id];
  if (on) A.state.attended[ev.id] = Date.now(); else delete A.state.attended[ev.id];
  const cutoff = Date.now() - 150 * 86400000;
  for (const [id, at] of Object.entries(A.state.attended)) if (at < cutoff) delete A.state.attended[id];
  commit();
  if (on) toast('Marked. Nice showing up.');
}

// ---------- navigation ----------
export function leaveSettingsOk() {
  if (A.route === 'settings' && A.dirty && !window.confirm('Leave without saving your changes?')) return false;
  if (A.route === 'settings' && A.draft) discardDraft();
  return true;
}
export function discardDraft() {
  A.draft = null; A.dirty = false;
  applyTheme();
}
export function go(route, opts = {}) {
  if (!ROUTES.includes(route)) route = 'today';
  if (route !== 'settings' && !leaveSettingsOk()) return;
  A.route = route;
  A.sheet = opts.sheet || null;
  A.hold = false;
  if (opts.date) A.planSel = opts.date;
  if (route === 'settings') { if (!A.tags) loadSettingsData(); }
  render(true);
  window.scrollTo(0, 0);
}
export async function loadSettingsData() {
  const [t, c] = await Promise.all([api('GET', '/api/tags'), api('GET', '/api/calendars')]);
  if (t.ok) A.tags = t.data.tags;
  if (c.ok) A.calList = c.data.calendars.map((x) => x.name);
  render();
}

// ---------- shared bits ----------
export const field = (label, input) => h('label', { class: 'field' }, h('span', null, label), input);
export function textInput(value, onChange, type = 'text', extra = {}) {
  return h('input', { type, value: value ?? '', ...extra, onchange: (e) => onChange(e.target.value) });
}
export function select(options, value, onChange, extra = {}) {
  return h('select', { ...extra, onchange: (e) => onChange(e.target.value) },
    options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: v === value }, l); }));
}
export function checkRow(label, checked, onChange) {
  return h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) }), h('span', null, label));
}
export function pageHead(title, sub) {
  return h('header', { class: 'page-head' }, h('h1', null, title), sub ? h('p', { class: 'sub' }, sub) : null);
}
export function backLink(route = 'moments', label = 'Back') {
  return h('button', { class: 'link center', onclick: () => go(route) }, label);
}
export function shareBlock(text, label = 'Send') {
  return h('div', { class: 'stack' },
    h('div', { class: 'say' }, text),
    h('div', { class: 'row wrap center' },
      h('button', { class: 'btn', onclick: async () => { const r = await shareText(text); if (r === 'copied') toast('Copied. Paste it into your chat.'); if (r === 'failed') toast("Couldn't copy that."); } }, label),
      h('button', { class: 'btn ghost', onclick: async () => toast((await copyText(text)) ? 'Copied.' : "Couldn't copy that.") }, 'Copy')));
}
export function parseDuration(str) {
  const s = String(str || '').trim().toLowerCase();
  if (!s) return null;
  const hm = /(\d+(?:\.\d+)?)\s*h/.exec(s), mm = /(\d+)\s*m/.exec(s);
  if (hm || mm) return Math.round((hm ? parseFloat(hm[1]) * 60 : 0) + (mm ? parseInt(mm[1], 10) : 0));
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}
/** Convert a local date + time in the app timezone into a timestamp. */
export function zonedTimestamp(d, t) {
  const guess = new Date(`${d}T${t}:00Z`).getTime();
  const shown = new Date(new Date(guess).toLocaleString('en-US', { timeZone: tz() })).getTime();
  const asLocal = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
  return guess + (asLocal - shown);
}
export function visibleCalendars() {
  const names = [...new Set(A.events.map((e) => e.calendar))];
  const include = names.filter((n) => !S().hiddenCalendars.includes(n));
  return names.length && !include.length ? ['__none__'] : include;
}