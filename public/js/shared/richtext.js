// Turns a Google Calendar description (plain text or light HTML) into safe, tidy pieces.
// Nothing here produces HTML. The screen builds text nodes and links from these parts.

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };

export function decodeEntities(s) {
  return String(s)
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (m) => ENT[m])
    .replace(/&#(\d{1,6});/g, (_, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ''; } });
}

/** Strip tags, keep line breaks and link addresses. */
export function toPlain(raw) {
  let s = String(raw ?? '');
  s = s.replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
    const text = label.replace(/<[^>]+>/g, '').trim();
    return !text || /^https?:\/\//i.test(text) ? ` ${href} ` : `${text} ${href} `;
  });
  s = s.replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|ul|ol)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '');
  s = decodeEntities(s).replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

const URL_RE = /https?:\/\/[^\s<>"]+/gi;
const TRAIL = /[.,;:!?)\]'"]+$/;

/** A short, friendly name for a link. */
export function linkLabel(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (/(^|\.)zoom\.us$|zoomgov\.com$/.test(host)) return 'Zoom meeting';
    if (host === 'meet.google.com') return 'Google Meet';
    if (/teams\.(microsoft|live)\.com$/.test(host)) return 'Teams meeting';
    if (/webex\.com$/.test(host)) return 'Webex meeting';
    if (host === 'docs.google.com') return 'Google Doc';
    if (host === 'drive.google.com') return 'Google Drive file';
    if (host === 'canvas.utdallas.edu' || /instructure\.com$/.test(host)) return 'Canvas';
    return u.pathname.length > 1 ? `${host}/…` : host;
  } catch {
    return 'Open link';
  }
}

/** Split one line of text into text and link parts. */
export function splitLinks(text) {
  const parts = [];
  let last = 0;
  for (const m of String(text).matchAll(URL_RE)) {
    let url = m[0];
    const trail = TRAIL.exec(url);
    if (trail) url = url.slice(0, url.length - trail[0].length);
    if (m.index > last) parts.push({ t: 'text', v: text.slice(last, m.index) });
    parts.push({ t: 'link', url, label: linkLabel(url) });
    last = m.index + url.length;
  }
  if (last < text.length) parts.push({ t: 'text', v: text.slice(last) });
  return parts;
}

export function isUrl(s) {
  return /^https?:\/\/\S+$/i.test(String(s || '').trim());
}

/** First meeting-style link in an event (explicit link, location, then description). */
export function meetingLink(ev) {
  if (ev.link && isUrl(ev.link)) return { url: ev.link, label: linkLabel(ev.link) };
  for (const field of [ev.location, toPlain(ev.description || '')]) {
    const m = String(field || '').match(URL_RE);
    if (m) {
      const url = m[0].replace(TRAIL, '');
      return { url, label: linkLabel(url) };
    }
  }
  return null;
}

/** Paragraphs of lines, each line a list of parts. Empty descriptions give an empty list. */
export function formatDescription(raw) {
  const plain = toPlain(raw);
  if (!plain) return [];
  return plain.split(/\n{2,}/).map((para) => para.split('\n').map((line) => splitLinks(line)));
}

/** Location text for display: a link becomes a short label, plain text stays as is. */
export function locationParts(location) {
  const loc = String(location || '').trim();
  if (!loc) return null;
  if (isUrl(loc)) return { url: loc, label: linkLabel(loc) };
  return { text: loc.length > 90 ? `${loc.slice(0, 87)}…` : loc };
}
