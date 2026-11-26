// Default app state. The browser owns the state; the server keeps a copy so
// notifications and the other device can see it.

export const STATE_VERSION = 2;

export function defaultSettings() {
  return {
    mode: 'normal',
    theme: 'light',
    accent: 'purple',
    topN: 5,
    dailyGoal: 3,
    gentleCaps: { pro: 1, personal: 1 },
    quiet: { from: '22:00', to: '07:00' },
    notify: { enabled: true, morning: '08:00', evening: '21:30', deadlines: true, deadlineTime: '17:00' },
    routine: [
      { id: 'r1', label: 'Drink some water' },
      { id: 'r2', label: 'Take any morning supplements' },
      { id: 'r3', label: 'Five slow breaths' },
    ],
    signs: ['Scrolling for hours', 'Stress snacking', 'Avoiding something scary', 'Skipping breaks'],
    carePlan: ['breath', 'walk', 'talk'], // shown on Today while gentle mode is on
    pass: { minutes: 120 },
    screen: {
      tiktok: { baselineMin: null, goalMin: 60, weeklyDropPct: 10, startWeek: null },
      instagram: { baselineMin: null, goalMin: 60, weeklyDropPct: 10, startWeek: null },
    },
    family: { label: 'Family', recipients: [], calendars: [] },
    helpers: [],
    hiddenCalendars: [],
    attendCalendars: null, // null = auto (calendars that look like classes)
    petName: 'Pebble',
  };
}

export function defaultState() {
  return {
    v: STATE_VERSION,
    updatedAt: 0,
    settings: defaultSettings(),
    xp: 0,
    doneLog: [],
    steps: {},
    catOverride: {},
    plan: {},
    checkins: {},
    rest: {},
    attended: {},
    boundaries: [],
    journal: [],
    passes: [],
    activePass: null,
    screenWeeks: [],
  };
}

/** Fill in anything missing so older saved state keeps working. */
export function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  const d = defaultSettings();
  const r = raw.settings || {};
  s.settings = {
    ...d, ...r,
    gentleCaps: { ...d.gentleCaps, ...(r.gentleCaps || {}) },
    quiet: { ...d.quiet, ...(r.quiet || {}) },
    notify: { ...d.notify, ...(r.notify || {}) },
    pass: { ...d.pass, ...(r.pass || {}) },
    screen: {
      tiktok: { ...d.screen.tiktok, ...(r.screen?.tiktok || {}) },
      instagram: { ...d.screen.instagram, ...(r.screen?.instagram || {}) },
    },
    family: { ...d.family, ...(r.family || {}) },
  };
  // Version 2: gentle mode became "one or two things", and the pet became a garden.
  if ((raw.v || 1) < 2) s.settings.gentleCaps = { ...d.gentleCaps };
  s.v = STATE_VERSION;
  return s;
}
