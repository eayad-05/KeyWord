// goals.js: the goal that adjusts to you.
// Owner: El-Austin (the goal)
//
// Rule from the proposal: hit the goal and the next one is a bit harder
// (+2 words); miss it and the next one is a bit easier (-1 word).
// The next goal is worked out from saved results, so the back end only
// needs to save, list, and clear.

export const GOAL_SECONDS = 30;
export const START_GOAL_WORDS = 15; // about 30 words per minute: a gentle start
export const PRACTICE_WORDS = 10;
export const PRACTICE_SECONDS = 30;

const STEP_UP = 2;
const STEP_DOWN = 1;
const MIN_GOAL_WORDS = 5;
const MAX_GOAL_WORDS = 80;

// Only goal tests count toward the goal and the average (not practice rounds).
export function goalTests(results) {
  return results.filter((result) => result.mode === 'goal');
}

export function nextGoalWords(results) {
  const tests = goalTests(results);
  if (tests.length === 0) return START_GOAL_WORDS;
  const last = tests[tests.length - 1];
  const next = last.reached_goal ? last.goal_words + STEP_UP : last.goal_words - STEP_DOWN;
  return Math.min(MAX_GOAL_WORDS, Math.max(MIN_GOAL_WORDS, next));
}

export function averageWpm(results) {
  const tests = goalTests(results);
  if (tests.length === 0) return null;
  return tests.reduce((sum, test) => sum + test.wpm, 0) / tests.length;
}

export function bestWpm(results) {
  const tests = goalTests(results);
  if (tests.length === 0) return null;
  return Math.max(...tests.map((test) => test.wpm));
}
