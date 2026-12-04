/* MG Studio Brief, design D "Checklist cards" (creator's pick 3 Dec). Six step cards; each opens a bottom sheet with only that step.
   The fields themselves stay the ones projects.js already wires to /api/brief, /api/ref, /api/styles, /api/assets, /api/voice,
   /api/costmodel and startJob: this file only MOVES them into the steps, so no endpoint logic is duplicated. Loaded after projects.js. */
(() => {
if (!location.protocol.startsWith('http') || window.__NOPROJECT || !$('#v-brief') || !$('#makeGrid')) return;
const B = P.brief, KEY = 'mgBriefDone:' + (P.dir || P.name);
const flags = JSON.parse(localStorage.getItem(KEY) || '{}');
const saveFlags = () => localStorage.setItem(KEY, JSON.stringify(flags));
const post = (o) => fetch('/api/brief', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectDir: P.dir, ...o }) }).then(r => r.json()).then(r => { if (r.version) P.version = r.version; return r; });

document.head.insertAdjacentHTML('beforeend', `<style>
#v-brief .brief{display:none}
#v-brief .bc-wrap{max-width:1240px;margin:0 auto;padding:30px 28px 40px}
.bc-hero{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:26px}
.bc-hero h2{margin:0;font-size:34px;letter-spacing:-.02em;font-weight:700!important}.bc-hero p{margin:6px 0 0;color:var(--muted);font-size:15.5px}
.bc-meter{text-align:right;font-size:13px;color:var(--muted)}.bc-meter b{color:var(--ink);font-weight:600}
.bc-dots{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}.bc-dots i{width:34px;height:5px;border-radius:3px;background:rgba(255,255,255,.09);transition:background .4s}.bc-dots i.on{background:linear-gradient(90deg,#FF8A4C,#E8471A)}
.bc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.bc{position:relative;display:flex;flex-direction:column;text-align:left;min-height:270px;padding:24px;border-radius:18px!important;border:1px solid rgba(255,255,255,.08)!important;background:rgba(20,19,22,.5);backdrop-filter:blur(8px);color:var(--ink);font:inherit;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 22px 50px rgba(0,0,0,.35)!important;cursor:pointer;transition:transform .35s cubic-bezier(.2,.7,.2,1),border-color .3s,background .3s;overflow:hidden}
.bc:hover{transform:translateY(-3px);border-color:rgba(255,255,255,.16)!important}.bc:focus-visible{outline:2px solid #FF6A2B;outline-offset:3px}
.bc-top{display:flex;justify-content:space-between;align-items:flex-start}
.bc-ic{width:60px;height:60px;border-radius:16px;display:grid;place-items:center;color:#F3C6AE;background:radial-gradient(circle at 30% 20%,rgba(255,138,76,.22),rgba(255,106,43,.05) 70%);border:1px solid rgba(255,138,76,.22)!important;transition:all .4s}
.bc-num{font-size:13px;color:#6f6862;letter-spacing:.12em}
.bc h3{margin:auto 0 6px;font-size:23px;font-weight:650!important}
.bc p{margin:0;color:var(--muted);font-size:14px;line-height:1.45;min-height:2.9em}
.bc-st{display:flex;align-items:center;gap:8px;margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08)!important;font-size:14px;color:#cfc7bf}
.bc-st i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.2);flex:none}.bc-st span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bc-st em{margin-left:auto;font-style:normal;color:#6f6862;font-size:13px;flex:none;transition:color .2s,transform .2s}.bc:hover .bc-st em{color:#FF9D6E;transform:translateX(3px)}
.bc-ok{position:absolute;right:20px;top:20px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(160deg,#FF8A4C,#E8471A);transform:scale(0);transition:transform .45s cubic-bezier(.3,1.6,.5,1)}
.bc.started .bc-st i{background:#FFB48E}
.bc.done{border-color:rgba(255,106,43,.45)!important;background:linear-gradient(170deg,rgba(255,106,43,.1),rgba(20,19,22,.5) 55%)}
.bc.done .bc-ok{transform:scale(1)}.bc.done .bc-num{opacity:0}.bc.done .bc-ic{background:linear-gradient(160deg,#FF8A4C,#E8471A);color:#111;border-color:transparent!important}
.bc.done .bc-st i{background:#FF6A2B;box-shadow:0 0 0 3px rgba(255,106,43,.2)!important}
.bc.locked{cursor:not-allowed;opacity:.62}.bc.locked:hover{transform:none}.bc.locked .bc-ic{color:#7d766f;background:rgba(255,255,255,.03)}
.bc.ready{border-color:rgba(255,106,43,.6)!important;background:linear-gradient(160deg,rgba(255,138,76,.2),rgba(232,71,26,.08) 60%,rgba(20,19,22,.5));animation:bcBreathe 3.2s ease-in-out infinite}
.bc.ready .bc-ic{background:linear-gradient(160deg,#FF8A4C,#E8471A);color:#111}.bc.ready .bc-st em{color:#FFB48E}
@keyframes bcBreathe{50%{filter:drop-shadow(0 0 22px rgba(255,106,43,.25))}}
.bc-foot{margin-top:22px;text-align:center;color:#7d766f;font-size:13px}
#bcScrim{position:fixed;inset:0;background:rgba(5,5,6,.55);backdrop-filter:blur(5px);opacity:0;pointer-events:none;transition:opacity .4s;z-index:40}
#bcScrim.on{opacity:1;pointer-events:auto}
#bcSheet{position:fixed;left:50%;bottom:0;width:min(1180px,94vw);max-height:min(84vh,780px);transform:translate(-50%,104%);transition:transform .55s cubic-bezier(.2,.8,.2,1),visibility 0s .55s;visibility:hidden;z-index:41;display:flex;flex-direction:column;
 border-radius:22px 22px 0 0;border:1px solid rgba(255,255,255,.1)!important;border-bottom:0;background:rgba(18,17,20,.96);backdrop-filter:blur(20px);box-shadow:0 -30px 80px rgba(0,0,0,.6)!important}
#bcSheet.on{transform:translate(-50%,0);visibility:visible;transition:transform .55s cubic-bezier(.2,.8,.2,1)}
.bc-grip{width:44px;height:5px;border-radius:3px;background:rgba(255,255,255,.16);margin:10px auto 0}
.bc-head{display:flex;align-items:center;gap:16px;padding:14px 30px 18px;border-bottom:1px solid rgba(255,255,255,.08)!important}
.bc-head .bc-ic{width:48px;height:48px;border-radius:14px}
.bc-head small{display:block;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8a837c}.bc-head h3{margin:2px 0 0;font-size:24px}
.bc-x{margin-left:auto;width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.08);background:none;color:var(--muted);cursor:pointer;display:grid;place-items:center}.bc-x:hover{color:var(--ink)}
.bc-body{flex:1;overflow-y:auto;padding:24px 30px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.12) transparent}
.bc-step{display:grid;grid-template-columns:1fr 1fr;gap:6px 28px;align-content:start}.bc-step[hidden]{display:none}.bc-step>.full{grid-column:1/-1}
.bc-step .f{margin-bottom:18px}.bc-step .f label,.bc-step .flab{font-size:14px;font-weight:600}
.bc-step[data-step="1"],.bc-step[data-step="2"]{grid-template-columns:1fr}
.bc-step[data-step="2"]>*{max-width:780px;width:100%;justify-self:center}
.bc-step textarea#b-script{min-height:200px}
#bcBody textarea#b-line{box-sizing:border-box;width:100%;min-height:96px;font:inherit;font-size:15px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:12px 14px;resize:vertical}
.bc-tog{display:inline-flex;align-items:center;gap:10px;cursor:pointer;border:0;background:none;padding:0;color:var(--ink);font:inherit;font-size:14px}
.bc-tog b{width:42px;height:24px;border-radius:999px;background:rgba(255,255,255,.12);position:relative;transition:background .2s}.bc-tog b::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#F3EEE9;transition:transform .2s}
.bc-tog[aria-pressed="true"] b{background:linear-gradient(#FF8A4C,#E8471A)}.bc-tog[aria-pressed="true"] b::after{transform:translateX(18px)}
.bc-step details summary{cursor:pointer;color:var(--muted);font-size:13px;margin-bottom:10px}
.bc-sum{display:grid;gap:0}.bc-sum div{font-size:14px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08)!important;display:flex;justify-content:space-between;gap:10px}
.bc-sum span{color:var(--muted)}.bc-sum b{font-weight:500;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:340px}
.bc-tip{margin-top:12px;border-radius:12px;padding:12px 14px;background:rgba(255,106,43,.07);border:1px solid rgba(255,106,43,.22)!important;font-size:14px;color:#E9DCD3}
.bc-go{display:flex;gap:10px;align-items:center;margin-top:16px}.bc-go #makeGrid{flex:1;justify-content:center;text-align:center;padding:16px!important;font-size:17px!important;border-radius:14px}
.bc-step #briefCosts{margin-top:0}
.bc-foot2{display:flex;align-items:center;gap:12px;padding:16px 30px;border-top:1px solid rgba(255,255,255,.08)!important}
.bc-foot2 span{margin-left:auto;font-size:13px;color:#8a837c}
@media(max-width:1100px){.bc-grid{grid-template-columns:repeat(2,1fr)}.bc-step{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.bc,.bc-ok,#bcSheet,#bcScrim{transition:none}.bc.ready{animation:none}}
</style>`);

