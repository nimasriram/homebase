import fs from 'node:fs';

export function loadDotEnv(file = '.env') {
  if (fs.existsSync(file) && typeof process.loadEnvFile === 'function') {
    try { process.loadEnvFile(file); } catch { /* ignore a malformed .env */ }
  }
}

/**
 * Accept a bare id, a dashed id, or a whole Notion link, and return just the id.
 * Anything after "?" (such as ?v=<view id>) is ignored.
 */
export function cleanNotionId(value) {
  const raw = String(value || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!raw) return '';
  const path = raw.split(/[?#]/)[0];
  const found = path.match(/[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/gi);
  return found ? found[found.length - 1] : raw;
}

export function loadConfig(env = process.env) {
  const port = Number(env.PORT || 8787);
  return {
    port,
    host: env.HOST || '0.0.0.0',
    baseUrl: (env.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
    tz: env.APP_TZ || 'America/Chicago',
    dataDir: env.DATA_DIR || './data',
    accessKey: env.ACCESS_KEY || '',
    sessionSecret: env.SESSION_SECRET || '',
    notion: {
      token: (env.NOTION_TOKEN || '').trim().replace(/^["']|["']$/g, ''),
      databaseId: cleanNotionId(env.NOTION_DATABASE_ID),
      dataSourceId: cleanNotionId(env.NOTION_DATA_SOURCE_ID),
      apiBase: env.NOTION_API_BASE || 'https://api.notion.com',
      version: env.NOTION_VERSION || '2025-09-03',
      props: {
        name: env.NOTION_PROP_NAME, done: env.NOTION_PROP_DONE, due: env.NOTION_PROP_DUE,
        priority: env.NOTION_PROP_PRIORITY, category: env.NOTION_PROP_CATEGORY,
      },
    },
    google: {
      clientId: env.GOOGLE_CLIENT_ID || '',
      clientSecret: env.GOOGLE_CLIENT_SECRET || '',
      refreshToken: env.GOOGLE_REFRESH_TOKEN || '',
      tokenUrl: env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
      authUrl: env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth',
      apiBase: env.GOOGLE_API_BASE || 'https://www.googleapis.com/calendar/v3',
    },
    vapid: {
      publicKey: env.VAPID_PUBLIC_KEY || '',
      privateKey: env.VAPID_PRIVATE_KEY || '',
      subject: env.VAPID_SUBJECT || 'mailto:you@example.com',
    },
    claude: {
      apiKey: env.ANTHROPIC_API_KEY || '',
      model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      apiBase: env.ANTHROPIC_API_BASE || 'https://api.anthropic.com',
    },
  };
}
