// main.js: connects the screens together.
// Owner: both
//
// Screens: Test, Results, History, Settings.
// Keyboard: Esc restarts a test (or goes back to the test from other screens),
// Enter starts the next test from the results screen, Tab moves between
// controls as usual, so the whole app works without a mouse.

import * as api from './api.js';
import { initSettings, setSettingsLocked } from './settings.js';
import { initTest, newTest, handleKey, focusTyping, isRunning, hasStarted } from './test.js';
import { initResults, showResults } from './results.js';
import { initHistory, renderHistory } from './history.js';
import { nextGoalWords, GOAL_SECONDS, PRACTICE_WORDS, PRACTICE_SECONDS } from './goals.js';

let results = [];          // every saved result, oldest first
let currentScreen = 'test';
let currentConfig = null;  // the test on screen right now
let busySaving = false;
let unsavedId = -1;        // ids for results kept in memory if saving fails

const screens = {
  test: document.getElementById('screen-test'),
  results: document.getElementById('screen-results'),
  history: document.getElementById('screen-history'),
  settings: document.getElementById('screen-settings'),
};
const navButtons = document.querySelectorAll('[data-nav]');
const banner = document.getElementById('server-banner');
const typingInput = document.getElementById('typing-input');

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function showScreen(name) {
  currentScreen = name;
  for (const [key, section] of Object.entries(screens)) section.hidden = key !== name;

  const navTarget = name === 'results' ? 'test' : name;
  navButtons.forEach((button) => {
    if (button.dataset.nav === navTarget) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });

  window.scrollTo(0, 0);
  if (name === 'test') focusTyping();
  if (name === 'history') {
    renderHistory(results, nextGoalWords(results));
    document.getElementById('history-title').focus();
  }
  if (name === 'settings') document.getElementById('settings-title').focus();
}

// Settings and other screens are locked while a test is running.
function setLocked(locked) {
  navButtons.forEach((button) => {
    button.disabled = locked;
    button.title = locked ? 'Finish the test or press Esc to restart it first' : '';
  });
  setSettingsLocked(locked);
}

// ---------------------------------------------------------------------------
// Starting tests
// ---------------------------------------------------------------------------

function startTest(config) {
  currentConfig = config;
  newTest(config);
  setLocked(false);
  showScreen('test');
}

function startGoalTest() {
  startTest({ mode: 'goal', goalWords: nextGoalWords(results), seconds: GOAL_SECONDS });
}

function startPractice(key) {
  startTest({ mode: 'practice', practiceKey: key, goalWords: PRACTICE_WORDS, seconds: PRACTICE_SECONDS });
}

function restartTest() {
  if (!currentConfig) return;
  newTest(currentConfig);
  setLocked(false);
  focusTyping();
}

// The Test tab: return to an unstarted test, or begin a fresh goal test.
function goToTest() {
  if (currentConfig && !hasStarted()) showScreen('test');
  else startGoalTest();
}

// ---------------------------------------------------------------------------
// Finishing a test
// ---------------------------------------------------------------------------

async function handleFinish(stats) {
  busySaving = true;
  setLocked(false);
  const previousResults = results.slice();
  const { pace, ...toSave } = stats; // the pace is only used for the tip

  let saveError = null;
  try {
    results.push(await api.saveResult(toSave));
  } catch (error) {
    saveError = error.message;
    results.push({ ...toSave, id: unsavedId--, created_at: new Date().toISOString() });
  }

  showScreen('results');
  showResults({ stats, previousResults, nextGoal: nextGoalWords(results), saveError });
  busySaving = false;
}

async function clearHistory() {
  await api.clearResults();
  results = [];
  renderHistory(results, nextGoalWords(results), { keepMessage: true });
}

// ---------------------------------------------------------------------------
// Keyboard shortcuts
// ---------------------------------------------------------------------------

function isInteractive(target) {
  return Boolean(target.closest && target.closest('button, a, input, select, textarea, label, dialog'));
}

function onDocumentKeyDown(event) {
  if (busySaving || document.querySelector('dialog[open]')) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    if (currentScreen === 'test') restartTest();
    else goToTest();
    return;
  }

  if (currentScreen === 'results' && event.key === 'Enter' && !isInteractive(event.target)) {
    event.preventDefault();
    startGoalTest();
    return;
  }

  // On the test screen, typing anywhere goes to the test.
  const isTypingKey = event.key.length === 1 || event.key === 'Backspace';
  if (currentScreen === 'test' && isTypingKey && event.target !== typingInput
      && !isInteractive(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    focusTyping();
    handleKey(event);
  }
}

// ---------------------------------------------------------------------------
// Start up
// ---------------------------------------------------------------------------

async function boot() {
  initSettings();
  initTest({ onStart: () => setLocked(true), onFinish: handleFinish });
  initResults({
    onNext: startGoalTest,
    onPractice: startPractice,
    onHistory: () => showScreen('history'),
  });
  initHistory({ onClear: clearHistory, onStartTest: startGoalTest });

  navButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (isRunning()) return;
      if (button.dataset.nav === 'test') goToTest();
      else showScreen(button.dataset.nav);
    });
  });
  document.getElementById('restart-btn').addEventListener('click', restartTest);
  document.addEventListener('keydown', onDocumentKeyDown);

  try {
    results = await api.listResults();
  } catch (error) {
    results = [];
    banner.textContent = `${error.message} Until then, results won't be saved.`;
    banner.hidden = false;
  }
  startGoalTest();
}

boot();
