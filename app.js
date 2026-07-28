/* ============================================================
   FitTrack — local-only food / gym / sport tracker
   All data lives in localStorage on this device only.
   ============================================================ */

const STORAGE_KEY = 'fitTrackData_v1';

/* ---------------- Reference data ---------------- */

const EXERCISES = [
  'Bench Press','Squat','Deadlift','Overhead Press','Barbell Row','Pull Up','Chin Up',
  'Lat Pulldown','Leg Press','Leg Curl','Leg Extension','Bicep Curl','Tricep Pushdown',
  'Dumbbell Shoulder Press','Incline Bench Press','Hip Thrust','Walking Lunge',
  'Dumbbell Row','Cable Fly','Face Pull'
];

const FOOD_PRESETS = [
  { name:'Chicken Breast (100g, cooked)', cal:165, protein:31,  carbs:0,  fat:3.6 },
  { name:'White Rice (100g, cooked)',     cal:130, protein:2.7, carbs:28, fat:0.3 },
  { name:'Egg (1 large)',                 cal:78,  protein:6.3, carbs:0.6,fat:5.3 },
  { name:'Oats (40g dry)',                cal:150, protein:5.3, carbs:27, fat:2.7 },
  { name:'Banana (medium)',               cal:105, protein:1.3, carbs:27, fat:0.4 },
  { name:'Greek Yogurt (170g, plain)',    cal:100, protein:17,  carbs:6,  fat:0.7 },
  { name:'Salmon (100g, cooked)',         cal:208, protein:20,  carbs:0,  fat:13  },
  { name:'Avocado (half)',                cal:120, protein:1.5, carbs:6,  fat:11  },
  { name:'Almonds (28g)',                 cal:164, protein:6,   carbs:6,  fat:14  },
  { name:'Sweet Potato (150g, baked)',    cal:129, protein:2.3, carbs:30, fat:0.2 },
  { name:'Broccoli (100g)',               cal:35,  protein:2.4, carbs:7,  fat:0.4 },
  { name:'Olive Oil (1 tbsp)',            cal:119, protein:0,   carbs:0,  fat:13.5},
  { name:'Peanut Butter (2 tbsp)',        cal:190, protein:8,   carbs:6,  fat:16  },
  { name:'Whey Protein (1 scoop)',        cal:120, protein:24,  carbs:3,  fat:1.5 },
  { name:'White Bread (1 slice)',         cal:80,  protein:2.7, carbs:15, fat:1   },
  { name:'Milk (250ml, semi-skimmed)',    cal:120, protein:8.5, carbs:12, fat:4.5 },
  { name:'Cheddar Cheese (30g)',          cal:120, protein:7.5, carbs:0.3,fat:10  },
  { name:'Tofu (100g, firm)',             cal:144, protein:15.5,carbs:3,  fat:8.7 },
  { name:'Lentils (100g, cooked)',        cal:116, protein:9,   carbs:20, fat:0.4 },
  { name:'Apple (medium)',                cal:95,  protein:0.5, carbs:25, fat:0.3 }
];

// proteinPerKg / fatPct sourced from ISSN + common evidence-based ranges
// (protein 1.4-2.4 g/kg depending on goal; ~30% protein / 30% fat for
// cutting & bulking; keto ~70/25/5 split).
const DIET_PLANS = {
  balanced: {
    label: 'Balanced / Maintenance',
    proteinPerKg: 1.8, fatPct: 0.30, calorieAdjust: 0,
    blurb: 'A steady, sustainable split for maintaining weight while supporting training — roughly 30% protein, 40% carbs, 30% fat, at maintenance calories.',
    meals: {
      Breakfast: ['Porridge oats with banana and a spoon of peanut butter','Greek yogurt with berries and a handful of granola','Scrambled eggs on wholegrain toast with avocado'],
      Lunch: ['Grilled chicken with rice and mixed vegetables','Tuna and bean salad with olive oil dressing','Turkey and salad wrap with a side of fruit'],
      Dinner: ['Salmon, sweet potato and broccoli','Lean beef stir-fry with noodles and vegetables','Tofu and vegetable curry with brown rice'],
      Snacks: ['Handful of almonds','Cottage cheese with fruit','Rice cakes with peanut butter']
    }
  },
  fatloss: {
    label: 'Fat Loss / Cutting',
    proteinPerKg: 2.2, fatPct: 0.30, calorieAdjust: -0.20,
    blurb: 'Higher protein (to protect muscle) with a moderate ~20% calorie deficit below maintenance — the combination most consistently linked to fat loss without muscle loss.',
    meals: {
      Breakfast: ['Egg white omelette with spinach and one whole egg','Greek yogurt with berries, no granola','Protein shake with a small banana'],
      Lunch: ['Grilled chicken breast with a large salad, light dressing','Cottage cheese, tomato and cucumber salad','Turkey slices with mixed greens and balsamic'],
      Dinner: ['White fish with roasted vegetables','Lean turkey mince with courgette noodles','Tofu stir-fry with plenty of low-calorie vegetables'],
      Snacks: ['Cucumber and a small amount of hummus','A boiled egg','Handful of berries']
    }
  },
  musclegain: {
    label: 'Muscle Gain / Bulking',
    proteinPerKg: 2.0, fatPct: 0.30, calorieAdjust: 0.10,
    blurb: 'A modest ~10% calorie surplus above maintenance with enough protein and carbs to fuel training and recovery.',
    meals: {
      Breakfast: ['Oats with whey protein, peanut butter and banana','3-4 whole eggs with toast and avocado','Greek yogurt, granola, honey and mixed nuts'],
      Lunch: ['Chicken and rice bowl with extra rice','Beef and bean burrito with cheese','Salmon, quinoa and roasted vegetables'],
      Dinner: ['Steak with baked potato and vegetables','Pasta with turkey mince ragu','Tofu and chickpea curry with rice and naan'],
      Snacks: ['Protein shake with milk and oats','Trail mix','Peanut butter sandwich']
    }
  },
  highprotein: {
    label: 'High Protein',
    proteinPerKg: 2.4, fatPct: 0.25, calorieAdjust: 0,
    blurb: 'Protein-forward eating (aiming for 30g+ per meal) at maintenance calories — useful for body recomposition or general health, independent of a bulk or cut.',
    meals: {
      Breakfast: ['Protein pancakes with Greek yogurt','Egg and cottage cheese scramble','Whey protein oats with mixed berries'],
      Lunch: ['Grilled chicken, quinoa and greens','Tuna salad with extra chickpeas','Turkey chilli with beans'],
      Dinner: ['Salmon with a large portion of vegetables','Lean beef mince with lentils','Prawn stir-fry with edamame'],
      Snacks: ['Cottage cheese','Protein shake','Boiled eggs']
    }
  },
  keto: {
    label: 'Low Carb / Keto',
    proteinPerKg: 1.6, fatPct: 0.70, calorieAdjust: 0, carbCapG: 25,
    blurb: 'Very low carb (kept under ~25g/day), high fat, moderate protein — roughly a 70% fat / 25% protein / 5% carb split.',
    meals: {
      Breakfast: ['Scrambled eggs cooked in butter with cheese','Avocado with bacon and eggs','Full-fat Greek yogurt with a few nuts'],
      Lunch: ['Chicken Caesar salad, no croutons, extra dressing','Tuna salad with olive oil and avocado','Cheese and cold-cut lettuce wraps'],
      Dinner: ['Steak with buttered green vegetables','Salmon with creamy spinach','Pork chops with cauliflower mash'],
      Snacks: ['Cheese cubes','Handful of macadamia nuts','Celery with cream cheese']
    }
  }
};

