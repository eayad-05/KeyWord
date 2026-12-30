// results.js: the screen after each test.
// Owner: El-Austin (results screen: the tip and the mistake keyboard)
//
// Shows speed, accuracy, how the user did against their own average, a short
// plain-language tip, and a keyboard of missed keys. Clicking a missed key
// starts a practice round for that key. Keys with no mistakes are disabled
// (the "constraints" principle: only keys you missed can be clicked).

import { averageWpm, GOAL_SECONDS } from './goals.js';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

const el = {};
const callbacks = { onNext() {}, onPractice() {}, onHistory() {} };

export function initResults(handlers) {
  Object.assign(callbacks, handlers);

  el.mode = document.getElementById('result-mode');
  el.title = document.getElementById('result-title');
  el.summary = document.getElementById('result-summary');
  el.wpm = document.getElementById('stat-wpm');
  el.accuracy = document.getElementById('stat-accuracy');
  el.compareLabel = document.getElementById('stat-compare-label');
  el.compare = document.getElementById('stat-compare');
  el.compareUnit = document.getElementById('stat-compare-unit');
  el.tip = document.getElementById('tip-text');
  el.keyboard = document.getElementById('keyboard');
  el.keyboardHelp = document.getElementById('keyboard-help');
  el.nextGoal = document.getElementById('next-goal');
  el.nextButton = document.getElementById('next-btn');
  el.nextButtonText = document.getElementById('next-btn-text');
  el.historyButton = document.getElementById('results-history-btn');
  el.saveNote = document.getElementById('save-note');
  el.status = document.getElementById('sr-status');

  el.nextButton.addEventListener('click', () => callbacks.onNext());
  el.historyButton.addEventListener('click', () => callbacks.onHistory());
}

// Words for a key, at the start of a sentence or in the middle of one.
function keyName(key, startOfSentence = false) {
  if (key === 'space') return startOfSentence ? 'The space bar' : 'the space bar';
  return key.toUpperCase();
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

// Keys sorted by how often they were missed, most first.
function topMissed(missed, howMany) {
  return Object.entries(missed)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, howMany)
    .map(([key]) => key);
}

// The coach's tip: one to three short, encouraging sentences.
export function buildTip(stats) {
  const sentences = [];

  if (stats.pace === 'slower') sentences.push('You slowed down near the end.');
  else if (stats.pace === 'faster') sentences.push('You sped up as you went. Nice warm-up!');
  else if (stats.pace === 'steady') sentences.push('You kept a steady pace the whole way.');

  const missedGoal = stats.mode === 'goal' && !stats.reached_goal;
  const top = topMissed(stats.missed_keys, 2);
  if (top.length === 2) {
    sentences.push(`${keyName(top[0], true)} and ${keyName(top[1])} gave you the most trouble.`);
  } else if (top.length === 1) {
    sentences.push(`${keyName(top[0], true)} gave you the most trouble.`);
  } else if (missedGoal) {
    sentences.push("You didn't miss a single key, so you can push your speed a little.");
  } else {
    sentences.push("You didn't miss a single key. Great accuracy!");
  }

  if (top.length && stats.accuracy < 90) {
    sentences.push('Try slowing down a little. Accuracy first, then speed.');
  } else if (top.length && missedGoal && stats.accuracy >= 95) {
    sentences.push('Your accuracy is great, so you can push your speed a little.');
  }
  return sentences.join(' ');
}

function headline(stats) {
  const { mode, reached_goal: reached, words_typed: typed, goal_words: goal } = stats;
  if (mode === 'practice') {
    const key = keyName(stats.practice_key);
    return {
      title: 'Practice round done',
      summary: reached
        ? `You typed all ${goal} words with ${key}.`
        : `You typed ${typed} of ${goal} words with ${key}.`,
    };
  }
  if (reached) {
    const spare = Math.floor(stats.goal_seconds - stats.seconds_used);
    return {
      title: 'Goal reached!',
      summary: spare >= 1
        ? `You typed all ${goal} words with ${plural(spare, 'second', 'seconds')} to spare.`
        : `You typed all ${goal} words just in time.`,
    };
  }
  return {
    title: typed >= goal * 0.75 ? 'So close' : 'Good start',
    summary: `You typed ${typed} of ${goal} words in ${stats.goal_seconds} seconds.`,
  };
}

