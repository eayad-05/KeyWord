// history.js: the History screen.
// Owner: Uchenna (History screen)
//
// Shows the current goal, average and best speed, a progress chart of goal
// tests, and a table of every result. "Clear history" asks first (the
// "safety" usability goal) because it can't be undone.

import { goalTests, averageWpm, bestWpm, GOAL_SECONDS } from './goals.js';

const el = {};
const callbacks = { onClear: async () => {}, onStartTest() {} };

export function initHistory(handlers) {
  Object.assign(callbacks, handlers);

  el.summary = document.getElementById('history-summary');
  el.chart = document.getElementById('history-chart');
  el.rows = document.getElementById('history-rows');
  el.empty = document.getElementById('history-empty');
  el.content = document.getElementById('history-content');
  el.message = document.getElementById('history-message');
  el.clearButton = document.getElementById('clear-btn');
  el.dialog = document.getElementById('clear-dialog');
  el.confirmClear = document.getElementById('confirm-clear');
  el.cancelClear = document.getElementById('cancel-clear');
  el.startButton = document.getElementById('history-start-btn');

  el.clearButton.addEventListener('click', () => {
    el.dialog.showModal();
    el.cancelClear.focus(); // the safe choice is the default
  });
  el.cancelClear.addEventListener('click', () => el.dialog.close());
  el.dialog.addEventListener('close', () => {
    if (!el.content.hidden) el.clearButton.focus();
  });
  el.confirmClear.addEventListener('click', async () => {
    el.confirmClear.disabled = true;
    try {
      await callbacks.onClear();
      el.dialog.close();
      showMessage('History cleared. Your goal is back to the start.');
      el.startButton.focus();
    } catch (error) {
      el.dialog.close();
      showMessage(`History wasn't cleared: ${error.message}`);
    } finally {
      el.confirmClear.disabled = false;
    }
  });
  el.startButton.addEventListener('click', () => callbacks.onStartTest());
}

function showMessage(text) {
  el.message.textContent = text;
  el.message.hidden = !text;
}

export function renderHistory(results, currentGoal, { keepMessage = false } = {}) {
  if (!keepMessage) showMessage('');
  const hasResults = results.length > 0;
  el.empty.hidden = hasResults;
  el.content.hidden = !hasResults;
  if (!hasResults) return;

  renderSummary(results, currentGoal);
  renderChart(goalTests(results));
  renderTable(results);
}

function renderSummary(results, currentGoal) {
  const average = averageWpm(results);
  const best = bestWpm(results);
  const items = [
    ['Current goal', `${currentGoal} words in ${GOAL_SECONDS} s`],
    ['Average speed', average === null ? 'No goal tests yet' : `${Math.round(average)} wpm`],
    ['Best speed', best === null ? 'No goal tests yet' : `${Math.round(best)} wpm`],
    ['Tests taken', String(results.length)],
  ];
  el.summary.textContent = '';
  for (const [term, value] of items) {
    const wrapper = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = term;
    dd.textContent = value;
    wrapper.append(dt, dd);
    el.summary.appendChild(wrapper);
  }
}

// A simple line chart drawn as SVG (no chart library needed).
// Filled dots = goal reached, hollow dots = goal missed, so the chart never
// relies on colour alone.
function renderChart(tests) {
  const recent = tests.slice(-20);
  if (recent.length < 2) {
    el.chart.innerHTML = `<p class="chart-note">${recent.length === 0
      ? 'Take a goal test to start your progress line.'
      : 'Take one more goal test to start your progress line.'}</p>`;
    return;
  }

  const width = 640;
  const height = 240;
  const pad = { left: 46, right: 18, top: 34, bottom: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const top = Math.max(20, Math.ceil(Math.max(...recent.map((t) => t.wpm)) / 10) * 10);
  const x = (i) => pad.left + (i * innerW) / (recent.length - 1);
  const y = (value) => pad.top + innerH - (value / top) * innerH;
  const average = recent.reduce((sum, t) => sum + t.wpm, 0) / recent.length;
  const first = Math.round(recent[0].wpm);
  const last = Math.round(recent[recent.length - 1].wpm);

  let svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="chart-title chart-desc">`;
  svg += `<title id="chart-title">Speed in your last ${recent.length} goal tests</title>`;
  svg += `<desc id="chart-desc">From ${first} to ${last} words per minute. Filled dots are goals reached and hollow dots are goals missed.</desc>`;

  [0, top / 2, top].forEach((tick) => {
    svg += `<line class="chart-grid" x1="${pad.left}" x2="${width - pad.right}" y1="${y(tick)}" y2="${y(tick)}"/>`;
    svg += `<text class="chart-axis" x="${pad.left - 10}" y="${y(tick) + 4}" text-anchor="end">${tick}</text>`;
  });
  svg += `<text class="chart-axis" x="${pad.left - 10}" y="${pad.top - 16}" text-anchor="end">wpm</text>`;

  svg += `<line class="chart-average" x1="${pad.left}" x2="${width - pad.right}" y1="${y(average)}" y2="${y(average)}"/>`;

  const points = recent.map((t, i) => `${x(i).toFixed(1)},${y(t.wpm).toFixed(1)}`).join(' ');
  svg += `<polyline class="chart-line" points="${points}"/>`;

  recent.forEach((t, i) => {
    const outcome = t.reached_goal ? 'goal reached' : 'goal missed';
    svg += `<circle class="chart-dot ${t.reached_goal ? 'reached' : 'missed'}" cx="${x(i).toFixed(1)}" cy="${y(t.wpm).toFixed(1)}" r="5.5">`
      + `<title>${Math.round(t.wpm)} wpm, ${outcome}</title></circle>`;
  });

  svg += `<text class="chart-axis" x="${pad.left}" y="${height - 8}">Older</text>`;
  svg += `<text class="chart-axis" x="${width - pad.right}" y="${height - 8}" text-anchor="end">Newer</text>`;
  svg += '</svg>';

  const legend = `<div class="legend" aria-hidden="true">
      <span><i class="legend-dot"></i>Goal reached</span>
      <span><i class="legend-dot hollow"></i>Goal missed</span>
      <span><i class="legend-dash"></i>Your average (${Math.round(average)} wpm)</span>
    </div>`;
  el.chart.innerHTML = svg + legend;
}

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function cell(text, className) {
  const td = document.createElement('td');
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function renderTable(results) {
  el.rows.textContent = '';
  [...results].reverse().forEach((r) => {
    const tr = document.createElement('tr');
    const test = r.mode === 'practice'
      ? `Practice: ${r.practice_key === 'space' ? 'space bar' : r.practice_key.toUpperCase()}`
      : 'Goal test';

    const outcome = document.createElement('td');
    outcome.className = r.reached_goal ? 'outcome reached' : 'outcome missed';
    const icon = document.createElement('span');
    icon.className = 'outcome-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = r.reached_goal ? '\u2713' : '\u2715';
    outcome.append(icon, r.reached_goal ? ' Reached' : ` ${r.words_typed} of ${r.goal_words}`);

    tr.append(
      cell(formatWhen(r.created_at)),
      cell(test),
      cell(`${r.goal_words} words in ${r.goal_seconds} s`),
      outcome,
      cell(`${Math.round(r.wpm)} wpm`, 'num'),
      cell(`${Math.round(r.accuracy)}%`, 'num'),
    );
    el.rows.appendChild(tr);
  });
}
