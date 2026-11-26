// The shell: navigation, the corner garden, sign-in, and the refresh loops.
import { h, svg, icon, copyText } from './ui.js';
import { A, S, ROUTES, TAB_FOR, api, today, go, render as _r, setRenderer, loadState, refreshTasks, refreshEvents, toggleTheme, resolvedTheme, applyTheme, toast } from './core.js';
import { stageSvg, miniSvg } from './garden.js';
import { gardenWidget } from './widget.js';
import { viewToday } from './views/today.js';
import { viewPlan, viewDay } from './views/plan.js';
import { viewCare, careSheet, closeSheet } from './views/care.js';
import { viewMoments, viewMorning, viewEvening, viewCar, viewPass, countdownText } from './views/moments.js';
import { viewSettings } from './views/settings.js';

const root = document.getElementById('app');
const VIEWS = { today: viewToday, plan: viewPlan, day: viewDay, care: viewCare, moments: viewMoments, settings: viewSettings, morning: viewMorning, evening: viewEvening, car: viewCar, pass: viewPass };
const TABS = [['today', 'Today'], ['plan', 'Plan'], ['care', 'Care'], ['moments', 'Moments'], ['settings', 'Settings']];

function draw(force) {
  if (!A.state) return;
  const el = document.activeElement;
  if (!force && el && root.contains(el) && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { A.pending = true; return; }
  if (A.hold && !force) return;
  A.pending = false;
  const y = window.scrollY;
  const tab = TAB_FOR[A.route] || A.route;
  const dark = resolvedTheme() === 'dark';
  const go_ = (r) => () => go(r);
  const shell = h('div', { class: 'shell' },
    h('aside', { class: 'side' },
      h('div', { class: 'brand' }, svg(miniSvg(A.state.xp)), 'Homebase'),
      TABS.map(([r, l]) => h('button', { class: 'side-item', 'aria-current': tab === r ? 'page' : null, onclick: go_(r) }, icon(r), l)),
      h('div', { class: 'grow' }),
      h('button', { class: 'side-item', onclick: toggleTheme }, icon(dark ? 'sun' : 'moon'), dark ? 'Light mode' : 'Dark mode')),
    h('main', { class: 'main' },
      h('div', { class: 'topbar' }, h('button', { class: 'icon-btn', 'aria-label': dark ? 'Switch to light mode' : 'Switch to dark mode', onclick: toggleTheme }, icon(dark ? 'sun' : 'moon'))),
      VIEWS[A.route]()),
    h('nav', { class: 'tabs', 'aria-label': 'Main' }, TABS.map(([r, l]) => h('button', { class: 'tab', 'aria-current': tab === r ? 'page' : null, onclick: go_(r) }, icon(r), h('span', null, l)))),
    gardenWidget(),
    A.route === 'care' || A.sheet ? careSheet() : null,
    A.toastMsg ? h('div', { class: 'toast', role: 'status' }, A.toastMsg) : null);
  root.replaceChildren(shell);
  window.scrollTo(0, y);
}
setRenderer(draw);
document.addEventListener('focusout', () => { if (A.pending) setTimeout(() => draw(), 80); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && A.sheet) closeSheet(); });

function showLogin() {
  root.replaceChildren(h('form', { class: 'login', onsubmit: async (e) => {
    e.preventDefault();
    const r = await api('POST', '/api/login', { key: e.target.key.value });
    if (r.ok) boot(); else e.target.querySelector('.err').textContent = r.data?.error || 'Try again.';
  } },
  h('div', { class: 'logo' }, svg(stageSvg(3))), h('h1', null, 'Homebase'), h('p', { class: 'muted' }, 'Enter your passcode once on this device. Your NFC tags sign you in on their own.'),
  h('input', { type: 'password', name: 'key', autocomplete: 'current-password', 'aria-label': 'Passcode', required: true }),
  h('div', { class: 'err small', style: 'color:var(--pink-d)', role: 'alert' }),
  h('button', { class: 'btn big', type: 'submit' }, 'Unlock')));
}
A.onLogin = showLogin;

let booted = false;
async function boot() {
  const s = await api('GET', '/api/session');
  if (!s.ok) { if (s.status !== 401) root.replaceChildren(h('div', { class: 'login' }, h('p', null, "Homebase can't reach its server. Check your connection and reload."))); return; }
  A.cfg = s.data.config;
  await loadState();
  try { A.gardenOpen = localStorage.getItem('hb_garden') === '1'; } catch { /* private mode */ }
  applyTheme();
  const params = new URLSearchParams(location.search);
  if (params.get('go')) A.route = ROUTES.includes(params.get('go')) ? params.get('go') : 'today';
  if (params.toString()) history.replaceState(null, '', location.pathname);
  draw(true);
  if (!booted) { booted = true; startLoops(); }
  refreshTasks(); refreshEvents();
}
function startLoops() {
  setInterval(() => { if (!document.hidden) { refreshTasks(); refreshEvents(); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.state) { refreshTasks(); refreshEvents(); } });
  setInterval(() => {
    const el = document.getElementById('countdown');
    const p = A.state?.activePass;
    if (el && p) { el.textContent = countdownText(p.endsAt); if (p.endsAt <= Date.now()) draw(true); }
  }, 1000);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.go && A.state) go(e.data.go); });
}
boot();
