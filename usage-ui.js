/* Usage button in the top bar (every page: Brief, Storyboard, Edit): Claude weekly / 5-hour use per stage on the picked plan,
   the next step's estimate, and the model + effort each stage runs on (Change opens the job dialog in save mode). Loaded by projects.js. */
(() => {
if (window.__NOPROJECT || !window.__pctTxt) return;
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NAME = { storyboard: 'Storyboard', build: 'Build', edit: 'Edits and chat' }, KIND = { storyboard: 'storyboard', build: 'build', edit: 'fix' };
const DEF = { storyboard: 'opus', build: 'opus', edit: 'sonnet' };   // what the dialog / chat use when nothing is saved
document.head.insertAdjacentHTML('beforeend', `<style>
#useBtn{flex:none;font-size:13px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--ink);cursor:pointer;white-space:nowrap}
#useBtn:hover{border-color:var(--accent,#f60)}
#usePop{position:fixed;top:58px;right:16px;z-index:60;width:min(560px,92vw);background:var(--panel,#16161a);border:1px solid var(--line);border-radius:14px;padding:16px;box-shadow:0 20px 60px #000a;font-size:13px;color:var(--ink)}
#usePop table{width:100%;border-collapse:collapse;margin:10px 0}#usePop td,#usePop th{padding:6px 4px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
#usePop th{color:var(--muted);font-weight:500}#usePop .nx{background:var(--lane);border-radius:10px;padding:10px;margin-top:6px}#usePop .fine{color:var(--muted);font-size:12px}
</style>`);
const box = $('#usageBox'); if (!box) return;
box.insertAdjacentHTML('beforebegin', '<button id="useBtn" aria-haspopup="dialog" title="Claude usage per stage and the model each stage uses">Usage</button>');
const pop = document.createElement('div'); pop.id = 'usePop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Claude usage'); document.body.appendChild(pop);
let est = null;
const next = sp => !sp.storyboard ? 'storyboard' : !sp.build ? 'build' : 'edit';
async function load() {
  const sp = (await (await fetch('/api/estimate?kind=storyboard')).json()).spent || {};
  est = await (await fetch('/api/estimate?kind=' + KIND[next(sp)])).json(); paint();
}
function paint() {
  if (!est) return; const sp = est.spent || {}, nx = next(sp), pct = window.__pctTxt;
  const tot = Object.values(sp).reduce((a, x) => a + (x.week || 0), 0);
  const k = (est.planScale?.[window.__planSel()] || 1) / (est.planScale?.[est.basis] || 1);
  $('#useBtn').textContent = `Usage · ${window.__PLAN_NAME[window.__planSel()]} · ${tot ? '+' + +(tot * k).toFixed(1) + '% of week' : 'this film'}`;
  const model = s => { const t = window.__tuneOf(s); return esc((t.model || DEF[s]) + (t.effort ? ' · ' + t.effort : '')); };
  pop.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b style="font-size:15px">Claude usage for this film</b>${window.__planPick('usePlan')}</div>
    <div class="nx"><b>Next: ${NAME[nx]}</b> (estimate) · ${est.pct ? pct(est, est.pct.five, est.pct.week) : 'not measured yet'}<br><span class="fine">Runs on ${model(nx)}.</span></div>
    <table><tr><th>Stage</th><th>Used so far</th><th>Model</th><th></th></tr>${['storyboard', 'build', 'edit'].map(s => { const x = sp[s];
      return `<tr><td>${NAME[s]}</td><td>${x ? `${x.five != null ? pct(est, x.five, x.week) + '<br>' : ''}<span class="fine">$${(x.cost || 0).toFixed(2)} · ${x.mins.toFixed(1)} min · ${x.runs} run${x.runs === 1 ? '' : 's'}</span>` : '<span class="fine">not yet</span>'}</td><td>${model(s)}</td><td><button class="btn" data-tune="${s}">Change</button></td></tr>`; }).join('')}</table>
    <p class="fine">Percent = share of your Claude limits, read from each job's own log and scaled to the plan you pick (measured on ${window.__PLAN_NAME[est.basis] || est.basis}). Dollars are API-equivalent. Codex jobs count against the Codex plan instead.</p>`;
  $('#usePlan').onchange = e => { localStorage.setItem('mgPlan', e.target.value); paint(); };
  pop.querySelectorAll('[data-tune]').forEach(b => b.onclick = async () => { pop.hidden = true; await window.__tuneDlg(b.dataset.tune); await load(); pop.hidden = false; });
}
$('#useBtn').onclick = () => { pop.hidden = !pop.hidden; if (!pop.hidden) load(); };
document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target) && e.target.id !== 'useBtn' && !e.target.closest('#jobDlg')) pop.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') pop.hidden = true; });
let wasRunning = false; window.addEventListener('studio:job', e => { const r = !!e.detail?.running; if (wasRunning && !r) load(); wasRunning = r; });
load();
})();
