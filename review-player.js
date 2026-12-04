/* One live stage, shared by Edit, beat review, full screen and Document PiP. */
(() => {
  const stage = $('#stage'), home = stage.parentElement;
  const player = document.createElement('div'); player.id = 'playerView';
  player.innerHTML = `<div class="player-screen"></div>
    <div class="player-controls">
      <div class="player-seek"><div id="beatMarkers"></div><input id="playerSeek" type="range" min="0" max="${P.duration}" step="${1/FPS}" aria-label="Seek video"><output id="seekTip" hidden></output></div>
      <div class="row"><button class="btn" id="playerPlay" aria-label="Play or pause"></button><button class="btn" id="playerBack" aria-label="Back one frame">←</button><button class="btn" id="playerForward" aria-label="Forward one frame">→</button><span id="playerTime"></span><span class="sp"></span><button class="btn" id="playerAddNote">Add note here <kbd>C</kbd></button><button class="btn" id="playerFull">Full screen</button></div>
    </div>
    <form id="playerNote" class="player-note" hidden><label>Note at <b id="playerNoteTime"></b><textarea id="playerNoteText" rows="3" required placeholder="What should change here?"></textarea></label><div class="row"><button class="btn blue">Add to notes</button><button type="button" class="btn" id="playerNoteClose">Close</button><span id="playerNoteSaved" role="status"></span></div></form>`;
  home.append(player); $('.player-screen', player).append(stage);
  document.body.insertAdjacentHTML('beforeend', `<dialog id="beatReview" aria-labelledby="reviewTitle"><header class="row"><h2 id="reviewTitle">Review beat</h2><span class="sp"></span><button class="btn" id="reviewPrev" aria-label="Previous beat">←</button><button class="btn" id="reviewNext" aria-label="Next beat">→</button><button class="btn" id="reviewClose">Close</button></header><div class="review-layout"><div id="reviewScreen"></div><aside><h3 id="reviewName"></h3><p id="reviewRange" class="fine"></p><form id="reviewForm"><label>Notes for this beat<textarea id="reviewText" rows="4" required placeholder="What should change in this beat?"></textarea></label><p class="fine" id="reviewNoteTarget">While playing: the whole beat. When paused: this time.</p><button class="btn blue">Add to notes</button><span id="reviewSaved" role="status"></span></form><div id="reviewNotes"></div></aside></div></dialog>
    <div id="selectionAction" hidden><button class="btn sm" id="addRanges">Add to notes</button><button class="selection-ask" id="askRanges" title="Ask Claude about selected parts" aria-label="Ask Claude">Ask Claude ↗</button></div>
    <form id="rangePopover" popover><label>Add selected parts to notes<textarea id="rangeText" rows="3" required placeholder="What should change in these parts?"></textarea></label><div class="row"><button class="btn blue sm" id="flagRanges">Add to notes</button><button class="btn sm" type="button" id="clearRanges">Clear selection</button></div></form>`);
  const review = $('#beatReview'), rangePop = $('#rangePopover'), action = $('#selectionAction');
  const drafts = new Map(); let reviewTarget = null, note = null, pip = null, floating = null, hideTimer;
  const draw = () => {
    $('#playerSeek').value = S.t;
    $('#playerTime').textContent = `${fmt(S.t)} / ${fmt(P.duration)} · ${beatAt(S.t).name}`;
    $('#playerPlay').innerHTML = S.playing ? ICON.pause : ICON.play;
    $('#play').innerHTML = S.playing ? ICON.pause : ICON.play;
  };
  const oldPaint = paint; paint = force => { oldPaint(force); draw(); };
  const oldPlay = setPlay; setPlay = on => { oldPlay(on); draw(); wake(); };
  const wake = () => {
    player.classList.remove('controls-hidden'); clearTimeout(hideTimer);
    if (document.fullscreenElement && S.playing && $('#playerNote').hidden) hideTimer = setTimeout(() => {
      if (!player.querySelector(':focus-visible') && !player.querySelector('.player-controls:hover')) player.classList.add('controls-hidden');
    }, 2400);
  };
  player.addEventListener('pointermove', wake); player.addEventListener('focusin', wake);
  player.addEventListener('pointerdown', e => { if ((S.review != null || document.fullscreenElement || window.__pipWindow) && !e.target.closest('button,input,textarea,form,label')) { setPlay(!S.playing); wake(); } });
  $('#playerPlay').onclick = () => setPlay(!S.playing);
  const step = d => { setPlay(false); seek(S.t + d); wake(); };
  $('#playerBack').onclick = () => step(-1/FPS); $('#playerForward').onclick = () => step(1/FPS);
  const slider = $('#playerSeek'); let resumeSeek = false;
  slider.onpointerdown = () => { resumeSeek = S.playing; setPlay(false); };
  slider.oninput = () => { seek(+slider.value); wake(); };
  slider.onpointerup = slider.onpointercancel = () => { if (resumeSeek) setPlay(true); resumeSeek = false; };
  slider.onpointermove = e => {
    const r = slider.getBoundingClientRect(), fraction = clamp((e.clientX-r.left)/r.width,0,1), t = fraction*P.duration;
    $('#seekTip').textContent = `${fmt(t)} · ${beatAt(t).name}`; $('#seekTip').style.left = clamp(fraction*100,10,90)+'%'; $('#seekTip').hidden = false;
  };
  slider.onpointerleave = () => { $('#seekTip').hidden = true; };
  function markers() { $('#beatMarkers').innerHTML = P.beats.map(b => `<i style="left:${pct(b.start)}" title="${esc(b.name)}"></i>`).join(''); }
  function reviewNotes() {
    const b = playerBounds();
    $('#reviewNotes').innerHTML = P.notes.filter(n => n.t >= b.start && n.t < b.end).map(n => `<label class="review-note">${fmt(n.t)}${n.t1 != null && n.t1 !== n.t ? '–'+fmt(n.t1) : ''}<textarea rows="2" data-review-note="${n.id}" aria-label="Saved beat note">${esc(n.text)}</textarea></label>`).join('');
  }
  function saveDraft() {
    if (S.review != null) drafts.set(P.beats[S.review].id, {text:$('#reviewText').value,target:reviewTarget});
  }
  function restorePlayer() {
    home.append(player); S.review = null; setPlay(false); player.classList.remove('controls-hidden');
  }
  window.openBeatReview = (i, time) => {
    if (S.review != null) saveDraft();
    closePip(); setPlay(false); S.review = i; const b = playerBounds();
    $('#reviewScreen').append(player);
    if (!review.open) review.showModal();
    $('#reviewName').textContent = `Beat ${i+1} · ${b.name}`;
    $('#reviewRange').textContent = `${fmt(b.start)}–${fmt(b.end)} · Loops this beat`;
    $('#reviewPrev').disabled = i === 0; $('#reviewNext').disabled = i === P.beats.length-1;
    const draft = drafts.get(b.id); $('#reviewText').value = draft?.text || ''; reviewTarget = draft?.target || null;
    $('#reviewNoteTarget').textContent = 'While playing: the whole beat. When paused: this time.';
    $('#reviewSaved').textContent = ''; markers(); seek(time ?? b.start); reviewNotes();
    if (time == null) setPlay(true);
  };
  $('#reviewPrev').onclick = () => window.openBeatReview(S.review-1);
  $('#reviewNext').onclick = () => window.openBeatReview(S.review+1);
  $('#reviewClose').onclick = () => review.close();
  review.addEventListener('cancel', e => { if (document.fullscreenElement) e.preventDefault(); });
  review.addEventListener('close', () => { saveDraft(); restorePlayer(); renderSheet(); });
  $('#reviewText').onfocus = () => {
    if (!reviewTarget || !$('#reviewText').value) { const b = playerBounds(); reviewTarget = S.playing ? {t:b.start,t1:b.end} : {t:S.t,t1:S.t}; }
    setPlay(false);
    $('#reviewNoteTarget').textContent = reviewTarget.t === reviewTarget.t1 ? `At ${fmt(reviewTarget.t)}` : `Whole beat · ${fmt(reviewTarget.t)}–${fmt(reviewTarget.t1)}`;
  };
  $('#reviewForm').onsubmit = e => {
    e.preventDefault(); const text = $('#reviewText').value.trim(); if (!text) return;
    const b = playerBounds(); addNote({...reviewTarget || (S.playing ? {t:b.start,t1:b.end} : {t:S.t,t1:S.t}),text});
    $('#reviewText').value = ''; reviewTarget = null; drafts.delete(b.id); reviewNotes(); $('#reviewSaved').textContent = ' Added to notes';
  };
  $('#reviewNotes').oninput = e => {
    const n = P.notes.find(n => n.id === +e.target.dataset.reviewNote); if (!n) return;
    n.text = e.target.value; if (!n.manual) n.tag = autoTag(n.text); notesChanged();
  };
  function noteHere() {
    setPlay(false); note = addNote({t:S.t,t1:S.t});
    $('#playerNoteTime').textContent = `${fmt(S.t)} · ${beatAt(S.t).name}`;
    $('#playerNoteText').value = ''; $('#playerNoteSaved').textContent = ''; $('#playerNote').hidden = false; wake(); $('#playerNoteText').focus();
    if (S.review != null) reviewNotes();
  }
  $('#playerAddNote').onclick = noteHere;
  $('#playerNoteText').oninput = e => { if (note) { note.text = e.target.value; if (!note.manual) note.tag = autoTag(note.text); notesChanged(); } };
  $('#playerNote').onsubmit = e => { e.preventDefault(); $('#playerNote').hidden = true; note = null; if (S.review != null) reviewNotes(); $('#playerPlay').focus(); wake(); };
  $('#playerNoteClose').onclick = () => { $('#playerNote').hidden = true; note = null; if (S.review != null) reviewNotes(); wake(); };
  async function fullScreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else { closePip(); await player.requestFullscreen(); } }
    catch(e) { toast('<b class="h">Could not open full screen</b>'+esc(e.message)); }
  }
  $('#fullScreen').onclick = $('#playerFull').onclick = fullScreen;
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    $('#fullScreen').textContent = $('#playerFull').textContent = on ? 'Exit full screen' : 'Full screen'; markers(); wake();
  });
  function keys(e) {
    if (e.target.matches('textarea,input,select') && e.target !== slider) return;
    if (!(S.review != null || document.fullscreenElement || window.__pipWindow) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ') setPlay(!S.playing);
    else if (['ArrowLeft','ArrowRight'].includes(e.key)) step((e.key === 'ArrowLeft' ? -1:1)*(e.shiftKey ? 1:1/FPS));
    else if (e.key.toLowerCase() === 'c') noteHere();
    else if (e.key === 'Escape' && document.fullscreenElement) document.exitFullscreen();
    else return;
    e.preventDefault(); wake();
  }
  document.addEventListener('keydown', keys);
  function closePip() {
    if (pip) { const win = pip; home.append(player); window.__pipWindow = null; pip = null; $('#pip').setAttribute('aria-pressed','false'); win.close(); return; }
    if (floating) { home.append(player); floating.remove(); floating = null; $('#pip').setAttribute('aria-pressed','false'); }
  }
  $('#pip').onclick = async () => {
    if (pip || floating) return closePip();
    try {
      if (window.documentPictureInPicture) {
        pip = await window.documentPictureInPicture.requestWindow({width:560,height:380});
        window.__pipWindow = pip;
        for (const sheet of document.styleSheets) {
          try { const style = pip.document.createElement('style'); style.textContent = [...sheet.cssRules].map(r=>r.cssText).join('\n'); pip.document.head.append(style); }
          catch { if (sheet.href) { const link = pip.document.createElement('link'); link.rel = 'stylesheet'; link.href = sheet.href; pip.document.head.append(link); } }
        }
        pip.document.title = P.name; pip.document.body.className = 'pip-document'; pip.document.body.append(player);
        pip.document.addEventListener('keydown',keys);
        const win = pip;
        pip.addEventListener('pagehide', () => { if (pip !== win) return; home.append(player); window.__pipWindow = null; pip = null; $('#pip').setAttribute('aria-pressed','false'); }, {once:true});
        pip.focus();
      } else {
        floating = document.createElement('div'); floating.className = 'mini-player';
        floating.innerHTML = '<button class="btn sm" aria-label="Close mini-player">Close</button>';
        document.body.append(floating); floating.prepend(player); floating.querySelector(':scope > button').onclick = closePip;
      }
      $('#pip').setAttribute('aria-pressed','true'); draw();
    } catch(e) { closePip(); toast('<b class="h">Could not open picture-in-picture</b>'+esc(e.message)); }
  };
  window.positionSelection = () => {
    const r = S.ranges.at(-1), sc = $('#tlScroll'), bounds = sc.getBoundingClientRect();
    action.hidden = !r || S.mode !== 'edit'; if (action.hidden) { if (rangePop.matches(':popover-open')) rangePop.hidePopover(); return; }
    $('#addRanges').textContent = S.ranges.length === 1 ? 'Add to notes' : `Add ${S.ranges.length} parts to notes`;
    const inner = $('#tlInner').getBoundingClientRect(), x = inner.left+(r.t0+r.t1)/2/P.duration*inner.width;
    action.style.left = clamp(x-action.offsetWidth/2,bounds.left,Math.max(bounds.left,bounds.right-action.offsetWidth))+'px';
    action.style.top = bounds.top-action.offsetHeight-5+'px';
  };
  $('#addRanges').onclick = () => {
    rangePop.showPopover(); const r = action.getBoundingClientRect();
    rangePop.style.left = clamp(r.left,8,window.innerWidth-rangePop.offsetWidth-8)+'px';
    rangePop.style.top = Math.max(8,r.top-rangePop.offsetHeight-8)+'px'; $('#rangeText').focus();
  };
  rangePop.onsubmit = e => {
    e.preventDefault(); const text = $('#rangeText').value.trim(); if (!text) return;
    S.tab = 'notes'; S.ranges.forEach(r=>addNote({t:r.t0,t1:r.t1,text:`${fmt(r.t0)}–${fmt(r.t1)}: ${text}`}));
    $('#rangeText').value = ''; S.ranges = []; renderRanges();
  };
  $('#askRanges').onclick = () => { askClaude(S.ranges,$('#rangeText').value.trim()); rangePop.hidePopover(); };
  $('#clearRanges').onclick = () => { S.ranges = []; renderRanges(); };
  $('#tlScroll').addEventListener('scroll',window.positionSelection);
  window.addEventListener('resize',window.positionSelection);
  const oldMode = setMode; setMode = m => { oldMode(m === 'sheet' ? 'story':m); window.positionSelection(); };
  function storyView(frames) { $('#cards').hidden = frames; $('#sheet').hidden = !frames; $('#showCards').setAttribute('aria-pressed',!frames); $('#showFrames').setAttribute('aria-pressed',frames); if (frames) renderSheet(); }
  $('#showCards').onclick = () => storyView(false); $('#showFrames').onclick = () => storyView(true);
  markers(); draw();
})();
