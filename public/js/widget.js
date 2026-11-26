// The garden in the corner: a small button that opens a little scene.
import { h, svg, icon } from './ui.js';
import { A, S, today, render } from './core.js';
import { growth, gardenMood, SPECIES } from './shared/game.js';
import { sceneSvg, miniSvg, plantSvg } from './garden.js';

export function toggleGarden() {
  A.gardenOpen = !A.gardenOpen;
  try { localStorage.setItem('hb_garden', A.gardenOpen ? '1' : '0'); } catch { /* private mode */ }
  render(true);
}

export function collection() {
  const gr = growth(A.state.xp);
  const have = new Set(gr.unlocked.map((s) => s.id));
  return h('div', { class: 'plants' }, SPECIES.map((s) => h('span', { class: `plant${have.has(s.id) ? '' : ' locked'}`, title: have.has(s.id) ? s.name : `Unlocks at ${s.at} XP` },
    svg(plantSvg(s.id, !have.has(s.id))), h('i', null, have.has(s.id) ? s.name : '?'))));
}

export function growthLine(gr) {
  if (gr.complete) return 'Fully grown. Nothing left to chase.';
  return `${gr.toNext} XP to ${gr.next.label}`;
}

export function gardenWidget() {
  const gr = growth(A.state.xp);
  const mood = gardenMood(A.state, today());
  const open = A.gardenOpen;
  const pulse = Date.now() - A.pulse < 1800;
  const panel = h('div', { class: 'garden-panel', role: 'dialog', 'aria-label': 'Your garden' },
    h('div', { class: `scene ${mood}` }, svg(sceneSvg({ xp: A.state.xp, mood }))),
    h('div', { class: 'garden-info' },
      h('div', { class: 'row between' }, h('strong', null, S().petName), h('span', { class: 'chip' }, gr.stageName)),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': gr.pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Growth' }, h('i', { style: `width:${gr.pct}%` })),
      h('div', { class: 'small muted' }, mood === 'resting' ? `Resting. ${growthLine(gr)}` : growthLine(gr)),
      collection(),
      h('div', { class: 'small muted center' }, `${gr.unlocked.length} of ${SPECIES.length} plants`)));
  return h('aside', { class: `garden${open ? ' open' : ''}${pulse ? ' pulse' : ''}`, 'aria-label': 'Garden' },
    open ? panel : null,
    h('button', { class: 'garden-fab', 'aria-expanded': open, 'aria-label': open ? 'Close your garden' : 'Open your garden', onclick: toggleGarden },
      open ? icon('x') : svg(miniSvg(A.state.xp), `mini ${mood}`)));
}
