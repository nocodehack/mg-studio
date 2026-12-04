/* story-look: creator pick 3 Dec 22:50. Cork wall (style 4) + focus viewer. Loaded after projects.js. */
(() => {
  const css = document.createElement('style');
  css.textContent = `
#v-story{--hand:"Segoe Print","Bradley Hand ITC","Comic Sans MS",cursive;--sb:#8f3a0c}
#v-story #cards{position:relative;display:grid;grid-template-columns:repeat(auto-fill,minmax(470px,1fr));gap:44px 34px;padding:34px 34px 40px;border-radius:14px;border:7px solid #3b2616;
 background:radial-gradient(circle at 20% 30%,rgba(255,170,100,.1),transparent 40%),radial-gradient(rgba(0,0,0,.35) 1px,transparent 1.5px) 0 0/7px 7px,radial-gradient(rgba(255,190,130,.1) 1px,transparent 1.5px) 3px 4px/11px 11px,#2a1c14;
 box-shadow:inset 0 0 60px rgba(0,0,0,.7)}
#v-story #cards .card{background:none;border:0;box-shadow:none;display:flex;flex-direction:row;align-items:flex-start;color:#2b1a10;cursor:pointer;border-radius:0}
#v-story #cards .card:hover{transform:none}
#v-story #cards .card.locked{outline:0}#v-story #cards .card.locked .ix{outline:3px solid #FF7A3D;outline-offset:2px}
#v-story .nt{border-radius:12px;position:relative;flex:0 0 44%;min-height:210px;padding:22px 14px 12px;background:linear-gradient(#ffd37a,#f7c25d);box-shadow:0 12px 20px rgba(0,0,0,.5);display:flex;flex-direction:column;transform:rotate(var(--r,-1.5deg));z-index:1;font-family:var(--hand)}
#v-story .card:nth-child(2n) .nt{background:linear-gradient(#ffb98f,#f29d6e)}#v-story .card:nth-child(3n) .nt{background:linear-gradient(#f3e0a6,#e8cd86)}
#v-story .card:nth-child(3n+1){--r:-2deg}#v-story .card:nth-child(3n+2){--r:1.6deg}#v-story .card:nth-child(3n){--r:-.8deg}
#v-story .nt h3{margin:0;font:700 18px var(--hand)!important;color:#2b1a10}#v-story .nt h3 small{display:block;font:600 13px var(--hand);opacity:.75}
#v-story .nt p{margin:6px 0;font:15px/1.3 var(--hand);flex:1;color:#2b1a10}
#v-story .nt .mv{font:700 13px/1.3 var(--hand);color:var(--sb);border-top:1.5px dashed rgba(43,26,16,.4);padding-top:6px}
#v-story .nt .no{position:absolute;left:-10px;top:-12px;width:34px;height:34px;border-radius:50%;background:#2b1a10;color:#ffd37a;font:700 17px var(--hand);display:grid;place-items:center;box-shadow:0 3px 8px #0008}
#v-story .pin{position:absolute;left:50%;top:-4px;width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff9a70,#c4311f);box-shadow:0 3px 5px #000a;z-index:3}
#v-story .ix{border-radius:14px;position:relative;flex:1;min-width:0;margin:34px 0 0 -3%;background:#fbf4e4;padding:9px;box-shadow:0 10px 18px rgba(0,0,0,.5);transform:rotate(calc(var(--r,-1.5deg)*-1.4));z-index:2;color:#2b1a10}
#v-story .ix:before{content:"";position:absolute;width:58px;height:18px;left:50%;top:-9px;margin-left:-29px;background:rgba(255,200,150,.7);transform:rotate(3deg);z-index:2}
#v-story .ix .c-still{border:1px solid rgba(43,26,16,.4);border-radius:10px;overflow:hidden}#v-story .ix .c-still svg,#v-story .ix .c-still img{border-radius:10px}
#v-story .ix .c-num,#v-story .ix .c-link,#v-story .ix .link{display:none}
#v-story .ix .c-body{padding:8px 2px 0;gap:6px}#v-story .ix .c-words,#v-story .ix .c-idea{display:none}
#v-story .ix .c-title h3{font-size:15px;color:#2b1a10}#v-story .ix .st{color:#6b3a1a;font-size:12px}#v-story .ix .st.approved{color:#1f5a1c}#v-story .ix .st.needs{color:#8f3a0c}
#v-story .ix .c-foot{border-color:rgba(43,26,16,.25);color:#6b3a1a;padding-top:6px}#v-story .ix .src,#v-story .ix .morph{color:#6b3a1a!important}
#v-story .ix .cbtns{position:static;margin-top:8px;flex-wrap:wrap}
#v-story .ix .cbtns .edit,#v-story .ix .bedit .btn{background:#fff;color:#2b1a10;border:1px solid rgba(43,26,16,.4);border-radius:6px;font-size:13px;padding:3px 10px}
#v-story .ix .cbtns .edit.on{background:#FF7A3D;color:#1a0d05;border-color:#8f3a0c}
#v-story .ix .bedit{padding:8px 0 0}#v-story .ix .bedit input,#v-story .ix .bedit textarea,#v-story .ix .bedit select{background:#fff;color:#2b1a10;border-color:rgba(43,26,16,.4)}#v-story .ix .bedit label{color:#6b3a1a}
#v-story .ix .bedit .btn.blue{background:#FF7A3D;color:#1a0d05}
#v-story #cards .addbeat{grid-column:1/-1;background:rgba(255,200,150,.12);border:2px dashed rgba(255,200,150,.5);color:#ffd9b8;border-radius:8px}
#toast.on{pointer-events:none!important}
#v-story #cards .card{position:relative;overflow:visible}
#v-story .plus{position:absolute;left:-33px;top:165px;width:30px;height:30px;padding:0;border-radius:50%;border:2px solid #3b2616;background:#FF7A3D;color:#1a0d05;font:700 20px/1 var(--hand);display:grid;place-items:center;cursor:pointer;z-index:6;box-shadow:0 3px 8px #000a;opacity:.55}
#v-story .plus:hover,#v-story .plus:focus-visible{opacity:1;transform:scale(1.12)}
#svw .rbwrap{margin-top:14px;border-top:1.5px dashed rgba(43,26,16,.35);padding-top:8px}#svw .rb .fine,#svw .rb small{color:#6b3a1a}#svw .rb .rbv{border-color:rgba(43,26,16,.3)}
#svw button.dl{color:#8f3a0c}
#svw .rb input[type=radio]{width:auto;flex:none;margin:0;accent-color:#FF7A3D}#svw .rb .rbo{display:flex;align-items:center;gap:8px}#svw .rb .rbo small{padding-left:26px;font-size:13px}#svw .rb{gap:6px}
#str{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0}
#svw{--hand:"Segoe Print","Bradley Hand ITC","Comic Sans MS",cursive;position:fixed;inset:0;z-index:900;background:rgba(8,6,5,.86);display:flex;align-items:center;justify-content:center;padding:24px}
#svw[hidden]{display:none}
#svw .pan{position:relative;width:min(1080px,100%);max-height:100%;overflow:auto;background:#fbf4e4;color:#2b1a10;border-radius:6px;box-shadow:0 30px 80px #000;padding:26px 30px 24px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:26px;font-family:var(--hand,sans-serif)}

#svw .fr{border:1px solid rgba(43,26,16,.45);aspect-ratio:16/9;overflow:hidden;background:#16140F;position:relative}#svw .fr svg{display:block;width:100%;height:100%}
#svw .fr .tm{z-index:2;position:absolute;right:8px;top:8px;background:rgba(0,0,0,.65);color:#fff;font:600 13px ui-monospace,monospace;padding:1px 7px;border-radius:6px}
#svw h2{font:700 26px var(--hand);margin:0 0 4px;color:#2b1a10}#svw .no{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#2b1a10;color:#ffd37a;font-size:19px;margin-right:10px;vertical-align:middle}
#svw .nt2{background:linear-gradient(#ffd37a,#f7c25d);padding:14px 16px;margin:12px 0;box-shadow:0 6px 12px rgba(0,0,0,.25);transform:rotate(-.8deg)}
#svw .nt2 p{margin:0;font:18px/1.4 var(--hand)}#svw .lb{font:700 12px var(--hand);letter-spacing:.06em;text-transform:uppercase;color:#8f3a0c;margin:12px 0 3px}
#svw .mvs{font:16px/1.4 var(--hand);color:#2b1a10;margin:0}
#svw .stt{display:inline-block;font:700 13px var(--hand);padding:2px 10px;border:1.5px solid #6b3a1a;border-radius:999px;color:#6b3a1a;margin-left:6px;vertical-align:middle}
#svw .stt.approved{color:#1f5a1c;border-color:#1f5a1c}#svw .stt.needs{color:#8f3a0c;border-color:#8f3a0c}
#svw .acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
#svw button{font:700 15px var(--hand);padding:8px 16px;border-radius:8px;border:1.5px solid #6b3a1a;background:#fff;color:#2b1a10;cursor:pointer}
#svw button:hover{background:#ffe9d2}#svw button.pri{background:#FF7A3D;color:#1a0d05;border-color:#8f3a0c}#svw button.pri:hover{background:#ff9150}
#svw button[aria-pressed=true].lk{background:#2b1a10;color:#ffd37a}
#svw .nav{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;border-top:1.5px dashed rgba(43,26,16,.35);padding-top:14px}
#svw .nav span{font:600 14px var(--hand);color:#6b3a1a}
#svw input,#svw textarea{width:100%;font:16px var(--hand);background:#fff;color:#2b1a10;border:1px solid rgba(43,26,16,.45);border-radius:6px;padding:6px 8px;box-sizing:border-box}
#svw .cls{position:absolute;right:12px;top:10px;padding:2px 10px;z-index:2}#svw .pan{padding-top:44px}
@media(max-width:900px){#svw .pan{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  const $ = (s, r = document) => r.querySelector(s);
  const E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const words = b => b.words.map(w => w[1]).join(' ');
  const BUILT = P.built ?? !!P.composition;

  function drawString() {
    const box = $('#cards'); let sv = $('#str'); if (sv) sv.remove(); if (!box || box.offsetParent === null) return;
    const c = box.getBoundingClientRect(), pts = [...box.querySelectorAll('.pin')].map(e => { const r = e.getBoundingClientRect(); return [r.left - c.left + 7, r.top - c.top + 7]; });
    if (pts.length < 2) return;
    let d = 'M' + pts[0].join(',');
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], sag = Math.abs(x1 - x0) > 5 ? 22 : 10; d += ` Q${(x0 + x1) / 2},${Math.max(y0, y1) + sag} ${x1},${y1}`; }
    box.insertAdjacentHTML('afterbegin', `<svg id="str" width="${c.width}" height="${c.height}"><path d="${d}" fill="none" stroke="#c4311f" stroke-width="2.5" stroke-linecap="round" opacity=".9"/></svg>`);
  }

  const _r = renderStory;
  renderStory = () => { _r();
    document.querySelectorAll('#cards .card').forEach(c => { const b = P.beats[+c.dataset.i], i = +c.dataset.i; if (!b || c.querySelector('.nt')) return;
      const ix = document.createElement('div'); ix.className = 'ix';
      [...c.children].forEach(k => { if (k.matches('.c-still,.c-body,.bedit,.cbtns')) ix.appendChild(k); });
      const cb = $('.cbtns', ix); if (cb) ix.appendChild(cb);
      c.insertAdjacentHTML('afterbegin', `<div class="nt"><i class="pin"></i><span class="no">${i + 1}</span><h3>${E(b.name)}<small>${fmt(b.start)} to ${fmt(b.end)}</small></h3><p>${b.words.length ? '"' + E(words(b)) + '"' : ''}</p><div class="mv">moves: ${E(b.idea || 'not written yet')}</div></div>`);
      c.appendChild(ix);
      if (!BUILT) c.insertAdjacentHTML('beforeend', `<button class="plus" data-addat="${i}" title="Add a board here" aria-label="Add a board before board ${i + 1}">+</button>`); });
    requestAnimationFrame(drawString); };
  new ResizeObserver(() => requestAnimationFrame(drawString)).observe($('#cards'));

  /* ---- focus viewer ---- */
  const v = document.createElement('div'); v.id = 'svw'; v.hidden = true; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Beat viewer');
  document.body.appendChild(v);
  let cur = 0, editing = false, rebuilding = false;
  const stCl = s => s === 'needs fix' ? 'needs' : s;
  function show() {
    const b = P.beats[cur], n = P.beats.length;
    v.innerHTML = `<div class="pan"><button class="cls" data-x title="Close (Esc)">Close</button>
      <div><div class="fr">${still(b.id, .62, b.pick)}<span class="tm">${fmt(b.start)}-${fmt(b.end)}</span></div>
        <p class="lb">Source</p><p class="mvs">${E(b.source)}${b.in ? ' · in: ' + E(b.in) : ''}${b.out ? ' · out: ' + E(b.out) : ''}</p></div>
      <div>${editing ? `<label class="lb">Name</label><input id="sv-name" value="${E(b.name)}" maxlength="60"><label class="lb">What moves (you do X, Y visibly changes)</label><textarea id="sv-idea" rows="4">${E(b.idea)}</textarea>
          <div class="acts"><button class="pri" data-save>Save</button><button data-cancel>Cancel</button></div>`
        : `<h2><span class="no">${cur + 1}</span>${E(b.name)}<span class="stt ${stCl(b.status)}">${E(b.status)}${b.locked ? ', locked' : ''}</span></h2>
          <div class="nt2"><p>${b.words.length ? '"' + E(words(b)) + '"' : 'No words yet.'}</p></div>
          <p class="lb">What moves</p><p class="mvs">${E(b.idea || 'Not written yet.')}</p>
          <div class="acts"><button class="pri" data-ap>${b.status === 'approved' ? 'Approved (click to undo)' : 'Approve'}</button><button data-ed>Edit</button><button data-rev title="Play this beat on a loop and leave notes">Play and review</button><button class="lk" data-lk aria-pressed="${!!b.locked}">${b.locked ? 'Locked' : 'Lock'}</button><button data-rb aria-expanded="${rebuilding}" title="Make just this board again">Rebuild</button><button class="dl" data-delb title="Delete this board. You can undo it for a few seconds.">Delete</button></div>
          ${rebuilding ? `<div class="rbwrap"><p class="lb">Rebuild this board</p>${window.__rb ? window.__rb.panel() : ''}</div>` : ''}`}</div>
      <div class="nav"><button data-prev ${cur ? '' : 'disabled'} aria-label="Previous beat">&larr; Previous</button><span>Beat ${cur + 1} of ${n} · arrows or Left/Right keys · Esc closes</span><button data-next ${cur < n - 1 ? '' : 'disabled'} aria-label="Next beat">Next &rarr;</button></div></div>`;
    if (rebuilding && !editing && window.__rb) window.__rb.bind($('.rbwrap', v), b);
    $(editing ? '#sv-name' : '[data-ap]', v)?.focus();
  }
  const open = i => { cur = i; editing = false; rebuilding = false; v.hidden = false; show(); };
  const close = () => { v.hidden = true; editing = false; };
  const go = d => { const j = cur + d; if (j >= 0 && j < P.beats.length) { cur = j; editing = false; rebuilding = false; show(); } };
  // same POST /api/beats the card buttons use (projects.js keeps its saveBeats private); times never change here
  const persist = async () => { try { const r = await post('/api/beats', { beats: P.beats }); if (r && r.version) P.version = r.version; } catch (e) { toast('<b class="h">Storyboard not saved</b>' + E(e.message)); } renderStory(); show(); };
  v.addEventListener('click', async e => { const t = e.target;
    if (t === v || t.closest('[data-x]')) return close();
    if (t.closest('[data-prev]')) return go(-1); if (t.closest('[data-next]')) return go(1);
    const b = P.beats[cur];
    if (t.closest('[data-ap]')) { b.status = b.status === 'approved' ? (BUILT ? 'built' : 'planned') : 'approved'; return persist(); }
    if (t.closest('[data-lk]')) { b.locked = !b.locked; return persist(); }
    if (t.closest('[data-rev]')) { close(); return window.openBeatReview(cur); }
    if (t.closest('[data-rb]')) { rebuilding = !rebuilding; return show(); }
    if (t.closest('[data-delb]')) { if (P.beats.length === 1) return toast('<b class="h">A film needs one board</b>'); const i = cur; cur = Math.min(cur, P.beats.length - 2); await window.__boards.del(i); return show(); }
    if (t.closest('[data-ed]')) { editing = true; return show(); }
    if (t.closest('[data-cancel]')) { editing = false; return show(); }
    if (t.closest('[data-save]')) { b.name = $('#sv-name', v).value.trim() || b.name; b.idea = $('#sv-idea', v).value.trim(); editing = false; return persist(); } });
  document.addEventListener('keydown', e => { if (v.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); return close(); }
    if (e.target.matches('input,textarea')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }, true);

  // card click / Enter opens the viewer instead of the beat review; buttons keep their own jobs
  const box = $('#cards');
  box.addEventListener('click', e => { if (e.cancelBubble || e.target.closest('label,button,form,input,select,textarea')) return; const c = e.target.closest('.card'); if (c) { e.stopPropagation(); open(+c.dataset.i); } }, true);
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.card')) { e.stopPropagation(); open(+e.target.dataset.i); } }, true);
  window.openStoryViewer = open;

  /* ---- moving beats: the built film plays the beat's own seconds on a loop (viewer + hover), 0 tokens ---- */
  const CAN_PLAY = !!(BUILT && P.composition && customElements.get('hyperframes-player'));
  function playIn(box, b) {
    if (!CAN_PLAY || !box || b.status === 'planned') return;
    const pl = document.createElement('hyperframes-player'); pl.setAttribute('src', P.composition); pl.className = 'sv-play';
    pl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;border-radius:inherit;overflow:hidden';
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    box.append(pl);
    const end = b.end - 1 / (P.fps || 30);
    pl.addEventListener('ready', () => { pl.muted = true; pl.currentTime = b.start; try { pl.play(); } catch {} });
    pl.addEventListener('ended', () => { pl.currentTime = b.start; try { pl.play(); } catch {} });
    const loop = () => { if (!pl.isConnected) return; if (pl.ready && ((pl.currentTime || 0) >= end || (pl.currentTime || 0) < b.start - .05)) { pl.currentTime = b.start; try { pl.play(); } catch {} } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  const _show = show; show = () => { _show(); playIn($('.fr', v), P.beats[cur]); };
  let hoverT;
  box.addEventListener('mouseover', e => { const c = e.target.closest('.card'); if (!c || c.contains(e.relatedTarget)) return;
    clearTimeout(hoverT); hoverT = setTimeout(() => { if (!$('.sv-play', c)) playIn($('.c-still', c), P.beats[+c.dataset.i]); }, 250); });
  box.addEventListener('mouseout', e => { const c = e.target.closest('.card'); if (!c || c.contains(e.relatedTarget)) return; clearTimeout(hoverT); $$('.sv-play', c).forEach(x => x.remove()); });

  /* ---- Edit needs an approved storyboard: one popup approves every beat and moves on ---- */
  document.body.insertAdjacentHTML('beforeend', `<dialog class="np" id="apAllDlg" aria-labelledby="apAllT"><h3 id="apAllT">Approve the storyboard?</h3>
    <p class="fine" id="apAllTxt"></p><div class="acts"><button class="btn" id="apAllNo">Stay on the storyboard</button><button class="btn blue pri" id="apAllGo">Approve all and open Edit</button></div></dialog>`);
  const editTab = $('.modes [data-mode="edit"]');
  editTab?.addEventListener('click', e => { const open = P.beats.filter(b => b.status !== 'approved'); if (!open.length) return;
    e.stopImmediatePropagation(); e.preventDefault();
    $('#apAllTxt').textContent = `${open.length} of ${P.beats.length} beats are not approved yet. Edit works on an approved storyboard. Approve every beat now and go to Edit?`;
    $('#apAllDlg').showModal(); }, true);
  $('#apAllNo').onclick = () => $('#apAllDlg').close();
  $('#apAllGo').onclick = async () => { P.beats.forEach(b => b.status = 'approved'); $('#apAllDlg').close();
    try { const r = await post('/api/beats', { beats: P.beats }); if (r && r.version) P.version = r.version; } catch (e) { return toast('<b class="h">Storyboard not saved</b>' + E(e.message)); }
    renderStory(); setMode('edit'); };
  renderStory();
})();
