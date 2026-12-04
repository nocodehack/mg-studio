/* MG Studio, live layer 2: Projects home, a real Brief (saved, reference picker), an editable Storyboard and Claude jobs.
   Loaded after the editor script; uses its globals (P, S, $, $$, esc, fmt, toast, setMode, renderStory, reflow, post). */
(() => {
if (!location.protocol.startsWith('http')) return;
const NOP = !!window.__NOPROJECT, API = async (u, o) => o ? post(u, o) : (await fetch(u)).json();
const keepVersion = r => { if (r && r.version) P.version = r.version; return r; };
const BUILT = !NOP && (P.built ?? !!P.composition);
const chatScript = document.createElement('script'); chatScript.src = '/chat.js'; document.body.append(chatScript);

/* ---------- styles ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
#projBtn{font-weight:600}
#undoBar{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:1200;display:flex;gap:14px;align-items:center;background:#17161A;color:var(--ink);border:1px solid rgba(255,122,61,.6);border-radius:12px;padding:10px 14px;box-shadow:0 14px 40px #000a}
.proj{cursor:pointer}.proj:hover b{text-decoration:underline}
.jobpill{display:none;align-items:center;gap:8px;font-size:13px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;color:var(--ink);max-width:340px}
.jobpill.on{display:inline-flex}.jobpill i{width:8px;height:8px;border-radius:50%;background:var(--blue);animation:pulse 1.2s infinite}
.jobpill.done i{animation:none;background:#4CC38A}.jobpill.fail i{animation:none;background:var(--red)}
.jobpill button{font:inherit;font-size:12px;background:none;border:1px solid var(--line);color:var(--muted);border-radius:7px;padding:2px 7px;cursor:pointer}
@keyframes pulse{50%{opacity:.25}}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px}
.pcard{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;cursor:pointer;text-align:left;color:var(--ink);font:inherit;padding:0;display:flex;flex-direction:column}
.pcard:hover,.pcard:focus-visible{border-color:var(--blue)}.pcard.open{outline:2px solid var(--blue)}
.pthumb{aspect-ratio:16/9;background:#0E0F11;display:grid;place-items:center;color:var(--muted);font-size:13px}.pthumb img{width:100%;height:100%;object-fit:cover}
.pbody{padding:12px 14px 14px;display:grid;gap:4px}.pbody b{font-size:16px}.pbody span{color:var(--muted);font-size:13px}
.pnew{border-style:dashed;display:grid;place-items:center;min-height:220px;font-size:16px;color:var(--muted)}
.pnew b{font-size:34px;font-weight:300;display:block;text-align:center;color:var(--ink)}
.badge{display:inline-block;font-size:11px;padding:1px 7px;border-radius:6px;border:1px solid var(--line);margin-right:4px}
.badge.ok{color:#4CC38A;border-color:#2c5a45}.badge.plan{color:var(--yel)}
dialog.np{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:22px;width:min(560px,92vw)}
dialog.np::backdrop{background:rgba(0,0,0,.6)}
dialog.np h3{margin:0 0 14px;font-size:22px}dialog.np .f{margin-bottom:12px}dialog.np input:not([type=radio]):not([type=checkbox]){width:100%}dialog.np input[type=radio]{width:auto;flex:none;margin-top:3px}
dialog.np .acts{display:flex;gap:10px;justify-content:flex-end;margin-top:8px}
.refnow{display:flex;gap:14px;align-items:center;padding:12px;border:1px solid var(--line);border-radius:12px;margin-bottom:12px}
.refnow video{width:180px;border-radius:8px;background:#000}.refnow .t{display:grid;gap:4px}.refnow .t span{color:var(--muted);font-size:13px}
.reftabs{display:flex;gap:6px;margin-bottom:10px}
.slib{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;max-height:640px;overflow:auto;padding-right:4px}
.scard{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--lane);cursor:pointer;text-align:left;color:var(--ink);font:inherit;padding:0}
.scard:hover,.scard:focus-visible{border-color:var(--blue)}.scard.on{outline:2px solid var(--blue)}
.scard video,.scard img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#000}
.lfilter{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.lfilter input{flex:1;min-width:200px;font:inherit;font-size:14px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:8px 10px}.lfilter small{opacity:.6}
.refnow a{color:var(--blue)}.scard div{padding:8px 10px;font-size:13px}.scard div span{color:var(--muted);display:block}
.drop{border:1px dashed var(--line);border-radius:12px;padding:26px;text-align:center;color:var(--muted)}.drop.over{border-color:var(--blue);color:var(--ink)}.drop:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.card .edit{position:absolute;top:8px;right:8px;z-index:3;font:inherit;font-size:12px;padding:3px 8px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
.bedit{display:grid;gap:8px;padding:12px 14px}.bedit input,.bedit textarea,.bedit select{width:100%;font:inherit;font-size:14px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:6px 8px}
.bedit .r{display:flex;gap:8px}.bedit .r>*{flex:1}.bedit label{font-size:12px;color:var(--muted)}
.addbeat{border:1px dashed var(--line);border-radius:16px;display:grid;place-items:center;min-height:200px;color:var(--muted);cursor:pointer;background:none;font:inherit;font-size:15px}
.addbeat:hover{color:var(--ink);border-color:var(--blue)}
.tools{position:relative}.tmenu{position:absolute;top:110%;left:0;z-index:50;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px;display:grid;min-width:230px;box-shadow:0 12px 30px rgba(0,0,0,.4)}
.tmenu button{font:inherit;font-size:14px;text-align:left;background:none;border:0;color:var(--ink);padding:8px 10px;border-radius:8px;cursor:pointer}.tmenu button:hover,.tmenu button:focus-visible{background:var(--lane)}
dialog.np.wide{width:min(860px,94vw)}.jopt{display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px;cursor:pointer}
.row .chip input{margin-right:6px}.jopt em{display:block;font-style:normal;color:var(--muted);font-size:13px;margin-top:2px}
.vlist{display:grid;gap:8px;max-height:60vh;overflow:auto}.vrow{display:flex;gap:12px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:10px}
.vrow img,.vph{width:120px;aspect-ratio:16/9;object-fit:cover;border-radius:6px;background:#0E0F11}.vrow div{flex:1;display:grid}.vrow span{color:var(--muted);font-size:13px}
.txlist{display:grid;gap:6px;max-height:60vh;overflow:auto;margin-top:10px}.txrow{display:grid;grid-template-columns:150px 1fr;gap:10px;align-items:center}.txrow span{color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#toolBody input,#toolBody textarea{font:inherit;font-size:14px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:7px 9px;width:100%}
#toolBody input.saved{border-color:#4CC38A}#toolBody .fine{display:block;margin:0 0 12px;line-height:1.45}.ctab{width:100%;border-collapse:collapse;font-size:13px}.ctab th,.ctab td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line)}
.cbtns{position:absolute;top:8px;right:8px;z-index:3;display:flex;gap:6px}.cbtns .edit{position:static}.edit.on{border-color:var(--yel);color:var(--yel)}
.card.locked{outline:2px solid var(--yel);outline-offset:2px}
.doc{border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:18px}.doc.ok summary b{color:#4CC38A}.doc.bad{border-color:var(--yel)}.doc.bad summary b{color:var(--yel)}
.doc summary{cursor:pointer;display:flex;gap:10px;align-items:center}.doc summary .btn{margin-left:auto;font-size:12px;padding:3px 8px}.doc code{font-size:12px;background:var(--lane);padding:2px 6px;border-radius:6px}
.ph-still{width:100%;height:100%;display:grid;place-items:center;background:#0E0F11;color:#9aa0aa;font-size:15px;text-align:center;padding:10px}
.phonecol .lab,.phonecol p{color:var(--ink)!important;opacity:1!important}.ph-item{color:var(--muted)!important}
#v-brief .with{display:flex;gap:8px;align-items:center;min-width:0}#v-brief .with input{flex:1;min-width:0;width:0}#v-brief .with button{flex:none}
#v-brief .brief>*{min-width:0}#style input[type=text],#briefCosts select{font:inherit;font-size:14px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:9px 10px}#briefCosts .row{margin-top:10px;gap:12px}#style input::placeholder,#assetText::placeholder,#b-script::placeholder,#claudeMessage::placeholder{color:var(--muted);opacity:1}.refnow .t>.btn{justify-self:start}#assetTextSave{margin-top:8px}#b-seconds{max-width:140px}.drop{display:block;cursor:pointer;overflow-wrap:anywhere}.refnow{align-items:flex-start}.refnow .t{min-width:0;flex:1}.refnow b,.asset-path{overflow-wrap:anywhere}
#style textarea,#assetText,#b-script,#refDlg textarea{box-sizing:border-box;width:100%;font:inherit;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px;resize:vertical}
.refpreview{border:0;background:none;color:var(--ink);padding:0;text-align:left;cursor:pointer;max-width:180px}.refpreview img,.refpreview video{width:160px;max-height:110px;object-fit:contain;background:#000}.refpreview span{display:block;font-size:13px;margin-top:5px;text-decoration:underline}
.refnote{display:grid;gap:6px;font-size:14px}.refnote .btn{justify-self:start}#style .slib{scrollbar-width:thin;scrollbar-color:var(--line) transparent}
#refTitle{overflow-wrap:anywhere}#refDlg{width:min(760px,94vw);max-height:90vh;overflow:auto}#refDlg video,#refDlg img{width:100%;max-height:42vh;background:#000;object-fit:contain}
.reftrack{height:44px;background:var(--lane);border:1px solid var(--line);border-radius:8px;position:relative;touch-action:none;cursor:crosshair;margin:12px 0}.reftrack span{position:absolute;inset-block:0;background:color-mix(in srgb,var(--blue) 35%,transparent);border-inline:2px solid var(--blue);pointer-events:none}.reftrack .dragpart{background:color-mix(in srgb,var(--yel) 45%,transparent);border-color:var(--yel)}
.refaxis{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin:-8px 0 12px}.refpart{display:grid;gap:7px;border-top:1px solid var(--line);padding-block:12px}.refpart .row{justify-content:space-between}#refDlg input[type=number]{width:100px;font:inherit;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px;margin-top:5px}#refDlg label{display:block}
#assets ul{padding-left:20px;max-height:180px;overflow:auto;overflow-wrap:anywhere}#assets .fine{margin:12px 0}.asset-path{font-size:13px}.cost-scroll{overflow:auto;margin-top:16px}.cost-scroll th{white-space:nowrap}#briefCosts{margin-top:24px}
#redoBeats label{display:flex;gap:10px;padding-block:8px}#redoBeats input{width:auto}.jobpill{max-width:480px}#jobtxt{overflow-wrap:anywhere}.np input,.np textarea{box-sizing:border-box}
@media(max-width:700px){#v-brief .with{flex-wrap:wrap}#v-brief .with input{flex-basis:100%;width:100%}.refnow{flex-direction:column}.refnow .t{width:100%}.jobpill{max-width:100%}}
@media(prefers-reduced-motion:reduce){.jobpill i{animation:none}}
</style>`);

/* ---------- header: Projects button + job pill ---------- */
$('.proj').insertAdjacentHTML('beforebegin', '<button class="btn" id="projBtn" title="All projects">Projects</button>');
$('.usage').insertAdjacentHTML('beforebegin', '<div class="jobpill" id="jobpill" role="status"><i></i><span id="jobtxt"></span><button id="jobstop">Stop</button></div>');
$('#projBtn').onclick = () => setMode('projects');
$('#projBtn').insertAdjacentHTML('afterend', `<div class="tools"><button class="btn" id="toolsBtn" aria-haspopup="menu" aria-expanded="false">Tools</button><div class="tmenu" id="tmenu" role="menu" hidden>
  <button role="menuitem" data-tool="versions">Versions &amp; undo</button><button role="menuitem" data-tool="text">Edit text, 0 tokens</button>
  <button role="menuitem" data-tool="feedback">Import client feedback</button><button role="menuitem" data-tool="style">Use this film as a reference</button>
  <button role="menuitem" data-tool="checks">Run checks</button><button role="menuitem" data-tool="renders">Render &amp; export</button><button role="menuitem" data-tool="aspect">Make another size (9:16, 1:1, 16:9)</button><button role="menuitem" data-tool="costs">What Claude cost</button></div></div>`);
document.body.insertAdjacentHTML('beforeend', `<dialog class="np" id="jobDlg"><form method="dialog"><div id="jobBody"></div><div class="acts"><button class="btn" value="cancel">Cancel</button><button class="btn blue pri" value="go">Start</button></div></form></dialog>
  <dialog class="np wide" id="toolDlg"><div id="toolBody"></div><div class="acts"><button class="btn" id="toolClose">Close</button></div></dialog>`);
$('#toolsBtn').onclick = () => { const m = $('#tmenu'); m.hidden = !m.hidden; $('#toolsBtn').setAttribute('aria-expanded', !m.hidden); };
document.addEventListener('click', e => { if (!e.target.closest('.tools')) { $('#tmenu').hidden = true; $('#toolsBtn').setAttribute('aria-expanded', false); } });
$('#toolClose').onclick = () => $('#toolDlg').close();
$$('#tmenu [data-tool]').forEach(b => b.onclick = () => { $('#tmenu').hidden = true; TOOLS[b.dataset.tool](); });
const tool = (h) => { $('#toolBody').innerHTML = h; if (!$('#toolDlg').open) $('#toolDlg').showModal(); };
const when = ms => new Date(ms).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/* ---------- integrations UI: key row shared by ElevenLabs + Blotato ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>.intg{display:grid;gap:10px;border:1px solid var(--line);border-radius:12px;padding:14px;margin-top:14px}.intg h4{margin:0;font-size:16px}.intg label{display:grid;gap:4px;font-size:13px;color:var(--muted)}
.intg input,.intg select,.intg textarea{font:inherit;font-size:14px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px;box-sizing:border-box;width:100%}.intg .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.intg .row input:not([type=radio]){flex:1;min-width:180px;width:auto}.intg label.rad{display:inline-flex;flex-direction:row;gap:6px;align-items:center;white-space:nowrap;color:var(--ink)}.intg a{color:var(--blue)}.intg input[type=radio]{width:auto;flex:none}
.intg .res{border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:13px}.intg .res.bad{border-color:var(--red)}.intg .res.good{border-color:var(--blue)}.intg .saved{font-size:13px;color:var(--muted)}.intg .saved b{color:var(--ink)}</style>`);
async function keyRow(svc, label, link, onChange) {   // returns true when a key is saved; the full key is never shown again
  const st = (await API('/api/integrations'))[svc];
  const html = st.saved ? `<div class="row"><span class="saved">${label} key <b>saved ${esc(st.hint)}</b></span><button class="btn" data-keychange>Change key</button><button class="btn" data-keyclear>Remove</button></div>`
    : `<div class="row"><input type="password" autocomplete="off" data-keyin placeholder="Paste your ${label} key"><button class="btn blue pri" data-keysave>Save key</button></div><span class="fine">${link} The key stays on this PC and is only sent to ${label}.</span>`;
  return { saved: st.saved, html, wire(root) {
    const put = async k => { await API('/api/integrations/key', { service: svc, key: k }); onChange(); };
    const s = root.querySelector('[data-keysave]'); if (s) s.onclick = () => { const v = root.querySelector('[data-keyin]').value.trim(); if (v) put(v); };
    const c = root.querySelector('[data-keychange]'); if (c) c.onclick = () => put('');
    const x = root.querySelector('[data-keyclear]'); if (x) x.onclick = () => put(''); } };
}
async function elevenPanel(box) {
  const ELV = '<a href="https://try.elevenlabs.io/m7d07a0chdsb" target="_blank" rel="noopener">No account? Free trial</a>.';
  const k = await keyRow('elevenlabs', 'ElevenLabs', ELV, () => elevenPanel(box));
  box.innerHTML = `<div class="intg" id="elPanel"><h4>Make the voice with ElevenLabs</h4>${k.saved ? `<span class="fine">${ELV}</span>` : ''}${k.html}<div id="elBody"></div></div>`;
  k.wire(box); if (!k.saved) return;
  const body = $('#elBody'); body.innerHTML = '<span class="fine">Loading your voices...</span>';
  let vs; try { vs = await API('/api/eleven/voices'); if (vs.error) throw new Error(vs.error); } catch (e) { body.innerHTML = `<div class="res bad">${esc(e.message)}</div>`; return; }
  body.innerHTML = `<label>Voice<select id="elVoice">${vs.voices.map(v => `<option value="${esc(v.id)}">${esc(v.name)}</option>`).join('')}</select></label>
    <span class="fine">Model: ${esc(vs.model)}. It reads the script from the box above, so write it there first.</span>
    <div class="row"><button class="btn blue pri" id="elGo">Generate the voice</button><span id="elMsg" class="fine"></span></div>`;
  $('#elGo').onclick = async () => {
    const text = ($('#b-script') && $('#b-script').value || B.words || '').trim(); if (!text) return ($('#elMsg').textContent = 'Write your script first.');
    $('#elGo').disabled = true; $('#elMsg').textContent = 'Making the voice, then writing down every word on this PC...'; window.__holdReload = true;
    try { const r = await fetch('/api/eleven/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ voiceId: $('#elVoice').value, model: vs.model, text }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
      keepVersion(j); B.voice = 'record'; renderVoice(j); renderTop(); }
    catch (e) { $('#elGo').disabled = false; $('#elMsg').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; }
    finally { window.__holdReload = false; }
  };
}
async function blotatoPanel(box, renders) {
  const LNK = '<a href="https://my.blotato.com/settings/api" target="_blank" rel="noopener">Find your key in Blotato (Settings, API).</a>';
  const k = await keyRow('blotato', 'Blotato', LNK, () => blotatoPanel(box, renders));
  const mp4s = renders.filter(x => !x.folder && /\.mp4$/i.test(x.name));
  box.innerHTML = `<div class="intg" id="blPanel"><h4>Schedule with Blotato</h4>${k.html}<div id="blBody"></div></div>`; k.wire(box); if (!k.saved) return;
  const body = $('#blBody'); if (!mp4s.length) { body.innerHTML = '<div class="ghost">Render an MP4 first, then come back to post it.</div>'; return; }
  body.innerHTML = '<span class="fine">Loading your accounts...</span>';
  let ac; try { ac = await API('/api/blotato/accounts'); if (ac.error) throw new Error(ac.error); } catch (e) { body.innerHTML = `<div class="res bad">${esc(e.message)}</div>`; return; }
  if (!ac.accounts.length) { body.innerHTML = '<div class="ghost">No accounts yet. Connect one in Blotato first.</div>'; return; }
  body.innerHTML = `<label>Video<select id="blFile">${mp4s.map(x => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('')}</select></label>
    <label>Account<select id="blAcc">${ac.accounts.map(a => `<option value="${esc(a.id)}" data-p="${esc(a.platform)}">${esc(a.name)} (${esc(a.platform)})</option>`).join('')}</select></label>
    <label id="blXWrap" hidden><span id="blXLbl"></span><input id="blX"></label>
    <label>Caption<textarea id="blText" rows="3" maxlength="2200" placeholder="What people read under the video."></textarea></label>
    <div class="row"><select id="blWhen" style="width:auto"><option value="now">Post now</option><option value="later">Pick a time</option></select><input type="datetime-local" id="blTime" disabled></div>
    <div class="row"><button class="btn blue pri" id="blGo">Schedule with Blotato</button></div><div id="blRes"></div>`;
  const X = { youtube: ['Video title (YouTube)', 'title'], facebook: ['Facebook Page ID', 'pageId'], pinterest: ['Pinterest Board ID', 'boardId'] };
  const plat = () => $('#blAcc').selectedOptions[0].dataset.p, sync = () => { const x = X[plat()]; $('#blXWrap').hidden = !x; if (x) $('#blXLbl').textContent = x[0]; };
  $('#blAcc').onchange = sync; sync();
  $('#blWhen').onchange = () => { $('#blTime').disabled = $('#blWhen').value !== 'later'; };
  $('#blGo').onclick = async () => {
    const later = $('#blWhen').value === 'later', t = $('#blTime').value, x = X[plat()];
    if (later && !t) return ($('#blRes').innerHTML = '<div class="res bad">Pick a date and time.</div>');
    const acc = $('#blAcc').selectedOptions[0].textContent;
    if (!confirm(later ? `Schedule this video to ${acc} on ${new Date(t).toLocaleString()}?` : `Post this video to ${acc} right now?`)) return;
    $('#blGo').disabled = true; $('#blRes').innerHTML = '<div class="res">Uploading the video, then sending it to Blotato...</div>';
    try { const r = await fetch('/api/blotato/schedule', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file: $('#blFile').value, accountId: $('#blAcc').value, platform: plat(), text: $('#blText').value, when: later ? new Date(t).toISOString() : null, extra: x ? { [x[1]]: $('#blX').value } : {} }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
      $('#blRes').innerHTML = `<div class="res good"><b>${j.scheduledTime ? 'Scheduled' : 'Sent to post now'}</b> · id ${esc(j.id)}${j.scheduledTime ? ' · ' + esc(new Date(j.scheduledTime).toLocaleString()) : ''}</div>`; }
    catch (e) { $('#blRes').innerHTML = `<div class="res bad">${esc(e.message)}</div>`; }
    $('#blGo').disabled = false;
  };
}
const TOOLS = {
  async versions() {
    const v = (await API('/api/versions')).versions;
    tool(`<h3>Versions &amp; undo</h3><p class="fine">MG Studio saves the whole project before every Claude pass, every round of notes and every text edit. Restoring keeps a copy of where you are now, so nothing is lost.</p>
      <div class="acts" style="justify-content:flex-start"><button class="btn" id="vSave">Save a version now</button></div>
      <div class="vlist">${v.length ? v.map(x => `<div class="vrow">${x.thumb ? `<img src="${x.thumb}" alt="">` : '<div class="vph"></div>'}<div><b>${esc(x.label)}</b><span>${when(x.at)} · round ${x.round}${x.skipped ? ` · ${x.skipped} big media file(s) not copied` : ''}</span></div><button class="btn" data-restore="${esc(x.id)}">Restore</button></div>`).join('') : '<div class="ghost">No versions yet. The first one is saved before Claude changes anything.</div>'}</div>`);
    $('#vSave').onclick = async () => { await API('/api/versions', { label: 'saved by hand' }); TOOLS.versions(); };
    $$('#toolBody [data-restore]').forEach(b => b.onclick = async () => { if (!confirm('Go back to this version? Where you are now is saved first.')) return;
      try { await API('/api/versions/restore', { id: b.dataset.restore }); location.reload(); } catch (e) { toast('<b class="h">Not restored</b>' + esc(e.message)); } });
  },
  async text() {
    if (!BUILT) return toast('<b class="h">Nothing to edit yet</b>Build the film first.');
    const t = (await API('/api/texts')).texts;
    tool(`<h3>Edit text, 0 tokens</h3><p class="fine">Every word on screen, straight from the film's files. Fix a typo or a number here: no AI, no tokens, the video updates in a few seconds.</p>
      <input type="search" id="txQ" placeholder="Find a word" aria-label="Find a word"><div class="txlist">${t.map((x, k) => `<label class="txrow" data-k="${k}"><span>${esc(x.file)}</span><input value="${esc(x.text)}" data-k="${k}" maxlength="300"></label>`).join('') || '<div class="ghost">No text found in the composition files.</div>'}</div>`);
    $('#txQ').oninput = e => { const q = e.target.value.toLowerCase(); $$('#toolBody .txrow').forEach(r => r.hidden = q && !$('input', r).value.toLowerCase().includes(q)); };
    $$('#toolBody .txrow input').forEach(inp => inp.onchange = async () => { const x = t[+inp.dataset.k];
      try { keepVersion(await API('/api/texts', { file: x.file, i: x.i, old: x.text, text: inp.value })); x.text = inp.value; inp.classList.add('saved');
        toast(`<b class="h">Saved, 0 tokens</b>"${esc(inp.value)}". The player and stills update in a few seconds.`); setTimeout(() => location.reload(), 2500); }
      catch (e) { toast('<b class="h">Not saved</b>' + esc(e.message)); inp.value = x.text; } });
  },
  feedback() {
    tool(`<h3>Import client feedback</h3><p class="fine">Paste the email, the doc or the chat as it is. A cheap model (Haiku, or Codex low if you picked Codex for jobs) splits it into separate requests and pins each one on the right beat as a note you can check before sending.</p>
      <textarea id="fbText" rows="10" style="width:100%" placeholder="Hi! Love it overall. Can the logo be bigger at the start? The price slide is too fast..."></textarea>
      <div class="acts" style="justify-content:flex-start"><button class="btn blue pri" id="fbGo">Turn into notes</button><span class="fine" id="fbInfo"></span></div>`);
    $('#fbGo').onclick = async () => { $('#fbGo').disabled = true; $('#fbInfo').textContent = 'Reading the feedback (about 20 s)...';
      try { const r = await API('/api/feedback', { text: $('#fbText').value, engine: ENG() });
        r.notes.forEach(n => addNote({ t: n.t, tag: n.tag, text: n.text + (n.quote ? `  (client: "${n.quote}")` : ''), src: 'client' }));
        $('#toolDlg').close(); S.tab = 'notes'; setMode('edit'); renderPanel();
        toast(`<b class="h">${r.notes.length} client note${r.notes.length === 1 ? '' : 's'} pinned</b>Check them in the Notes lane, then Send. ${r.engine === 'codex' ? `Codex, ${r.tokens} tokens.` : 'Cost ' + money(r.cost) + '.'}`, 9000); }
      catch (e) { $('#fbInfo').textContent = e.message; $('#fbGo').disabled = false; } };
  },
  style() {
    if (!BUILT) return toast('<b class="h">Build the film first</b>Your style is learned from a finished film and your review notes.');
    startJob('style');
  },
  async renders() {
    if (!BUILT) return toast('<b class="h">Build the film first</b>');
    const r = await API('/api/renders');
    tool(`<h3>Render &amp; export</h3><p class="fine">Rendered on this PC with HyperFrames: no AI, no tokens. One render at a time.</p>
      <div class="acts" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-render="draft">Draft MP4 (fast check)</button><button class="btn blue pri" data-render="final">Final MP4</button>
      <button class="btn" data-render="handoff" title="Transparent MOV + all sound as WAV + each sound clip + captions.srt + beat markers">Hand-off pack for CapCut / Premiere / DaVinci</button></div>
      <div class="vlist">${r.renders.map(x => `<div class="vrow">${x.folder ? '<div class="vph"></div>' : `<video src="/renders/${encodeURIComponent(x.name)}" muted preload="metadata" style="width:120px;border-radius:6px"></video>`}<div><b>${esc(x.name)}</b><span>${when(x.at)}${x.mb != null ? ` · ${x.mb} MB` : ' · folder'}</span></div><button class="btn" data-reveal="${esc(x.path)}">Show in folder</button></div>`).join('') || '<div class="ghost">No renders yet.</div>'}</div>`);
    $$('#toolBody [data-render]').forEach(b => b.onclick = async () => { try { const j = (await API('/api/render', { kind: b.dataset.render })).job; showJob(j); $('#toolDlg').close(); toast(`<b class="h">Rendering ${b.dataset.render === 'handoff' ? 'the hand-off pack' : 'a ' + b.dataset.render + ' MP4'}</b>Watch the pill at the top. Tools → Render &amp; export lists it when done.`, 8000); } catch (e) { toast('<b class="h">Not started</b>' + esc(e.message)); } });
    $$('#toolBody [data-reveal]').forEach(b => b.onclick = () => API('/api/reveal', { path: b.dataset.reveal }));
    $('#toolBody').insertAdjacentHTML('beforeend', '<div id="blBox"></div>'); blotatoPanel($('#blBox'), r.renders);
  },
  async aspect() {
    if (!BUILT) return toast('<b class="h">Build the film first</b>');
    const now = P.width > P.height ? '16:9' : P.width < P.height ? '9:16' : '1:1';
    tool(`<h3>Make another size</h3><p class="fine">Copies this film into a new project and re-lays out every scene for the new frame: same beats, timing, words and style. Vertical versions keep text out of the Shorts / TikTok / Reels buttons. Your film stays as it is.</p>
      <div class="row">${['9:16', '1:1', '16:9'].filter(f => f !== now).map(f => `<button class="btn blue pri" data-asp="${f}">Make the ${f} version</button>`).join(' ')}</div>`);
    $$('#toolBody [data-asp]').forEach(b => b.onclick = async () => { $('#toolDlg').close();
      const pick = await chooseEngine('Make the ' + b.dataset.asp + ' version', 'build'); if (!pick) return;
      try { await API('/api/aspect', { format: b.dataset.asp, ...pick }); location.href = '/?mode=story'; } catch (e) { toast('<b class="h">Not started</b>' + esc(e.message)); } });
  },
  async checks() {
    if (!BUILT) return toast('<b class="h">Build the film first</b>');
    await API('/api/checks', {}); toast('<b class="h">Checking the film</b>Lint, runtime errors, text that leaves the frame, contrast, dead or silent stretches. About 30 s; the Checks lane fills in by itself.', 9000);
  },
  async costs() {
    const h = (await API('/api/costs')).history;
    const sum = h.filter(x => (x.engine || 'claude') === 'claude').reduce((a, x) => a + (x.cost || 0), 0);
    tool(`<h3>What Claude cost</h3><p class="fine">Every Claude job MG Studio ran on this PC, measured (API-equivalent dollars; on a plan it comes out of your session limit). Claude total ${money(sum)}; ${h.length} job${h.length === 1 ? '' : 's'} in all. Codex runs show the plan meter before → after.</p>
      <table class="ctab"><tr><th>When</th><th>Project</th><th>Job</th><th>Engine</th><th>Model</th><th>Minutes</th><th>Tokens</th><th>Cost / plan</th></tr>${h.slice().reverse().map(x => `<tr><td>${when(x.at)}</td><td>${esc(x.project || '')}</td><td>${x.kind}</td><td>${x.engine || 'claude'}</td><td>${x.model}</td><td>${x.mins}</td><td>${x.tokens ? Math.round(x.tokens / 1000) + 'k' : ''}</td><td>${!x.ok ? 'failed' : x.plan ? `Codex 5 h: ${x.plan.h5[0]}% → ${x.plan.h5[1]}%` : money(x.cost)}</td></tr>`).join('')}</table>`);
  },
}; $('.proj').onclick = () => setMode('projects');

/* ---------- Projects view ---------- */
$('main').insertAdjacentHTML('afterbegin', `<section class="view" id="v-projects" hidden><div class="pad">
  <div class="vhead"><div><h2>Projects</h2><p id="projSum">Every film you make. Open one, or start a new one.</p></div><span class="sp"></span>
  <button class="btn" id="addFolder" title="Open a HyperFrames film folder that is not in the list">Open a film folder</button></div>
  <div id="doctor"></div><div class="pgrid" id="pgrid"></div></div></section>
<dialog class="np" id="npDlg"><form method="dialog" id="npForm">
  <h3>New project</h3>
  <div class="f"><label for="np-name">Name</label><input id="np-name" required maxlength="80" placeholder="Clipper launch film"></div>
  <div class="acts"><button type="button" class="btn" id="npCancel">Cancel</button><button class="btn blue pri" id="npGo">Create</button></div>
</form></dialog>`);
$('#npCancel').onclick = () => $('#npDlg').close();
$('#npForm').onsubmit = async e => { e.preventDefault();
  try { await API('/api/projects', { name: $('#np-name').value });
    location.href = '/?mode=brief'; } catch (er) { toast('<b class="h">Not created</b>' + esc(er.message)); } };
$('#addFolder').onclick = async () => { const d = prompt('Full path of a HyperFrames film folder (the one with index.html):'); if (!d) return;
  try { await API('/api/open', { dir: d.trim().replace(/^"|"$/g, ''), add: true }); location.href = '/?mode=story'; } catch (er) { toast('<b class="h">Not opened</b>' + esc(er.message)); } };
const ago = ms => { const m = (Date.now() - ms) / 60000; return m < 60 ? `${Math.max(1, Math.round(m))} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
async function renderDoctor(fresh) {
  const el = $('#doctor'); el.innerHTML = '<p class="fine">Checking this PC...</p>';
  try { const d = await API('/api/doctor' + (fresh ? '?fresh' : '')), bad = d.items.filter(i => !i.ok);
    el.innerHTML = `<details class="doc ${d.ready ? 'ok' : 'bad'}" ${d.ready ? '' : 'open'}><summary><b>${d.ready ? 'This PC is ready' : 'Something is missing'}</b> · ${d.items.length - bad.length} of ${d.items.length} checks fine <button class="btn" id="docAgain" type="button">Check again</button></summary>
      <table class="ctab">${d.items.map(i => `<tr><td>${i.ok ? 'OK' : i.need ? 'Missing' : 'Optional'}</td><td><b>${esc(i.name)}</b></td><td>${esc(i.detail)}</td><td>${i.ok || !i.fix ? '' : i.action ? `${esc(i.fix)} <button class="btn pri" data-action="${esc(i.action)}" type="button">Set up music</button>` : `<code>${esc(i.fix)}</code> <button class="btn" data-copy="${esc(i.fix)}" type="button">Copy</button>`}</td></tr>`).join('')}</table></details>`;
    $('#docAgain').onclick = e => { e.preventDefault(); renderDoctor(true); };
    $$('#doctor [data-action=music-setup]').forEach(b => b.onclick = async e => { e.preventDefault(); try { await API('/api/music-setup', {}); toast('<b class="h">Music setup opened</b>Follow the window that just opened (sign in to HeyGen at the end). Then press Check again.', 12000); } catch (err) { toast('<b class="h">Could not start</b>' + esc(err.message)); } });
    $$('#doctor [data-copy]').forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.copy); toast('<b class="h">Copied</b>Paste it in a terminal, then press Check again.'); });
  } catch (e) { el.innerHTML = `<p class="fine">Setup check failed: ${esc(e.message)}</p>`; } }
async function renderProjects() {
  if (!$('#doctor').innerHTML) renderDoctor();
  const r = await API('/api/projects');
  $('#projSum').textContent = `${r.projects.length} project${r.projects.length === 1 ? '' : 's'} · new ones go to ${r.home}`;
  $('#pgrid').innerHTML = `<button class="pcard pnew" id="newProj"><span><b>+</b>New project</span></button>` + r.projects.map(p => `<button class="pcard ${p.dir === r.open ? 'open' : ''}" data-dir="${esc(p.dir)}">
    <div class="pthumb">${p.thumb ? `<img src="${p.thumb}" alt="" loading="lazy">` : p.built ? 'Built, no stills yet' : 'Storyboard stage'}</div>
    <div class="pbody"><b>${esc(p.name)}</b>${p.line ? `<span>${esc(p.line)}</span>` : ''}
    <span>${p.approved ? '<em class="badge ok">approved</em>' : p.built ? `<em class="badge">round ${p.round}</em>` : '<em class="badge plan">planned</em>'}${p.beats} beat${p.beats === 1 ? '' : 's'} · ${fmt(p.duration || 0).slice(0, 4)} · ${p.width}×${p.height}</span>
    <span>${ago(p.updated)}</span></div></button>`).join('');
  $('#newProj').onclick = () => { $('#npForm').reset(); $('#npDlg').showModal(); $('#np-name').focus(); };
  $$('#pgrid [data-dir]').forEach(c => c.onclick = async () => { if (c.dataset.dir === r.open) return setMode(BUILT ? 'edit' : P.beats.length > 1 ? 'story' : 'brief');
    try { await API('/api/open', { dir: c.dataset.dir }); location.href = '/?mode=story'; } catch (er) { toast('<b class="h">Not opened</b>' + esc(er.message)); } });
}
const _setMode = setMode;
setMode = m => { if (NOP && m !== 'projects') m = 'projects'; _setMode(m); $('#projBtn').setAttribute('aria-pressed', m === 'projects'); if (m === 'projects') renderProjects(); };
if (NOP) { $$('.modes button, #enhAll, #sendTop, #approve, .usage').forEach(x => x.style.visibility = 'hidden'); $('#pname').textContent = 'MG Studio'; $('#pmeta').textContent = 'No project open'; return setMode('projects'); }

/* ---------- placeholders instead of the demo drawings ---------- */
const beatById = id => P.beats.find(b => b.id === id) || P.beats[0];
still = (id, p) => { const b = beatById(id); if (P.stills && P.stills.length) return stillImg(b.start + p * (b.end - b.start));
  return `<div class="ph-still"><span>${esc(b.name)}<br><small>${b.status === 'planned' ? 'planned, not built yet' : ''}</small></span></div>`; };

/* ---------- Brief: saved fields, honest buttons, reference picker ---------- */
const B = P.brief;
$('#b-url').closest('.f').querySelector('label').textContent = "Product URL (only if it's for a product)";
const lengthRow = $('#v-brief [data-group=length]');
lengthRow.insertAdjacentHTML('beforeend', '<button class="chip">Custom</button><button class="chip">Follow my script</button>');
lengthRow.insertAdjacentHTML('afterend', `<label id="customLength" hidden>Seconds <input id="b-seconds" type="number" min="5" max="600" step="0.5" value="${P.duration}"></label><p class="fine" id="scriptLength" hidden>Length follows your voice recording. For a typed script, the starting estimate is 150 words per minute.</p>`);
$('#b-ref').closest('.f').insertAdjacentHTML('afterend', `<div class="f"><label for="b-script">Your script (optional)</label><textarea id="b-script" rows="3" maxlength="20000" placeholder="Paste the exact words you want spoken.">${esc(B.words || '')}</textarea></div>`);
$('#b-script').oninput = () => { B.words = $('#b-script').value; saveBrief(); };
$('#b-seconds').onchange = () => { if (!$('#b-seconds').reportValidity()) return; B.lengthMode = 'custom'; saveBrief({ length: +$('#b-seconds').value }); };
function lengthFields() { $('#customLength').hidden = B.lengthMode !== 'custom'; $('#scriptLength').hidden = B.lengthMode !== 'script'; if (B.lengthMode === 'script' || B.lengthMode === 'custom') setChip('length', B.lengthMode === 'script' ? 'Follow my script' : 'Custom'); }

$$('#v-brief [data-group] .chip').forEach(c => c.dataset.v ||= c.textContent.trim());   // the language pack may translate the label, the value stays English
const setChip = (g, v) => $$(`#v-brief [data-group="${g}"] .chip`).forEach(c => c.setAttribute('aria-pressed', c.dataset.v.toLowerCase() === String(v).toLowerCase()));
setChip('length', `${Math.round(P.duration)} s`); setChip('format', P.width > P.height ? '16:9' : P.width < P.height ? '9:16' : '1:1'); setChip('voice', B.voice || 'none');
let saveT, pendingBrief = {}, briefDirty = false, briefRevision = 0;
const saveBrief = (extra = {}) => { briefDirty = true; briefRevision++; Object.assign(pendingBrief, extra); clearTimeout(saveT); saveT = setTimeout(flushBrief, 250); };
async function flushBrief() {
  clearTimeout(saveT); const revision = briefRevision; B.line = $('#b-line').value; B.audience = $('#b-who').value; B.url = $('#b-url').value;
  const data = { projectDir: P.dir, brief: { line: B.line, audience: B.audience, url: B.url, voice: B.voice, words: B.words, lengthMode: B.lengthMode }, bpm: P.bpm, ...pendingBrief }; pendingBrief = {};
  try { const r = keepVersion(await API('/api/brief', data)); if (revision === briefRevision) briefDirty = false; if (r.duration) P.duration = r.duration; if (r.width) P.width = r.width; if (r.height) P.height = r.height; renderTop(); }
  catch (e) { toast('<b class="h">Brief not saved</b>' + esc(e.message)); throw e; }
}
window.addEventListener('beforeunload', () => {
  if (!briefDirty) return;
  const data = { projectDir: P.dir, brief: { line: $('#b-line').value, audience: $('#b-who').value, url: $('#b-url').value, voice: B.voice, words: B.words, lengthMode: B.lengthMode }, bpm: P.bpm, ...pendingBrief };
  fetch('/api/brief', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), keepalive: true }).catch(() => {});
});
['#b-line', '#b-who', '#b-url'].forEach(s => $(s).addEventListener('input', () => saveBrief()));
$('#b-bpm').addEventListener('change', () => saveBrief()); $('#b-bpmr').addEventListener('change', () => saveBrief());
$$('#v-brief [data-group] .chip').forEach(c => c.addEventListener('click', () => { const g = c.closest('[data-group]').dataset.group, v = c.dataset.v;
  if (BUILT && g !== 'voice') { setChip(g, g === 'length' ? `${Math.round(P.duration)} s` : P.width > P.height ? '16:9' : P.width < P.height ? '9:16' : '1:1'); return toast('<b class="h">This film is already built</b>Length and format are fixed now. Start a new project for another size.'); }
  if (g === 'voice') { B.voice = v.toLowerCase(); saveBrief(); renderVoice(); }
  else if (g === 'length') { B.lengthMode = v === 'Custom' ? 'custom' : v === 'Follow my script' ? 'script' : 'fixed'; setChip('length', v); lengthFields(); saveBrief(v === 'Custom' ? { length: +$('#b-seconds').value } : v === 'Follow my script' ? {} : { length: parseInt(v) }); }
  else saveBrief({ format: v });
}));
lengthFields();
/* voice first: upload or record, transcribe on this PC, flag repeated lines, beats from the voice */
$('#v-brief [data-group="voice"]').closest('.f').insertAdjacentHTML('afterend', '<div class="f" id="voiceBox" style="grid-column:1/-1"></div>');
async function renderVoice(v) {
  v ||= await API('/api/voice').catch(() => ({}));
  const box = $('#voiceBox'), rec = (B.voice || '') === 'record';
  if (B.voice === 'generate') { await elevenPanel(box); return; }
  if (!rec && !v.duration) { box.innerHTML = ''; return; }
  box.innerHTML = v.duration ? `<div class="refnow" style="display:grid;gap:8px"><div><b>Your voice</b> · ${v.duration.toFixed(1)} s · ${v.words} words <audio src="/voicefile/${encodeURIComponent(v.file.split('/').pop())}" controls style="height:32px;vertical-align:middle"></audio></div>
      ${v.repeats.length ? `<div class="ghost" style="border-color:var(--yel)"><b>Said twice (keep the last take):</b> ${v.repeats.map(r => `"${esc(r.text)}…" at ${fmt(r.first)} and again at ${fmt(r.again)}`).join(' · ')}</div>` : '<span class="fine">No repeated lines found.</span>'}
      <p class="fine" style="max-height:90px;overflow:auto;margin:0">${esc(v.text)}</p>
      <div class="row"><button class="btn" id="vBeats" title="One beat per spoken sentence, words locked with their times. No AI.">Beats from my voice (0 tokens)</button><button class="btn" id="vNew">Replace the voice</button></div></div>`
    : `<label class="drop" id="vDrop">Drop your voice recording here (wav, mp3, m4a...), or <u>choose a file</u><input type="file" id="vFile" accept="audio/*,video/*" hidden></label>
       <div class="row" style="margin-top:8px"><button class="btn" id="vRec">● Record now</button><span class="fine" id="vInfo">Your voice goes first: the storyboard is cut on your spoken lines.</span></div>`;
  if ($('#vBeats')) $('#vBeats').onclick = async () => { if (P.beats.length > 1 && !confirm(`Replace the ${P.beats.length} beats with one beat per spoken sentence?`)) return;
    const r = keepVersion(await API('/api/voice/beats', {})); location.href = '/?mode=story'; };
  if ($('#vNew')) $('#vNew').onclick = () => renderVoice({});
  const f = $('#vFile'), d = $('#vDrop');
  if (f) { f.onchange = () => f.files[0] && sendVoice(f.files[0], f.files[0].name);
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
    d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); e.dataTransfer.files[0] && sendVoice(e.dataTransfer.files[0], e.dataTransfer.files[0].name); }; }
  if ($('#vRec')) { let mr = null, chunks = []; $('#vRec').onclick = async () => {
    if (mr) { mr.stop(); return; }
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); mr = new MediaRecorder(st); chunks = [];
      mr.ondataavailable = e => chunks.push(e.data); mr.onstop = () => { st.getTracks().forEach(x => x.stop()); sendVoice(new Blob(chunks, { type: 'audio/webm' }), `voice-${Date.now()}.webm`); mr = null; };
      mr.start(); $('#vRec').textContent = '■ Stop recording'; $('#vInfo').textContent = 'Recording... read your script, then press Stop.'; }
    catch (e) { toast('<b class="h">No microphone</b>' + esc(e.message)); } }; }
}
async function sendVoice(blob, name) {
  window.__holdReload = true;   // the voice file lands before the words do: no auto-reload half way
  $('#voiceBox').innerHTML = '<div class="ghost">Writing down every word with its time, on this PC (about 1 s per 10 s of voice)...</div>';
  try { const r = await fetch('/api/voice?name=' + encodeURIComponent(name), { method: 'POST', body: blob }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
    keepVersion(j); B.voice = 'record'; renderVoice(j); renderTop(); }
  catch (e) { $('#voiceBox').innerHTML = `<div class="ghost" style="border-color:var(--red)">${esc(e.message)}</div>`; }
  finally { window.__holdReload = false; }
}
$$('#v-brief [data-group="voice"] .chip').forEach(c => c.addEventListener('click', () => setTimeout(() => renderVoice(), 0)));
renderVoice();
$('#grab').textContent = 'Claude grabs them'; $('#grab').disabled = true; $('#grab').title = 'When Claude writes the storyboard it captures the logo, colours, fonts and real screens from this URL into assets/.';
$('#assets').innerHTML = `<div class="ghost">${B.url ? `Claude captures the logo, colours, fonts and real screens from <b>${esc(B.url)}</b> into the project's assets folder when it writes the storyboard. Nothing is drawn from memory.` : 'Add a product URL and Claude captures the real logo, colours, fonts and screens from it when it writes the storyboard.'}</div>`;
$('#b-ref').closest('.f').querySelector('label').textContent = 'Reference (the look to follow)';
$('#b-ref').readOnly = true; $('#b-ref').value = B.ref || ''; $('#b-ref').placeholder = 'Pick references from the library, your files, or links';
$('#learn').textContent = 'Choose'; $('#learn').onclick = () => $('#style').scrollIntoView({ behavior: 'smooth', block: 'start' });
$('#style').previousElementSibling.textContent = 'References';
let tab = B.refFile ? 'upload' : B.refUrl ? 'link' : 'library', lib = null;
const flt = { site: 'all', q: '', n: 48, t: 0 };
let pick = null;   // picker mode (Edit page: 'Try another reference for this scene'): { host, done(refId) }
async function renderRef() {
  const host = pick ? pick.host : $('#style'), refs = B.references || (B.refPick ? [B.refPick] : B.refFile || B.refUrl ? [{ id: 'legacy', name: B.ref, video: B.refFile, url: B.refUrl }] : []);
  const now = pick ? '' : refs.length ? refs.map(r => `<div class="refnow"><button class="refpreview" data-openref="${esc(r.id)}">${r.video ? /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(r.video) ? `<img src="${esc(mediaUrl(r.video))}" alt="${esc(r.name)}">` : `<video src="${esc(mediaUrl(r.video))}" poster="${esc(r.poster || '')}" muted preload="metadata"></video>` : r.poster ? `<img src="${esc(r.poster)}" alt="">` : ''}<span>Watch and pick parts</span></button><div class="t"><b>${esc(r.name)}</b><label class="refnote">What do you like about this reference?<textarea rows="2" data-refnote="${esc(r.id)}" placeholder="The bold words, the quick zoom...">${esc(r.note || '')}</textarea></label><span>${(r.ranges || []).length} part(s) picked</span><button class="btn" data-clear="${esc(r.id)}">Remove</button></div></div>`).join('') : '<p class="fine">Pick as many references as you like. Tell us what to take from each one.</p>';
  let body = '';
  if (tab === 'library') { lib ||= (await API('/api/styles')).styles;
    const q = flt.q.toLowerCase(), list = lib.filter(s => (flt.site === 'all' || s.site === flt.site) && (!q || `${s.title} ${s.creator} ${s.prompt} ${(s.tags || []).join(' ')}`.toLowerCase().includes(q)));
    const k = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : n;
    body = `<div class="lfilter"><div class="row">${[['all', 'All'], ...(lib.some(s => s.site === 'my styles') ? [['my styles', 'My styles']] : []), ['prompt-motion.com', 'prompt-motion.com'], ['cliptalk.pro', 'cliptalk.pro']].map(([v, l]) => `<button class="chip" data-site="${v}" aria-pressed="${flt.site === v}">${l} <small>${v === 'all' ? lib.length : lib.filter(s => s.site === v).length}</small></button>`).join('')}</div>
      <input type="search" id="libQ" placeholder="Search: 3d, kinetic type, launch, paper, neon..." value="${esc(flt.q)}" aria-label="Search the style library"></div>
      <p class="fine" style="margin:0 0 8px">${list.length} styles, most liked first. Hover to play. The videos belong to their creators: we copy the style, never the subject.</p>
      <div class="slib">${list.slice(0, flt.n).map(s => `<button class="scard ${refs.some(r => r.id === s.id) ? 'on' : ''}" data-style="${esc(s.id)}" data-video="${esc(s.video || '')}" title="${esc(s.prompt.slice(0, 400))}">
      <img src="${esc(s.poster)}" alt="" loading="lazy"><div>${esc(s.title)}<span>${esc(s.creator)} · ${k(s.likes)} likes · ${s.site}</span></div></button>`).join('')}</div>
      ${list.length > flt.n ? `<button class="btn" id="libMore" style="margin-top:10px">Show ${Math.min(48, list.length - flt.n)} more</button>` : ''}`; }
  else if (tab === 'work') { const films = (await API('/api/mywork')).films;
    body = films.length ? `<p class="fine" style="margin:0 0 8px">Your own finished films from your other projects. Pick one to copy its style.</p><div class="slib">${films.map(f => `<button class="scard wk ${refs.some(r => r.id === f.id) ? 'on' : ''}" data-work="${esc(f.id)}">${f.poster ? `<img src="${esc(f.poster)}" alt="" loading="lazy">` : '<div class="ph-still" style="aspect-ratio:16/9;padding:0">No picture yet</div>'}<div>${esc(f.name)}<span>${esc(f.project)} · ${f.mb} MB</span></div></button>`).join('')}</div>`
      : '<p class="fine">No finished films yet. When you render a film in another project, it shows up here.</p>'; }
  else if (tab === 'upload') body = `<label class="drop" id="drop" tabindex="0" role="button">Drop a video or image here, or <u>choose files</u><input type="file" id="refFile" accept="video/*,image/*" multiple hidden></label>`;
  else body = `<div class="with"><input type="text" id="refUrl" aria-label="Reference video link" placeholder="https://youtube.com/... or https://x.com/..." value="${esc(B.refUrl || '')}"><button class="btn" id="refUrlGo">Use this link</button></div>`;
  host.innerHTML = now + `<div class="reftabs" role="tablist">${[['library', 'Style library'], ['work', 'My work'], ['upload', 'My file'], ['link', 'A link']].map(([k, l]) => `<button class="chip" role="tab" aria-pressed="${tab === k}" data-tab="${k}">${l}</button>`).join('')}</div>` + body;
  const adding = async (fn, id) => { const had = new Set((B.references || []).map(r => r.id)); await fn(); if (pick) { const r = (B.references || []).find(r => !had.has(r.id)) || (B.references || []).find(r => r.id === id); if (r) pick.done(r); } };
  $$('[data-tab]', host).forEach(b => b.onclick = () => { tab = b.dataset.tab; renderRef(); });
  $$('[data-clear]', host).forEach(b => b.onclick = () => setRef({ id: b.dataset.clear, remove: true }));
  $$('[data-openref]', host).forEach(b => b.onclick = () => openReference(b.dataset.openref));
  $$('[data-refnote]', host).forEach(t => t.oninput = () => saveReference({ id: t.dataset.refnote, note: t.value }));
  // one video at a time: the poster swaps to its video on hover, back on leave
  $$('.scard:not(.wk)', host).forEach(c => { const img = $('img', c);
    c.onmouseenter = c.onfocus = () => { if ($('video', c) || !c.dataset.video) return; const v = document.createElement('video'); Object.assign(v, { src: c.dataset.video, muted: true, loop: true, playsInline: true, poster: img.src }); img.replaceWith(v); v.play().catch(() => {}); };
    c.onmouseleave = c.onblur = () => { const v = $('video', c); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.replaceWith(img); } };
    c.onclick = () => { toast('<b class="h">Getting the reference</b>Downloading its video into the project...', 20000); adding(() => setRef({ style: c.dataset.style }), c.dataset.style); }; });
  $$('[data-work]', host).forEach(c => c.onclick = () => adding(() => setRef({ work: c.dataset.work }), c.dataset.work));
  $$('[data-site]', host).forEach(b => b.onclick = () => { flt.site = b.dataset.site; flt.n = 48; renderRef(); });
  if ($('#libQ', host)) $('#libQ', host).oninput = e => { flt.q = e.target.value; flt.n = 48; clearTimeout(flt.t); flt.t = setTimeout(() => { renderRef().then(() => { const q = $('#libQ', host); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 250); };
  if ($('#libMore', host)) $('#libMore', host).onclick = () => { flt.n += 48; renderRef(); };
  const f = $('#refFile', host), d = $('#drop', host);
  if (f) { f.onchange = () => adding(() => uploadMany(f.files));
    d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f.click(); } };
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
    d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); adding(() => uploadMany(e.dataTransfer.files)); }; }
  if ($('#refUrlGo', host)) $('#refUrlGo', host).onclick = () => { const u = $('#refUrl', host).value.trim(); if (/^https?:\/\//.test(u)) adding(() => setRef({ url: u })); else toast('<b class="h">Paste a full link</b>It starts with https://'); };
}
const mediaUrl = file => /^https?:/.test(file || '') ? file : '/' + String(file || '').split('/').map(encodeURIComponent).join('/');
let referenceSave = Promise.resolve();
function saveReference(change) {
  const ref = B.references?.find(r => r.id === change.id); if (ref) Object.assign(ref, change);
  window.__holdReload = true;
  referenceSave = referenceSave.catch(() => {}).then(async () => { const r = keepVersion(await API('/api/ref', change)); Object.assign(B, r.brief); });
  referenceSave.catch(e => toast('<b class="h">Reference not saved</b>' + esc(e.message)));
  return referenceSave;
}
async function uploadMany(files) { for (const file of Array.from(files)) await upload(file); }
async function openReference(id) {
  await referenceSave;
  let ref = B.references?.find(r => r.id === id); if (!ref) { const r = await API('/api/references'); B.references = r.references; ref = r.references.find(r => r.id === id) || r.references[0]; }
  if (!ref) return;
  if (!$('#refDlg')) document.body.insertAdjacentHTML('beforeend', '<dialog class="np" id="refDlg" aria-labelledby="refTitle"></dialog>');
  const dialog = $('#refDlg'); window.__holdReload = true;
  const parts = structuredClone(ref.ranges || []);
  dialog.innerHTML = `<h3 id="refTitle">${esc(ref.name)}</h3><div id="refPlayer"></div><p class="fine" id="refHelp">Drag across the lane to pick a part. You can pick several.</p><div class="reftrack" id="refTrack" aria-label="Reference timing lane"></div><div class="refaxis" id="refAxis"></div><div class="row"><label>Start (seconds)<input id="refStart" type="number" min="0" step="0.1" value="0"></label><label>End (seconds)<input id="refEnd" type="number" min="0.1" step="0.1" value="3"></label><button class="btn" id="refAdd">Pick this part</button></div><div id="refParts"></div><p class="fine" id="refSaveStatus" role="status">Changes save automatically.</p><div class="acts"><button class="btn" id="refClose">Done</button></div>`;
  let duration = Math.max(10, ...parts.map(x => x.t1));
  const paintParts = () => {
    $('#refAxis').innerHTML = [0,.25,.5,.75,1].map(f => `<span>${stamp(duration * f)}</span>`).join('');
    $('#refTrack').innerHTML = parts.map(x => `<span style="left:${x.t0 / duration * 100}%;width:${(x.t1 - x.t0) / duration * 100}%"></span>`).join('');
    $('#refParts').innerHTML = parts.map((x, i) => `<div class="refpart"><div class="row"><button class="btn" data-playpart="${i}">${stamp(x.t0)}–${stamp(x.t1)}</button><button class="btn" data-rempart="${i}" aria-label="Remove part ${i + 1}">Remove</button></div><label>What did you like in this part?<textarea rows="2" data-partnote="${i}">${esc(x.note || '')}</textarea></label></div>`).join('');
    $$('#refParts [data-partnote]').forEach(t => t.oninput = () => { parts[+t.dataset.partnote].note = t.value; saveParts(); });
    $$('#refParts [data-rempart]').forEach(b => b.onclick = () => { parts.splice(+b.dataset.rempart, 1); paintParts(); saveParts(); });
    $$('#refParts [data-playpart]').forEach(b => b.onclick = () => { const v = $('#refPlayer video'); if (v) { v.currentTime = parts[+b.dataset.playpart].t0; v.play().catch(() => {}); } });
  };
  function saveParts() { $('#refSaveStatus').textContent = 'Saving...'; return saveReference({ id: ref.id, ranges: structuredClone(parts) }).then(() => { $('#refSaveStatus').textContent = 'Saved.'; }, () => { $('#refSaveStatus').textContent = 'Could not save. Keep this window open and try again.'; }); }
  function addPart(t0, t1) { t0 = Math.max(0, +t0); t1 = Math.min(duration, +t1); if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) return toast('<b class="h">Pick an end after the start</b>'); parts.push({ t0: +t0.toFixed(2), t1: +t1.toFixed(2), note: '' }); paintParts(); saveParts(); }
  $('#refAdd').onclick = () => addPart($('#refStart').value, $('#refEnd').value);
  const track = $('#refTrack'), at = e => Math.min(duration, Math.max(0, (e.clientX - track.getBoundingClientRect().left) / track.clientWidth * duration));
  let start;
  track.onpointerdown = e => { if (e.button !== 0) return; start = at(e); track.setPointerCapture(e.pointerId); track.insertAdjacentHTML('beforeend', '<span class="dragpart"></span>'); };
  track.onpointermove = e => { if (start == null) return; const end = at(e), band = $('.dragpart', track); band.style.left = Math.min(start, end) / duration * 100 + '%'; band.style.width = Math.abs(end - start) / duration * 100 + '%'; $('#refStart').value = Math.min(start, end).toFixed(1); $('#refEnd').value = Math.max(start, end).toFixed(1); };
  track.onpointerup = e => { if (start == null) return; const end = at(e), from = start; start = null; $('.dragpart', track)?.remove(); if (Math.abs(end - from) > .05) addPart(Math.min(from, end), Math.max(from, end)); };
  track.onpointercancel = () => { start = null; $('.dragpart', track)?.remove(); };
  $('#refClose').onclick = async () => { await referenceSave; dialog.close(); };
  dialog.oncancel = e => { e.preventDefault(); $('#refClose').click(); };
  dialog.onclose = () => { $('#refPlayer video')?.pause(); window.__holdReload = !!window.__studioJobRunning; renderRef(); };
  const showMedia = () => {
    $('#refPlayer').innerHTML = ref.video ? /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(ref.video) ? `<img src="${esc(mediaUrl(ref.video))}" alt="${esc(ref.name)}">` : `<video src="${esc(mediaUrl(ref.video))}" poster="${esc(ref.poster || '')}" controls playsinline></video>` : `<p class="fine">This saved style has no video preview. Your notes still apply.</p>`;
    const video = $('#refPlayer video'); if (video) video.onloadedmetadata = () => { if (Number.isFinite(video.duration)) { duration = video.duration; $('#refEnd').max = duration; $('#refStart').max = duration; $('#refEnd').value = Math.min(3, duration); paintParts(); } };
    paintParts();
  };
  dialog.showModal(); showMedia();
  if (!ref.video && ref.url) {
    $('#refPlayer').innerHTML = '<p class="fine" role="status">Getting the video preview...</p>';
    try { const r = keepVersion(await API('/api/ref/preview', { id: ref.id })); ref = r.reference; showMedia(); }
    catch (e) { $('#refPlayer').innerHTML = `<p class="fine">${esc(e.message)} <a href="${esc(ref.url)}" target="_blank" rel="noopener">Open original</a></p>`; }
  }
}
function stamp(t) { return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; }
async function renderAssets() {
  const r = await API('/api/assets');
  $('#assets').innerHTML = `<label class="drop" id="assetDrop" tabindex="0" role="button">Drop images or videos here, or <u>choose files</u><input type="file" id="assetFiles" accept="image/*,video/*" multiple hidden></label><p class="fine asset-path">Your assets folder: ${esc(r.folder)}</p><button class="btn" id="assetOpen">Open folder</button>${r.assets.length ? `<ul>${r.assets.map(a => `<li>${esc(a.name)}</li>`).join('')}</ul>` : '<p class="fine">No assets yet. Add files or grab them from your product URL.</p>'}<label for="assetText">Slogans, facts or other text</label><textarea id="assetText" rows="3" placeholder="Your exact words, numbers, product facts..."></textarea><button class="btn" id="assetTextSave">Add text</button>`;
  $('#assetOpen').onclick = () => API('/api/reveal', { path: r.folder }).catch(e => toast(esc(e.message)));
  async function addFiles(files) { window.__holdReload = true; try { for (const file of Array.from(files)) { const r = await fetch('/api/assets?name=' + encodeURIComponent(file.name), { method: 'POST', body: file }); const j = await r.json(); if (!r.ok) throw new Error(j.error); keepVersion(j); } await renderAssets(); } catch (e) { toast('<b class="h">Asset not saved</b>' + esc(e.message)); } finally { window.__holdReload = !!window.__studioJobRunning; } }
  $('#assetFiles').onchange = e => addFiles(e.target.files);
  $('#assetDrop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#assetFiles').click(); } };
  $('#assetDrop').ondragover = e => { e.preventDefault(); $('#assetDrop').classList.add('over'); };
  $('#assetDrop').ondragleave = () => $('#assetDrop').classList.remove('over');
  $('#assetDrop').ondrop = e => { e.preventDefault(); addFiles(e.dataTransfer.files); };
  $('#assetTextSave').onclick = async () => { try { keepVersion(await API('/api/assets', { text: $('#assetText').value })); await renderAssets(); } catch (e) { toast('<b class="h">Text not saved</b>' + esc(e.message)); } };
}
$('#grab').onclick = async () => { if (!$('#b-url').value.trim()) return toast('<b class="h">Add your product URL first</b>'); await startJob('assets'); };
async function renderBriefCosts() {
  if (!$('#briefCosts')) $('.brief .bcard').insertAdjacentHTML('beforeend', '<div id="briefCosts"></div>');
  try {
    const model = await API('/api/costmodel');
    const rows = model.steps || {};
    const cell = v => v == null ? '—' : typeof v === 'object' ? Array.isArray(v) ? v.join('–') : `${v.min ?? '?'}–${v.max ?? '?'}` : String(v);
    const parts = [['storyboard', 'Storyboard'], ['build', 'Build'], ['fix', 'Each fix round'], ['draft', 'Draft render'], ['final4k', '4K render']];
    const scale = +(model.planScale?.[localStorage.getItem('mgPlan') || 'pro'] || 1);
    const pct = v => typeof v === 'number' ? +(v * scale).toFixed(2) : v;
    const engine = localStorage.getItem('mgEngine') || 'claude';
    $('#briefCosts').innerHTML = `<b>Time and plan estimate</b><div class="row"><label>Claude plan <select id="costPlan"><option value="pro">Pro</option><option value="max5x">Max 5x</option><option value="max20x">Max 20x</option></select></label><label>Engine <select id="costEngine"><option value="claude" ${engine === 'claude' ? 'selected' : ''}>Claude</option><option value="codex" ${engine === 'codex' ? 'selected' : ''}>Codex</option></select></label></div><div class="cost-scroll"><table class="ctab"><thead><tr><th>Part</th><th>Minutes</th><th>Claude 5-hour %</th><th>Claude weekly %</th><th>API dollars</th>${engine === 'codex' ? '<th>Codex 5-hour %</th>' : ''}</tr></thead><tbody>${parts.map(([key, title]) => { const r = rows[key] || {}; return `<tr><td>${title}</td><td>${esc(cell(r.minutes))}</td><td>${esc(cell(pct(r.five)))}</td><td>${esc(cell(pct(r.week)))}</td><td>${esc(cell(r.usd))}</td>${engine === 'codex' ? `<td>${esc(cell(r.codex?.five ?? r.codex))}</td>` : ''}</tr>`; }).join('')}</tbody></table></div><p class="fine">${Object.keys(model).length ? 'Usage is approximate; estimates vary by film and model. Codex usage appears when measured.' : 'Estimates will appear when the cost model is ready.'} Render a draft, fix everything, render 4K last.</p>`;
    $('#costPlan').value = localStorage.getItem('mgPlan') || 'pro';
    $('#costPlan').onchange = e => { localStorage.setItem('mgPlan', e.target.value); renderBriefCosts(); };
    $('#costEngine').onchange = e => { localStorage.setItem('mgEngine', e.target.value); renderBriefCosts(); };
  } catch (e) { $('#briefCosts').textContent = 'Cost estimates could not load. Try reopening the brief.'; }
}
function redoBeats() {
  tool(`<h3>Redo beats</h3><p class="fine">Pick the beats to rewrite. Locked beats stay as they are.</p><label><input type="checkbox" id="redoAll"> Pick all unlocked beats</label><div id="redoBeats">${P.beats.map(b => `<label><input type="checkbox" value="${esc(b.id)}" ${b.locked ? 'disabled' : ''}>${esc(b.name)}${b.locked ? ' (locked)' : ''}</label>`).join('')}</div><button class="btn blue" id="redoGo">Redo picked beats</button>`);
  $('#redoAll').onchange = e => $$('#redoBeats input:not(:disabled)').forEach(c => c.checked = e.target.checked);
  $('#redoGo').onclick = async () => { const beats = $$('#redoBeats input:checked').map(c => c.value); if (!beats.length) return toast('<b class="h">Pick at least one unlocked beat</b>'); $('#toolDlg').close(); await startJob('storyboard', { beats }); };
}
async function setRef(o) { try { const r = keepVersion(await API('/api/ref', o)); Object.keys(B).filter(k => k.startsWith('ref')).forEach(k => delete B[k]); Object.assign(B, r.brief); $('#b-ref').value = B.ref || ''; renderRef(); } catch (e) { toast('<b class="h">Reference not saved</b>' + esc(e.message)); } }
async function upload(file) {
  window.__holdReload = true; setTimeout(() => window.__holdReload = false, 120000);
  toast(`<b class="h">Uploading ${esc(file.name)}</b>${(file.size / 1e6).toFixed(1)} MB`, 60000);
  try { const r = await fetch('/api/upload?name=' + encodeURIComponent(file.name), { method: 'POST', body: file }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
    keepVersion(j); Object.keys(B).filter(k => k.startsWith('ref')).forEach(k => delete B[k]); Object.assign(B, j.brief); $('#b-ref').value = B.ref; renderRef(); toast('<b class="h">Reference added</b>' + esc(file.name)); }
  catch (e) { toast('<b class="h">Upload failed</b>' + esc(e.message)); } }
renderRef();
renderAssets();
renderBriefCosts();
$('#makeGrid').textContent = 'Write the storyboard with Claude';
$('#makeGrid').insertAdjacentHTML('afterend', ' <button class="btn" id="blankGrid" title="Empty beats on the bar grid; you write them yourself">Blank storyboard</button>');
$('#makeGrid').onclick = () => P.beats.length > 1 ? redoBeats() : startJob('storyboard');
$('#blankGrid').onclick = async () => { if (P.beats.length > 1 && !confirm(`Replace the ${P.beats.length} beats with blank ones?`)) return;
  const br = bar() * 2, n = Math.max(1, Math.round(P.duration / br));
  P.beats = Array.from({ length: n }, (_, i) => ({ id: 'b' + (i + 1), name: `Beat ${i + 1}`, start: i * P.duration / n, end: (i + 1) * P.duration / n, status: 'planned', source: 'drawn', morph: i > 0, pick: 'A', idea: '', words: [], in: '', out: '', look: {}, drafts: {} }));
  await saveBeats(); setMode('story'); toast(`<b class="h">${n} blank beats</b>One every ${br.toFixed(1)} s (2 bars at ${P.bpm} BPM). Press Edit on a card to write it.`); };

/* ---------- Storyboard: edit, add, delete, build ---------- */
async function saveBeats() { try { keepVersion(await API('/api/beats', { beats: P.beats })); if (!BUILT) { P.duration = P.beats[P.beats.length - 1].end; keepVersion(await API('/api/brief', { length: P.duration })); } renderTop(); } catch (e) { toast('<b class="h">Storyboard not saved</b>' + esc(e.message)); } }
$('#v-story .vhead .sp').insertAdjacentHTML('afterend', `<button class="btn" id="sbClaude">Redo beats</button><button class="btn blue pri" id="sbBuild">${BUILT ? 'Rebuild the film' : 'Build the film'}</button>`);
$('#sbClaude').onclick = redoBeats;
$('#sbBuild').onclick = () => { const empty = P.beats.filter(b => !b.idea).length;
  if (empty && !confirm(`${empty} beat(s) have no idea yet. Build anyway?`)) return; startJob('build'); };
let editing = null;
const _renderStory = renderStory;
renderStory = () => { _renderStory();
  $$('#cards .card').forEach(c => { const i = +c.dataset.i, b = P.beats[i];
    if (editing === i) { $('.c-body', c).outerHTML = `<form class="bedit" data-i="${i}">
      <label>Name<input name="name" value="${esc(b.name)}" maxlength="60"></label>
      <label>Idea (you do X, Y visibly changes)<textarea name="idea" rows="2">${esc(b.idea)}</textarea></label>
      <label>Words on screen / spoken (locked)<input name="words" value="${esc(b.words.map(w => w[1]).join(' '))}"></label>
      <div class="r"><label>Source<select name="source">${['real asset', 'screen capture', 'drawn'].map(s => `<option ${b.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>Seconds<input name="dur" type="number" min="0.5" step="any" value="${+(b.end - b.start).toFixed(2)}" ${BUILT ? 'disabled title="Fixed once built"' : ''}></label></div>
      <div class="r"><button type="button" class="btn" data-del>Delete</button><button class="btn blue pri">Save</button></div></form>`; c.draggable = false; }
    else c.insertAdjacentHTML('afterbegin', `<span class="cbtns"><button class="edit ${b.locked ? 'on' : ''}" data-lock="${i}" title="${b.locked ? 'Locked: Claude may not change this beat. Click to unlock.' : 'Lock this beat: Claude may not change it, and MG Studio checks every new version against it.'}">${b.locked ? 'Locked' : 'Lock'}</button><button class="edit" data-edit="${i}">Edit</button><button class="edit" data-delete="${i}" title="Delete this board. You can undo it for a few seconds.">Delete</button></span>`);
    if (b.locked) c.classList.add('locked'); });
  if (!BUILT) $('#cards').insertAdjacentHTML('beforeend', '<button class="addbeat" id="addBeat">+ Add a beat</button>');
  $('#storySum').textContent += BUILT ? '' : ' Not built yet: write the beats, then Build the film.';
};
// Add / delete a board. Times stay contiguous: reflow() re-chains every start/end from the durations. Delete is saved at once and can be undone.
async function addBoardAt(i) {
  if (BUILT) return toast('<b class="h">The film is built</b>To add boards, start a new project or ask Claude in a Big note.');
  P.beats.splice(i, 0, { id: 'b' + Date.now().toString(36), name: 'New board', start: 0, end: bar(), status: 'planned', source: 'drawn', morph: i > 0, pick: 'A', idea: '', words: [], in: '', out: '', look: {}, drafts: {} });
  if (i === 0 && P.beats[1]) P.beats[1].morph = true;
  reflow(); editing = i; await saveBeats(); renderStory(); }
let undoT;
async function deleteBoard(i) {
  if (P.beats.length === 1) return toast('<b class="h">A film needs one board</b>');
  const [gone] = P.beats.splice(i, 1), first = i === 0 && P.beats[0] ? P.beats[0].morph : null; if (i === 0) P.beats[0].morph = false;
  reflow(); editing = null; await saveBeats(); renderStory();
  $('#undoBar')?.remove(); document.body.insertAdjacentHTML('beforeend', `<div id="undoBar" role="status"><span>Deleted "${esc(gone.name)}".</span><button class="btn" id="undoDel">Undo</button></div>`);
  clearTimeout(undoT); undoT = setTimeout(() => $('#undoBar')?.remove(), 15000);
  $('#undoDel').onclick = async () => { clearTimeout(undoT); $('#undoBar')?.remove(); if (i === 0 && first != null) P.beats[0].morph = first;
    P.beats.splice(Math.min(i, P.beats.length), 0, gone); reflow(); await saveBeats(); renderStory(); toast(`<b class="h">Brought back "${esc(gone.name)}"</b>`); }; }
window.__boards = { add: addBoardAt, del: deleteBoard, save: () => saveBeats() };
$('#cards').addEventListener('click', async e => {
  const ed = e.target.closest('[data-edit]'); if (ed) { e.stopPropagation(); editing = +ed.dataset.edit; return renderStory(); }
  const lk = e.target.closest('[data-lock]'); if (lk) { e.stopPropagation(); const b = P.beats[+lk.dataset.lock]; b.locked = !b.locked; await saveBeats(); renderStory();
    return toast(b.locked ? `<b class="h">"${esc(b.name)}" is locked</b>Every Claude pass is told to leave it alone, and each new version is compared frame by frame with the last one.` : `<b class="h">"${esc(b.name)}" unlocked</b>`); }
  const at = e.target.closest('[data-addat]'); if (at) { e.stopPropagation(); return addBoardAt(+at.dataset.addat); }
  if (e.target.closest('#addBeat')) { e.stopPropagation(); return addBoardAt(P.beats.length); }
  const dl = e.target.closest('[data-delete]'); if (dl) { e.stopPropagation(); return deleteBoard(+dl.dataset.delete); }
  if (e.target.closest('.bedit')) { e.stopPropagation(); if (e.target.closest('[data-del]')) deleteBoard(+e.target.closest('.bedit').dataset.i); return; }
}, true);
$('#cards').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, i = +f.dataset.i, b = P.beats[i], v = n => f.elements[n].value;
  b.name = v('name').trim() || b.name; b.idea = v('idea').trim(); b.source = v('source');
  const ws = v('words').trim().split(/\s+/).filter(Boolean); b.words = ws.map((w, k) => [+(b.start + (b.end - b.start) * k / Math.max(1, ws.length)).toFixed(2), w]);
  if (!BUILT) { b.end = b.start + Math.max(.5, +v('dur') || 2); reflow(); }
  editing = null; await saveBeats(); renderStory(); toast(`<b class="h">Saved "${esc(b.name)}"</b>`); });

/* ---------- Claude jobs ---------- */
const JOBS = { fix: 'fixing your notes', storyboard: 'writing the storyboard', build: 'building the film', style: 'learning your style', render: 'rendering', reflow: 'making the new size', chat: 'working on your message', feedback: 'reading your feedback', assets: 'grabbing brand assets', beat: 'rebuilding one board' };
const money = c => c == null ? '' : c < .01 ? '<$0.01' : '$' + c.toFixed(2);
const ENG = () => localStorage.getItem('mgEngine') || 'claude';
async function engineInfo() { try { return await API('/api/engines'); } catch { return { claude: true, codex: false }; } }
function planLine(u, g) { return u ? `Codex plan now: ${u.primary?.used ?? '?'}% of the 5-hour window, ${u.secondary?.used ?? '?'}% of the week. MG Studio refuses a Codex job above ${g[0]}% / ${g[1]}%.` : ''; }
async function startJob(kind, extra = {}) {
  await flushBrief();
  const pick = kind === 'storyboard' ? await askTune(kind) : await chooseEngine(JOBS[kind][0].toUpperCase() + JOBS[kind].slice(1), kind); if (!pick) return;
  try { const r = await API('/api/job', { kind, ...pick, ...extra }); showJob(r.job); toast(`<b class="h">${pick.engine === 'codex' ? 'Codex' : 'Claude'} is ${JOBS[kind]}</b>The page updates by itself when it is done. You can keep working.`, 8000); } catch (e) { toast('<b class="h">Not started</b>' + esc(e.message)); } }
const STAGE = { storyboard: 'storyboard', beat: 'storyboard', build: 'build', reflow: 'build', style: 'build', assets: 'build', fix: 'edit', chat: 'edit' };
const STAGE_NAME = { storyboard: 'Storyboard', build: 'Build', edit: 'Edits and chat' }, PRESET = { draft: 'sonnet', polish: 'opus' };
const tuneOf = stage => { try { return JSON.parse(localStorage.getItem('mgTune.' + stage)) || {}; } catch { return {}; } };
window.__tuneOf = tuneOf;
const PLAN_NAME = { pro: 'Pro', max5x: 'Max 5x', max20x: 'Max 20x' }, planSel = () => localStorage.getItem('mgPlan') || 'pro';
// measured % (on the plan in cost-model.json) scaled to the plan the user picked; 0 means under the 0.1% the logs can show
const pctTxt = (est, five, week) => { const s = est.planScale || { pro: 5, max5x: 1, max20x: .25 }, k = (s[planSel()] || 1) / (s[est.basis || 'max5x'] || 1), f = v => v > 0 ? '+' + +(v * k).toFixed(1) + '%' : 'under ' + +(0.1 * k).toFixed(1) + '%';
  return `${f(week)} of the weekly limit · ${f(five)} of the 5-hour limit`; };
const planPick = id => `<label>Claude plan <select id="${id}">${Object.entries(PLAN_NAME).map(([v, l]) => `<option value="${v}" ${v === planSel() ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
Object.assign(window, { __pctTxt: pctTxt, __planPick: planPick, __planSel: planSel, __PLAN_NAME: PLAN_NAME });
// save = settings only (chat chip): stores the stage's model/effort without starting a job
async function chooseEngine(title, kind, save = false) {
  const [est, eng] = await Promise.all([API('/api/estimate?kind=' + kind).catch(() => ({})), engineInfo()]);
  const stage = STAGE[kind] || 'build', saved = tuneOf(stage);
  const fmtEst = e => !e ? 'no measured run yet' : e.plan != null ? `about +${e.plan}% of the Codex 5-hour window and ${e.mins} min (measured on ${e.n})` : e.cost != null ? `about ${money(e.cost)} and ${e.mins} min (measured on ${e.n} run${e.n === 1 ? '' : 's'})` : `${e.mins} min (measured on ${e.n})`;
  const sp = est.spent || {}, spLine = () => ['storyboard', 'build', 'edit'].map(s => { const x = sp[s];
    return `<b>${STAGE_NAME[s]}</b> ${x ? `${x.five != null ? pctTxt(est, x.five, x.week) + ' · ' : ''}${x.codex5h && !x.cost ? '+' + x.codex5h + '% Codex 5 h' : money(x.cost) || '$0'} · ${x.mins.toFixed(1)} min · ${x.runs} run${x.runs === 1 ? '' : 's'} · ${esc(x.last || '')}` : 'not yet'}`; }).join('<br>');
  const paintPlan = () => { $('#jobSpent').innerHTML = `${planPick('jtPlan')}<br><b>This job (estimate):</b> ${est.pct ? pctTxt(est, est.pct.five, est.pct.week) : 'not measured yet'}<br><br>This project so far (${PLAN_NAME[planSel()]}):<br>${spLine()}`;
    $('#jtPlan').onchange = e => { localStorage.setItem('mgPlan', e.target.value); paintPlan(); }; };
  const dlg = $('#jobDlg');
  const paint = (mode, model, effort) => { const cx = ($('#jobDlg [name=je]:checked')?.value || ENG()) === 'codex';
    mode ||= $('#jobDlg [name=jm]:checked')?.value || saved.mode || 'polish';
    model ||= PRESET[mode]; effort = cx ? (effort && effort !== 'max' ? effort : mode === 'draft' ? 'low' : 'high') : effort || '';
    $('#jobModes').innerHTML = [['draft', 'Draft', cx ? 'Codex, low reasoning. Fast first pass.' : 'Sonnet. Cheaper, good for a first pass.', cx ? est.codexDraft : est.draft],
      ['polish', 'Polish', cx ? 'Codex, high reasoning.' : 'Opus. Best quality, uses more of your plan.', cx ? est.codexPolish : est.polish]]
      .map(([m, l, d, x]) => `<label class="jopt"><input type="radio" name="jm" value="${m}" ${m === mode ? 'checked' : ''}><span><b>${l}</b> ${d}<em>${fmtEst(x)}</em></span></label>`).join('')
      + `<div class="row" style="margin-top:8px"><label ${cx ? 'hidden' : ''}>Model <select id="jtModel">${['haiku', 'sonnet', 'opus'].map(m => `<option value="${m}" ${m === model ? 'selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select></label>
        <label>Effort <select id="jtEffort">${(cx ? [] : [['', 'Default']]).concat((cx ? ['low', 'medium', 'high', 'xhigh'] : ['low', 'medium', 'high', 'xhigh', 'max']).map(e => [e, e])).map(([v, l]) => `<option value="${v}" ${v === effort ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <p class="fine">With this choice: ${fmtEst(cx ? est['codex-' + effort] : est[model])}${cx ? '' : ' (any effort; effort changes it)'}.</p>`;
    $$('#jobDlg [name=jm]').forEach(r => r.onchange = () => paint(r.value));
    $('#jtModel').onchange = $('#jtEffort').onchange = () => paint(mode, $('#jtModel').value, $('#jtEffort').value);
    $('#jobNote').textContent = cx ? planLine(eng.codexUsage, eng.guard) : 'Claude costs are API-equivalent dollars from past runs on this PC; on a Claude plan they come out of your session limit.'; };
  $('#jobBody').innerHTML = `<h3>${esc(title)}</h3>
    <div class="row" style="margin-bottom:10px" role="radiogroup" aria-label="Engine"><label class="chip"><input type="radio" name="je" value="claude" ${ENG() === 'claude' || !eng.codex ? 'checked' : ''}> Claude Code</label>
    <label class="chip" ${eng.codex ? '' : 'title="Codex CLI not found on this PC"'}><input type="radio" name="je" value="codex" ${eng.codex ? '' : 'disabled'} ${ENG() === 'codex' && eng.codex ? 'checked' : ''}> Codex (ChatGPT plan)</label></div>
    <div id="jobModes"></div><p class="fine" id="jobNote"></p><p class="fine" id="jobSpent"></p>${save ? `<p class="fine">Used for every ${STAGE_NAME[stage].toLowerCase()} job${stage === 'edit' ? ' and chat message' : ''} until you change it.</p>` : '<p class="fine">A version of the project is saved first, so you can undo the whole run.</p>'}`;
  paint(saved.mode, saved.model, saved.effort); paintPlan(); $$('#jobDlg [name=je]').forEach(r => r.onchange = () => { localStorage.setItem('mgEngine', r.value); paint(); });
  dlg.querySelector('.pri').textContent = save ? 'Save' : 'Start';
  dlg.showModal(); const go = await new Promise(ok => { dlg.onclose = () => ok(dlg.returnValue === 'go'); });
  if (!go) return null;
  const engine = $('#jobDlg [name=je]:checked').value, t = { mode: $('#jobDlg [name=jm]:checked').value, model: engine === 'codex' ? undefined : $('#jtModel').value, effort: $('#jtEffort').value || undefined };
  localStorage.setItem('mgTune.' + stage, JSON.stringify(t));
  return { engine, ...t }; }
// Go -> storyboard: one question first (what it uses now + estimate); Yes opens the full model/effort dialog
async function askTune(kind) {
  const [est, eng] = await Promise.all([API('/api/estimate?kind=' + kind).catch(() => ({})), engineInfo()]);
  const t = tuneOf(STAGE[kind]), mode = t.mode || 'polish', cx = ENG() === 'codex' && eng.codex, model = t.model || PRESET[mode];
  const label = cx ? `Codex, ${t.effort && t.effort !== 'max' ? t.effort : mode === 'draft' ? 'low' : 'high'} reasoning` : `${model[0].toUpperCase() + model.slice(1)}, ${t.effort || 'default'} effort`;
  const dlg = $('#jobDlg'), pri = dlg.querySelector('.pri');
  $('#jobBody').innerHTML = `<h3>Writing the storyboard</h3><p>Right now it uses <b>${esc(label)}</b>.</p>
    <p class="fine">Estimate on ${PLAN_NAME[planSel()]}: ${est.pct ? pctTxt(est, est.pct.five, est.pct.week) : 'not measured yet'}.</p><p>Change the model or effort first?</p>`;
  pri.insertAdjacentHTML('beforebegin', '<button class="btn" value="change" id="askChange">Yes, change</button>'); pri.textContent = 'No, start';
  dlg.showModal(); const v = await new Promise(ok => { dlg.onclose = () => ok(dlg.returnValue); }); $('#askChange').remove();
  if (v === 'change') return chooseEngine('Writing the storyboard', kind);
  return v === 'go' ? { engine: cx ? 'codex' : 'claude', mode, model: cx ? undefined : model, effort: t.effort } : null;
}
window.__tuneDlg = (stage = 'edit') => chooseEngine(`Model for ${STAGE_NAME[stage].toLowerCase()}`, { storyboard: 'storyboard', build: 'build', edit: 'fix' }[stage], true);
['/usage-ui.js', '/schedule.js'].forEach(src => document.body.appendChild(Object.assign(document.createElement('script'), { src })));
window.__startJob = startJob;
// the reference picker (same tabs as the Brief) in any box; done(ref) fires when the user picks, adds or uploads one
window.__refPicker = (host, done) => { pick = { host, done }; return renderRef(); };
window.__refPickerStop = () => { pick = null; renderRef(); };
window.addEventListener('studio:chatjob', e => showJob(e.detail));
let lastJob = null, holdBeforeJob = false;
window.addEventListener('beforeunload', e => { if (window.__studioJobRunning) { e.preventDefault(); e.returnValue = 'Closing the window does NOT stop the job. The server keeps it running. Stopping the app server stops it.'; } });
function showJob(j) { const el = $('#jobpill'); if (!j || j.dir !== P.dir) { window.__studioJobRunning = false; window.dispatchEvent(new CustomEvent('studio:job', { detail: null })); return el.classList.remove('on'); }
  window.__studioJobRunning = j.running && j.engine !== 'local'; window.dispatchEvent(new CustomEvent('studio:job', { detail: j }));
  if (j.running) { if (!lastJob?.running) holdBeforeJob = !!window.__holdReload; window.__holdReload = true; }
  else if (lastJob?.running && !document.querySelector('#refDlg[open]') && !document.querySelector('#claudeMessage')?.value) window.__holdReload = holdBeforeJob;
  el.classList.add('on'); el.classList.toggle('done', !j.running && j.code === 0); el.classList.toggle('fail', !j.running && j.code !== 0);
  const who = j.engine === 'local' ? 'HyperFrames' : j.engine === 'codex' ? 'Codex' : 'Claude', bill = j.plan ? ` · Codex plan ${j.plan.h5[0]}% → ${j.plan.h5[1]}%` : j.cost != null ? ' · ' + money(j.cost) : '';
  $('#jobtxt').textContent = j.running ? `${who}: ${JOBS[j.kind]} · ${j.mins} min` : j.code === 0 ? `${j.kind} done · ${j.mins} min${bill}` : `${j.kind} stopped. Your files are saved.`;
  if (j.continued) $('#jobtxt').textContent += ` · continued in a fresh session (${j.continued})`;
  if (j.interrupted) $('#jobtxt').textContent = 'Job interrupted when the app server stopped. Your files are saved.';
  $('#jobstop').hidden = !j.running; el.title = j.running ? 'Closing the window does NOT stop the job. The server keeps it running. Stopping the app server stops it.' : `${j.tail || ''}\nLog: ${j.log}`;
  if (lastJob && lastJob.running && !j.running && j.code === 0) { if (j.kind === 'render') toast(`<b class="h">Render done</b>${esc(j.output)}`, 12000); else if (!document.querySelector('#claudeMessage')?.value && !document.querySelector('#refDlg[open]')) setTimeout(() => location.reload(), 1200); }
  lastJob = j; }
$('#jobstop').onclick = async () => { if (confirm('Stop this job? Files it wrote so far stay.')) showJob((await API('/api/job/stop', {})).job); };
setInterval(async () => { try { showJob((await API('/api/version')).job); } catch {} }, 3000);
API('/api/version').then(r => showJob(r.job)).catch(() => {});

/* ---------- start mode ---------- */
const want = new URLSearchParams(location.search).get('mode');
if (want) { history.replaceState(null, '', '/'); setMode(want === 'edit' && !BUILT ? 'story' : want); }
else if (!BUILT) setMode(P.beats.length > 1 ? 'story' : 'brief');
})();
