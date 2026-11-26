// The pixel garden. Every plant is drawn from code on a tiny grid, then shown as crisp SVG squares.
// Colors stay in the blue, purple, pink, yellow and green family on purpose.
import { growth, SPECIES } from './shared/game.js';

const C = {
  leafL: '#9af0b8', leaf: '#4fd68a', leafD: '#26a864',
  trunk: '#bba8ec', trunkD: '#917dcf',
  pink: '#ffa8d2', pinkD: '#f26fb0',
  yellow: '#ffe066', yellowD: '#f5c518',
  blue: '#9cc8ff', blueD: '#5f9bf2',
  violet: '#cdbcff', violetD: '#a284f2',
  white: '#ffffff', cream: '#f1ebff', creamD: '#dcd2f7',
  ink: '#3d3a70',
  grass: '#8fe6ac', grassD: '#6fd492', soil: '#dccffa', soilD: '#cbbaf3',
};

class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.cells = Array.from({ length: h }, () => Array(w).fill(null)); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.cells[y][x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  disc(cx, cy, r, c) { return this.ell(cx, cy, r, r, c); }
  ell(cx, cy, rx, ry, c) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.cells[y][x] = c;
    }
    return this;
  }
  erase(cx, cy, r) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.cells[y][x] = null;
    return this;
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  /** Recolor the lowest pixels of whatever is already drawn (cheap shading). */
  shadeBottom(c, rows = 1) {
    for (let x = 0; x < this.w; x++) {
      let ys = [];
      for (let y = 0; y < this.h; y++) if (this.cells[y][x]) ys.push(y);
      ys.slice(-rows).forEach((y) => { this.cells[y][x] = c; });
    }
    return this;
  }
}

function rects(grid, ox = 0, oy = 0, flat = null) {
  let out = '';
  for (let y = 0; y < grid.h; y++) {
    let x = 0;
    while (x < grid.w) {
      const c = grid.cells[y][x];
      if (!c) { x++; continue; }
      let n = 1;
      while (x + n < grid.w && grid.cells[y][x + n] === c) n++;
      out += `<rect x="${ox + x}" y="${oy + y}" width="${n}" height="1" fill="${flat || c}"/>`;
      x += n;
    }
  }
  return out;
}

// ---------- the main plant, 15 x 16 ----------
function canopy(g) {
  g.disc(7, 6, 5.6, C.leafD).disc(7, 5.6, 5, C.leaf).disc(5.6, 4, 2.9, C.leafL);
  g.set(10, 3, C.leafL).set(11, 5, C.leafL).set(9, 2, C.leafL);
  for (const [x, y] of [[4, 8], [6, 9], [9, 8], [11, 7], [3, 6], [8, 10]]) g.set(x, y, C.leafD);
  for (const [x, y] of [[7, 3], [5, 6], [8, 6], [10, 8]]) g.set(x, y, C.leafL);
}
function trunk(g) {
  g.rect(6, 10, 3, 6, C.trunk).rect(8, 10, 1, 6, C.trunkD).set(5, 15, C.trunk).set(9, 15, C.trunkD).set(4, 15, C.trunk).set(10, 15, C.trunkD);
}
function leaf(g, x, y, r = 2.1) { g.disc(x, y, r, C.leaf).set(x - 1, y - 1, C.leafL).set(x + 1, y + 1, C.leafD); }

const MAIN = [
  function seed() {
    const g = new Grid(15, 16);
    g.ell(7, 13, 3.8, 2.9, C.violet).shadeBottom(C.violetD, 1);
    g.set(5, 11, C.white).set(6, 10, C.white).set(5, 13, C.ink).set(9, 13, C.ink).set(4, 14, C.pink).set(10, 14, C.pink);
    return g;
  },
  function sprout() {
    const g = new Grid(15, 16);
    g.ell(7, 13.5, 3.2, 2.5, C.violet).shadeBottom(C.violetD, 1);
    g.line(7, 11, 7, 8, C.leafD);
    leaf(g, 4.6, 7.6); leaf(g, 9.8, 6.6);
    g.set(6, 13, C.ink).set(8, 13, C.ink).set(5, 14, C.pink).set(9, 14, C.pink);
    return g;
  },
  function sapling() {
    const g = new Grid(15, 16);
    g.line(7, 15, 7, 5, C.trunk).line(8, 15, 8, 9, C.trunkD);
    leaf(g, 7, 3.2, 2.2); leaf(g, 4, 6.2, 2); leaf(g, 10, 6.2, 2); leaf(g, 4.4, 10, 1.7); leaf(g, 9.6, 10, 1.7);
    return g;
  },
  function young() {
    const g = new Grid(15, 16);
    trunk(g); canopy(g);
    return g;
  },
  function blossoms() {
    const g = new Grid(15, 16);
    trunk(g); canopy(g);
    for (const [x, y] of [[4, 4], [8, 2], [10, 5], [6, 7], [3, 7], [9, 8], [12, 7], [7, 4]]) { g.set(x, y, C.pink); g.set(x, y + 1, C.pinkD); }
    g.set(4, 4, C.white).set(10, 5, C.white).set(7, 4, C.white);
    return g;
  },
  function fruit() {
    const g = new Grid(15, 16);
    trunk(g); canopy(g);
    const fruit = (x, y, a, b) => g.rect(x, y, 2, 2, a).set(x + 1, y + 1, b).set(x, y, C.white);
    fruit(3, 4, C.yellow, C.yellowD); fruit(9, 2, C.blue, C.blueD); fruit(6, 6, C.violet, C.violetD);
    fruit(10, 7, C.yellow, C.yellowD); fruit(2, 8, C.blue, C.blueD); fruit(8, 9, C.pink, C.pinkD);
    return g;
  },
];

