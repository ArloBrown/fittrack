/* ============================================================
   FOCUS — personal Work / Finance / Sport / Mental tracker
   All data lives in localStorage on this device only.
   ============================================================ */

const STORAGE_KEY = 'focusAppData_v1';
const PASSWORD_LENGTH = 6;
// SHA-256 hash of the PIN, not the PIN itself — keeps the actual code out of the
// shipped source file. (This repo is public, so anyone can read app.js.)
const PASSWORD_HASH = '02dd52d5e1d5ac61bf18491c23ac539ea31ea35ff561df2d918b7eb725181d20';

async function sha256Hex(str) {
  const enc = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const EXERCISES = [
  'Bench Press','Squat','Deadlift','Overhead Press','Barbell Row','Pull Up','Chin Up',
  'Lat Pulldown','Leg Press','Leg Curl','Leg Extension','Bicep Curl','Tricep Pushdown',
  'Dumbbell Shoulder Press','Incline Bench Press','Hip Thrust','Walking Lunge',
  'Dumbbell Row','Cable Fly','Face Pull'
];

/* ---------------- State ---------------- */

function defaultState() {
  return {
    vision: { text: '', updatedAt: null },
    homeNotes: ['', '', '', '', ''],
    work: { tasks: [], notes: '' },
    finance: {
      investments: [],
      weeklyBudget: 0,
      spending: [],
      purchases: [],
      savingsGoals: []
    },
    sport: {
      split: [],
      gymSessions: [],
      runGoal: '',
      runs: [],
      matches: []
    },
    mental: {
      goal: '',
      booksRead: [],
      toRead: [],
      memorySessions: [],
      funActivities: []
    }
  };
}

let state = loadState();

function loadState() {
  const def = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) || {};
    return {
      vision: Object.assign(def.vision, parsed.vision),
      homeNotes: (parsed.homeNotes && parsed.homeNotes.length === 5) ? parsed.homeNotes : def.homeNotes,
      work: Object.assign(def.work, parsed.work),
      finance: Object.assign(def.finance, parsed.finance),
      sport: Object.assign(def.sport, parsed.sport),
      mental: Object.assign(def.mental, parsed.mental)
    };
  } catch (e) {
    return def;
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ---------------- Utilities ---------------- */

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function todayStr() { return dateStr(new Date()); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function r1(n) { return Math.round(n * 10) / 10; }
function r0(n) { return Math.round(n); }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function niceDate(ds) {
  const d = new Date(ds + 'T00:00:00');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function niceDateLong(ds) {
  const d = new Date(ds + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
function estimate1RM(weight, reps) {
  if (reps <= 1) return weight;
  return weight * (1 + reps / 30);
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}
function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str == null ? '' : String(str);
  return d.innerHTML;
}
function escapeAttr(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ---------------- Chart helpers ---------------- */

const charts = {};
let chartDefaultsApplied = false;
function applyChartDefaultsOnce() {
  if (chartDefaultsApplied || typeof Chart === 'undefined') return;
  Chart.defaults.color = '#8b8b91';
  Chart.defaults.borderColor = '#2b2b2f';
  Chart.defaults.font.family = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  chartDefaultsApplied = true;
}
function upsertChart(canvasId, config) {
  if (typeof Chart === 'undefined') return null;
  applyChartDefaultsOnce();
  const el = document.getElementById(canvasId);
  if (!el) return null;
  if (charts[canvasId]) charts[canvasId].destroy();
  try {
    charts[canvasId] = new Chart(el.getContext('2d'), config);
  } catch (e) { return null; }
  return charts[canvasId];
}
function emptyChart(canvasId) {
  const el = document.getElementById(canvasId);
  if (!el) return;
  if (charts[canvasId]) { charts[canvasId].destroy(); delete charts[canvasId]; }
  if (typeof Chart === 'undefined') return;
  const ctx = el.getContext('2d');
  ctx.clearRect(0, 0, el.width, el.height);
}

/* ============================================================
   LOCK SCREEN
   ============================================================ */

let lockInput = '';

function renderLockDots() {
  const el = document.getElementById('lock-dots');
  if (!el) return;
  el.innerHTML = Array.from({ length: PASSWORD_LENGTH })
    .map((_, i) => `<div class="dot ${i < lockInput.length ? 'filled' : ''}"></div>`)
    .join('');
}

function lockKeyPress(digit) {
  if (lockInput.length >= PASSWORD_LENGTH) return;
  lockInput += digit;
  renderLockDots();
  if (lockInput.length === PASSWORD_LENGTH) checkPassword();
}

function lockClear() {
  lockInput = '';
  renderLockDots();
  const err = document.getElementById('lock-error');
  if (err) err.textContent = '';
}

function lockBackspace() {
  lockInput = lockInput.slice(0, -1);
  renderLockDots();
}

async function checkPassword() {
  const attempt = lockInput;
  const hash = await sha256Hex(attempt);
  if (hash === PASSWORD_HASH) {
    sessionStorage.setItem('focus_unlocked', '1');
    unlockApp();
  } else {
    const err = document.getElementById('lock-error');
    if (err) err.textContent = 'Incorrect code';
    setTimeout(() => { lockInput = ''; renderLockDots(); if (err) err.textContent = ''; }, 500);
  }
}

function lockNow() {
  sessionStorage.removeItem('focus_unlocked');
  location.reload();
}

function unlockApp() {
  const lockEl = document.getElementById('lock-screen');
  const appEl = document.getElementById('app');
  if (lockEl) lockEl.style.display = 'none';
  if (appEl) appEl.style.display = '';
  initApp();
}

/* ============================================================
   NAVIGATION
   ============================================================ */

function go(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));

  if (view === 'home') renderHome();
  if (view === 'work') renderWorkTab();
  if (view === 'finance') renderFinanceTab();
  if (view === 'sport') { renderGymHistory(); renderRunTab(); renderMatchHistory(); renderGolfChart(); renderRacketChart(); renderExerciseProgress(); }
  if (view === 'mental') renderMentalTab();
}

/* ============================================================
   HOME — vision, calendar, consistency, notes
   ============================================================ */

function renderHome() {
  const label = document.getElementById('today-label');
  if (label) label.textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  renderVision();
  renderCalendar();
  renderConsistencyChart();
  renderHomeNotes();
}

let visionEditing = false;
function toggleVisionEdit() { visionEditing = true; renderVision(); }
function cancelVisionEdit() { visionEditing = false; renderVision(); }

function saveVision() {
  const text = document.getElementById('vision-input').value.trim();
  state.vision = { text, updatedAt: todayStr() };
  save();
  visionEditing = false;
  renderVision();
}

function renderVision() {
  const el = document.getElementById('vision-card');
  if (!el) return;
  const v = state.vision || { text: '', updatedAt: null };

  if (visionEditing) {
    el.innerHTML = `
      <h3>Manifestation</h3>
      <p class="plan-blurb" style="margin-top:0;">Describe the future you're working toward. This sits at the top of Home as a daily reminder of why everything else here matters.</p>
      <textarea id="vision-input" style="min-height:130px;" placeholder="A year from now, I am...">${escapeHtml(v.text || '')}</textarea>
      <div class="row" style="margin-top:10px;">
        <button class="btn" onclick="saveVision()">Save</button>
        <button class="btn secondary" onclick="cancelVisionEdit()">Cancel</button>
      </div>
    `;
    return;
  }

  if (v.text && v.text.trim()) {
    el.innerHTML = `
      <h3>Manifestation</h3>
      <div class="vision-text">${escapeHtml(v.text)}</div>
      <div class="vision-updated">Last updated ${v.updatedAt ? niceDate(v.updatedAt) : ''}</div>
      <button class="btn ghost small" style="margin-top:10px;" onclick="toggleVisionEdit()">Edit</button>
    `;
  } else {
    el.innerHTML = `
      <h3>Manifestation</h3>
      <div class="plan-blurb" style="margin-top:0;">Set the vision that ties everything in this app together.</div>
      <button class="btn" onclick="toggleVisionEdit()">Set your manifestation</button>
    `;
  }
}

function updateHomeNote(i, val) {
  state.homeNotes[i] = val;
  save();
}

function renderHomeNotes() {
  const el = document.getElementById('home-notes-list');
  if (!el) return;
  el.innerHTML = state.homeNotes.map((n, i) => `
    <div class="row" style="margin-bottom:8px;align-items:center;">
      <span style="color:var(--accent);font-weight:800;flex:0 0 auto;">•</span>
      <input type="text" value="${escapeAttr(n)}" placeholder="Note ${i + 1}" onchange="updateHomeNote(${i}, this.value)">
    </div>
  `).join('');
}

/* ---- Calendar: aggregates items from every tab onto the day they fall on ---- */

let calViewDate = new Date();
let calSelectedDate = todayStr();

function calShiftMonth(delta) {
  calViewDate = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + delta, 1);
  renderCalendar();
}

function getDayItems(ds) {
  const items = [];
  state.work.tasks.forEach(t => { if (t.date === ds) items.push({ tab: 'work', icon: '💼', label: (t.done ? '✓ ' : '') + t.title }); });
  state.sport.gymSessions.forEach(s => { if (s.date === ds) items.push({ tab: 'sport', icon: '🏋', label: 'Gym: ' + s.exercises.map(e => e.name).join(', ') }); });
  state.sport.runs.forEach(r => { if (r.date === ds) items.push({ tab: 'sport', icon: '🏃', label: `Run: ${r.distance}km` }); });
  state.sport.matches.forEach(m => { if (m.date === ds) items.push({ tab: 'sport', icon: '🎾', label: m.sport + (m.score ? ' — ' + m.score : (m.score === 0 ? '' : '')) }); });
  state.finance.spending.forEach(s => { if (s.date === ds) items.push({ tab: 'finance', icon: '💰', label: `${s.name}: £${s.amount}` }); });
  state.mental.memorySessions.forEach(m => { if (m.date === ds) items.push({ tab: 'mental', icon: '🧩', label: `Memory training (${m.durationMinutes}m)` }); });
  state.mental.funActivities.forEach(f => { if (f.date === ds) items.push({ tab: 'mental', icon: '🎯', label: f.name }); });
  state.mental.booksRead.forEach(b => { if (b.date === ds) items.push({ tab: 'mental', icon: '📚', label: 'Finished: ' + b.title }); });
  return items;
}

function calSelectDay(ds) {
  calSelectedDate = ds;
  renderCalendar();
}

function renderCalendar() {
  const dowRow = document.getElementById('cal-dow-row');
  if (!dowRow) return;
  dowRow.innerHTML = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<div class="cal-dow">${d}</div>`).join('');

  const label = document.getElementById('cal-month-label');
  label.textContent = calViewDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const year = calViewDate.getFullYear(), month = calViewDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    cells.push({ day, other: true, date: dateStr(new Date(year, month - 1, day)) });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, other: false, date: dateStr(new Date(year, month, d)) });
  }
  let trailDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ day: trailDay, other: true, date: dateStr(new Date(year, month + 1, trailDay)) });
    trailDay++;
  }

  const today = todayStr();
  const grid = document.getElementById('cal-grid');
  grid.innerHTML = cells.map(c => {
    const items = getDayItems(c.date);
    const dotTabs = [...new Set(items.map(i => i.tab))].slice(0, 4);
    const classes = ['cal-day'];
    if (c.other) classes.push('other-month');
    if (c.date === today) classes.push('today');
    if (c.date === calSelectedDate) classes.push('selected');
    return `<div class="${classes.join(' ')}" onclick="calSelectDay('${c.date}')">
      <div>${c.day}</div>
      ${dotTabs.length ? `<div class="cal-dots">${dotTabs.map(() => '<span></span>').join('')}</div>` : ''}
    </div>`;
  }).join('');

  renderCalDayDetail();
}

function renderCalDayDetail() {
  const el = document.getElementById('cal-day-detail');
  if (!el) return;
  const items = getDayItems(calSelectedDate);
  const heading = niceDateLong(calSelectedDate);
  if (!items.length) {
    el.innerHTML = `<div class="section-title" style="margin-left:0;">${heading}</div><div class="empty">Nothing logged this day.</div>`;
    return;
  }
  el.innerHTML = `<div class="section-title" style="margin-left:0;">${heading}</div>` + items.map(i => `
    <div class="list-item"><div>${i.icon} ${escapeHtml(i.label)}</div><span class="tag ${i.tab}">${i.tab}</span></div>
  `).join('');
}

function renderConsistencyChart() {
  const labels = [], data = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(now.getDate() - i);
    const ds = dateStr(d);
    labels.push(d.getDate() + '/' + (d.getMonth() + 1));
    let count = 0;
    count += state.work.tasks.filter(t => t.completedDate === ds).length;
    count += state.sport.gymSessions.filter(s => s.date === ds).length;
    count += state.sport.runs.filter(r => r.date === ds).length;
    count += state.sport.matches.filter(m => m.date === ds).length;
    count += state.mental.memorySessions.filter(m => m.date === ds).length;
    count += state.mental.funActivities.filter(f => f.date === ds).length;
    data.push(count);
  }
  upsertChart('chart-consistency', {
    type: 'line',
    data: { labels, datasets: [{ label: 'Activity', data, borderColor: '#e2222f', backgroundColor: 'rgba(226,34,47,.18)', tension: 0.3, fill: true, pointRadius: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 6 } }, y: { beginAtZero: true, ticks: { stepSize: 1 } } }
    }
  });
}

/* ============================================================
   WORK
   ============================================================ */

function taskBucket(ds) {
  const today = todayStr();
  const t = new Date(today + 'T00:00:00');
  const d = new Date(ds + 'T00:00:00');
  const diffDays = Math.round((d - t) / 86400000);
  if (diffDays < 0) return 'Overdue';
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays <= 7) return 'This Week';
  return 'Later';
}

function setQuickDate(category, which) {
  const d = new Date();
  if (which === 'tomorrow') d.setDate(d.getDate() + 1);
  if (which === 'week') d.setDate(d.getDate() + 7);
  document.getElementById(category + '-task-date').value = dateStr(d);
}

function addTask(category) {
  const title = document.getElementById(category + '-task-title').value.trim();
  if (!title) { toast('Add a task name'); return; }
  const date = document.getElementById(category + '-task-date').value || todayStr();
  const durationHours = parseFloat(document.getElementById(category + '-task-duration').value);

  state.work.tasks.push({
    id: uid(),
    title,
    date,
    durationHours: (!isNaN(durationHours) && durationHours > 0) ? durationHours : null,
    done: false,
    completedDate: null
  });
  save();

  document.getElementById(category + '-task-title').value = '';
  document.getElementById(category + '-task-duration').value = '';
  document.getElementById(category + '-task-date').value = todayStr();

  renderWorkTab();
  renderHome();
  toast('Task added');
}

function toggleTaskDone(id) {
  const t = state.work.tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  t.completedDate = t.done ? todayStr() : null;
  save();
  renderWorkTab();
  renderHome();
}

function deleteTask(id) {
  state.work.tasks = state.work.tasks.filter(t => t.id !== id);
  save();
  renderWorkTab();
  renderHome();
}

function saveWorkNotes() {
  state.work.notes = document.getElementById('work-notes').value;
  save();
  toast('Notes saved');
}

function taskRowHtml(t) {
  return `<div class="task-row">
    <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTaskDone('${t.id}')">
    <div class="task-body">
      <div class="task-title ${t.done ? 'done' : ''}">${escapeHtml(t.title)}</div>
      <div class="meta">${niceDate(t.date)}${t.durationHours ? ' · ' + t.durationHours + 'h' : ''}</div>
    </div>
    <div class="task-actions">
      <button class="icon-btn" onclick="deleteTask('${t.id}')">✕</button>
    </div>
  </div>`;
}

function renderWorkToday() {
  const el = document.getElementById('work-today-list');
  const today = todayStr();
  const items = state.work.tasks.filter(t => t.date === today);
  el.innerHTML = items.length ? items.map(taskRowHtml).join('') : '<div class="empty">Nothing scheduled today.</div>';
}

function renderWorkWeekStrip() {
  const el = document.getElementById('work-week-strip');
  const now = new Date();
  let html = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(now.getDate() + i);
    const ds = dateStr(d);
    const count = state.work.tasks.filter(t => t.date === ds).length;
    html += `<div class="wd"><div class="wd-day">${d.toLocaleDateString(undefined, { weekday: 'short' })}</div><div class="wd-count">${count}</div></div>`;
  }
  el.innerHTML = html;
}

function renderWorkTaskList() {
  const listEl = document.getElementById('work-task-list');
  const tasks = state.work.tasks;
  const incomplete = tasks.filter(t => !t.done);
  const complete = tasks.filter(t => t.done).sort((a, b) => (b.completedDate || '').localeCompare(a.completedDate || '')).slice(0, 20);

  const order = ['Overdue', 'Today', 'Tomorrow', 'This Week', 'Later'];
  const groups = {};
  order.forEach(o => groups[o] = []);
  incomplete.forEach(t => groups[taskBucket(t.date)].push(t));

  let html = '';
  order.forEach(bucket => {
    const items = groups[bucket];
    if (!items.length) return;
    items.sort((a, b) => a.date.localeCompare(b.date));
    html += `<div class="section-title" style="margin-top:${html ? '16px' : '2px'};margin-left:0;">${bucket}</div>`;
    html += items.map(taskRowHtml).join('');
  });
  if (!incomplete.length) html = '<div class="empty">Nothing scheduled. Add a task above.</div>';

  html += `<div class="section-title" style="margin-left:0;">Completed</div>`;
  html += complete.length ? complete.map(taskRowHtml).join('') : '<div class="empty">No completed tasks yet.</div>';

  listEl.innerHTML = html;
}

function renderWorkTab() {
  renderWorkToday();
  renderWorkWeekStrip();
  renderWorkTaskList();
  const notesEl = document.getElementById('work-notes');
  if (notesEl) notesEl.value = state.work.notes || '';
}

/* ============================================================
   FINANCE
   ============================================================ */

function addInvestment() {
  const name = document.getElementById('inv-name').value.trim();
  const invested = parseFloat(document.getElementById('inv-invested').value);
  const current = parseFloat(document.getElementById('inv-current').value);
  if (!name || isNaN(invested)) { toast('Add a name and invested amount'); return; }
  state.finance.investments.push({ id: uid(), name, invested, current: isNaN(current) ? invested : current });
  save();
  document.getElementById('inv-name').value = '';
  document.getElementById('inv-invested').value = '';
  document.getElementById('inv-current').value = '';
  renderInvestments();
}

function deleteInvestment(id) {
  state.finance.investments = state.finance.investments.filter(i => i.id !== id);
  save();
  renderInvestments();
}

function renderInvestments() {
  const el = document.getElementById('investment-list');
  const list = state.finance.investments;
  if (!list.length) { el.innerHTML = '<div class="empty">No investments tracked yet.</div>'; return; }
  el.innerHTML = list.map(i => {
    const gain = i.current - i.invested;
    const gainPct = i.invested ? (gain / i.invested) * 100 : 0;
    const color = gain >= 0 ? 'var(--good)' : 'var(--accent)';
    return `<div class="list-item">
      <div><div>${escapeHtml(i.name)}</div><div class="meta">Invested £${r0(i.invested)} → £${r0(i.current)}</div></div>
      <div class="right">
        <div style="color:${color};font-weight:700;">${gain >= 0 ? '+' : ''}${r1(gainPct)}%</div>
        <button class="icon-btn" onclick="deleteInvestment('${i.id}')">✕</button>
      </div>
    </div>`;
  }).join('');
}

function saveWeeklyBudget() {
  state.finance.weeklyBudget = parseFloat(document.getElementById('weekly-budget-input').value) || 0;
  save();
  renderWeeklySpend();
}

function addSpending() {
  const name = document.getElementById('spend-name').value.trim();
  const amount = parseFloat(document.getElementById('spend-amount').value);
  const date = document.getElementById('spend-date').value || todayStr();
  if (!name || isNaN(amount)) { toast('Add a name and amount'); return; }
  state.finance.spending.push({ id: uid(), name, amount, date });
  save();
  document.getElementById('spend-name').value = '';
  document.getElementById('spend-amount').value = '';
  document.getElementById('spend-date').value = todayStr();
  renderWeeklySpend();
  renderSpendingChart();
}

function deleteSpending(id) {
  state.finance.spending = state.finance.spending.filter(s => s.id !== id);
  save();
  renderWeeklySpend();
  renderSpendingChart();
}

function renderWeeklySpend() {
  const budget = state.finance.weeklyBudget || 0;
  const now = new Date();
  const weekAgo = new Date(); weekAgo.setDate(now.getDate() - 6);
  const weekAgoStr = dateStr(weekAgo);
  const spentThisWeek = state.finance.spending.filter(s => s.date >= weekAgoStr).reduce((a, s) => a + s.amount, 0);
  const pct = budget ? clamp((spentThisWeek / budget) * 100, 0, 100) : 0;

  const bar = document.querySelector('#weekly-spend-bar > div');
  if (bar) { bar.style.width = pct + '%'; bar.style.background = spentThisWeek > budget && budget ? 'var(--warn)' : 'var(--accent)'; }
  const label = document.getElementById('weekly-spend-label');
  if (label) label.textContent = budget ? `£${r0(spentThisWeek)} of £${r0(budget)} spent this week` : `£${r0(spentThisWeek)} spent this week (set a budget above)`;

  const list = document.getElementById('spend-list');
  const recent = state.finance.spending.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  list.innerHTML = recent.length ? recent.map(s => `
    <div class="list-item">
      <div><div>${escapeHtml(s.name)}</div><div class="meta">${niceDate(s.date)}</div></div>
      <div class="right"><div>£${r0(s.amount)}</div><button class="icon-btn" onclick="deleteSpending('${s.id}')">✕</button></div>
    </div>`).join('') : '<div class="empty">No spending logged yet.</div>';
}

function renderSpendingChart() {
  const labels = [], data = [];
  const now = new Date();
  for (let w = 7; w >= 0; w--) {
    const end = new Date(); end.setDate(now.getDate() - w * 7);
    const start = new Date(end); start.setDate(end.getDate() - 6);
    const startStr = dateStr(start), endStr = dateStr(end);
    const total = state.finance.spending.filter(s => s.date >= startStr && s.date <= endStr).reduce((a, s) => a + s.amount, 0);
    labels.push(niceDate(startStr));
    data.push(r0(total));
  }
  upsertChart('chart-spending', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Weekly spend', data, backgroundColor: '#e2222f' }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } }
  });
}

function addPurchase() {
  const name = document.getElementById('purchase-name').value.trim();
  const price = parseFloat(document.getElementById('purchase-price').value);
  const notes = document.getElementById('purchase-notes').value.trim();
  if (!name) { toast('Add an item name'); return; }
  state.finance.purchases.push({ id: uid(), name, price: isNaN(price) ? null : price, notes });
  save();
  document.getElementById('purchase-name').value = '';
  document.getElementById('purchase-price').value = '';
  document.getElementById('purchase-notes').value = '';
  renderPurchases();
}

function deletePurchase(id) {
  state.finance.purchases = state.finance.purchases.filter(p => p.id !== id);
  save();
  renderPurchases();
}

function renderPurchases() {
  const el = document.getElementById('purchase-list');
  const list = state.finance.purchases;
  el.innerHTML = list.length ? list.map(p => `
    <div class="list-item">
      <div><div>${escapeHtml(p.name)}</div><div class="meta">${p.notes ? escapeHtml(p.notes) : ''}</div></div>
      <div class="right">${p.price != null ? `<div>£${r0(p.price)}</div>` : ''}<button class="icon-btn" onclick="deletePurchase('${p.id}')">✕</button></div>
    </div>`).join('') : '<div class="empty">Nothing on the list yet.</div>';
}

function addSavingsGoal() {
  const name = document.getElementById('savings-name').value.trim();
  const target = parseFloat(document.getElementById('savings-target').value);
  if (!name || isNaN(target)) { toast('Add a name and target'); return; }
  state.finance.savingsGoals.push({ id: uid(), name, target, saved: 0 });
  save();
  document.getElementById('savings-name').value = '';
  document.getElementById('savings-target').value = '';
  renderSavings();
}

function addToSavings(id) {
  const goal = state.finance.savingsGoals.find(g => g.id === id);
  if (!goal) return;
  const input = prompt('Amount to add:', '50');
  if (input === null) return;
  const amt = parseFloat(input);
  if (isNaN(amt)) { toast('Enter a valid amount'); return; }
  goal.saved += amt;
  save();
  renderSavings();
}

function deleteSavingsGoal(id) {
  state.finance.savingsGoals = state.finance.savingsGoals.filter(g => g.id !== id);
  save();
  renderSavings();
}

function renderSavings() {
  const el = document.getElementById('savings-list');
  const list = state.finance.savingsGoals;
  el.innerHTML = list.length ? list.map(g => {
    const pct = g.target ? clamp((g.saved / g.target) * 100, 0, 100) : 0;
    return `<div style="margin-bottom:14px;">
      <div class="list-item" style="border-bottom:none;padding-bottom:2px;">
        <div>${escapeHtml(g.name)}</div>
        <div class="right">£${r0(g.saved)} / £${r0(g.target)}</div>
      </div>
      <div class="progress-bar"><div style="width:${pct}%"></div></div>
      <div class="row" style="margin-top:6px;">
        <button class="btn ghost small" style="width:100%" onclick="addToSavings('${g.id}')">+ Add</button>
        <button class="icon-btn" onclick="deleteSavingsGoal('${g.id}')">✕</button>
      </div>
    </div>`;
  }).join('') : '<div class="empty">No savings goals yet.</div>';
}

function renderFinanceTab() {
  renderInvestments();
  const budgetInput = document.getElementById('weekly-budget-input');
  if (budgetInput) budgetInput.value = state.finance.weeklyBudget || '';
  renderWeeklySpend();
  renderPurchases();
  renderSavings();
  renderSpendingChart();
}

/* ============================================================
   SPORT — subnav
   ============================================================ */

function selectSportSub(sub) {
  document.querySelectorAll('#sport-subnav .subnav-btn').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
  ['gym', 'run', 'match'].forEach(s => {
    document.getElementById('sport-sub-' + s).style.display = (s === sub) ? '' : 'none';
  });
  if (sub === 'gym') { renderGymHistory(); renderExerciseProgress(); populateSplitStartSelect(); renderSplitList(); }
  if (sub === 'run') renderRunTab();
  if (sub === 'match') { renderMatchHistory(); renderGolfChart(); renderRacketChart(); }
}

/* ---- Gym: split management ---- */

function addSplitDay() {
  const name = document.getElementById('split-day-name').value.trim();
  if (!name) { toast('Name the split day'); return; }
  state.sport.split.push({ id: uid(), name, exercises: [] });
  save();
  document.getElementById('split-day-name').value = '';
  renderSplitList();
  populateSplitStartSelect();
}

function deleteSplitDay(id) {
  state.sport.split = state.sport.split.filter(d => d.id !== id);
  save();
  renderSplitList();
  populateSplitStartSelect();
}

function addExerciseToSplitDay(dayId) {
  const day = state.sport.split.find(d => d.id === dayId);
  if (!day) return;
  const name = prompt('Exercise name:');
  if (!name || !name.trim()) return;
  day.exercises.push(name.trim());
  save();
  renderSplitList();
}

function removeExerciseFromSplitDay(dayId, idx) {
  const day = state.sport.split.find(d => d.id === dayId);
  if (!day) return;
  day.exercises.splice(idx, 1);
  save();
  renderSplitList();
}

function renderSplitList() {
  const el = document.getElementById('split-list');
  if (!el) return;
  const days = state.sport.split;
  if (!days.length) { el.innerHTML = '<div class="empty">No split days yet — add one below.</div>'; return; }
  el.innerHTML = days.map(d => `
    <div class="exercise-block">
      <div class="ex-head">
        <strong>${escapeHtml(d.name)}</strong>
        <button class="icon-btn" onclick="deleteSplitDay('${d.id}')">✕</button>
      </div>
      ${d.exercises.map((ex, i) => `
        <div class="list-item" style="padding:6px 0;">
          <div>${escapeHtml(ex)}</div>
          <button class="icon-btn" onclick="removeExerciseFromSplitDay('${d.id}',${i})">✕</button>
        </div>
      `).join('')}
      <button class="btn ghost small" style="margin-top:6px;" onclick="addExerciseToSplitDay('${d.id}')">+ Add exercise</button>
    </div>
  `).join('');
}

function populateSplitStartSelect() {
  const sel = document.getElementById('split-start-select');
  if (!sel) return;
  sel.innerHTML = '<option value="">— none —</option>' + state.sport.split.map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('');
}

function startFromSplit() {
  const id = document.getElementById('split-start-select').value;
  if (!id) return;
  const day = state.sport.split.find(d => d.id === id);
  if (!day) return;
  day.exercises.forEach(name => {
    gymBuilder.exercises.push({ name, sets: [{ weight: '', reps: '' }] });
  });
  renderGymBuilder();
  toast('Loaded ' + day.name);
}

/* ---- Gym: session builder (weights/reps) ---- */

let gymBuilder = { exercises: [] };

function populateGymExerciseSelect() {
  const sel = document.getElementById('gym-exercise-select');
  sel.innerHTML = EXERCISES.map(e => `<option value="${e}">${e}</option>`).join('') + `<option value="__custom__">+ Custom exercise…</option>`;
}

function addExerciseToSession() {
  const sel = document.getElementById('gym-exercise-select');
  let name = sel.value;
  if (name === '__custom__') {
    name = prompt('Exercise name:');
    if (!name) return;
    name = name.trim();
    if (!name) return;
  }
  gymBuilder.exercises.push({ name, sets: [{ weight: '', reps: '' }] });
  renderGymBuilder();
}

function updateSetValue(exIdx, setIdx, field, val) {
  gymBuilder.exercises[exIdx].sets[setIdx][field] = val;
}

function addSetRow(exIdx) {
  gymBuilder.exercises[exIdx].sets.push({ weight: '', reps: '' });
  renderGymBuilder();
}

function removeSetRow(exIdx, setIdx) {
  gymBuilder.exercises[exIdx].sets.splice(setIdx, 1);
  renderGymBuilder();
}

function removeExercise(exIdx) {
  gymBuilder.exercises.splice(exIdx, 1);
  renderGymBuilder();
}

function renderGymBuilder() {
  const el = document.getElementById('gym-exercise-list');
  if (!gymBuilder.exercises.length) {
    el.innerHTML = '<div class="empty">Add an exercise below to start logging sets.</div>';
    return;
  }
  el.innerHTML = gymBuilder.exercises.map((ex, exIdx) => `
    <div class="exercise-block">
      <div class="ex-head">
        <strong>${escapeHtml(ex.name)}</strong>
        <button class="icon-btn" onclick="removeExercise(${exIdx})">✕</button>
      </div>
      ${ex.sets.map((s, setIdx) => `
        <div class="set-row">
          <div class="idx">${setIdx + 1}</div>
          <input type="number" placeholder="Weight (kg)" value="${s.weight}" oninput="updateSetValue(${exIdx},${setIdx},'weight',this.value)">
          <input type="number" placeholder="Reps" value="${s.reps}" oninput="updateSetValue(${exIdx},${setIdx},'reps',this.value)">
          <button class="icon-btn" onclick="removeSetRow(${exIdx},${setIdx})">✕</button>
        </div>
      `).join('')}
      <button class="btn ghost small" onclick="addSetRow(${exIdx})">+ Add set</button>
    </div>
  `).join('');
}

function saveGymSession() {
  const cleanExercises = gymBuilder.exercises.map(ex => ({
    name: ex.name,
    sets: ex.sets
      .map(s => ({ weight: parseFloat(s.weight), reps: parseInt(s.reps, 10) }))
      .filter(s => !isNaN(s.weight) && !isNaN(s.reps) && s.reps > 0 && s.weight >= 0)
  })).filter(ex => ex.sets.length > 0);

  if (!cleanExercises.length) { toast('Add at least one valid set'); return; }

  const date = document.getElementById('gym-date').value || todayStr();
  const prior = state.sport.gymSessions;
  const prNames = [];

  cleanExercises.forEach(ex => {
    const priorMax = prior.reduce((max, s) => {
      const match = s.exercises.find(e => e.name.trim().toLowerCase() === ex.name.trim().toLowerCase());
      if (!match) return max;
      const m = Math.max(...match.sets.map(st => estimate1RM(st.weight, st.reps)));
      return Math.max(max, m);
    }, 0);
    const thisMax = Math.max(...ex.sets.map(st => estimate1RM(st.weight, st.reps)));
    ex.isPR = thisMax > priorMax && priorMax > 0;
    if (ex.isPR) prNames.push(ex.name);
  });

  state.sport.gymSessions.push({
    id: uid(),
    date,
    exercises: cleanExercises,
    notes: document.getElementById('gym-notes').value.trim()
  });
  save();

  gymBuilder = { exercises: [] };
  renderGymBuilder();
  document.getElementById('gym-notes').value = '';
  document.getElementById('gym-date').value = todayStr();

  renderGymHistory();
  populateProgressExerciseSelect();
  renderHome();
  toast(prNames.length ? `Session saved · New PR: ${prNames.join(', ')}` : 'Session saved');
}

function deleteGymSession(id) {
  state.sport.gymSessions = state.sport.gymSessions.filter(s => s.id !== id);
  save();
  renderGymHistory();
  populateProgressExerciseSelect();
  renderHome();
}

function renderGymHistory() {
  const el = document.getElementById('gym-history-list');
  if (!el) return;
  const sessions = state.sport.gymSessions.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (!sessions.length) { el.innerHTML = '<div class="empty">No gym sessions yet.</div>'; return; }
  el.innerHTML = sessions.slice(0, 20).map(s => {
    const volume = s.exercises.reduce((a, e) => a + e.sets.reduce((b, st) => b + st.weight * st.reps, 0), 0);
    const prTag = s.exercises.some(e => e.isPR) ? '<span class="tag pr">PR</span> ' : '';
    return `<div class="list-item">
      <div>
        <div>${prTag}<span class="tag sport">GYM</span> ${niceDate(s.date)}</div>
        <div class="meta">${s.exercises.map(e => escapeHtml(e.name)).join(', ')}</div>
      </div>
      <div class="right">
        <div>${r0(volume)}kg vol</div>
        <button class="icon-btn" onclick="deleteGymSession('${s.id}')">✕</button>
      </div>
    </div>`;
  }).join('');
}

function populateProgressExerciseSelect() {
  const names = new Set();
  state.sport.gymSessions.forEach(s => s.exercises.forEach(e => names.add(e.name)));
  const sel = document.getElementById('progress-exercise-select');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = [...names].sort().map(n => `<option value="${n}">${n}</option>`).join('');
  if (names.has(prev)) sel.value = prev;
}

function renderExerciseProgress() {
  const sel = document.getElementById('progress-exercise-select');
  if (!sel) return;
  const name = sel.value;
  if (!name) {
    emptyChart('chart-exercise-progress');
    document.getElementById('exercise-progress-stats').innerHTML = '<div class="empty">Log a gym session to see progress.</div>';
    return;
  }
  const sessions = state.sport.gymSessions
    .filter(s => s.exercises.some(e => e.name === name))
    .sort((a, b) => a.date.localeCompare(b.date));

  const labels = [], e1rmData = [];
  let allTimeMaxWeight = 0, allTimeMaxE1RM = 0;
  sessions.forEach(s => {
    const ex = s.exercises.find(e => e.name === name);
    const maxE1RM = Math.max(...ex.sets.map(st => estimate1RM(st.weight, st.reps)));
    const maxWeight = Math.max(...ex.sets.map(st => st.weight));
    labels.push(niceDate(s.date));
    e1rmData.push(r1(maxE1RM));
    allTimeMaxWeight = Math.max(allTimeMaxWeight, maxWeight);
    allTimeMaxE1RM = Math.max(allTimeMaxE1RM, maxE1RM);
  });

  upsertChart('chart-exercise-progress', {
    type: 'line',
    data: { labels, datasets: [{ label: 'Est. 1RM (kg)', data: e1rmData, borderColor: '#e2222f', backgroundColor: 'rgba(226,34,47,.15)', tension: 0.3, fill: true }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } } } }
  });

  document.getElementById('exercise-progress-stats').innerHTML = `
    <div class="stat"><div class="val">${r1(allTimeMaxWeight)}</div><div class="lbl">max weight (kg)</div></div>
    <div class="stat"><div class="val">${r1(allTimeMaxE1RM)}</div><div class="lbl">est. 1RM (kg)</div></div>
    <div class="stat"><div class="val">${sessions.length}</div><div class="lbl">sessions</div></div>
  `;
}

/* ---- Run ---- */

function saveRunGoal() {
  state.sport.runGoal = document.getElementById('run-goal-input').value.trim();
  save();
  toast('Goal saved');
}

function saveRun() {
  const distance = parseFloat(document.getElementById('run-distance').value);
  const min = parseFloat(document.getElementById('run-time-min').value) || 0;
  const sec = parseFloat(document.getElementById('run-time-sec').value) || 0;
  const totalMinutes = min + sec / 60;
  if (!distance || distance <= 0 || totalMinutes <= 0) { toast('Add distance and time'); return; }
  const date = document.getElementById('run-date').value || todayStr();
  state.sport.runs.push({
    id: uid(), date, distance, minutes: totalMinutes, pace: totalMinutes / distance,
    notes: document.getElementById('run-notes').value.trim()
  });
  save();
  document.getElementById('run-distance').value = '';
  document.getElementById('run-time-min').value = '';
  document.getElementById('run-time-sec').value = '';
  document.getElementById('run-notes').value = '';
  document.getElementById('run-date').value = todayStr();
  renderRunTab();
  renderHome();
  toast('Run saved');
}

function deleteRun(id) {
  state.sport.runs = state.sport.runs.filter(r => r.id !== id);
  save();
  renderRunTab();
  renderHome();
}

function renderRunHistory() {
  const el = document.getElementById('run-history-list');
  if (!el) return;
  const runs = state.sport.runs.slice().sort((a, b) => b.date.localeCompare(a.date));
  el.innerHTML = runs.length ? runs.slice(0, 20).map(r => `
    <div class="list-item">
      <div><div><span class="tag sport">RUN</span> ${niceDate(r.date)}</div><div class="meta">${r.distance}km · ${Math.floor(r.minutes)}:${pad(Math.round((r.minutes % 1) * 60))} · pace ${r1(r.pace)} min/km</div></div>
      <button class="icon-btn" onclick="deleteRun('${r.id}')">✕</button>
    </div>`).join('') : '<div class="empty">No runs logged yet.</div>';
}

function renderRunProgressChart() {
  const runs = state.sport.runs.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (!runs.length) { emptyChart('chart-run-progress'); return; }
  upsertChart('chart-run-progress', {
    type: 'line',
    data: { labels: runs.map(r => niceDate(r.date)), datasets: [{ label: 'Pace (min/km, lower = faster)', data: runs.map(r => r1(r.pace)), borderColor: '#e2222f', backgroundColor: 'rgba(226,34,47,.15)', tension: 0.3, fill: true }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } }, scales: { x: { grid: { display: false } } } }
  });
}

function renderRunTab() {
  const goalEl = document.getElementById('run-goal-input');
  if (goalEl) goalEl.value = state.sport.runGoal || '';
  renderRunProgressChart();
  renderRunHistory();
}

/* ---- Match: golf / tennis / padel ---- */

function renderMatchFields() {
  const sport = document.getElementById('match-select').value;
  const el = document.getElementById('match-fields');
  if (sport === 'Golf') {
    el.innerHTML = `
      <label>Course (optional)</label>
      <input type="text" id="sf-course">
      <div class="row">
        <div><label>Holes</label><select id="sf-holes" onchange="onGolfHolesChange()"><option value="18">18</option><option value="9">9</option></select></div>
        <div><label>Par</label><input type="number" id="sf-par" value="72"></div>
      </div>
      <label style="display:flex;align-items:center;gap:6px;margin-top:10px;">
        <input type="checkbox" id="sf-perhole" style="width:auto;" onchange="togglePerHole()"> Track score per hole
      </label>
      <div id="sf-hole-grid" class="hole-grid" style="display:none;"></div>
      <label>Total score</label>
      <input type="number" id="sf-score-total">
      <label>Notes (optional)</label>
      <textarea id="sf-notes"></textarea>
    `;
  } else {
    el.innerHTML = `
      <label>Duration (minutes)</label>
      <input type="number" id="sf-duration" min="0">
      <label>Score (e.g. 6-4, 3-6, 6-2)</label>
      <input type="text" id="sf-score" placeholder="6-4, 3-6, 6-2">
      <label>Result</label>
      <select id="sf-result"><option>Win</option><option>Loss</option><option>Draw</option></select>
      <label>Opponent (optional)</label>
      <input type="text" id="sf-opponent">
      <label>Notes (optional)</label>
      <textarea id="sf-notes"></textarea>
    `;
  }
}

function onGolfHolesChange() {
  const holes = parseInt(document.getElementById('sf-holes').value, 10);
  document.getElementById('sf-par').value = holes === 9 ? 36 : 72;
  if (document.getElementById('sf-perhole').checked) buildHoleGrid(holes);
}

function togglePerHole() {
  const checked = document.getElementById('sf-perhole').checked;
  const holes = parseInt(document.getElementById('sf-holes').value, 10);
  document.getElementById('sf-hole-grid').style.display = checked ? '' : 'none';
  document.getElementById('sf-score-total').readOnly = checked;
  if (checked) buildHoleGrid(holes);
}

function buildHoleGrid(holes) {
  const grid = document.getElementById('sf-hole-grid');
  let html = '';
  for (let i = 1; i <= holes; i++) {
    html += `<div class="hole-cell"><label>H${i}</label><input type="number" min="1" id="sf-hole-${i}" oninput="recalcHoleTotal()"></div>`;
  }
  grid.innerHTML = html;
  recalcHoleTotal();
}

function recalcHoleTotal() {
  const holes = parseInt(document.getElementById('sf-holes').value, 10);
  let total = 0;
  for (let i = 1; i <= holes; i++) {
    const v = parseInt(document.getElementById('sf-hole-' + i).value, 10);
    if (!isNaN(v)) total += v;
  }
  document.getElementById('sf-score-total').value = total;
}

function saveMatch() {
  const sport = document.getElementById('match-select').value;
  const date = document.getElementById('match-date').value || todayStr();
  let entry = { id: uid(), date, sport };

  if (sport === 'Golf') {
    const score = parseInt(document.getElementById('sf-score-total').value, 10);
    if (isNaN(score)) { toast('Add a total score'); return; }
    entry.course = document.getElementById('sf-course').value.trim();
    entry.holes = parseInt(document.getElementById('sf-holes').value, 10);
    entry.par = parseInt(document.getElementById('sf-par').value, 10) || (entry.holes === 9 ? 36 : 72);
    entry.score = score;
    entry.notes = document.getElementById('sf-notes').value.trim();
  } else {
    const duration = parseFloat(document.getElementById('sf-duration').value);
    entry.duration = duration || 0;
    entry.score = document.getElementById('sf-score').value.trim();
    entry.result = document.getElementById('sf-result').value;
    entry.opponent = document.getElementById('sf-opponent').value.trim();
    entry.notes = document.getElementById('sf-notes').value.trim();
    if (!entry.duration) { toast('Add a duration'); return; }
  }

  state.sport.matches.push(entry);
  save();
  renderMatchFields();
  document.getElementById('match-date').value = todayStr();
  renderMatchHistory();
  renderGolfChart();
  renderRacketChart();
  renderHome();
  toast('Session saved');
}

function deleteMatch(id) {
  state.sport.matches = state.sport.matches.filter(m => m.id !== id);
  save();
  renderMatchHistory();
  renderGolfChart();
  renderRacketChart();
  renderHome();
}

function renderMatchHistory() {
  const el = document.getElementById('match-history-list');
  if (!el) return;
  const sessions = state.sport.matches.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (!sessions.length) { el.innerHTML = '<div class="empty">No sessions logged yet.</div>'; return; }
  const icon = { Golf: '⛳', Tennis: '🎾', Padel: '🏓' };
  el.innerHTML = sessions.slice(0, 20).map(s => {
    let meta = '';
    if (s.sport === 'Golf') meta = `${s.holes} holes · score ${s.score} (par ${s.par}, ${s.score - s.par >= 0 ? '+' : ''}${s.score - s.par})${s.course ? ' · ' + escapeHtml(s.course) : ''}`;
    else meta = `${s.duration}min · ${s.result}${s.score ? ' · ' + escapeHtml(s.score) : ''}${s.opponent ? ' vs ' + escapeHtml(s.opponent) : ''}`;
    return `<div class="list-item">
      <div><div><span class="tag sport">${icon[s.sport] || ''} ${s.sport}</span> ${niceDate(s.date)}</div><div class="meta">${meta}</div></div>
      <button class="icon-btn" onclick="deleteMatch('${s.id}')">✕</button>
    </div>`;
  }).join('');
}

function renderGolfChart() {
  const rounds = state.sport.matches.filter(s => s.sport === 'Golf').sort((a, b) => a.date.localeCompare(b.date));
  if (!rounds.length) { emptyChart('chart-golf'); return; }
  upsertChart('chart-golf', {
    type: 'line',
    data: { labels: rounds.map(r => niceDate(r.date)), datasets: [{ label: '+/- to par', data: rounds.map(r => r.score - r.par), borderColor: '#e2222f', backgroundColor: 'rgba(226,34,47,.15)', tension: 0.3, fill: true }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } }, scales: { x: { grid: { display: false } } } }
  });
}

function renderRacketChart() {
  const matches = state.sport.matches.filter(s => s.sport === 'Tennis' || s.sport === 'Padel');
  if (!matches.length) { emptyChart('chart-racket'); return; }
  const win = matches.filter(m => m.result === 'Win').length;
  const loss = matches.filter(m => m.result === 'Loss').length;
  const draw = matches.filter(m => m.result === 'Draw').length;
  upsertChart('chart-racket', {
    type: 'doughnut',
    data: { labels: [`Win (${win})`, `Loss (${loss})`, `Draw (${draw})`], datasets: [{ data: [win, loss, draw], backgroundColor: ['#2fbf6e', '#e2222f', '#8b8b91'], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } }
  });
}

/* ============================================================
   MENTAL
   ============================================================ */

function selectMentalSub(sub) {
  document.querySelectorAll('#mental-subnav .subnav-btn').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
  ['books', 'memory', 'fun'].forEach(s => {
    document.getElementById('mental-sub-' + s).style.display = (s === sub) ? '' : 'none';
  });
}

function saveMentalGoal() {
  state.mental.goal = document.getElementById('mental-goal-input').value.trim();
  save();
  toast('Goal saved');
}

function addBook() {
  const title = document.getElementById('book-title').value.trim();
  if (!title) { toast('Add a title'); return; }
  state.mental.booksRead.push({
    id: uid(),
    title,
    author: document.getElementById('book-author').value.trim(),
    date: document.getElementById('book-date').value || todayStr(),
    notes: document.getElementById('book-notes').value.trim()
  });
  save();
  document.getElementById('book-title').value = '';
  document.getElementById('book-author').value = '';
  document.getElementById('book-notes').value = '';
  document.getElementById('book-date').value = todayStr();
  renderBooksRead();
  renderHome();
}

function deleteBook(id) {
  state.mental.booksRead = state.mental.booksRead.filter(b => b.id !== id);
  save();
  renderBooksRead();
  renderHome();
}

function renderBooksRead() {
  const el = document.getElementById('book-read-list');
  if (!el) return;
  const books = state.mental.booksRead.slice().sort((a, b) => b.date.localeCompare(a.date));
  el.innerHTML = books.length ? books.map(b => `
    <div class="list-item" style="align-items:flex-start;">
      <div>
        <div>${escapeHtml(b.title)}${b.author ? ' — ' + escapeHtml(b.author) : ''}</div>
        <div class="meta">Finished ${niceDate(b.date)}</div>
        ${b.notes ? `<div class="meta" style="margin-top:4px;color:var(--text);">${escapeHtml(b.notes)}</div>` : ''}
      </div>
      <button class="icon-btn" onclick="deleteBook('${b.id}')">✕</button>
    </div>`).join('') : '<div class="empty">No books logged yet.</div>';
}

function addToRead() {
  const title = document.getElementById('toread-title').value.trim();
  if (!title) { toast('Add a title'); return; }
  state.mental.toRead.push({ id: uid(), title, notes: document.getElementById('toread-notes').value.trim() });
  save();
  document.getElementById('toread-title').value = '';
  document.getElementById('toread-notes').value = '';
  renderToRead();
}

function markAsRead(id) {
  const book = state.mental.toRead.find(b => b.id === id);
  if (!book) return;
  state.mental.booksRead.push({ id: uid(), title: book.title, author: '', date: todayStr(), notes: book.notes || '' });
  state.mental.toRead = state.mental.toRead.filter(b => b.id !== id);
  save();
  renderToRead();
  renderBooksRead();
  renderHome();
}

function removeToRead(id) {
  state.mental.toRead = state.mental.toRead.filter(b => b.id !== id);
  save();
  renderToRead();
}

function renderToRead() {
  const el = document.getElementById('book-toread-list');
  if (!el) return;
  const list = state.mental.toRead;
  el.innerHTML = list.length ? list.map(b => `
    <div class="list-item">
      <div><div>${escapeHtml(b.title)}</div>${b.notes ? `<div class="meta">${escapeHtml(b.notes)}</div>` : ''}</div>
      <div class="right" style="display:flex;gap:6px;">
        <button class="btn ghost small" onclick="markAsRead('${b.id}')">Read</button>
        <button class="icon-btn" onclick="removeToRead('${b.id}')">✕</button>
      </div>
    </div>`).join('') : '<div class="empty">Nothing on your list yet.</div>';
}

function addMemorySession() {
  const duration = parseFloat(document.getElementById('memory-duration').value);
  if (isNaN(duration) || duration <= 0) { toast('Add a duration'); return; }
  state.mental.memorySessions.push({
    id: uid(),
    date: document.getElementById('memory-date').value || todayStr(),
    durationMinutes: duration,
    notes: document.getElementById('memory-notes').value.trim()
  });
  save();
  document.getElementById('memory-duration').value = '';
  document.getElementById('memory-notes').value = '';
  document.getElementById('memory-date').value = todayStr();
  renderMemoryList();
  renderHome();
}

function deleteMemorySession(id) {
  state.mental.memorySessions = state.mental.memorySessions.filter(m => m.id !== id);
  save();
  renderMemoryList();
  renderHome();
}

function renderMemoryList() {
  const el = document.getElementById('memory-list');
  if (!el) return;
  const list = state.mental.memorySessions.slice().sort((a, b) => b.date.localeCompare(a.date));
  el.innerHTML = list.length ? list.map(m => `
    <div class="list-item" style="align-items:flex-start;">
      <div><div>${niceDate(m.date)} · ${m.durationMinutes}min</div>${m.notes ? `<div class="meta">${escapeHtml(m.notes)}</div>` : ''}</div>
      <button class="icon-btn" onclick="deleteMemorySession('${m.id}')">✕</button>
    </div>`).join('') : '<div class="empty">No sessions logged yet.</div>';
}

function addFunActivity() {
  const name = document.getElementById('fun-name').value.trim();
  if (!name) { toast('Add an activity name'); return; }
  state.mental.funActivities.push({
    id: uid(),
    name,
    date: document.getElementById('fun-date').value || todayStr(),
    notes: document.getElementById('fun-notes').value.trim()
  });
  save();
  document.getElementById('fun-name').value = '';
  document.getElementById('fun-notes').value = '';
  document.getElementById('fun-date').value = todayStr();
  renderFunList();
  renderHome();
}

function deleteFunActivity(id) {
  state.mental.funActivities = state.mental.funActivities.filter(f => f.id !== id);
  save();
  renderFunList();
  renderHome();
}

function renderFunList() {
  const el = document.getElementById('fun-list');
  if (!el) return;
  const list = state.mental.funActivities.slice().sort((a, b) => b.date.localeCompare(a.date));
  el.innerHTML = list.length ? list.map(f => `
    <div class="list-item" style="align-items:flex-start;">
      <div><div>${escapeHtml(f.name)}</div><div class="meta">${niceDate(f.date)}</div>${f.notes ? `<div class="meta" style="color:var(--text);margin-top:4px;">${escapeHtml(f.notes)}</div>` : ''}</div>
      <button class="icon-btn" onclick="deleteFunActivity('${f.id}')">✕</button>
    </div>`).join('') : '<div class="empty">No activities logged yet.</div>';
}

function renderMentalTab() {
  const goalEl = document.getElementById('mental-goal-input');
  if (goalEl) goalEl.value = state.mental.goal || '';
  renderBooksRead();
  renderToRead();
  renderMemoryList();
  renderFunList();
}

/* ============================================================
   SETTINGS
   ============================================================ */

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `focus-backup-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Backup downloaded');
}

function importData() {
  const file = document.getElementById('import-file').files[0];
  if (!file) { toast('Choose a backup file first'); return; }
  if (!confirm('This will replace all current data with the backup. Continue?')) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      state = Object.assign(defaultState(), parsed);
      save();
      location.reload();
    } catch (e) {
      toast('Could not read that file');
    }
  };
  reader.readAsText(file);
}