/* ---------------- State ---------------- */

function defaultState() {
  return {
    profile: { weight: 75, height: 175, age: 30, sex: 'male', activity: 1.55 },
    food: { logs: [], currentPlan: 'balanced' },
    gym: { sessions: [] },
    sport: { sessions: [] },
    bodyweight: [],
    vision: { text: '', updatedAt: null },
    work: { tasks: [] },
    academics: { tasks: [] }
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return Object.assign(defaultState(), parsed);
  } catch (e) {
    return defaultState();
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

/* ---------------- Chart helpers ---------------- */

const charts = {};
let chartDefaultsApplied = false;
function applyChartDefaultsOnce() {
  if (chartDefaultsApplied || typeof Chart === 'undefined') return;
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.borderColor = '#243044';
  Chart.defaults.font.family = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  chartDefaultsApplied = true;
}
function upsertChart(canvasId, config) {
  // Chart.js loads from a CDN with `async`, independently of app.js, so it may
  // not be ready yet on a slow connection — skip silently rather than block anything.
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
function emptyChart(canvasId, message) {
  const el = document.getElementById(canvasId);
  if (!el) return;
  if (charts[canvasId]) { charts[canvasId].destroy(); delete charts[canvasId]; }
  if (typeof Chart === 'undefined') return;
  const ctx = el.getContext('2d');
  ctx.clearRect(0, 0, el.width, el.height);
}

/* ============================================================
   NAVIGATION
   ============================================================ */

function go(view, subtab) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));

  if (view === 'home') renderHome();
  if (view === 'food') { renderFoodLog(); renderPlans(); renderFoodHistory(); }
  if (view === 'train') { renderGymHistory(); renderSportHistory(); renderProgressAll(); }
  if (view === 'work') renderTaskTab('work');
  if (view === 'academics') renderTaskTab('academics');
  if (view === 'settings') renderBodyweightChart();

  if (subtab) {
    if (view === 'food') selectFoodTab(subtab);
    if (view === 'train') selectTrainTab(subtab);
  }
}

function selectFoodTab(tab) {
  document.querySelectorAll('#food-tabs .pill').forEach(p => p.classList.toggle('active', p.dataset.tab === tab));
  ['log', 'plans', 'history'].forEach(t => {
    document.getElementById('food-' + t).style.display = (t === tab) ? '' : 'none';
  });
  if (tab === 'plans') renderPlans();
  if (tab === 'history') renderFoodHistory();
  if (tab === 'log') renderFoodLog();
}

function selectTrainTab(tab) {
  document.querySelectorAll('#train-tabs .pill').forEach(p => p.classList.toggle('active', p.dataset.tab === tab));
  ['gym', 'sport', 'progress'].forEach(t => {
    document.getElementById('train-' + t).style.display = (t === tab) ? '' : 'none';
  });
  if (tab === 'progress') renderProgressAll();
  if (tab === 'sport') { renderSportFields(); renderSportHistory(); }
  if (tab === 'gym') renderGymHistory();
}

/* ============================================================
   HOME
   ============================================================ */

function allActivityDates() {
  const s = new Set();
  state.gym.sessions.forEach(x => s.add(x.date));
  state.sport.sessions.forEach(x => s.add(x.date));
  return s;
}