// ---------- forest plants, 11 x 12 ----------
function stem(g, x = 5, top = 6) { g.line(x, 11, x, top, C.leafD); }
const PLANTS = {
  tulip() {
    const g = new Grid(11, 12);
    stem(g, 5, 6); g.set(4, 9, C.leaf).set(3, 8, C.leaf).set(3, 9, C.leaf).set(6, 10, C.leaf).set(7, 9, C.leaf).set(6, 9, C.leaf);
    g.set(3, 2, C.pink).set(5, 1, C.pink).set(7, 2, C.pink).rect(3, 3, 5, 3, C.pink).rect(4, 6, 3, 1, C.pinkD).set(4, 3, C.white).set(3, 5, C.pinkD).set(7, 5, C.pinkD);
    return g;
  },
  sunflower() {
    const g = new Grid(11, 12);
    stem(g, 5, 6); g.set(4, 9, C.leaf).set(3, 8, C.leaf).set(6, 8, C.leaf).set(7, 7, C.leaf);
    g.disc(5, 3.5, 3.4, C.yellow).disc(5, 3.5, 1.7, C.violetD).set(5, 3, C.violet).shadeBottom(C.yellowD, 1);
    return g;
  },
  pine() {
    const g = new Grid(11, 12);
    const tier = (top, rows) => rows.forEach((w, i) => { const x = 5 - (w >> 1); g.rect(x, top + i, w, 1, C.leaf); g.set(x + w - 1, top + i, C.leafD); if (w > 1) g.set(x + w - 2, top + i, C.leafD); });
    tier(0, [1, 3, 5]); tier(2, [3, 5, 7]); tier(5, [5, 7, 9]);
    g.rect(5, 9, 1, 3, C.trunkD).set(5, 0, C.white).set(4, 3, C.leafL).set(3, 6, C.leafL).set(4, 7, C.leafL);
    return g;
  },
  mushroom() {
    const g = new Grid(11, 12);
    g.ell(5, 6, 4.6, 3.6, C.violet).rect(0, 8, 11, 4, null);
    g.rect(4, 8, 3, 4, C.cream).rect(6, 8, 1, 4, C.creamD);
    g.rect(1, 7, 9, 1, C.violetD).set(3, 4, C.white).set(6, 3, C.white).set(7, 5, C.white).set(4, 5, C.white);
    return g;
  },
  berry() {
    const g = new Grid(11, 12);
    g.disc(5, 8, 4.2, C.leafD).disc(5, 7.6, 3.7, C.leaf).disc(4, 6, 1.8, C.leafL);
    for (const [x, y] of [[3, 8], [7, 7], [5, 9], [6, 5], [2, 6]]) g.set(x, y, C.blue).set(x, y + 1, C.blueD);
    return g;
  },
  cherry() {
    const g = new Grid(11, 12);
    g.line(5, 11, 5, 7, C.trunk).set(6, 11, C.trunkD).set(4, 11, C.trunk).set(6, 9, C.trunkD);
    g.disc(5, 5, 4.4, C.pinkD).disc(5, 4.6, 3.9, C.pink).set(4, 3, C.white).set(6, 5, C.white).set(3, 5, C.white).set(7, 3, C.white);
    g.set(9, 9, C.pink).set(1, 10, C.pink).set(8, 11, C.pinkD);
    return g;
  },
  lavender() {
    const g = new Grid(11, 12);
    for (const [x, top] of [[3, 4], [5, 2], [7, 4]]) {
      g.line(x, 11, x, 7, C.leafD);
      for (let y = top; y <= 7; y++) g.set(x, y, (y - top) % 2 ? C.violetD : C.violet);
    }
    g.set(4, 10, C.leaf).set(6, 10, C.leaf).set(2, 9, C.leaf).set(8, 9, C.leaf);
    return g;
  },
  daisy() {
    const g = new Grid(11, 12);
    stem(g, 5, 5); g.set(4, 9, C.leaf).set(3, 8, C.leaf).set(6, 8, C.leaf).set(7, 7, C.leaf);
    for (const [dx, dy] of [[0, -2], [0, 2], [-2, 0], [2, 0], [-1, -2], [1, -2], [-1, 2], [1, 2], [-2, -1], [-2, 1], [2, -1], [2, 1]]) g.set(5 + dx, 3 + dy, C.white);
    g.set(4, 5, C.violet).set(5, 5, C.violet).set(6, 5, C.violet).set(3, 4, C.violet).set(7, 4, C.violet);
    g.disc(5, 3, 1.3, C.yellow);
    return g;
  },
  fern() {
    const g = new Grid(11, 12);
    for (const [x1, y1] of [[1, 5], [5, 1], [9, 5], [3, 3], [7, 3]]) {
      g.line(5, 11, x1, y1, C.leaf);
      const n = Math.max(Math.abs(x1 - 5), Math.abs(y1 - 11));
      for (let i = 2; i < n; i += 2) { const x = Math.round(5 + ((x1 - 5) * i) / n), y = Math.round(11 + ((y1 - 11) * i) / n); g.set(x - 1, y, C.leafL).set(x + 1, y, C.leafD); }
    }
    return g;
  },
  bluebell() {
    const g = new Grid(11, 12);
    g.line(3, 11, 3, 5, C.leafD).line(3, 5, 5, 2, C.leafD).line(5, 2, 7, 3, C.leafD);
    const bell = (x, y) => { g.rect(x, y, 3, 1, C.blue).rect(x, y + 1, 3, 1, C.blue).set(x, y + 2, C.blueD).set(x + 2, y + 2, C.blueD).set(x + 1, y - 1, C.leafD); };
    bell(4, 3); bell(6, 5); bell(1, 6);
    g.set(5, 10, C.leaf).set(6, 9, C.leaf).set(2, 10, C.leaf);
    return g;
  },
};