export function showResults({ stats, previousResults, nextGoal, saveError }) {
  const { title, summary } = headline(stats);
  el.mode.textContent = stats.mode === 'practice' ? 'Practice round' : 'Goal test';
  el.title.textContent = title;
  el.summary.textContent = summary;

  const wpm = Math.round(stats.wpm);
  const accuracy = Math.round(stats.accuracy);
  el.wpm.textContent = String(wpm);
  el.accuracy.textContent = `${accuracy}%`;

  // Third number: goal tests compare with your own average; practice rounds
  // show how often the practised key was missed.
  if (stats.mode === 'practice') {
    const key = stats.practice_key;
    el.compareLabel.textContent = `Mistakes on ${keyName(key)}`;
    el.compare.textContent = String(stats.missed_keys[key] || 0);
    el.compareUnit.textContent = 'this round';
  } else {
    el.compareLabel.textContent = 'Compared with your average';
    const average = averageWpm(previousResults);
    if (average === null) {
      el.compare.textContent = 'First test';
      el.compareUnit.textContent = 'this sets your starting point';
    } else {
      const difference = Math.round(stats.wpm - average);
      el.compare.textContent = difference === 0 ? 'Same' : `${difference > 0 ? '+' : '\u2212'}${Math.abs(difference)}`;
      el.compareUnit.textContent = difference === 0
        ? `as your average of ${Math.round(average)} wpm`
        : `wpm (your average is ${Math.round(average)})`;
    }
  }

  el.tip.textContent = buildTip(stats);
  renderKeyboard(stats.missed_keys);

  // What happens next.
  if (stats.mode === 'practice') {
    el.nextGoal.textContent = `Your goal test is still ${nextGoal} words in ${GOAL_SECONDS} seconds.`;
    el.nextButtonText.textContent = 'Back to goal test';
  } else {
    let change = '';
    if (nextGoal > stats.goal_words) change = `, ${plural(nextGoal - stats.goal_words, 'word', 'words')} more than this time`;
    if (nextGoal < stats.goal_words) change = `, ${plural(stats.goal_words - nextGoal, 'word', 'words')} fewer so you can find your rhythm`;
    el.nextGoal.textContent = `Next goal: ${nextGoal} words in ${GOAL_SECONDS} seconds${change}.`;
    el.nextButtonText.textContent = 'Next test';
  }

  el.saveNote.hidden = !saveError;
  if (saveError) {
    el.saveNote.textContent = `This result wasn't saved: ${saveError} It will stay here until you close the page.`;
  }

  el.status.textContent = `${title} ${wpm} words per minute, ${accuracy} percent accuracy.`;
  el.title.focus();
}

// ---------------------------------------------------------------------------
// Mistake keyboard
// ---------------------------------------------------------------------------

function renderKeyboard(missed) {
  const counts = Object.values(missed);
  const most = counts.length ? Math.max(...counts) : 0;

  el.keyboardHelp.textContent = most > 0
    ? 'Underlined keys were missed, and the number shows how many times. Click a key to practise it.'
    : "You didn't miss any keys this time.";

  el.keyboard.textContent = '';
  ROWS.forEach((row) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'kb-row';
    for (const letter of row) rowEl.appendChild(makeKey(letter, missed[letter] || 0, most));
    el.keyboard.appendChild(rowEl);
  });
  const spaceRow = document.createElement('div');
  spaceRow.className = 'kb-row';
  spaceRow.appendChild(makeKey('space', missed.space || 0, most));
  el.keyboard.appendChild(spaceRow);
}

function makeKey(key, count, most) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = key === 'space' ? 'key key-space' : 'key';

  const label = document.createElement('span');
  label.className = 'key-label';
  label.textContent = key === 'space' ? 'space' : key.toUpperCase();
  button.appendChild(label);

  const spoken = key === 'space' ? 'Space bar' : key.toUpperCase();
  if (count > 0) {
    button.classList.add('missed');
    // More misses = stronger tint (the number and underline carry the meaning too).
    button.style.setProperty('--heat', (0.35 + 0.65 * (count / most)).toFixed(2));
    const badge = document.createElement('span');
    badge.className = 'key-count';
    badge.textContent = String(count);
    badge.setAttribute('aria-hidden', 'true');
    button.appendChild(badge);
    button.setAttribute('aria-label', `${spoken}: missed ${plural(count, 'time', 'times')}. Practise it.`);
    button.addEventListener('click', () => callbacks.onPractice(key));
  } else {
    button.disabled = true;
    button.setAttribute('aria-label', `${spoken}: no mistakes`);
  }
  return button;
}