function computeStreak() {
  const dates = allActivityDates();
  let d = new Date();
  if (!dates.has(dateStr(d))) d.setDate(d.getDate() - 1); // grace for "today not logged yet"
  let streak = 0;
  while (dates.has(dateStr(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function renderHome() {
  document.getElementById('today-label').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  renderVision();
  renderTodayTasksWidget();

  const streak = computeStreak();
  const now = new Date();
  const weekAgo = new Date(); weekAgo.setDate(now.getDate() - 6);
  const weekAgoStr = dateStr(weekAgo);

  const sessionsThisWeek = state.gym.sessions.filter(s => s.date >= weekAgoStr).length +
                            state.sport.sessions.filter(s => s.date >= weekAgoStr).length;

  const calsByDay = {};
  state.food.logs.forEach(l => { calsByDay[l.date] = (calsByDay[l.date] || 0) + l.cal; });
  let daysWithFood = 0, calSum = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(now.getDate() - i);
    const ds = dateStr(d);
    if (calsByDay[ds]) { daysWithFood++; calSum += calsByDay[ds]; }
  }
  const avgCal = daysWithFood ? r0(calSum / daysWithFood) : null;

  document.getElementById('home-stats').innerHTML = `
    <div class="stat"><div class="val">${streak}🔥</div><div class="lbl">day streak</div></div>
    <div class="stat"><div class="val">${sessionsThisWeek}</div><div class="lbl">sessions / 7d</div></div>
    <div class="stat"><div class="val">${avgCal === null ? '–' : avgCal}</div><div class="lbl">avg kcal/d</div></div>
  `;

  const streakCard = document.getElementById('home-streak-card');
  if (streak === 0) {
    streakCard.innerHTML = `<h3>Get moving</h3><div class="empty">Log a gym or sport session today to start your streak.</div>`;
  } else {
    streakCard.innerHTML = `<h3>🔥 ${streak}-day streak</h3><div class="plan-blurb" style="margin:0;">Keep logging a session every day to keep it alive.</div>`;
  }

  // Week bar chart (gym vs sport count per day, last 7 days)
  const labels = [], gymData = [], sportData = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(now.getDate() - i);
    const ds = dateStr(d);
    labels.push(d.toLocaleDateString(undefined, { weekday: 'short' }));
    gymData.push(state.gym.sessions.filter(s => s.date === ds).length);
    sportData.push(state.sport.sessions.filter(s => s.date === ds).length);
  }
  upsertChart('chart-home-week', {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Gym', data: gymData, backgroundColor: '#22d3ee', stack: 's' },
        { label: 'Sport', data: sportData, backgroundColor: '#a78bfa', stack: 's' }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } } },
      plugins: { legend: { labels: { boxWidth: 10, font: { size: 11 } } } }
    }
  });

  renderBadges();
}

function renderBadges() {
  const totalSets = state.gym.sessions.reduce((a, s) => a + s.exercises.reduce((b, e) => b + e.sets.length, 0), 0);
  const totalPRs = state.gym.sessions.reduce((a, s) => a + s.exercises.filter(e => e.isPR).length, 0);
  const running = state.sport.sessions.filter(s => s.sport === 'Running');
  const golf = state.sport.sessions.filter(s => s.sport === 'Golf');
  const racket = state.sport.sessions.filter(s => s.sport === 'Tennis' || s.sport === 'Padel');
  const streak = computeStreak();
  const tasksDone = state.work.tasks.filter(t => t.done).length + state.academics.tasks.filter(t => t.done).length;

  const badges = [
    { icon: '🥇', label: 'First Workout', earned: state.gym.sessions.length >= 1 },
    { icon: '🔥', label: '7-Day Streak', earned: streak >= 7 },
    { icon: '💯', label: '100 Sets', earned: totalSets >= 100 },
    { icon: '🏆', label: '5 PRs', earned: totalPRs >= 5 },
    { icon: '🏃', label: '5K Run', earned: running.some(r => r.distance >= 5) },
    { icon: '🚀', label: '10K Run', earned: running.some(r => r.distance >= 10) },
    { icon: '⛳', label: 'Broke 100', earned: golf.some(g => g.score < 100) },
    { icon: '🎾', label: 'First Match', earned: racket.length >= 1 },
    { icon: '✅', label: '10 Tasks Done', earned: tasksDone >= 10 },
    { icon: '📜', label: 'Vision Set', earned: !!(state.vision && state.vision.text && state.vision.text.trim()) }
  ];

  document.getElementById('badge-grid').innerHTML = badges.map(b => `
    <div class="badge ${b.earned ? 'earned' : ''}">
      <span class="bi">${b.icon}</span>${b.label}
    </div>`).join('');
}

/* ============================================================
   VISION — the "manifestation" goal pinned to Home
   ============================================================ */

let visionEditing = false;

function toggleVisionEdit() { visionEditing = true; renderVision(); }
function cancelVisionEdit() { visionEditing = false; renderVision(); }

function saveVision() {
  const text = document.getElementById('vision-input').value.trim();
  state.vision = { text, updatedAt: todayStr() };
  save();
  visionEditing = false;
  renderVision();
  renderBadges();
}

