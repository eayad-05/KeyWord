// settings.js: text size, colours, and calm mode.
// Owner: Uchenna (Settings screen and calm mode)
//
// Settings are personal preferences, so they are remembered in this browser
// (localStorage) instead of being sent to the back end. Every change applies
// straight away so people can see what it does.

const STORAGE_KEY = 'keyword-settings';
const SIZES = ['s', 'm', 'l', 'xl'];
const THEMES = ['light', 'dark', 'contrast'];

function systemTheme() {
  if (window.matchMedia('(prefers-contrast: more)').matches) return 'contrast';
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  return 'light';
}

function loadSettings() {
  const defaults = { size: 'm', theme: systemTheme(), calm: false };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      size: SIZES.includes(saved.size) ? saved.size : defaults.size,
      theme: THEMES.includes(saved.theme) ? saved.theme : defaults.theme,
      calm: typeof saved.calm === 'boolean' ? saved.calm : defaults.calm,
    };
  } catch {
    return defaults;
  }
}

let settings = loadSettings();

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage; the settings still work for this visit.
  }
}

// Put the settings on the page: <html data-size data-theme class="calm">.
function applySettings() {
  const root = document.documentElement;
  root.dataset.size = settings.size;
  root.dataset.theme = settings.theme;
  root.classList.toggle('calm', settings.calm);

  // Keep every control in step with the current settings.
  document.querySelectorAll('input[name="size"]').forEach((input) => {
    input.checked = input.value === settings.size;
  });
  document.querySelectorAll('input[name="theme"]').forEach((input) => {
    input.checked = input.value === settings.theme;
  });
  document.querySelectorAll('.calm-toggle').forEach((input) => {
    input.checked = settings.calm;
  });
}

function update(name, value) {
  settings = { ...settings, [name]: value };
  saveSettings();
  applySettings();
}

export function getSettings() {
  return { ...settings };
}

export function initSettings() {
  document.querySelectorAll('input[name="size"]').forEach((input) => {
    input.addEventListener('change', () => update('size', input.value));
  });
  document.querySelectorAll('input[name="theme"]').forEach((input) => {
    input.addEventListener('change', () => update('theme', input.value));
  });
  // There are two calm mode switches: one on the test screen, one in Settings.
  document.querySelectorAll('.calm-toggle').forEach((input) => {
    input.addEventListener('change', () => update('calm', input.checked));
  });
  applySettings();
}

// Constraint from the proposal: settings are locked while a test is running.
export function setSettingsLocked(locked) {
  document.querySelectorAll('.calm-toggle').forEach((input) => {
    input.disabled = locked;
  });
}