function resetAllData() {
  if (!confirm('This will permanently erase all data on this device. Continue?')) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

/* ============================================================
   INIT
   ============================================================ */

function initApp() {
  if (window.__focusAppInitialized) return;
  window.__focusAppInitialized = true;

  populateGymExerciseSelect();
  renderGymBuilder();
  populateSplitStartSelect();
  renderSplitList();
  renderMatchFields();

  ['gym-date', 'work-task-date', 'run-date', 'spend-date', 'match-date', 'book-date', 'memory-date', 'fun-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = todayStr();
  });

  renderHome();
  renderWorkTab();
  renderFinanceTab();
  renderGymHistory();
  populateProgressExerciseSelect();
  renderExerciseProgress();
  renderRunTab();
  renderMatchHistory();
  renderGolfChart();
  renderRacketChart();
  renderMentalTab();

  document.getElementById('view-home').classList.add('active');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Chart.js loads from a CDN with `async`; poll briefly and re-render every chart
  // once it's ready so nothing stays blank on a slow connection.
  let chartWaitTries = 0;
  const chartWaitTimer = setInterval(() => {
    chartWaitTries++;
    if (typeof Chart !== 'undefined') {
      clearInterval(chartWaitTimer);
      renderHome();
      renderFinanceTab();
      populateProgressExerciseSelect();
      renderExerciseProgress();
      renderRunTab();
      renderGolfChart();
      renderRacketChart();
    } else if (chartWaitTries > 20) {
      clearInterval(chartWaitTimer);
    }
  }, 250);
}

document.addEventListener('DOMContentLoaded', () => {
  renderLockDots();
  if (sessionStorage.getItem('focus_unlocked') === '1') {
    document.getElementById('lock-screen').style.display = 'none';
    document.getElementById('app').style.display = '';
    initApp();
  }
});
