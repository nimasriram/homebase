import crypto from 'node:crypto';

/**
 * Passwordless-feeling auth for one person.
 * - ACCESS_KEY is your passcode. Type it once per device.
 * - Each NFC tag URL carries its own signed token, so tapping a tag logs that
 *   browser in without exposing the passcode. Change ACCESS_KEY to revoke everything.
 */
export function makeAuth({ accessKey, sessionSecret }) {
  const secret = `${accessKey}|${sessionSecret || ''}`;
  const mac = (label) => crypto.createHmac('sha256', secret).update(label).digest('base64url');
  const sessionToken = mac('session:v1');
  const tagToken = (id) => mac(`tag:${id}`).slice(0, 32);
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  const safeEq = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
  return {
    sessionToken,
    tagToken,
    checkKey: (k) => safeEq(k ?? '', accessKey),
    checkTag: (id, sig) => safeEq(tagToken(id), sig ?? ''),
    checkSession: (t) => safeEq(sessionToken, t ?? ''),
  };
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionCookie(token, secure) {
  return `hb_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure ? '; Secure' : ''}`;
}

export function clearCookie() {
  return 'hb_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
}

/** Allow 8 wrong passcodes per IP per 10 minutes. */
export function makeLimiter(max = 8, windowMs = 600000) {
  const hits = new Map();
  return {
    blocked(ip) {
      const h = hits.get(ip);
      return !!h && h.reset > Date.now() && h.count >= max;
    },
    fail(ip) {
      const now = Date.now();
      const h = hits.get(ip);
      if (!h || h.reset <= now) hits.set(ip, { count: 1, reset: now + windowMs });
      else h.count++;
    },
    clear(ip) { hits.delete(ip); },
  };
}