function renderVision() {
  const el = document.getElementById('vision-card');
  if (!el) return;
  const v = state.vision || { text: '', updatedAt: null };

  if (visionEditing) {
    el.innerHTML = `
      <h3>✨ My Vision</h3>
      <p class="plan-blurb" style="margin-top:0;">Describe the future you're working toward — as vivid and specific as you like. This sits at the top of your Home screen as a daily reminder of why the rest of this app matters.</p>
      <textarea id="vision-input" style="min-height:130px;" placeholder="A year from now, I am...">${v.text || ''}</textarea>
      <div class="row" style="margin-top:10px;">
        <button class="btn" onclick="saveVision()">Save</button>
        <button class="btn secondary" onclick="cancelVisionEdit()">Cancel</button>
      </div>
    `;
    return;
  }

  if (v.text && v.text.trim()) {
    el.innerHTML = `
      <h3>✨ My Vision</h3>
      <div class="vision-text">${escapeHtml(v.text)}</div>
      <div class="vision-updated">Last updated ${v.updatedAt ? niceDate(v.updatedAt) : ''}</div>
      <button class="btn ghost small" style="margin-top:10px;" onclick="toggleVisionEdit()">Edit</button>
    `;
  } else {
    el.innerHTML = `
      <h3>✨ My Vision</h3>
      <div class="plan-blurb" style="margin-top:0;">You haven't set one yet. Write down where you're headed — this is the "why" that ties your food, training, work and studies together.</div>
      <button class="btn" onclick="toggleVisionEdit()">Set your vision</button>
    `;
  }
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

/* ============================================================
   TASKS — shared by Work and Academics tabs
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
  const goalHours = parseFloat(document.getElementById(category + '-task-goal').value);
  const notes = document.getElementById(category + '-task-notes').value.trim();

  state[category].tasks.push({
    id: uid(),
    title,
    date,
    notes,
    done: false,
    timeGoalMinutes: (!isNaN(goalHours) && goalHours > 0) ? goalHours * 60 : null,
    loggedMinutes: 0
  });
  save();

  document.getElementById(category + '-task-title').value = '';
  document.getElementById(category + '-task-goal').value = '';
  document.getElementById(category + '-task-notes').value = '';
  document.getElementById(category + '-task-date').value = todayStr();

  renderTaskTab(category);
  renderHome();
  toast('Task added');
}

function toggleTaskDone(category, id) {
  const t = state[category].tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  save();
  renderTaskTab(category);
  renderHome();
}

function logTaskTime(category, id) {
  const t = state[category].tasks.find(x => x.id === id);
  if (!t) return;
  const input = prompt('Minutes to add towards this task:', '30');
  if (input === null) return;
  const mins = parseFloat(input);
  if (isNaN(mins) || mins <= 0) { toast('Enter a valid number of minutes'); return; }
  t.loggedMinutes = (t.loggedMinutes || 0) + mins;
  save();
  renderTaskTab(category);
}

function deleteTask(category, id) {
  state[category].tasks = state[category].tasks.filter(t => t.id !== id);
  save();
  renderTaskTab(category);
  renderHome();
}

function taskRowHtml(category, t) {
  const pct = t.timeGoalMinutes ? clamp((t.loggedMinutes / t.timeGoalMinutes) * 100, 0, 100) : null;
  return `<div class="task-row">
    <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTaskDone('${category}','${t.id}')">
    <div class="task-body">
      <div class="task-title ${t.done ? 'done' : ''}">${escapeHtml(t.title)}</div>
      <div class="meta">${niceDate(t.date)}${t.notes ? ' · ' + escapeHtml(t.notes) : ''}</div>
      ${pct !== null ? `
        <div class="progress-bar"><div style="width:${pct}%"></div></div>
        <div class="meta">${r1(t.loggedMinutes / 60)}h logged / ${r1(t.timeGoalMinutes / 60)}h goal</div>
      ` : ''}
    </div>
    <div class="task-actions">
      ${t.timeGoalMinutes ? `<button class="btn ghost small" onclick="logTaskTime('${category}','${t.id}')">+ time</button>` : ''}
      <button class="icon-btn" onclick="deleteTask('${category}','${t.id}')">✕</button>
    </div>
  </div>`;
}

function renderTaskTab(category) {
  const listEl = document.getElementById(category + '-task-list');
  if (!listEl) return;
  const tasks = state[category].tasks;
  const incomplete = tasks.filter(t => !t.done);
  const complete = tasks.filter(t => t.done).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);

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
    html += items.map(t => taskRowHtml(category, t)).join('');
  });
  if (!incomplete.length) html = '<div class="empty">Nothing scheduled. Add a task above.</div>';

  html += `<div class="section-title" style="margin-left:0;">Completed</div>`;
  html += complete.length ? complete.map(t => taskRowHtml(category, t)).join('') : '<div class="empty">No completed tasks yet.</div>';

  listEl.innerHTML = html;
}

function renderTodayTasksWidget() {
  const el = document.getElementById('home-today-tasks');
  if (!el) return;
  const today = todayStr();
  const items = [
    ...state.work.tasks.map(t => ({ ...t, cat: 'work', icon: '💼' })),
    ...state.academics.tasks.map(t => ({ ...t, cat: 'academics', icon: '🎓' }))
  ].filter(t => !t.done && t.date <= today)
   .sort((a, b) => a.date.localeCompare(b.date))
   .slice(0, 6);

  if (!items.length) {
    el.innerHTML = '<div class="empty">Nothing due today — you\'re clear. 🎉</div>';
    return;
  }
  el.innerHTML = items.map(t => `
    <div class="task-row">
      <input type="checkbox" onchange="toggleTaskDone('${t.cat}','${t.id}')">
      <div class="task-body">
        <div class="task-title">${t.icon} ${escapeHtml(t.title)}</div>
        <div class="meta">${niceDate(t.date)}${t.date < today ? ' · overdue' : ''}</div>
      </div>
    </div>
  `).join('');
}

/* ============================================================
   FOOD — LOG
   ============================================================ */

function populatePresets() {
  const sel = document.getElementById('preset-select');
  FOOD_PRESETS.forEach((p, i) => {
    const o = document.createElement('option');
    o.value = i; o.textContent = p.name;
    sel.appendChild(o);
  });
  sel.addEventListener('change', applyPreset);
  document.getElementById('preset-mult').addEventListener('input', applyPreset);
}

function applyPreset() {
  const sel = document.getElementById('preset-select');
  if (sel.value === '') return;
  const p = FOOD_PRESETS[parseInt(sel.value, 10)];
  const mult = parseFloat(document.getElementById('preset-mult').value) || 1;
  document.getElementById('meal-name').value = p.name;
  document.getElementById('meal-cal').value = r0(p.cal * mult);
  document.getElementById('meal-protein').value = r1(p.protein * mult);
  document.getElementById('meal-carb').value = r1(p.carbs * mult);
  document.getElementById('meal-fat').value = r1(p.fat * mult);
}

function addMeal() {
  const name = document.getElementById('meal-name').value.trim();
  const cal = parseFloat(document.getElementById('meal-cal').value);
  if (!name || isNaN(cal)) { toast('Add a name and calories'); return; }
  const entry = {
    id: uid(),
    date: todayStr(),
    type: document.getElementById('meal-type').value,
    name,
    cal: cal || 0,
    protein: parseFloat(document.getElementById('meal-protein').value) || 0,
    carb: parseFloat(document.getElementById('meal-carb').value) || 0,
    fat: parseFloat(document.getElementById('meal-fat').value) || 0
  };
  state.food.logs.push(entry);
  save();

  document.getElementById('preset-select').value = '';
  document.getElementById('preset-mult').value = 1;
  ['meal-name','meal-cal','meal-protein','meal-carb','meal-fat'].forEach(id => document.getElementById(id).value = '');

  renderFoodLog();
  toast('Meal added');
}

function deleteMeal(id) {
  state.food.logs = state.food.logs.filter(l => l.id !== id);
  save();
  renderFoodLog();
  renderFoodHistory();
}

function computeTargets(planKey) {
  const plan = DIET_PLANS[planKey] || DIET_PLANS.balanced;
  const p = state.profile;
  const bmr = p.sex === 'female'
    ? 10 * p.weight + 6.25 * p.height - 5 * p.age - 161
    : 10 * p.weight + 6.25 * p.height - 5 * p.age + 5;
  const tdee = bmr * parseFloat(p.activity);
  const calories = tdee * (1 + plan.calorieAdjust);

  const proteinG = p.weight * plan.proteinPerKg;
  const proteinCal = proteinG * 4;
  let fatCal = calories * plan.fatPct;
  let fatG = fatCal / 9;
  let carbCal = calories - proteinCal - fatCal;
  let carbG = Math.max(carbCal / 4, 0);

  if (plan.carbCapG && carbG > plan.carbCapG) {
    carbG = plan.carbCapG;
    fatG = Math.max((calories - proteinCal - carbG * 4) / 9, 0);
  }

  return { calories: r0(calories), protein: r0(proteinG), carbs: r0(carbG), fat: r0(fatG) };
}

function renderFoodLog() {
  const today = todayStr();
  const logs = state.food.logs.filter(l => l.date === today);
  document.getElementById('food-date-label').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  const totals = logs.reduce((a, l) => ({
    cal: a.cal + l.cal, protein: a.protein + l.protein, carb: a.carb + l.carb, fat: a.fat + l.fat
  }), { cal: 0, protein: 0, carb: 0, fat: 0 });

  const targets = computeTargets(state.food.currentPlan);
  document.getElementById('food-goal-note').textContent = `(target ~${targets.calories} kcal)`;
  document.getElementById('food-cal-val').textContent = r0(totals.cal);
  document.getElementById('food-protein-val').textContent = r1(totals.protein) + 'g';
  document.getElementById('food-carb-val').textContent = r1(totals.carb) + 'g';

  const pct = clamp((totals.cal / targets.calories) * 100, 0, 100);
  const bar = document.getElementById('food-cal-bar');
  bar.style.width = pct + '%';
  bar.style.background = totals.cal > targets.calories ? 'var(--warn)' : 'var(--accent)';

  upsertChart('chart-macros', {
    type: 'doughnut',
    data: {
      labels: [`Protein ${r1(totals.protein)}g`, `Carbs ${r1(totals.carb)}g`, `Fat ${r1(totals.fat)}g`],
      datasets: [{ data: [totals.protein * 4, totals.carb * 4, totals.fat * 4], backgroundColor: ['#22d3ee', '#f59e0b', '#a78bfa'], borderWidth: 0 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } }
  });

  const list = document.getElementById('meal-list');
  if (!logs.length) {
    list.innerHTML = '<div class="empty">No food logged yet today.</div>';
  } else {
    list.innerHTML = logs.slice().reverse().map(l => `
      <div class="list-item">
        <div>
          <div><span class="tag food">${l.type}</span> &nbsp;${l.name}</div>
          <div class="meta">${r0(l.cal)} kcal · P${r1(l.protein)} C${r1(l.carb)} F${r1(l.fat)}</div>
        </div>
        <button class="icon-btn" onclick="deleteMeal('${l.id}')">✕</button>
      </div>
    `).join('');
  }
}

/* ============================================================
   FOOD — PLANS
   ============================================================ */

function saveProfile() {
  state.profile = {
    weight: parseFloat(document.getElementById('profile-weight').value) || state.profile.weight,
    height: parseFloat(document.getElementById('profile-height').value) || state.profile.height,
    age: parseFloat(document.getElementById('profile-age').value) || state.profile.age,
    sex: document.getElementById('profile-sex').value,
    activity: parseFloat(document.getElementById('profile-activity').value)
  };
  save();
  renderPlans();
  renderFoodLog();
  toast('Targets recalculated');
}

function selectPlan(key) {
  state.food.currentPlan = key;
  save();
  renderPlans();
  renderFoodLog();
}

function renderPlans() {
  document.getElementById('profile-weight').value = state.profile.weight;
  document.getElementById('profile-height').value = state.profile.height;
  document.getElementById('profile-age').value = state.profile.age;
  document.getElementById('profile-sex').value = state.profile.sex;
  document.getElementById('profile-activity').value = state.profile.activity;

  const tabsEl = document.getElementById('plan-tabs');
  tabsEl.innerHTML = Object.keys(DIET_PLANS).map(key => `
    <div class="pill ${state.food.currentPlan === key ? 'active' : ''}" onclick="selectPlan('${key}')">${DIET_PLANS[key].label}</div>
  `).join('');

  const plan = DIET_PLANS[state.food.currentPlan];
  const targets = computeTargets(state.food.currentPlan);

  const mealHtml = Object.keys(plan.meals).map(group => `
    <div class="meal-group">
      <h4>${group}</h4>
      <ul>${plan.meals[group].map(m => `<li>${m}</li>`).join('')}</ul>
    </div>
  `).join('');

  document.getElementById('plan-detail').innerHTML = `
    <h3>${plan.label}</h3>
    <div class="plan-blurb">${plan.blurb}</div>
    <div class="grid-3">
      <div class="stat"><div class="val">${targets.calories}</div><div class="lbl">kcal/day</div></div>
      <div class="stat"><div class="val">${targets.protein}g</div><div class="lbl">protein</div></div>
      <div class="stat"><div class="val">${targets.carbs}g</div><div class="lbl">carbs</div></div>
    </div>
    <div class="stat" style="margin-top:10px;"><div class="val">${targets.fat}g</div><div class="lbl">fat/day</div></div>
    <div class="section-title" style="margin-left:0;">Sample meal ideas</div>
    ${mealHtml}
  `;
}

/* ============================================================
   FOOD — HISTORY
   ============================================================ */

function renderFoodHistory() {
  const labels = [], data = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(now.getDate() - i);
    const ds = dateStr(d);
    labels.push(niceDate(ds));
    const dayTotal = state.food.logs.filter(l => l.date === ds).reduce((a, l) => a + l.cal, 0);
    data.push(dayTotal);
  }
  upsertChart('chart-food-history', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Calories', data, backgroundColor: '#22d3ee' }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } }, plugins: { legend: { display: false } } }
  });

  const byDate = {};
  state.food.logs.forEach(l => {
    byDate[l.date] = byDate[l.date] || { cal: 0, protein: 0, carb: 0, fat: 0, count: 0 };
    byDate[l.date].cal += l.cal; byDate[l.date].protein += l.protein;
    byDate[l.date].carb += l.carb; byDate[l.date].fat += l.fat; byDate[l.date].count++;
  });
  const dates = Object.keys(byDate).sort().reverse();
  const list = document.getElementById('food-history-list');
  if (!dates.length) {
    list.innerHTML = '<div class="empty">No history yet.</div>';
  } else {
    list.innerHTML = dates.slice(0, 30).map(ds => {
      const d = byDate[ds];
      return `<div class="list-item">
        <div><div>${niceDate(ds)}</div><div class="meta">${d.count} item${d.count > 1 ? 's' : ''} · P${r1(d.protein)} C${r1(d.carb)} F${r1(d.fat)}</div></div>
        <div class="right"><strong>${r0(d.cal)}</strong><div class="meta">kcal</div></div>
      </div>`;
    }).join('');
  }
}

