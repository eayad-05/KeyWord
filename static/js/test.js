// test.js: the typing test itself.
// Owner: El-Austin (typing test: the goal, live feedback, progress bars)
//
// How a test works:
//   - The user types the words shown. Space moves on to the next word.
//   - Every letter turns dark if it is right, or red and underlined if wrong
//     (red + underline always means a mistake, so colour is never the only cue).
//   - The timer starts with the first key, not before.
//   - The test ends when every word is typed (goal reached) or time runs out.
//   - The last word finishes by itself as soon as it is typed exactly right.

import { makePassage, makePracticePassage } from './words.js';

const MAX_EXTRA_LETTERS = 8; // stop runaway typing past the end of a word
const TICK_MS = 100;

const el = {};
let wordEls = [];
let state = null;
let timer = null;
const callbacks = { onStart() {}, onFinish() {} };

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export function initTest(handlers) {
  Object.assign(callbacks, handlers);

  el.modeLabel = document.getElementById('mode-label');
  el.goalText = document.getElementById('goal-text');
  el.wordsCount = document.getElementById('words-count');
  el.wordsBar = document.getElementById('words-bar');
  el.wordsFill = document.getElementById('words-fill');
  el.timeCount = document.getElementById('time-count');
  el.timeBar = document.getElementById('time-bar');
  el.timeFill = document.getElementById('time-fill');
  el.liveSpeed = document.getElementById('live-speed');
  el.box = document.getElementById('typing-box');
  el.words = document.getElementById('words');
  el.input = document.getElementById('typing-input');
  el.startHint = document.getElementById('start-hint');
  el.capsWarning = document.getElementById('caps-warning');
  el.meters = document.querySelector('.meters');

  // A hidden text box receives the key presses; the words above it are what
  // people look at. Clicking anywhere on the typing area puts focus back.
  el.input.addEventListener('keydown', handleKey);
  el.input.addEventListener('input', () => { el.input.value = ''; });
  el.input.addEventListener('focus', () => el.box.classList.add('focused'));
  el.input.addEventListener('blur', () => el.box.classList.remove('focused'));
  el.box.addEventListener('mousedown', (event) => {
    event.preventDefault();
    focusTyping();
  });
  window.addEventListener('resize', scrollToCurrent);
}

// config: { mode: 'goal' | 'practice', goalWords, seconds, practiceKey }
export function newTest(config) {
  stopTimer();
  const words = config.mode === 'practice'
    ? makePracticePassage(config.practiceKey, config.goalWords)
    : makePassage(config.goalWords);

  state = {
    config,
    words,
    wordIndex: 0,      // which word the user is on
    input: '',         // letters typed so far for that word
    typed: [],         // what was typed for each finished word
    started: false,
    finished: false,
    startTime: 0,
    elapsed: 0,        // seconds
    keystrokes: 0,     // every letter or space pressed (not Backspace)
    correct: 0,        // keystrokes that matched what was expected
    missed: {},        // expected key -> times it was missed, e.g. { r: 2 }
    correctTimes: [],  // when each correct key was pressed (for the pace tip)
  };

  renderHeading();
  buildWords();
  updateBars();
  el.startHint.hidden = false;
  el.capsWarning.hidden = true;
  el.box.classList.remove('running', 'finished');
  el.meters.classList.remove('live'); // bars jump straight to their start position
}

export function focusTyping() {
  el.input.focus({ preventScroll: true });
}

export const isRunning = () => Boolean(state && state.started && !state.finished);
export const hasStarted = () => Boolean(state && state.started);

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------

export function handleKey(event) {
  if (!state || state.finished || event.isComposing) return;
  el.capsWarning.hidden = !(event.getModifierState && event.getModifierState('CapsLock'));

  const { key } = event;

  if (key === 'Backspace') {
    event.preventDefault();
    if (state.started) deleteBack(event.ctrlKey || event.altKey);
    return;
  }

  // Leave browser shortcuts such as Ctrl+R or Cmd+L alone.
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (key === ' ') {
    event.preventDefault();
    if (state.started) finishWord();
    return;
  }

  // Shift, arrows, Tab, Enter, Escape and so on are not typing.
  if (key.length !== 1) return;

  event.preventDefault();
  if (!state.started) start();
  typeLetter(key);
}

