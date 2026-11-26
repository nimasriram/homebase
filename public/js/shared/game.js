// The garden's growth rules. Gamification is meant to END: after the daily goal the garden
// rests and extra tasks give no XP, so there is nothing to chase. Once every plant is
// unlocked there is nothing left to chase at all.

export const STAGES = [
  { name: 'Seed', at: 0 },
  { name: 'Sprout', at: 25 },
  { name: 'Sapling', at: 70 },
  { name: 'Young tree', at: 140 },
  { name: 'Blossoms', at: 230 },
  { name: 'Fruit tree', at: 340 },
];

// Once the first tree bears fruit, a new plant joins the forest about every 90 XP.
export const SPECIES = [
  { id: 'tulip', name: 'Tulip', at: 430 },
  { id: 'sunflower', name: 'Sunflower', at: 520 },
  { id: 'pine', name: 'Pine', at: 610 },
  { id: 'mushroom', name: 'Mushroom', at: 700 },
  { id: 'berry', name: 'Berry bush', at: 790 },
  { id: 'cherry', name: 'Cherry blossom', at: 880 },
  { id: 'lavender', name: 'Lavender', at: 970 },
  { id: 'daisy', name: 'Daisy', at: 1060 },
  { id: 'fern', name: 'Fern', at: 1150 },
  { id: 'bluebell', name: 'Bluebell', at: 1240 },
];

const MILESTONES = [...STAGES.slice(1).map((s) => ({ label: s.name, at: s.at })), ...SPECIES.map((s) => ({ label: s.name, at: s.at }))];

export function growth(xp) {
  const value = Math.max(0, Math.floor(xp || 0));
  let stage = 0;
  STAGES.forEach((s, i) => { if (value >= s.at) stage = i; });
  const unlocked = SPECIES.filter((s) => value >= s.at);
  const next = MILESTONES.find((m) => m.at > value) || null;
  const prevAt = [...MILESTONES.filter((m) => m.at <= value).map((m) => m.at), 0].pop();
  return {
    stage,
    stageName: STAGES[stage].name,
    unlocked,
    locked: SPECIES.filter((s) => value < s.at),
    next,
    toNext: next ? next.at - value : 0,
    pct: next ? Math.round(((value - prevAt) / (next.at - prevAt)) * 100) : 100,
    complete: !next,
  };
}

export function xpFor(task) {
  return 8 + (task.priorityRank || 2) * 4; // 12, 16 or 20
}

/** How many tasks were completed on this day. */
export function doneCount(state, day) {
  return (state.doneLog || []).filter((d) => d.day === day).length;
}

/** In gentle mode the goal is the small caps (for example 1 + 1); otherwise the daily goal. */
export function goalFor(state) {
  const s = state.settings;
  return s.mode === 'gentle' ? s.gentleCaps.pro + s.gentleCaps.personal : s.dailyGoal;
}

export function goalReached(state, day) {
  return doneCount(state, day) >= goalFor(state);
}

/** XP earned for completing a task now. Zero once the daily goal is met. */
export function award(state, task, day) {
  if (goalReached(state, day)) return 0;
  return xpFor(task);
}

export function gardenMood(state, day) {
  return goalReached(state, day) ? 'resting' : 'awake';
}