/* ============================================================
   GYM
   ============================================================ */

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
        <strong>${ex.name}</strong>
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
  const prior = state.gym.sessions;
  const prNames = [];

  cleanExercises.forEach(ex => {
    const priorMax = prior.reduce((max, s) => {
      const match = s.exercises.find(e => e.name.trim().toLowerCase() === ex.name.trim().toLowerCase());
      if (!match) return max;
      const m = Math.max(...match.sets.map(st => estimate1RM(st.weight, st.reps)));
      return Math.max(max, m);
    }, 0);
    const thisMax = Math.max(...ex.sets.map(st => estimate1RM(st.weight, st.reps)));
    ex.isPR = thisMax > priorMax && priorMax > 0; // PR only counts once there's a baseline to beat
    if (ex.isPR) prNames.push(ex.name);
  });

  const session = {
    id: uid(),
    date,
    exercises: cleanExercises,
    notes: document.getElementById('gym-notes').value.trim()
  };
  state.gym.sessions.push(session);
  save();

  gymBuilder = { exercises: [] };
  renderGymBuilder();
  document.getElementById('gym-notes').value = '';
  document.getElementById('gym-date').value = todayStr();

  renderGymHistory();
  populateProgressExerciseSelect();
  toast(prNames.length ? `Session saved · 🏆 New PR: ${prNames.join(', ')}` : 'Session saved');
}

