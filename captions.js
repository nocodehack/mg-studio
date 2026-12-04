/* Captions on/off (editor, next to the overlays). Saved in the brief, so every Claude/Codex job follows it.
   On a built film it offers to apply the change now through the Claude chat. */
(() => {
  const btn = document.getElementById('capToggle'), PJ = window.__PROJECT;
  if (!btn || !PJ) return;
  let on = !(PJ.brief && PJ.brief.captions === false);
  const paint = () => { btn.setAttribute('aria-pressed', on); btn.textContent = on ? 'Captions on' : 'Captions off';
    document.querySelectorAll('.cap').forEach(c => { c.style.display = on ? '' : 'none'; }); };
  paint();
  btn.onclick = async () => {
    on = !on; paint();
    try {
      const r = await fetch('/api/brief', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: { captions: on } }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'not saved');
    } catch (e) { on = !on; paint(); return alert('Captions setting not saved: ' + e.message); }
    if (!PJ.composition) return;   // not built yet: the build follows the brief
    if (!confirm(on ? 'Add word-by-word captions to the film now? Claude does it (about 3% of your 5-hour limit).'
                    : 'Remove the captions from the film now? Claude does it (about 3% of your 5-hour limit).')) return;
    await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: on ? 'Turn captions ON: add word-by-word captions synced to the voice, readable, inside the safe zone, in the caption design written in the brief facts. Change nothing else.'
                                      : 'Turn captions OFF: remove every on-screen caption/subtitle layer from the film. Change nothing else.' }) });
    document.querySelector('[data-tab=claude]')?.click();
  };
})();