function typeLetter(letter) {
  const target = state.words[state.wordIndex];
  const position = state.input.length;
  if (position >= target.length + MAX_EXTRA_LETTERS) return;

  // Past the end of the word, the expected key is the space bar.
  const expected = position < target.length ? target[position] : ' ';
  state.keystrokes += 1;
  if (letter === expected) markCorrect();
  else markMissed(expected);

  state.input += letter;
  renderWord(state.wordIndex);

  // The last word finishes by itself once it is typed exactly right.
  const isLastWord = state.wordIndex === state.words.length - 1;
  if (isLastWord && state.input === target) moveToNextWord();
}

// Space bar: finish this word and move on (even if it has mistakes).
function finishWord() {
  if (!state.input) return; // ignore extra spaces between words
  const target = state.words[state.wordIndex];
  state.keystrokes += 1;
  if (state.input.length >= target.length) markCorrect();
  else markMissed(target[state.input.length]); // space came too early
  moveToNextWord();
}

// Backspace removes one letter; Ctrl/Alt+Backspace clears the whole word.
// Finished words stay finished, which keeps the rules simple.
function deleteBack(wholeWord) {
  if (!state.input) return;
  state.input = wholeWord ? '' : state.input.slice(0, -1);
  renderWord(state.wordIndex);
}

function moveToNextWord() {
  state.typed[state.wordIndex] = state.input;
  state.input = '';
  state.wordIndex += 1;
  renderWord(state.wordIndex - 1);
  updateBars();

  if (state.wordIndex >= state.words.length) {
    finish(true);
    return;
  }
  renderWord(state.wordIndex);
  scrollToCurrent();
}

function markCorrect() {
  state.correct += 1;
  state.correctTimes.push(secondsSinceStart());
}

function markMissed(expectedKey) {
  const key = expectedKey === ' ' ? 'space' : expectedKey;
  if (/^[a-z]$/.test(key) || key === 'space') {
    state.missed[key] = (state.missed[key] || 0) + 1;
  }
}

// ---------------------------------------------------------------------------
// Timer
// ---------------------------------------------------------------------------

function start() {
  state.started = true;
  state.startTime = performance.now();
  el.startHint.hidden = true;
  el.box.classList.add('running');
  el.meters.classList.add('live'); // bars move smoothly during the test
  timer = setInterval(tick, TICK_MS);
  callbacks.onStart();
}

