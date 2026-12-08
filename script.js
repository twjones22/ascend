'use strict';
const KEY = 'ascend:v1';
const $ = s => document.querySelector(s);
const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const todayKey = () => iso(new Date());
const nowTime = () => new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});

/* ---------- storage ---------- */
let db = load();
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || {days:{}}; } catch { return {days:{}}; } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
const getDay = k => db.days[k] || [];
const today = () => (db.days[todayKey()] ||= []);

/* ---------- analytics ---------- */
const done = list => list.filter(g => g.completedAt).length;
const pct = list => list.length ? Math.round(done(list) / list.length * 100) : 0;
const lastDays = n => Array.from({length:n}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n-1-i)); return d; });
function weekly(){ const l = lastDays(7).flatMap(d => getDay(iso(d))); return pct(l); }
function streak(){
  let n = 0; const d = new Date();
  if (!done(getDay(iso(d)))) d.setDate(d.getDate() - 1);
  while (done(getDay(iso(d)))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function avgPerDay(){
  const days = Object.values(db.days).filter(l => l.length);
  return days.length ? (days.reduce((s, l) => s + done(l), 0) / days.length).toFixed(1) : '0';
}
function categoryReport(){
  const all = lastDays(7).flatMap(d => getDay(iso(d)));
  const by = {};
  all.forEach(g => { (by[g.category] ||= []).push(g); });
  const rank = Object.entries(by).map(([c, l]) => [c, pct(l)]).sort((a, b) => b[1] - a[1]);
  return {total: all.length, finished: done(all), rank};
}

/* ---------- recommendations ---------- */
const RULES = [
  {cat:'Mathematics', keys:['algebra','math','calculus','geometry'], title:'Algebra & math lessons', q:'algebra concepts explained'},
  {cat:'Programming', keys:['html','css','javascript','coding','code','program'], title:'Web development tutorials', q:'html css javascript tutorial for beginners'},
  {cat:'Fitness', keys:['gym','workout','run','exercise','lift'], title:'Training & nutrition podcasts', q:'workout fitness podcast'},
  {cat:'Finance', keys:['invest','stock','budget','money'], title:'Financial education', q:'investing basics explained'},
  {cat:'Reading', keys:['read','book','pages'], title:'Reading and note-taking skills', q:'how to read more effectively'},
  {cat:'Sports', keys:['pitch','baseball','soccer','basketball'], title:'Sports skill instruction', q:'baseball pitching instruction'},
  {cat:'Planning', keys:['plan','organize','schedule'], title:'Planning & focus methods', q:'weekly planning system productivity'}
];
function categorizeGoal(text){
  const t = text.toLowerCase();
  return RULES.find(r => r.keys.some(k => t.includes(k))) || null;
}
function recommendations(){
  const seen = new Set(), out = [];
  today().forEach(g => {
    const r = categorizeGoal(g.title);
    if (r && !seen.has(r.cat)) { seen.add(r.cat); out.push({r, goal:g.title}); }
  });
  return out;
}
function recHTML(list){
  if (!list.length) return '<p class="muted">Add a goal like "Study algebra" or "Learn HTML" to get suggestions.</p>';
  return list.map(({r, goal}, i) => `
    <div class="rec">
      <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(r.q)}" target="_blank" rel="noopener">${esc(r.title)}</a>
      <div class="muted small">${esc(r.cat)}</div>
      <button class="why" data-why="${i}">Why this recommendation?</button>
      <div class="whytxt" hidden>Recommended because you added the goal "${esc(goal)}".</div>
    </div>`).join('');
}

/* ---------- rendering ---------- */
function renderGoals(){
  const list = today();
  $('#goalList').innerHTML = list.length ? list.map(g => `
    <li class="goal ${g.completedAt ? 'done' : ''}" data-id="${g.id}">
      <button class="chk" aria-label="Toggle complete">${g.completedAt ? '✓' : ''}</button>
      <div class="body">
        <div class="t">${esc(g.title)}</div>
        <div class="meta">
          <span class="tag">${esc(g.category)}</span><span class="tag ${g.priority}">${g.priority}</span>
          ${g.target ? `<span>Target ${g.target}</span>` : ''}
          ${g.completedAt ? `<span>Done ${g.completedAt}</span>` : `<span>Added ${g.createdAt}</span>`}
        </div>
      </div>
      <button class="icon" data-act="edit">Edit</button>
      <button class="icon" data-act="del">Delete</button>
    </li>`).join('') : '<p class="muted">No goals yet. Pick the five things that matter today.</p>';
  const full = list.length >= 5;
  $('#addBtn').disabled = full; $('#gTitle').disabled = full; $('#limitMsg').hidden = !full;
  $('#count').textContent = `${list.length}/5`;
}
function renderProgress(){
  const l = today(), p = pct(l);
  $('#pct').textContent = p + '%';
  $('#pctText').textContent = `${done(l)} of ${l.length} goals completed`;
  $('#ringFill').style.strokeDashoffset = 326.7 * (1 - p / 100);
}
function renderStats(){
  const s = [[pct(today()) + '%', 'Today'], [weekly() + '%', 'This week'], [streak() + ' days', 'Current streak'], [avgPerDay(), 'Avg goals/day']];
  $('#stats').innerHTML = s.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
}
function renderAnalytics(){
  $('#bars').innerHTML = lastDays(7).map(d => {
    const p = pct(getDay(iso(d)));
    return `<div class="bar"><span>${p}%</span><i style="height:${p * 1.3}px"></i><span>${d.toLocaleDateString([], {weekday:'short'})}</span></div>`;
  }).join('');
  const r = categoryReport();
  $('#report').textContent = !r.total ? 'No goals logged in the last 7 days yet. Add some on the dashboard.' :
    `You completed ${r.finished} of ${r.total} goals this week. Your strongest category was ${r.rank[0][0]}` +
    (r.rank.length > 1 ? `, while ${r.rank.at(-1)[0]} was your least consistent.` : '.');
}
function renderHistory(){
  const keys = Object.keys(db.days).filter(k => db.days[k].length).sort().reverse();
  $('#historyList').innerHTML = keys.length ? keys.map(k => `
    <div class="panel day"><h2>${new Date(k + 'T00:00').toLocaleDateString([], {weekday:'long', month:'short', day:'numeric'})} · ${pct(db.days[k])}%</h2>
    <ul class="goals">${db.days[k].map(g => `<li class="${g.completedAt ? 'done' : ''}">${g.completedAt ? '✓' : '○'} ${esc(g.title)}</li>`).join('')}</ul></div>`).join('')
    : '<p class="muted">Nothing here yet. Your finished days will show up here.</p>';
}
function renderRecs(){ const h = recHTML(recommendations()); $('#recsMini').innerHTML = h; $('#recsFull').innerHTML = h; }
function renderAll(){ renderGoals(); renderProgress(); renderStats(); renderRecs(); renderAnalytics(); renderHistory(); }

/* ---------- events ---------- */
$('#goalForm').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('#gTitle').value.trim();
  if (!title || today().length >= 5) return;
  today().push({id: Date.now(), title, category: $('#gCat').value, priority: $('#gPri').value,
    target: $('#gTime').value, createdAt: nowTime(), completedAt: null});
  $('#goalForm').reset(); save(); renderAll();
});
$('#goalList').addEventListener('click', e => {
  const li = e.target.closest('.goal'); if (!li) return;
  const list = today(), i = list.findIndex(g => g.id == li.dataset.id), g = list[i];
  if (e.target.closest('.chk')) g.completedAt = g.completedAt ? null : nowTime();
  else if (e.target.dataset.act === 'del') list.splice(i, 1);
  else if (e.target.dataset.act === 'edit') {
    const t = prompt('Edit goal', g.title); if (t && t.trim()) g.title = t.trim().slice(0, 80);
  } else return;
  save(); renderAll();
});
document.addEventListener('click', e => {
  if (e.target.dataset.why !== undefined) { const t = e.target.nextElementSibling; t.hidden = !t.hidden; }
});
document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.nav, .view').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); $('#view-' + b.dataset.view).classList.add('active');
}));
$('#resetBtn').addEventListener('click', () => {
  if (!$('#resetBtn').dataset.sure) { $('#resetBtn').dataset.sure = 1; $('#resetBtn').textContent = 'Click again to confirm'; return; }
  db = {days:{}}; save(); delete $('#resetBtn').dataset.sure; $('#resetBtn').textContent = 'Delete all data'; renderAll();
});

/* ---------- init ---------- */
const h = new Date().getHours();
$('#greeting').textContent = h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.';
$('#dateLine').textContent = new Date().toLocaleDateString([], {weekday:'long', month:'long', day:'numeric'}) + ' · Make today count.';
renderAll();