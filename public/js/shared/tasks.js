// Task logic shared by the server (notifications) and the browser (screens).
import { dayOf, diffDays, fmtDay } from './time.js';

export const CATEGORIES = ['school', 'work', 'personal', 'club', 'leadership', 'internship'];
export const CATEGORY_LABEL = { school: 'School', work: 'Work', personal: 'Personal', club: 'Club', leadership: 'Leadership', internship: 'Internship', other: 'Other' };

const RULES = [
  ['internship', /internship|resume|cover letter|recruiter|interview|linkedin|apply|application|career|networking|referral/i],
  ['leadership', /leadership|officer|\bvp\b|board|president|campaign|election|speech|pitch/i],
  ['club', /\bclub\b|\borg\b|general meeting|workshop|social event|\bevent\b/i],
  ['work', /\bwork\b|shift|client|manager|invoice|timesheet|stand-?up|\bjob\b/i],
  ['personal', /laundry|trash|\bbills?\b|\bpay\b|rent|doctor|dentist|appointment|appt|grocer|clean|dishes|call mom|call dad|\bsave\b|budget|vacuum|gym|haircut|errand|prescription|refill|insurance/i],
  ['school', /homework|\bhw\b|quiz|exam|midterm|final|\blab\b|assignment|essay|study|lecture|reading|project|discussion|problem set|chapter|\bps\d/i],
];

export function guessCategory(name) {
  for (const [cat, re] of RULES) if (re.test(name || '')) return cat;
  return 'other';
}

export function categoryOf(task, overrides = {}) {
  return overrides[task.id] || task.category || guessCategory(task.name);
}

/** "pro" covers everything that is not personal. Unknown tasks count as personal. */
export function groupOf(category) {
  return category === 'personal' || category === 'other' ? 'personal' : 'pro';
}

export function priorityRank(name, options = []) {
  const n = String(name || '').toLowerCase();
  if (!n) return 2;
  if (/urgent|critical|highest|\bhigh\b|p0|p1|^1\b|!!/.test(n)) return 3;
  if (/\blow\b|p3|^3\b|someday|later|minor/.test(n)) return 1;
  if (/med|normal|p2|^2\b|mid/.test(n)) return 2;
  const i = options.findIndex((o) => String(o).toLowerCase() === n);
  if (i >= 0 && options.length > 1) {
    if (i === 0) return 3;
    if (i === options.length - 1) return 1;
  }
  return 2;
}

export function score(task, today, tz) {
  const rank = task.priorityRank || 2;
  const day = dayOf(task.due, tz);
  let due = 0;
  if (day) {
    const d = diffDays(day, today);
    if (d < 0) due = 40;
    else if (d === 0) due = 45;
    else if (d === 1) due = 30;
    else if (d <= 3) due = 20;
    else if (d <= 7) due = 10;
  }
  return rank * 10 + due;
}

export function dueLabel(due, today, tz) {
  const day = dayOf(due, tz);
  if (!day) return '';
  const d = diffDays(day, today);
  if (d < 0) return d === -1 ? 'due yesterday' : `${-d} days overdue`;
  if (d === 0) return 'due today';
  if (d === 1) return 'due tomorrow';
  if (d <= 6) return `due in ${d} days`;
  return `due ${fmtDay(day)}`;
}

/** Compact due text for table cells. */
export function shortDue(due, today, tz) {
  const day = dayOf(due, tz);
  if (!day) return '';
  const d = diffDays(day, today);
  if (d < 0) return d === -1 ? 'Yesterday' : `${-d}d late`;
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d <= 6) return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function sortByScore(tasks, today, tz) {
  return [...tasks].sort((a, b) => score(b, today, tz) - score(a, today, tz) || String(a.due || '9').localeCompare(String(b.due || '9')));
}

/**
 * Choose today's focus list.
 * Pinned tasks (state.plan[today]) come first, then the best-scoring tasks.
 * Gentle mode honors the small caps (for example 2 professional + 1 personal).
 */
export function pickToday(tasks, state, today, tz) {
  const s = state.settings;
  const overrides = state.catOverride || {};
  const open = tasks.filter((t) => !t.done);
  const ranked = sortByScore(open, today, tz);
  const pinned = (state.plan?.[today] || []).map((id) => open.find((t) => t.id === id)).filter(Boolean);

  if (s.mode === 'gentle') {
    const caps = { pro: s.gentleCaps.pro, personal: s.gentleCaps.personal };
    const chosen = [];
    // Tasks already finished today count against the caps, so finishing 2 + 1 really is "done".
    const used = { pro: 0, personal: 0 };
    for (const d of state.doneLog || []) if (d.day === today && d.g) used[d.g]++;
    const tryAdd = (t) => {
      if (chosen.includes(t)) return;
      const g = groupOf(categoryOf(t, overrides));
      if (used[g] < caps[g]) { chosen.push(t); used[g]++; }
    };
    pinned.forEach(tryAdd);
    ranked.forEach(tryAdd);
    return chosen;
  }

  const chosen = [...pinned];
  for (const t of ranked) {
    if (chosen.length >= s.topN) break;
    if (!chosen.includes(t)) chosen.push(t);
  }
  return chosen.slice(0, Math.max(s.topN, pinned.length));
}

const TEMPLATES = [
  [/laundry/i, ['Gather what needs washing', 'Start the load', 'Set a timer for when it finishes', 'Fold or hang it up']],
  [/trash|garbage/i, ['Tie up the bag', 'Carry it out', 'Put in a fresh bag']],
  [/bill|pay|rent/i, ['Open the bank or bill site', 'Check the amount and due date', 'Pay it or schedule the payment', 'Mark it done']],
  [/doctor|dentist|appointment|appt/i, ['Find the clinic phone number or portal', 'Pick two times that work for you', 'Call or book online', 'Add it to your calendar']],
  [/resume|cover letter/i, ['Open the document', 'Fix just the top section', 'Read it once out loud', 'Save and name the file']],
  [/apply|application/i, ['Open the posting and save the link', 'Skim what they ask for', 'Fill in the easy fields first', 'Submit or save a draft']],
  [/email|reply|message/i, ['Open the message', 'Write one rough sentence', 'Fill in the rest', 'Send it']],
  [/quiz|exam|midterm|final|study/i, ['Gather notes and the syllabus', 'List the topics covered', 'Review one topic for 15 minutes', 'Try three practice questions']],
];

const BY_CATEGORY = {
  school: ['Open the assignment and read the first line', 'Write down what is due and when', 'Work on the first part for 10 minutes', 'Take a 5 minute break', 'Finish it, or note where you stopped'],
  work: ['Open what you need', 'Write down the one outcome you want', 'Do the first piece for 15 minutes', 'Send a quick update if one is needed'],
  internship: ['Open the thing you need', 'Do the easiest piece first', 'Do one more piece for 15 minutes', 'Save your progress'],
  leadership: ['Write the goal in one sentence', 'List the next three actions', 'Do the smallest one now'],
  club: ['Write the goal in one sentence', 'List the next three actions', 'Do the smallest one now'],
  personal: ['Gather what you need', 'Do the first two minutes', 'Finish it or set a time to come back'],
  other: ['Write what done looks like', 'Do the first two minutes', 'Decide the next step'],
};

export function templateSteps(task, category) {
  for (const [re, steps] of TEMPLATES) if (re.test(task.name || '')) return steps.map((t) => ({ t, d: false }));
  return (BY_CATEGORY[category] || BY_CATEGORY.other).map((t) => ({ t, d: false }));
}
