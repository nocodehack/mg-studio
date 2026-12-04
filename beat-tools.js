/* beat-tools: rebuild ONE board (beat) and "try another reference for this scene". Loaded after edit-look.js.
   Shared by the storyboard viewer (story-look.js: window.__rb) and the Edit page notes column (the strip made here).
   Uses projects.js: __startJob (the usual Claude/Codex dialog), __refPicker (the Brief's reference tabs), /api/job kind 'beat', /api/versions. */
(() => {
if (window.__NOPROJECT || !window.__startJob) return;
const E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
document.head.insertAdjacentHTML('beforeend', `<style>
.rb{display:grid;gap:8px;margin-top:10px}.rb .rbo{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;cursor:pointer}.rb .rbo small{opacity:.75;flex-basis:100%;padding-left:24px}
.rb textarea{box-sizing:border-box;width:100%;font:inherit;background:var(--lane,#fff);color:inherit;border:1px solid var(--line,#999);border-radius:8px;padding:8px;resize:vertical}
.rb input[type=radio]{width:auto;flex:none}.rb .rbgo{justify-self:start}
.rb .rbv{display:flex;gap:10px;align-items:center;justify-content:space-between;border-top:1px dashed var(--line,#999);padding:6px 0;font-size:13px}
.rb .rbe p{margin:6px 0 0}
.bt-strip{border:1px solid var(--el-line,var(--line));border-radius:12px;padding:10px 12px;margin-bottom:14px;background:rgba(255,122,61,.07)}
.bt-strip .lab{margin:0 0 8px!important}.bt-strip .row{display:flex;gap:8px;flex-wrap:wrap}
#btRefDlg{width:min(900px,94vw);max-height:90vh;overflow:auto}#btRefDlg textarea{box-sizing:border-box;width:100%;font:inherit;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px}
</style>`);
let uid = 0;
const when = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// the rebuild choice for one board: HTML string, then bind(root, beat) once it is in the page
const panel = () => { const n = ++uid; return `<div class="rb"><label class="rbo"><input type="radio" name="rbh${n}" value="notes" checked><b>With my notes</b></label>
  <textarea class="rbn" rows="3" maxlength="2000" placeholder="What should change? For example: a bigger title, a slower zoom." aria-label="Your notes for this board"></textarea>
  <label class="rbo"><input type="radio" name="rbh${n}" value="fresh"><b>Make something else</b><small>Claude comes up with a new idea for this board.</small></label>
  <button class="btn blue pri rbgo" type="button">Rebuild this board</button>
  <p class="fine">Only this board changes. Locked boards and the other boards stay as they are. The film is saved first, so you can go back.</p>
  <div class="rbe"></div></div>`; };
async function earlier(box, b) {
  let vs = []; try { vs = (await (await fetch('/api/versions')).json()).versions.filter(v => v.label === 'before beat ' + b.id); } catch {}
  box.innerHTML = `<p class="lb" style="margin:8px 0 0"><b>Earlier builds of this board</b></p>` + (vs.length ? vs.map(v => `<div class="rbv"><span>${when(v.at)}</span><button class="btn sm" type="button" data-rbback="${E(v.id)}">Go back to this</button></div>`).join('') + '<p class="fine">Going back puts the whole film back as it was then, not only this board. What you have now is saved first.</p>'
    : '<p class="fine">None yet. Every rebuild saves the film first, and it shows up here.</p>');
}
function bind(root, b) {
  const go = root.querySelector('.rbgo'), ta = root.querySelector('.rbn'), saved = window.__rbText || (window.__rbText = {});
  if (saved[b.id]) ta.value = saved[b.id]; ta.oninput = () => saved[b.id] = ta.value;
  const how = () => root.querySelector('.rb input:checked').value;
  root.querySelectorAll('.rb input[type=radio]').forEach(r => r.onchange = () => { ta.hidden = how() !== 'notes'; });
  go.onclick = async () => { if (b.locked) return toast('<b class="h">This board is locked</b>Unlock it first. Claude never changes a locked board.');
    if (how() === 'notes' && !ta.value.trim()) return toast('<b class="h">Write your notes first</b>Or choose "Make something else".');
    await window.__startJob('beat', { beats: [b.id], how: how(), notes: how() === 'notes' ? ta.value.trim() : '' }); };
  root.addEventListener('click', async e => { const r = e.target.closest('[data-rbback]'); if (!r) return;
    try { const j = await fetch('/api/versions/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: r.dataset.rbback }) }); if (!j.ok) throw new Error((await j.json()).error); location.reload(); }
    catch (er) { toast('<b class="h">Not restored</b>' + E(er.message)); } });
  earlier(root.querySelector('.rbe'), b);
}
window.__rb = { panel, bind };

/* ---- the reference dialog: pick (same tabs as the Brief, with My work), say what you like, rebuild just this scene ---- */
document.body.insertAdjacentHTML('beforeend', `<dialog class="np" id="btRefDlg" aria-labelledby="btRefT"><h3 id="btRefT">Try another reference for this scene</h3>
  <p class="fine" id="btRefFor"></p><div id="btRefHost"></div>
  <div id="btRefOk" hidden><p>Picked: <b id="btRefName"></b></p><label>What do you like about it? (optional)<textarea id="btRefNote" rows="3" placeholder="The bold words, the quick zoom..."></textarea></label>
    <div class="acts"><button class="btn" id="btRefBack" type="button">Pick a different one</button><button class="btn blue pri" id="btRefGo" type="button">Rebuild this scene with it</button></div></div>
  <div class="acts"><button class="btn" id="btRefNo" type="button">Cancel</button></div></dialog>`);
const dlg = document.getElementById('btRefDlg'); let target = null, chosen = null;
const pickStep = () => { chosen = null; document.getElementById('btRefOk').hidden = true; document.getElementById('btRefHost').hidden = false; window.__refPicker(document.getElementById('btRefHost'), r => { chosen = r;
  document.getElementById('btRefName').textContent = r.name; document.getElementById('btRefHost').hidden = true; document.getElementById('btRefOk').hidden = false; }); };
function tryRef(b) { target = b; document.getElementById('btRefFor').textContent = `Beat ${P.beats.indexOf(b) + 1}, "${b.name}". Only this scene is rebuilt. The reference is also added to your references.`; document.getElementById('btRefNote').value = ''; pickStep(); dlg.showModal(); }
document.getElementById('btRefNo').onclick = () => dlg.close();
document.getElementById('btRefBack').onclick = pickStep;
dlg.addEventListener('close', () => window.__refPickerStop());
document.getElementById('btRefGo').onclick = async () => { const id = target.id, ref = chosen, note = document.getElementById('btRefNote').value.trim(); dlg.close();
  await window.__startJob('beat', { beats: [id], how: 'ref', refId: ref.id, notes: note }); };
window.__tryRef = tryRef;

/* ---- Edit page: a strip at the top of the notes column for the selected beat ---- */
let open = false;
const _rp = renderPanel;
renderPanel = () => { _rp(); if (S.tab !== 'notes') return;
  const b = selBeat(), i = P.beats.indexOf(b), box = document.getElementById('pbody'); if (!b || !box) return;
  box.insertAdjacentHTML('afterbegin', `<section class="bt-strip"><p class="lab">This scene · Beat ${i + 1} · ${E(b.name)}</p>
    <div class="row"><button class="btn sm" data-btrb aria-expanded="${open}" ${b.locked ? 'disabled title="Locked: unlock it in the storyboard first"' : ''}>Rebuild this scene</button><button class="btn sm" data-btref ${b.locked ? 'disabled title="Locked: unlock it in the storyboard first"' : ''}>Try another reference for this scene</button></div>
    <div class="bt-rb" ${open ? '' : 'hidden'}>${panel()}</div></section>`);
  const s = box.querySelector('.bt-strip'); if (open) bind(s.querySelector('.bt-rb'), b);
  s.querySelector('[data-btrb]').onclick = () => { open = !open; renderPanel(); };
  s.querySelector('[data-btref]').onclick = () => tryRef(b); };
renderPanel();
})();