function deleteGymSession(id) {
  state.gym.sessions = state.gym.sessions.filter(s => s.id !== id);
  save();
  renderGymHistory();
  populateProgressExerciseSelect();
}

function renderGymHistory() {
  const el = document.getElementById('gym-history-list');
  const sessions = state.gym.sessions.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (!sessions.length) { el.innerHTML = '<div class="empty">No gym sessions yet.</div>'; return; }
  el.innerHTML = sessions.slice(0, 20).map(s => {
    const volume = s.exercises.reduce((a, e) => a + e.sets.reduce((b, st) => b + st.weight * st.reps, 0), 0);
    const prTag = s.exercises.some(e => e.isPR) ? '<span class="tag pr">PR</span> ' : '';
    return `<div class="list-item">
      <div>
        <div>${prTag}<span class="tag gym">GYM</span> ${niceDate(s.date)} · ${s.exercises.length} exercise${s.exercises.length > 1 ? 's' : ''}</div>
        <div class="meta">${s.exercises.map(e => e.name).join(', ')}</div>
      </div>
      <div class="right">
        <div>${r0(volume)}kg vol</div>
        <button class="icon-btn" onclick="deleteGymSession('${s.id}')">✕</button>
      </div>
    </div>`;
  }).join('');
}

/* ============================================================
   SPORT
   ============================================================ */