const SPRITE_W = 11, SPRITE_H = 12, MAIN_W = 15, MAIN_H = 16;

// ---------- scene ----------
const W = 96, H = 34, GROUND = 30;
const SLOTS = {
  tulip: { x: 29, row: 'f' }, sunflower: { x: 57, row: 'f' }, pine: { x: 20, row: 'b' }, mushroom: { x: 72, row: 'f' },
  berry: { x: 14, row: 'f' }, cherry: { x: 64, row: 'b' }, lavender: { x: 85, row: 'f' }, daisy: { x: 2, row: 'f' },
  fern: { x: 34, row: 'b' }, bluebell: { x: 52, row: 'b' },
};

function ground() {
  const g = new Grid(W, H);
  g.rect(0, 28, W, 2, C.grassD).rect(0, GROUND, W, 1, C.grass).rect(0, GROUND + 1, W, H - GROUND - 1, C.soil);
  for (let x = 0; x < W; x += 7) g.set(x + (x % 3), GROUND + 2, C.soilD).set(x + 3, GROUND + 3, C.soilD);
  return g;
}

function sky(mood) {
  const g = new Grid(W, 14);
  if (mood === 'resting') {
    g.disc(86, 5, 3, C.cream).erase(87.8, 4, 2.6);
    for (const [x, y] of [[66, 3], [76, 8], [10, 5], [24, 2], [44, 7]]) g.set(x, y, C.white);
  } else {
    g.disc(86, 5, 2.4, C.yellow);
    for (const [x, y] of [[86, 1], [86, 9], [82, 5], [90, 5]]) g.set(x, y, C.yellow);
    g.rect(8, 5, 8, 2, C.white).rect(10, 4, 4, 1, C.white).rect(60, 8, 7, 2, C.white).rect(62, 7, 3, 1, C.white);
  }
  return g;
}

export function sceneSvg({ xp = 0, mood = 'awake', label = '' } = {}) {
  const gr = growth(xp);
  const back = [], front = [];
  for (const s of gr.unlocked) {
    const slot = SLOTS[s.id];
    if (slot) (slot.row === 'b' ? back : front).push({ id: s.id, x: slot.x });
  }
  let body = rects(sky(mood));
  body += rects(ground());
  for (const p of back) body += rects(PLANTS[p.id](), p.x, GROUND - 2 - SPRITE_H);
  for (const p of front) body += rects(PLANTS[p.id](), p.x, GROUND - SPRITE_H);
  const main = rects(MAIN[gr.stage](), 41, GROUND - MAIN_H);
  body += `<g class="sway">${main}</g>`;
  const text = label || `Your garden: ${gr.stageName}${gr.unlocked.length ? `, ${gr.unlocked.length} other plants` : ''}`;
  return `<svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="${text}">${body}</svg>`;
}

/** Just the main plant, for the corner button. */
export function miniSvg(xp) {
  const gr = growth(xp);
  return `<svg viewBox="0 0 ${MAIN_W} ${MAIN_H}" shape-rendering="crispEdges" role="img" aria-label="Open your garden, ${gr.stageName}"><g class="sway">${rects(MAIN[gr.stage]())}</g></svg>`;
}

/** One forest plant, or its silhouette while it is still locked. */
export function plantSvg(id, locked = false) {
  const g = PLANTS[id]();
  return `<svg viewBox="0 0 ${SPRITE_W} ${SPRITE_H}" shape-rendering="crispEdges" aria-hidden="true">${rects(g, 0, 0, locked ? 'currentColor' : null)}</svg>`;
}

export function stageSvg(stage) {
  return `<svg viewBox="0 0 ${MAIN_W} ${MAIN_H}" shape-rendering="crispEdges" aria-hidden="true">${rects(MAIN[stage]())}</svg>`;
}

export const SPECIES_IDS = SPECIES.map((s) => s.id);
