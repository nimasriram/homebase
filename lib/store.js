import fs from 'node:fs';
import path from 'node:path';

/** Tiny JSON-file store with an in-memory copy. */
export class Store {
  constructor(dir) {
    this.dir = dir;
    this.cache = new Map();
    fs.mkdirSync(dir, { recursive: true });
  }

  read(name, fallback) {
    if (this.cache.has(name)) return structuredClone(this.cache.get(name));
    try {
      const v = JSON.parse(fs.readFileSync(path.join(this.dir, `${name}.json`), 'utf8'));
      this.cache.set(name, v);
      return structuredClone(v);
    } catch {
      return structuredClone(fallback);
    }
  }

  write(name, value) {
    this.cache.set(name, structuredClone(value));
    const file = path.join(this.dir, `${name}.json`);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
  }
}
