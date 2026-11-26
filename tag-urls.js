// Prints the URL to write onto each NFC tag. Needs the same .env as the server.
import { loadConfig, loadDotEnv } from '../lib/config.js';
import { makeAuth } from '../lib/auth.js';
import { TAGS } from '../lib/tags.js';

loadDotEnv();
const cfg = loadConfig();
if (cfg.accessKey.length < 6) { console.error('Set ACCESS_KEY in .env first.'); process.exit(1); }
const auth = makeAuth({ accessKey: cfg.accessKey, sessionSecret: cfg.sessionSecret });
for (const t of TAGS) {
  console.log(`${t.label} (${t.hint})`);
  console.log(`  ${cfg.baseUrl}/t/${t.id}?s=${auth.tagToken(t.id)}\n`);
}