function tick() {
  state.elapsed = secondsSinceStart();
  if (state.elapsed >= state.config.seconds) {
    state.elapsed = state.config.seconds;
    finish(false);
    return;
  }
  updateBars();
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function secondsSinceStart() {
  return (performance.now() - state.startTime) / 1000;
}

function finish(reachedGoal) {
  if (state.finished) return;
  if (reachedGoal) {
    const used = secondsSinceStart();
    // Finishing a split second after the timer ran out does not count.
    if (used > state.config.seconds) reachedGoal = false;
    state.elapsed = Math.min(used, state.config.seconds);
  }
  state.finished = true;
  stopTimer();
  renderWord(state.wordIndex); // removes the caret
  updateBars();
  el.box.classList.remove('running');
  el.box.classList.add('finished');
  callbacks.onFinish(buildStats(reachedGoal));
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

const round1 = (value) => Math.round(value * 10) / 10;

function buildStats(reachedGoal) {
  const { mode, practiceKey, goalWords, seconds } = state.config;
  const secondsUsed = Math.max(state.elapsed, 1);
  // Standard typing speed: every 5 correct keystrokes count as one word.
  const wpm = state.correct / 5 / (secondsUsed / 60);
  const accuracy = state.keystrokes ? (state.correct / state.keystrokes) * 100 : 0;

  return {
    mode,
    practice_key: mode === 'practice' ? practiceKey : null,
    goal_words: goalWords,
    goal_seconds: seconds,
    words_typed: Math.min(state.wordIndex, goalWords),
    reached_goal: reachedGoal,
    seconds_used: round1(secondsUsed),
    wpm: round1(wpm),
    accuracy: round1(accuracy),
    missed_keys: { ...state.missed },
    pace: paceTrend(), // used for the tip only; not saved
  };
}

// Compare the first third of the test with the last third.
function paceTrend() {
  const total = state.elapsed;
  if (total < 6 || state.correctTimes.length < 15) return null;
  const third = total / 3;
  const early = state.correctTimes.filter((t) => t < third).length;
  const late = state.correctTimes.filter((t) => t >= total - third).length;
  if (early === 0) return null;
  const ratio = late / early;
  if (ratio < 0.8) return 'slower';
  if (ratio > 1.2) return 'faster';
  return 'steady';
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

function renderHeading() {
  const { mode, goalWords, seconds, practiceKey } = state.config;
  if (mode === 'practice') {
    const isSpace = practiceKey === 'space';
    el.modeLabel.textContent = `Practice round: ${isSpace ? 'space bar' : practiceKey.toUpperCase()}`;
    el.goalText.textContent = isSpace
      ? `Type ${goalWords} short words in ${seconds} seconds`
      : `Type ${goalWords} words with ${practiceKey.toUpperCase()} in ${seconds} seconds`;
  } else {
    el.modeLabel.textContent = 'Goal test';
    el.goalText.textContent = `Type ${goalWords} words in ${seconds} seconds`;
  }
}

function buildWords() {
  el.words.textContent = '';
  wordEls = state.words.map(() => {
    const span = document.createElement('span');
    span.className = 'word';
    el.words.appendChild(span);
    return span;
  });
  state.words.forEach((_, index) => renderWord(index));
  el.words.scrollTop = 0;
}

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function renderWord(index) {
  const span = wordEls[index];
  if (!span) return;
  const target = state.words[index];
  const isCurrent = index === state.wordIndex && !state.finished;
  const isDone = index < state.wordIndex;
  const typed = isDone ? state.typed[index] : (isCurrent ? state.input : '');

  let html = '';
  for (let i = 0; i < target.length; i += 1) {
    let classes = 'letter';
    if (i < typed.length) classes += typed[i] === target[i] ? ' correct' : ' wrong';
    else if (isDone) classes += ' wrong missing'; // skipped with an early space
    if (isCurrent && i === typed.length) classes += ' current';
    html += `<span class="${classes}">${target[i]}</span>`;
  }
  // Extra letters typed past the end of the word.
  for (let i = target.length; i < typed.length; i += 1) {
    html += `<span class="letter wrong extra">${escapeHtml(typed[i])}</span>`;
  }
  span.innerHTML = html;
  span.classList.toggle('active', isCurrent);
  span.classList.toggle('caret-end', isCurrent && typed.length >= target.length);
}

// Keep the current word on the second visible line once the first is done.
function scrollToCurrent() {
  if (!state) return;
  const current = wordEls[state.wordIndex];
  if (!current) return;
  const rowGap = parseFloat(getComputedStyle(el.words).rowGap) || 0;
  const lineStep = current.offsetHeight + rowGap;
  el.words.scrollTop = Math.max(0, current.offsetTop - lineStep);
}

function updateBars() {
  const { goalWords, seconds } = state.config;

  const done = Math.min(state.wordIndex, goalWords);
  el.wordsFill.style.width = `${(done / goalWords) * 100}%`;
  el.wordsCount.textContent = `${done} of ${goalWords}`;
  el.wordsBar.setAttribute('aria-valuemax', String(goalWords));
  el.wordsBar.setAttribute('aria-valuenow', String(done));
  el.wordsBar.setAttribute('aria-valuetext', `${done} of ${goalWords} words`);

  const left = Math.max(0, seconds - state.elapsed);
  const leftWhole = Math.ceil(left);
  el.timeFill.style.width = `${(left / seconds) * 100}%`;
  el.timeCount.textContent = `${leftWhole} s`;
  el.timeBar.setAttribute('aria-valuemax', String(seconds));
  el.timeBar.setAttribute('aria-valuenow', String(leftWhole));
  el.timeBar.setAttribute('aria-valuetext', `${leftWhole} seconds left`);
  el.timeBar.classList.toggle('low', isRunning() && left <= seconds * 0.25);

  const showSpeed = state.started && state.elapsed >= 2;
  const speed = showSpeed ? Math.round(state.correct / 5 / (state.elapsed / 60)) : 0;
  el.liveSpeed.textContent = `${speed} wpm`;
}
