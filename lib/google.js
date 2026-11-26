// Read-only Google Calendar access using your own OAuth client.
const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';

export function createGoogle(cfg, redirectUri, fetchFn = fetch) {
  let access = { token: null, exp: 0 };
  let evCache = new Map();

  const configured = () => !!(cfg.clientId && cfg.clientSecret);
  const connected = () => configured() && !!cfg.refreshToken;

  function authUrl(state) {
    const q = new URLSearchParams({
      client_id: cfg.clientId, redirect_uri: redirectUri, response_type: 'code',
      scope: SCOPE, access_type: 'offline', prompt: 'consent', state,
    });
    return `${cfg.authUrl}?${q}`;
  }

  async function tokenRequest(params) {
    const res = await fetchFn(cfg.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, ...params }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const expired = json.error === 'invalid_grant';
      const e = new Error(expired ? 'Google sign-in expired' : json.error_description || json.error || `Google returned ${res.status}`);
      e.code = json.error;
      e.status = res.status;
      throw e;
    }
    return json;
  }

  async function exchangeCode(code) {
    return tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri });
  }

  async function accessToken() {
    if (access.token && Date.now() < access.exp - 60000) return access.token;
    const j = await tokenRequest({ grant_type: 'refresh_token', refresh_token: cfg.refreshToken });
    access = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    return access.token;
  }

  async function get(path, params = {}) {
    const token = await accessToken();
    const res = await fetchFn(`${cfg.apiBase}${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = new Error(json.error?.message || `Google Calendar returned ${res.status}`);
      e.status = res.status;
      throw e;
    }
    return json;
  }

  async function listCalendars() {
    const j = await get('/users/me/calendarList', { maxResults: '50' });
    return (j.items || []).map((c) => ({ id: c.id, name: c.summaryOverride || c.summary, color: c.backgroundColor || null }));
  }

  /** Events between two ISO instants (inclusive start, exclusive end) across all calendars. */
  async function listEvents(timeMin, timeMax) {
    const key = `${timeMin}|${timeMax}`;
    const hit = evCache.get(key);
    if (hit && Date.now() - hit.at < 60000) return hit.events;
    const cals = (await listCalendars()).slice(0, 20);
    const lists = await Promise.all(cals.map(async (c) => {
      const j = await get(`/calendars/${encodeURIComponent(c.id)}/events`, {
        timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '500',
      });
      return (j.items || [])
        .filter((e) => e.status !== 'cancelled')
        .map((e) => ({
          id: `${c.id}:${e.id}`,
          title: e.summary || '(no title)',
          start: e.start?.dateTime || e.start?.date,
          end: e.end?.dateTime || e.end?.date,
          allDay: !e.start?.dateTime,
          calendar: c.name,
          color: c.color,
          location: e.location || null,
          description: e.description ? String(e.description).slice(0, 6000) : null,
          link: e.hangoutLink || e.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri || null,
        }));
    }));
    const events = lists.flat().sort((a, b) => String(a.start).localeCompare(String(b.start)));
    if (evCache.size > 20) evCache = new Map();
    evCache.set(key, { at: Date.now(), events });
    return events;
  }

  return { configured, connected, authUrl, exchangeCode, listCalendars, listEvents };
}