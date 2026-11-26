import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadDotEnv } from './lib/config.js';
import { Store } from './lib/store.js';
import { makeAuth, makeLimiter, parseCookies, sessionCookie, clearCookie } from './lib/auth.js';
import { createNotion } from './lib/notion.js';
import { createGoogle } from './lib/google.js';
import { sendPush } from './lib/push.js';
import { tinySteps } from './lib/claude.js';
import { planNotifications } from './lib/notify.js';
import { TAGS, tagById, actionFor } from './lib/tags.js';
import { normalizeState } from './public/js/shared/defaults.js';
import { dayMessage, carMessage, homeMessage } from './public/js/shared/messages.js';
import { guessCategory } from './public/js/shared/tasks.js';
import { parts } from './public/js/shared/time.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon',
};

export function createApp(cfg, deps = {}) {
  const fetchFn = deps.fetch || fetch;
  const now = deps.now || (() => new Date());
  const store = deps.store || new Store(cfg.dataDir);
  const auth = makeAuth({ accessKey: cfg.accessKey, sessionSecret: cfg.sessionSecret });
  const limiter = makeLimiter();
  const notion = cfg.notion.token && (cfg.notion.databaseId || cfg.notion.dataSourceId) ? createNotion(cfg.notion, fetchFn) : null;
  const google = createGoogle(cfg.google, `${cfg.baseUrl}/api/setup/google/callback`, fetchFn);
  const pushReady = !!(cfg.vapid.publicKey && cfg.vapid.privateKey);
  const secure = cfg.baseUrl.startsWith('https://');

  // ---------- helpers ----------
  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
    res.end(JSON.stringify(body));
  };
  const text = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  };
  const redirect = (res, to, headers = {}) => { res.writeHead(302, { Location: to, ...headers }); res.end(); };
  const readBody = (req) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 1_000_000) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
  const isAuthed = (req) => {
    const bearer = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    if (bearer && auth.checkKey(bearer)) return true;
    return auth.checkSession(parseCookies(req.headers.cookie).hb_session);
  };
  const ip = (req) => req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const loadState = () => normalizeState(store.read('state', null));

  async function getTasks(force) {
    if (!notion) return [];
    return notion.listTasks({ force });
  }
  async function getEvents(fromIso, toIso) {
    if (!google.connected()) return [];
    return google.listEvents(fromIso, toIso);
  }
  const dayRange = () => {
    const t = now();
    return [new Date(t.getTime() - 3 * 3600000).toISOString(), new Date(t.getTime() + 36 * 3600000).toISOString()];
  };

  // ---------- push ----------
  const subs = () => store.read('push', []);
  async function broadcast(payload) {
    if (!pushReady) return 0;
    let delivered = 0;
    const keep = [];
    for (const sub of subs()) {
      try {
        const r = await sendPush(sub, payload, cfg.vapid, fetchFn);
        if (r.ok) delivered++;
        if (!r.gone) keep.push(sub);
      } catch { keep.push(sub); }
    }
    store.write('push', keep);
    return delivered;
  }

  async function tick() {
    const state = loadState();
    if (!state.updatedAt) return [];
    const [from, to] = dayRange();
    let tasks = [], events = [];
    try { tasks = await getTasks(false); } catch { /* keep going without tasks */ }
    try { events = await getEvents(from, to); } catch { /* keep going without events */ }
    const sent = store.read('sent', {});
    const due = planNotifications({ now: now(), tz: cfg.tz, state, tasks, events, sent });
    for (const n of due) {
      await broadcast({ title: n.title, body: n.body, url: n.url, tag: n.key });
      sent[n.key] = Date.now();
    }
    if (due.length) {
      const cutoff = Date.now() - 14 * 86400000;
      for (const k of Object.keys(sent)) if (sent[k] < cutoff) delete sent[k];
      store.write('sent', sent);
    }
    return due;
  }

  // ---------- routes ----------
  async function api(req, res, url) {
    const m = req.method;
    const p = url.pathname;

    if (p === '/api/login' && m === 'POST') {
      const addr = ip(req);
      if (limiter.blocked(addr)) return json(res, 429, { error: 'Too many tries. Wait a few minutes.' });
      const body = await readBody(req);
      if (!auth.checkKey(body.key)) { limiter.fail(addr); return json(res, 401, { error: 'That passcode is not right.' }); }
      limiter.clear(addr);
      return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(auth.sessionToken, secure) });
    }
    if (p === '/api/logout' && m === 'POST') return json(res, 200, { ok: true }, { 'Set-Cookie': clearCookie() });

    // Everything below needs to be signed in.
    if (!isAuthed(req)) return json(res, 401, { error: 'login' });

    if (p === '/api/session') {
      return json(res, 200, {
        ok: true,
        config: {
          tz: cfg.tz, notion: !!notion, google: google.connected(), googleConfigured: google.configured(),
          push: pushReady, vapidPublicKey: cfg.vapid.publicKey || null, claude: !!cfg.claude.apiKey,
        },
      });
    }

    if (p === '/api/state') {
      if (m === 'GET') return json(res, 200, { state: store.read('state', null) });
      if (m === 'PUT') {
        const body = await readBody(req);
        const incoming = body.state;
        if (!incoming || typeof incoming !== 'object') return json(res, 400, { error: 'state required' });
        const current = store.read('state', null);
        if (current && (current.updatedAt || 0) > (incoming.updatedAt || 0)) return json(res, 409, { error: 'newer', state: current });
        store.write('state', incoming);
        return json(res, 200, { ok: true });
      }
    }

    if (p === '/api/tasks') {
      if (!notion) return json(res, 200, { tasks: [], schema: { priorities: [], categories: [], hasCategory: false }, connected: false });
      if (m === 'GET') {
        const tasks = await getTasks(url.searchParams.get('refresh') === '1');
        return json(res, 200, { tasks, schema: await notion.getSchema(), connected: true, fetchedAt: Date.now() });
      }
      if (m === 'POST') {
        const b = await readBody(req);
        if (!b.name || !String(b.name).trim()) return json(res, 400, { error: 'A task needs a name.' });
        const task = await notion.createTask({
          name: String(b.name).trim(), priority: b.priority, due: b.due || null,
          category: b.category || (guessCategory(b.name) !== 'other' ? guessCategory(b.name) : null),
        });
        return json(res, 201, { task });
      }
    }
    const taskMatch = /^\/api\/tasks\/([0-9a-fA-F-]{32,40})$/.exec(p);
    if (taskMatch && m === 'PATCH') {
      if (!notion) return json(res, 400, { error: 'Notion is not connected.' });
      const b = await readBody(req);
      const patch = {};
      for (const k of ['done', 'name', 'due', 'priority', 'category']) if (b[k] !== undefined) patch[k] = b[k];
      const task = await notion.updateTask(taskMatch[1], patch);
      return json(res, 200, { task });
    }

    if (p === '/api/events' && m === 'GET') {
      if (!google.connected()) return json(res, 200, { events: [], calendars: [], connected: false });
      const from = url.searchParams.get('from') || dayRange()[0];
      const to = url.searchParams.get('to') || dayRange()[1];
      const events = await google.listEvents(from, to);
      const calendars = [...new Set(events.map((e) => e.calendar))];
      return json(res, 200, { events, calendars, connected: true });
    }
    if (p === '/api/calendars' && m === 'GET') {
      if (!google.connected()) return json(res, 200, { calendars: [] });
      return json(res, 200, { calendars: await google.listCalendars() });
    }

    if (p === '/api/steps' && m === 'POST') {
      if (!cfg.claude.apiKey) return json(res, 501, { error: 'No Claude API key set.' });
      const b = await readBody(req);
      return json(res, 200, { steps: await tinySteps(b.title, b.category, cfg.claude, fetchFn) });
    }

    if (p === '/api/push/subscribe' && m === 'POST') {
      const b = await readBody(req);
      const sub = b.subscription;
      if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return json(res, 400, { error: 'bad subscription' });
      const list = subs().filter((s) => s.endpoint !== sub.endpoint);
      list.push(sub);
      store.write('push', list.slice(-10));
      return json(res, 200, { ok: true });
    }
    if (p === '/api/push/test' && m === 'POST') {
      if (!pushReady) return json(res, 400, { error: 'Push keys are not set on the server.' });
      const n = await broadcast({ title: 'Homebase', body: 'Notifications are working.', url: '/', tag: 'test' });
      return json(res, 200, { delivered: n });
    }

    if (p === '/api/tags' && m === 'GET') {
      return json(res, 200, { tags: TAGS.map((t) => ({ ...t, url: `${cfg.baseUrl}/t/${t.id}?s=${auth.tagToken(t.id)}` })) });
    }

    const msg = /^\/api\/message\/(day|car|home)$/.exec(p);
    if (msg && m === 'GET') {
      const state = loadState();
      const include = state.settings.family.calendars;
      const [from, to] = dayRange();
      const events = await getEvents(from, to).catch(() => []);
      const label = state.settings.family.label || 'everyone';
      const body = msg[1] === 'day' ? dayMessage({ events, now: now(), tz: cfg.tz, include, label })
        : msg[1] === 'car' ? carMessage({ events, now: now(), tz: cfg.tz, include })
          : homeMessage();
      return text(res, 200, body);
    }

    if (p === '/api/setup/google/start' && m === 'GET') {
      if (!google.configured()) return text(res, 400, 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first.');
      return redirect(res, google.authUrl('hb'));
    }

    return json(res, 404, { error: 'not found' });
  }

  async function googleCallback(req, res, url) {
    if (!isAuthed(req)) return redirect(res, '/');
    const code = url.searchParams.get('code');
    if (!code) return text(res, 400, `Google did not return a code (${url.searchParams.get('error') || 'unknown'}).`);
    try {
      const j = await google.exchangeCode(code);
      const page = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Google connected</title><body style="font:16px system-ui;max-width:640px;margin:40px auto;padding:0 16px">
<h2>Google Calendar is connected</h2>
<p>Copy this value into your host's environment settings as <b>GOOGLE_REFRESH_TOKEN</b>, then restart the app. Keep it private.</p>
<textarea readonly rows=4 style="width:100%;font:13px ui-monospace,monospace">${j.refresh_token || '(Google did not send a refresh token. Remove the app at myaccount.google.com/permissions and try again.)'}</textarea>
<p><a href="/">Back to the app</a></p>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(page);
    } catch (e) {
      return text(res, 502, `Google said: ${e.message}`);
    }
  }

  function tagRoute(req, res, url) {
    const id = url.pathname.split('/')[2];
    const tag = tagById(id);
    if (!tag || !auth.checkTag(id, url.searchParams.get('s'))) return redirect(res, '/');
    const hour = parts(now(), cfg.tz).h;
    return redirect(res, `/?go=${actionFor(tag, hour)}&tag=${tag.id}`, { 'Set-Cookie': sessionCookie(auth.sessionToken, secure) });
  }

  function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      const ext = path.extname(file);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      });
      res.end(data);
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/healthz') return text(res, 200, 'ok');
      if (url.pathname.startsWith('/t/')) return tagRoute(req, res, url);
      if (url.pathname === '/api/setup/google/callback') return googleCallback(req, res, url);
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      return serveStatic(req, res, url);
    } catch (e) {
      const status = e.status && e.status >= 400 && e.status < 600 ? (e.status === 401 || e.status === 403 ? 502 : e.status) : 500;
      if (!res.headersSent) json(res, status, { error: e.message || 'Something went wrong' });
    }
  });

  return { server, tick, auth, broadcast };
}

// ---------- start ----------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  loadDotEnv();
  const cfg = loadConfig();
  if (cfg.accessKey.length < 6) {
    console.error('Set ACCESS_KEY (your passcode, at least 6 characters) in .env or your host settings. Run "npm run keys" for help.');
    process.exit(1);
  }
  const app = createApp(cfg);
  app.server.listen(cfg.port, cfg.host, () => {
    console.log(`Homebase is running at ${cfg.baseUrl}`);
    console.log(`Notion: ${cfg.notion.token ? 'configured' : 'not set'} | Google: ${cfg.google.refreshToken ? 'connected' : 'not connected'} | Push: ${cfg.vapid.publicKey ? 'ready' : 'no keys'}`);
  });
  setInterval(() => { app.tick().catch((e) => console.error('tick failed:', e.message)); }, 60000);
  process.on('uncaughtException', (e) => console.error('uncaught:', e));
  process.on('unhandledRejection', (e) => console.error('unhandled:', e));
}