const SV = (d, w = 30) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CHK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="3.2" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const LOCK = '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>';
const STEPS = [
  { t: 'The film', d: 'Name, the film in one line, who it is for, product link.', ic: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 8l2.5-4.5h15L18 8M8.5 3.5L6 8M14 3.5L11.5 8"/>' },
  { t: 'The look', d: 'Films you like, and what you like in each of them.', ic: '<rect x="3" y="5" width="13" height="10" rx="2"/><path d="M8 19h11a2 2 0 0 0 2-2V9"/><path d="M8.5 8.2v3.6L11.5 10z" fill="currentColor"/>' },
  { t: 'Your stuff', d: 'Images, clips, slogans, facts, numbers. Optional.', ic: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13h5"/>' },
  { t: 'Voice and words', d: 'Voice, your script, captions and music.', ic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>' },
  { t: 'Size and length', d: 'How long the film runs, and its shape.', ic: '<rect x="2.5" y="7" width="13" height="8" rx="1.5"/><rect x="17.5" y="4" width="4" height="15" rx="1.2"/><path d="M5 19h8"/>' },
  { t: 'Go', d: 'Check your brief and the cost, then start.', ic: '<path d="M8 5.5v13l10.5-6.5z"/>' }];

/* ---- build the page: hero + six cards + one sheet, then move the wired fields into the steps ---- */
const view = $('#v-brief'), pad = $('.pad', view);
pad.insertAdjacentHTML('beforeend', `<div class="bc-wrap"><div class="bc-hero"><div><h2>Director's brief</h2><p>Six steps, any order. Steps 1 and 2 are all Claude needs to start.</p></div><div class="bc-meter" id="bcMeter"></div></div>
  <div class="bc-grid" id="bcGrid"></div><div class="bc-foot">Everything saves as you type. Open a card again to change it.</div></div>
  <div id="bcScrim"></div>
  <section id="bcSheet" role="dialog" aria-modal="true" aria-labelledby="bcTitle"><div class="bc-grip"></div>
   <div class="bc-head"><div class="bc-ic" id="bcIc"></div><div><small id="bcK"></small><h3 id="bcTitle"></h3></div><button class="bc-x" data-bcclose aria-label="Close">${SV('<path d="M6 6l12 12M18 6L6 18"/>', 14)}</button></div>
   <div class="bc-body" id="bcBody">${STEPS.map((_, i) => `<div class="bc-step" data-step="${i}" hidden></div>`).join('')}</div>
   <div class="bc-foot2"><button class="btn" data-bcclose>Back to steps</button><span id="bcReq"></span><button class="btn blue pri" id="bcDone">Done</button></div></section>`);
$('.vhead', view).hidden = true;
const step = i => $(`.bc-step[data-step="${i}"]`), fOf = s => $(s).closest('.f');
const put = (i, ...els) => els.filter(Boolean).forEach(e => step(i).append(e));
const wrapF = (html) => { const d = document.createElement('div'); d.className = 'f'; d.innerHTML = html; return d; };

// 1 The film
const nameF = wrapF(`<label for="b-name">Name</label><input type="text" id="b-name" maxlength="80" value="${esc(P.name || '')}">`);
put(0, nameF, fOf('#b-who'), fOf('#b-line'), fOf('#b-url'));
const lineEl = $('#b-line'); if (lineEl.tagName === 'INPUT') { const ta = document.createElement('textarea'); ta.id = 'b-line'; ta.rows = 3; ta.value = lineEl.value; ta.placeholder = 'Example: A dark desk wakes up and builds a whole launch film by itself.'; lineEl.replaceWith(ta);
  ta.addEventListener('input', () => lineEl.dispatchEvent(new Event('input'))); Object.defineProperty(lineEl, 'value', { get: () => ta.value, set: v => { ta.value = v; } }); }
$('#b-who').placeholder = 'Example: YouTube creators who never opened After Effects';
$('#grab').closest('.f').insertAdjacentHTML('beforeend', '<p class="fine" style="margin:6px 0 0">Claude grabs the logo, colours and real screens from this link when it writes the storyboard.</p>');
let nameT; $('#b-name').oninput = e => { P.name = e.target.value; $('#pname').textContent = P.name; clearTimeout(nameT); nameT = setTimeout(() => post({ name: P.name.trim() || 'Untitled film' }), 300); };
// 2 The look
fOf('#b-ref').hidden = true; put(1, $('#style'));
// 3 Your stuff
put(2, $('#assets'));
// 4 Voice and words: voice + its box on the left, script on the right, captions + music under the voice
const voiceF = $('#v-brief [data-group="voice"]').closest('.f'), soundF = wrapF(`<span class="flab">Captions and music</span>
  <button class="bc-tog" id="bcCaptions" aria-pressed="${B.captions !== false}"><b></b>Word-by-word captions</button>
  <button class="bc-tog" id="bcSfx" aria-pressed="${B.sfx !== false}" style="margin-top:8px"><b></b>Sound effects on the motion (whooshes, clicks)</button>
  <div class="row" data-bcmusic style="margin-top:12px">${[['auto', 'Music: automatic'], ['file', 'My file'], ['none', 'No music']].map(([v, l]) => `<button class="chip" data-v="${v}" aria-pressed="${(B.music || 'auto') === v}">${l}</button>`).join('')}</div>
  <p class="fine" id="bcMusicTip" style="margin:8px 0 0"></p>`);
const vBox = $('#voiceBox'), left = document.createElement('div'); vBox.style.gridColumn = 'auto'; left.append(voiceF, vBox, soundF);
put(3, left, fOf('#b-script'));
$('#bcSfx').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); B.sfx = on; post({ brief: { sfx: on } }); };
$('#bcCaptions').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); B.captions = on; post({ brief: { captions: on } }); };
const musicTip = () => $('#bcMusicTip').textContent = { auto: 'Claude adds a background track that fits the style (needs music set up in Setup check).', file: 'Drop your music file in step 3, Your stuff. Claude uses it.', none: 'A silent film. You can add music later in your editor.' }[B.music || 'auto'];
$$('[data-bcmusic] .chip').forEach(c => c.onclick = () => { B.music = c.dataset.v; $$('[data-bcmusic] .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); musicTip(); post({ brief: { music: B.music } }); });
musicTip();
// caption design: the look Claude builds the captions in (server.mjs turns the id into exact rules, incl. 9:16 safe zones)
const CAPS = [['pop', 'Bold pop', 'Big bold words, the spoken word pops orange'], ['karaoke', 'Karaoke', 'One line, the spoken word lights up'],
  ['boxed', 'Boxed', 'Each word on its own dark box'], ['clean', 'Clean subtitle', 'Small white line, film style'], ['glow', 'Glow', 'One soft glowing word at a time']];
const capWords = id => id === 'glow' ? '<i>FILM</i>' : id === 'clean' ? 'make the <i>film</i>' : `MAKE <i>THE</i> FILM`;
document.head.insertAdjacentHTML('beforeend', `<style>
.bc-caps{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:12px;margin-top:6px}
.bc-cap{border:1px solid rgba(255,255,255,.1)!important;border-radius:12px;background:rgba(0,0,0,.3);padding:8px;cursor:pointer;color:var(--ink);font:inherit;text-align:left}
.bc-cap[aria-pressed="true"]{border-color:#FF6A2B!important;box-shadow:0 0 0 2px rgba(255,106,43,.3)!important}
.bc-cap .fr{display:flex;gap:6px;align-items:flex-end}.bc-cap .fr div{position:relative;background:radial-gradient(circle at 50% 30%,#3a2a22,#121014);border-radius:5px;overflow:hidden}
.bc-cap .fr div{flex:none}.bc-cap .w{width:124px;height:70px}.bc-cap .t{width:40px;height:71px}
.bc-cap b{display:block;font-size:13px;margin-top:6px}.bc-cap small{display:block;color:var(--muted);font-size:11.5px;line-height:1.3}
.cp{position:absolute;left:4%;right:4%;text-align:center;line-height:1.1;font-family:"Segoe UI",system-ui,sans-serif}
.w .cp{bottom:12%;font-size:10.5px}.t .cp{top:58%;font-size:6.5px}
.cp-pop{font-weight:900;color:#fff;text-shadow:0 1px 2px #000}.cp-pop i{font-style:normal;color:#FF8A4C;font-size:1.25em}
.cp-karaoke{font-weight:700;color:rgba(255,255,255,.55)}.cp-karaoke i{font-style:normal;color:#fff;background:#E8471A;border-radius:2px;padding:0 1px}
.cp-boxed{font-weight:800;color:#fff;word-spacing:1px}.cp-boxed{background:none}.cp-boxed span{background:#000;padding:0 2px;border-radius:2px}.cp-boxed i{font-style:normal;background:#000;color:#FFB48E;padding:0 2px;border-radius:2px}
.cp-clean{font-weight:500;color:#fff;font-size:.8em!important;text-shadow:0 1px 2px #000}.cp-clean i{font-style:normal}
.cp-glow{font-weight:800;color:#FFE2D2;text-shadow:0 0 4px #FF6A2B,0 0 9px #FF6A2B;letter-spacing:.05em}.cp-glow i{font-style:normal}
</style>`);
const capF = wrapF(`<span class="flab">Caption design <small style="font-weight:400;color:var(--muted)">how the words look in 16:9 and in 9:16 Shorts / Reels</small></span><div class="bc-caps" id="bcCaps">${CAPS.map(([id, n, d]) => {
  const txt = id === 'boxed' ? '<span>MAKE</span> <i>THE</i> <span>FILM</span>' : capWords(id);
  return `<button class="bc-cap" data-cap="${id}" aria-pressed="${(B.captionStyle || 'pop') === id}"><div class="fr"><div class="w"><span class="cp cp-${id}">${txt}</span></div><div class="t"><span class="cp cp-${id}">${txt}</span></div></div><b>${n}</b><small>${d}</small></button>`; }).join('')}</div>`);
put(3, capF); capF.classList.add('full');
const capShow = () => capF.hidden = B.captions === false; capShow();
$('#bcCaptions').addEventListener('click', () => setTimeout(capShow, 0));
$$('#bcCaps .bc-cap').forEach(c => c.onclick = () => { B.captionStyle = c.dataset.cap; $$('#bcCaps .bc-cap').forEach(x => x.setAttribute('aria-pressed', x === c)); post({ brief: { captionStyle: B.captionStyle } }); });
// 5 Size and length (BPM folded under Advanced)
const adv = document.createElement('details'); adv.className = 'full'; adv.innerHTML = '<summary>Advanced: music beat (BPM)</summary>'; adv.append(fOf('#b-bpm'), $('#bpmInfo'));
put(4, $('#v-brief [data-group="length"]').closest('.f'), $('#v-brief [data-group="format"]').closest('.f'), adv);
// 6 Go: summary + real cost table + the existing start buttons
const sumBox = document.createElement('div'); sumBox.innerHTML = '<span class="flab">Your brief</span><div class="bc-sum" id="bcSum"></div><div class="bc-tip">Tip: render a draft, fix everything, render 4K last.</div><div class="bc-go" id="bcGo"></div>';
const costBox = document.createElement('div'); costBox.append($('#briefCosts'));
put(5, sumBox, costBox); $('#bcGo').append($('#makeGrid'), $('#blankGrid'));

/* ---- state ---- */
const refsN = () => (B.references || []).length || (B.refPick || B.refFile || B.refUrl ? 1 : 0);
let assetsN = 0;
const NEED = [() => $('#b-line').value.trim() && $('#b-who').value.trim(), () => refsN(), () => 1, () => 1, () => 1, () => 0];
const WHY = ['Write the one line and who it is for', 'Pick at least one reference', '', '', '', ''];
const done = i => [() => NEED[0](), () => refsN() > 0, () => assetsN > 0 || flags[2], () => flags[3] || !!B.voice, () => flags[4] || !!P.built, () => 0][i]();
const unlocked = () => !!(done(0) && done(1));
const voiceTxt = () => ({ record: 'Your recorded voice', generate: 'Generated voice', none: 'No voice' })[B.voice] || 'No voice yet';
const lenTxt = () => B.lengthMode === 'script' ? 'Follows my script' : `${Math.round(P.duration)} s`;
const fmtTxt = () => P.width > P.height ? '16:9' : P.width < P.height ? '9:16' : '1:1';
function status(i) {
  const n = refsN();
  return [done(0) ? `${P.name || 'Untitled'} · ready` : ($('#b-line').value || $('#b-who').value) ? 'In progress' : 'Not started',
    n ? `${n} reference${n > 1 ? 's' : ''} picked` : 'Not started',
    assetsN ? `${assetsN} item${assetsN > 1 ? 's' : ''} added` : flags[2] ? 'Skipped, that is fine' : 'Optional',
    B.voice || flags[3] ? `${voiceTxt()} · captions ${B.captions === false ? 'off' : 'on'}` : 'Not started',
    `${lenTxt()} · ${fmtTxt()}${done(4) ? '' : ' (default)'}`,
    window.__studioJobRunning ? 'Claude is working...' : unlocked() ? 'Ready. See the cost and start' : 'Finish steps 1 and 2 to unlock'][i];
}
function cards() {
  $('#bcGrid').innerHTML = STEPS.map((s, i) => { const lock = i === 5 && !unlocked(), ready = i === 5 && unlocked(), d = i < 5 && done(i), st = status(i);
    return `<button class="bc${d ? ' done' : ''}${lock ? ' locked' : ''}${ready ? ' ready' : ''}${!d && /picked|added|progress|voice/i.test(st) ? ' started' : ''}" data-bcopen="${i}" ${lock ? 'aria-disabled="true"' : ''}>
      <div class="bc-top"><div class="bc-ic">${SV(lock ? LOCK : s.ic)}</div><span class="bc-num">0${i + 1}</span></div><h3>${s.t}</h3><p>${s.d}</p>
      <div class="bc-st"><i></i><span>${esc(st)}</span><em>${lock ? 'Locked' : i === 5 ? 'Start' : d ? 'Change' : 'Open'} &rarr;</em></div><div class="bc-ok">${CHK}</div></button>`; }).join('');
  const k = [0, 1, 2, 3, 4].filter(done).length;
  $('#bcMeter').innerHTML = `<b>${k} of 5</b> steps done<div class="bc-dots">${[0, 1, 2, 3, 4].map(i => `<i class="${done(i) ? 'on' : ''}"></i>`).join('')}</div>`;
}
function summary() {
  $('#bcSum').innerHTML = [['Name', P.name], ['The film', $('#b-line').value], ["Who it's for", $('#b-who').value], ['References', `${refsN()} picked`], ['Your stuff', assetsN ? `${assetsN} item(s)` : 'none'],
    ['Voice', voiceTxt()], ['Captions', B.captions === false ? 'off' : 'on'], ['Sound effects', B.sfx === false ? 'off' : 'on'], ['Music', { auto: 'automatic', file: 'my file', none: 'none' }[B.music || 'auto']], ['Size', `${lenTxt()} · ${fmtTxt()}`]]
    .map(([k, v]) => `<div><span>${k}</span><b title="${esc(v || '')}">${esc(v || '—')}</b></div>`).join('');
}
let open = -1;
function foot() { if (open < 0) return; const ok = !!NEED[open]();
  $('#bcDone').hidden = open === 5; $('#bcDone').disabled = !ok;
  $('#bcReq').textContent = ok ? (open === 2 && !assetsN ? 'Optional. Done skips it.' : '') : WHY[open];
  $('#bcDone').textContent = open < 4 && !done(open + 1) ? 'Done, next step' : 'Done'; }
function openStep(i) {
  if (i === 5 && !unlocked()) return;
  open = i; $$('.bc-step').forEach(s => s.hidden = +s.dataset.step !== i);
  $('#bcIc').innerHTML = SV(STEPS[i].ic, 24); $('#bcK').textContent = `Step ${i + 1} of 6`; $('#bcTitle').textContent = STEPS[i].t;
  if (i === 5) summary();
  if (i === 3 && !B.voice) $$('#v-brief [data-group="voice"] .chip').find(c => /generate/i.test(c.dataset.v))?.click();   // no voice picked yet: open ElevenLabs
  $('#bcBody').scrollTop = 0; foot(); $('#bcSheet').classList.add('on'); $('#bcScrim').classList.add('on');
  setTimeout(() => { const f = $('input:not([type=hidden]),textarea', step(i)); if (f && !f.value && f.offsetParent) f.focus({ preventScroll: true }); }, 450);
}
function closeStep() { $('#bcSheet').classList.remove('on'); $('#bcScrim').classList.remove('on'); open = -1; refresh(); }
async function refresh() { try { assetsN = (await (await fetch('/api/assets')).json()).assets.length; } catch {} cards(); }
$('#bcDone').onclick = () => { const i = open; flags[i] = true; saveFlags(); const next = i < 4 && !done(i + 1) ? i + 1 : -1; closeStep(); if (next >= 0) setTimeout(() => openStep(next), 520); };
view.addEventListener('click', e => { if (e.target.closest('[data-bcclose]') || e.target.id === 'bcScrim') closeStep(); const c = e.target.closest('[data-bcopen]'); if (c) openStep(+c.dataset.bcopen); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && open >= 0 && !document.querySelector('dialog[open]')) closeStep(); });
$('#bcBody').addEventListener('input', () => setTimeout(foot, 0)); $('#bcBody').addEventListener('click', () => setTimeout(foot, 400));
window.__briefStep = i => i == null ? closeStep() : openStep(i);   // tests and the intro open a step directly
refresh();
const want = new URLSearchParams(location.search).get('step'); if (want != null) openStep(+want);
})();