function renderSportFields() {
  const sport = document.getElementById('sport-select').value;
  const el = document.getElementById('sport-fields');
  if (sport === 'Running') {
    el.innerHTML = `
      <label>Distance (km)</label>
      <input type="number" id="sf-distance" step="0.01" min="0">
      <div class="row">
        <div><label>Time — minutes</label><input type="number" id="sf-time-min" min="0"></div>
        <div><label>Time — seconds</label><input type="number" id="sf-time-sec" min="0" max="59"></div>
      </div>
      <label>Notes (optional)</label>
      <textarea id="sf-notes" placeholder="Route, how it felt..."></textarea>
    `;
  } else if (sport === 'Golf') {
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
  } else { // Tennis / Padel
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
  document.getElementById('sport-date').value = todayStr();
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

function saveSportSession() {
  const sport = document.getElementById('sport-select').value;
  const date = document.getElementById('sport-date').value || todayStr();
  let entry = { id: uid(), date, sport };

  if (sport === 'Running') {
    const distance = parseFloat(document.getElementById('sf-distance').value);
    const min = parseFloat(document.getElementById('sf-time-min').value) || 0;
    const sec = parseFloat(document.getElementById('sf-time-sec').value) || 0;
    const totalMinutes = min + sec / 60;
    if (!distance || distance <= 0 || totalMinutes <= 0) { toast('Add distance and time'); return; }
    entry.distance = distance;
    entry.minutes = totalMinutes;
    entry.pace = totalMinutes / distance;
    entry.notes = document.getElementById('sf-notes').value.trim();
  } else if (sport === 'Golf') {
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

  state.sport.sessions.push(entry);
  save();
  renderSportFields();
  renderSportHistory();
  renderProgressAll();
  toast('Session saved');
}

function deleteSportSession(id) {
  state.sport.sessions = state.sport.sessions.filter(s => s.id !== id);
  save();
  renderSportHistory();
  renderProgressAll();
}

function renderSportHistory() {
  const el = document.getElementById('sport-history-list');
  const sessions = state.sport.sessions.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (!sessions.length) { el.innerHTML = '<div class="empty">No sport sessions yet.</div>'; return; }
  const icon = { Running: '🏃', Tennis: '🎾', Golf: '⛳', Padel: '🏓' };
  el.innerHTML = sessions.slice(0, 20).map(s => {
    let meta = '';
    if (s.sport === 'Running') meta = `${s.distance}km in ${Math.floor(s.minutes)}:${pad(Math.round((s.minutes % 1) * 60))} · pace ${r1(s.pace)} min/km`;
    else if (s.sport === 'Golf') meta = `${s.holes} holes · score ${s.score} (par ${s.par}, ${s.score - s.par >= 0 ? '+' : ''}${s.score - s.par})${s.course ? ' · ' + s.course : ''}`;
    else meta = `${s.duration}min · ${s.result}${s.score ? ' · ' + s.score : ''}${s.opponent ? ' vs ' + s.opponent : ''}`;
    return `<div class="list-item">
      <div>
        <div><span class="tag sport">${icon[s.sport] || ''} ${s.sport}</span> ${niceDate(s.date)}</div>
        <div class="meta">${meta}</div>
      </div>
      <button class="icon-btn" onclick="deleteSportSession('${s.id}')">✕</button>
    </div>`;
  }).join('');
}

/* ============================================================
   PROGRESS
   ============================================================ */

function populateProgressExerciseSelect() {
  const names = new Set();
  state.gym.sessions.forEach(s => s.exercises.forEach(e => names.add(e.name)));
  const sel = document.getElementById('progress-exercise-select');
  const prev = sel.value;
  sel.innerHTML = [...names].sort().map(n => `<option value="${n}">${n}</option>`).join('');
  if (names.has(prev)) sel.value = prev;
}

function renderExerciseProgress() {
  const sel = document.getElementById('progress-exercise-select');
  const name = sel.value;
  if (!name) {
    emptyChart('chart-exercise-progress');
    document.getElementById('exercise-progress-stats').innerHTML = '<div class="empty">Log a gym session to see progress.</div>';
    return;
  }
  const sessions = state.gym.sessions
    .filter(s => s.exercises.some(e => e.name === name))
    .sort((a, b) => a.date.localeCompare(b.date));

  const labels = [], e1rmData = [], volumeData = [];
  let allTimeMaxWeight = 0, allTimeMaxE1RM = 0;
  sessions.forEach(s => {
    const ex = s.exercises.find(e => e.name === name);
    const maxE1RM = Math.max(...ex.sets.map(st => estimate1RM(st.weight, st.reps)));
    const maxWeight = Math.max(...ex.sets.map(st => st.weight));
    const volume = ex.sets.reduce((a, st) => a + st.weight * st.reps, 0);
    labels.push(niceDate(s.date));
    e1rmData.push(r1(maxE1RM));
    volumeData.push(r0(volume));
    allTimeMaxWeight = Math.max(allTimeMaxWeight, maxWeight);
    allTimeMaxE1RM = Math.max(allTimeMaxE1RM, maxE1RM);
  });

  upsertChart('chart-exercise-progress', {
    type: 'line',
    data: { labels, datasets: [{ label: 'Est. 1RM (kg)', data: e1rmData, borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,.15)', tension: 0.3, fill: true }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } } } }
  });

  document.getElementById('exercise-progress-stats').innerHTML = `
    <div class="stat"><div class="val">${r1(allTimeMaxWeight)}</div><div class="lbl">max weight (kg)</div></div>
    <div class="stat"><div class="val">${r1(allTimeMaxE1RM)}</div><div class="lbl">est. 1RM (kg)</div></div>
    <div class="stat"><div class="val">${sessions.length}</div><div class="lbl">sessions</div></div>
  `;
}

function renderRunningChart() {
  const runs = state.sport.sessions.filter(s => s.sport === 'Running').sort((a, b) => a.date.localeCompare(b.date));
  if (!runs.length) { emptyChart('chart-running'); return; }
  upsertChart('chart-running', {
    type: 'line',
    data: {
      labels: runs.map(r => niceDate(r.date)),
      datasets: [{ label: 'Pace (min/km, lower = faster)', data: runs.map(r => r1(r.pace)), borderColor: '#a78bfa', backgroundColor: 'rgba(167,139,250,.15)', tension: 0.3, fill: true }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } }, scales: { x: { grid: { display: false } } } }
  });
}

function renderGolfChart() {
  const rounds = state.sport.sessions.filter(s => s.sport === 'Golf').sort((a, b) => a.date.localeCompare(b.date));
  if (!rounds.length) { emptyChart('chart-golf'); return; }
  upsertChart('chart-golf', {
    type: 'line',
    data: {
      labels: rounds.map(r => niceDate(r.date)),
      datasets: [{ label: '+/- to par', data: rounds.map(r => r.score - r.par), borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,.15)', tension: 0.3, fill: true }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } }, scales: { x: { grid: { display: false } } } }
  });
}

function renderRacketChart() {
  const matches = state.sport.sessions.filter(s => s.sport === 'Tennis' || s.sport === 'Padel');
  if (!matches.length) { emptyChart('chart-racket'); return; }
  const win = matches.filter(m => m.result === 'Win').length;
  const loss = matches.filter(m => m.result === 'Loss').length;
  const draw = matches.filter(m => m.result === 'Draw').length;
  upsertChart('chart-racket', {
    type: 'doughnut',
    data: {
      labels: [`Win (${win})`, `Loss (${loss})`, `Draw (${draw})`],
      datasets: [{ data: [win, loss, draw], backgroundColor: ['#4ade80', '#f87171', '#94a3b8'], borderWidth: 0 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } }
  });
}

function renderProgressAll() {
  populateProgressExerciseSelect();
  renderExerciseProgress();
  renderRunningChart();
  renderGolfChart();
  renderRacketChart();
}

/* ============================================================
   SETTINGS
   ============================================================ */

function logBodyweight() {
  const w = parseFloat(document.getElementById('bw-input').value);
  if (!w) { toast('Enter a weight'); return; }
  const today = todayStr();
  const existing = state.bodyweight.find(b => b.date === today);
  if (existing) existing.weight = w; else state.bodyweight.push({ date: today, weight: w });
  save();
  document.getElementById('bw-input').value = '';
  renderBodyweightChart();
  toast('Weight logged');
}

function renderBodyweightChart() {
  const entries = state.bodyweight.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (!entries.length) { emptyChart('chart-bodyweight'); return; }
  upsertChart('chart-bodyweight', {
    type: 'line',
    data: { labels: entries.map(e => niceDate(e.date)), datasets: [{ label: 'Weight (kg)', data: entries.map(e => e.weight), borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,.15)', tension: 0.3, fill: true }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } } } }
  });
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `fittrack-backup-${todayStr()}.json`;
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

function init() {
  populatePresets();
  populateGymExerciseSelect();
  renderGymBuilder();

  document.getElementById('gym-date').value = todayStr();
  document.getElementById('sport-date').value = todayStr();
  document.getElementById('work-task-date').value = todayStr();
  document.getElementById('academics-task-date').value = todayStr();

  document.querySelectorAll('#food-tabs .pill').forEach(p => p.addEventListener('click', () => selectFoodTab(p.dataset.tab)));
  document.querySelectorAll('#train-tabs .pill').forEach(p => p.addEventListener('click', () => selectTrainTab(p.dataset.tab)));

  renderSportFields();
  renderHome();
  renderFoodLog();
  renderPlans();
  renderFoodHistory();
  renderGymHistory();
  renderSportHistory();
  renderProgressAll();
  renderBodyweightChart();
  renderTaskTab('work');
  renderTaskTab('academics');

  document.getElementById('view-home').classList.add('active');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Chart.js loads from a CDN with `async`, so on a slow connection it can still be
  // in flight when we first render. Poll briefly and re-render every chart once it's
  // ready, so charts don't stay blank until the user happens to switch tabs.
  let chartWaitTries = 0;
  const chartWaitTimer = setInterval(() => {
    chartWaitTries++;
    if (typeof Chart !== 'undefined') {
      clearInterval(chartWaitTimer);
      renderHome();
      renderFoodLog(); renderPlans(); renderFoodHistory();
      renderGymHistory(); renderSportHistory(); renderProgressAll();
      renderBodyweightChart();
    } else if (chartWaitTries > 20) {
      clearInterval(chartWaitTimer); // gave up after ~5s; app stays fully usable without charts
    }
  }, 250);
}

document.addEventListener('DOMContentLoaded', init);
