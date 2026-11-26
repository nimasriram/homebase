// NFC tags. Each tag opens the app straight into a moment.
export const TAGS = [
  { id: 'bathroom', label: 'Bathroom mirror', action: 'morning', hint: 'Morning routine' },
  { id: 'bedside', label: 'Bedside table', action: 'auto', hint: 'Morning plan before noon, evening wrap-up after' },
  { id: 'car', label: 'Car', action: 'car', hint: 'Tell family you are heading home' },
  { id: 'pass', label: 'Social pass', action: 'pass', hint: 'Start a timed TikTok and Instagram pass' },
  { id: 'desk', label: 'Desk', action: 'today', hint: 'Open today\'s focus list' },
];

export function tagById(id) {
  return TAGS.find((t) => t.id === id) || null;
}

/** Resolve the screen a tag should open at this hour (local). */
export function actionFor(tag, hour) {
  if (tag.action !== 'auto') return tag.action;
  return hour < 12 ? 'morning' : 'evening';
}
