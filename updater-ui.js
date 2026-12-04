/* Bell icon (top right): shows a dot when an update is ready; the panel has "Update now". Checks on open and every 6 h. */
(() => {
  document.head.insertAdjacentHTML('beforeend', `<style>
.bell{position:relative;flex:none;margin-left:8px;width:34px;height:34px;border-radius:50%;border:1px solid #33343a;background:#16171b;color:#cfd0d6;cursor:pointer;display:grid;place-items:center}
.bell:hover{border-color:#FF6A2B;color:#fff}.bell i{position:absolute;top:5px;right:6px;width:8px;height:8px;border-radius:50%;background:#FF6A2B;display:none}
.bell.on i{display:block}
.bellpanel{position:fixed;top:52px;right:14px;z-index:60;width:300px;background:#16171b;border:1px solid #2a2b31;border-radius:12px;padding:14px;color:#e8e8ec;font-size:13px;display:none;box-shadow:0 12px 40px rgba(0,0,0,.5)}
.bellpanel.open{display:block}.bellpanel h4{margin:0 0 6px;font-size:14px}.bellpanel p{margin:0 0 10px;color:#9a9ba3;white-space:pre-wrap}
.bellpanel button{font:inherit;padding:7px 14px;border-radius:999px;border:0;background:#FF6A2B;color:#111;font-weight:600;cursor:pointer}
.bellpanel button:disabled{opacity:.5}</style>`);
  (document.querySelector('header.top') || document.body).insertAdjacentHTML('beforeend', `<button class="bell" id="bell" aria-label="Notifications and updates" aria-expanded="false">
<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg><i></i></button>
`);
document.body.insertAdjacentHTML('beforeend', `<div class="bellpanel" id="bellPanel" role="dialog" aria-label="Updates"><div id="bellBody">Checking for updates...</div><hr style="border:0;border-top:1px solid #2a2b31;margin:12px 0"><button type="button" id="bellSignal" style="background:none;border:1px solid #33343a;color:#e8e8ec;font-weight:500">Signal a bug or improvement</button></div>`);
document.getElementById('bellSignal').onclick = () => { document.getElementById('bellPanel').classList.remove('open'); document.getElementById('fbOpen')?.click(); };
  const bell = document.getElementById('bell'), panel = document.getElementById('bellPanel'), body = document.getElementById('bellBody');
  let info = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let show = function () {
    if (!info) return;
    if (info.available) body.innerHTML = `<h4>MG Studio ${esc(info.version)} is ready</h4><p>${esc(info.notes || 'Fixes and improvements.')}</p>
<p>You have ${esc(info.current)}. Your projects are not touched; the old version is kept as a backup.</p><button id="updNow">Update now</button>`;
    else body.innerHTML = `<h4>You're up to date</h4><p>Version ${esc(info.current)}.${info.offline ? ' (Could not reach the update servers right now.)' : ''}</p>`;
    const b = document.getElementById('updNow'); if (b) b.onclick = async () => { b.disabled = true; b.textContent = 'Updating...';
      try { const r = await fetch('/api/update/apply', { method: 'POST' }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
        body.innerHTML = `<h4>Updated to ${esc(j.updated)}</h4><p>Restarting... the page reloads by itself.</p>`;
        setTimeout(function wait() { fetch('/api/version').then(() => location.reload(), () => setTimeout(wait, 1000)); }, 2500);
      } catch (e) { b.disabled = false; b.textContent = 'Try again'; body.insertAdjacentHTML('beforeend', `<p>${esc(e.message)}</p>`); } };
  }
  async function check() { try { info = await (await fetch('/api/update/check')).json(); bell.classList.toggle('on', !!info.available); show(); } catch {} }
  bell.onclick = () => { const o = panel.classList.toggle('open'); bell.setAttribute('aria-expanded', o); };
  document.addEventListener('click', e => { if (!panel.contains(e.target) && !bell.contains(e.target)) { panel.classList.remove('open'); bell.setAttribute('aria-expanded', false); } });
  // update button beside the project name, only when an update is ready
  const proj = document.querySelector('header .proj');
  if (proj) { proj.style.display = 'flex'; proj.style.alignItems = 'center'; proj.style.gap = '10px'; proj.style.flexDirection = 'row';
    proj.insertAdjacentHTML('beforeend', '<button id="updPill" hidden style="font:inherit;font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;border:0;cursor:pointer;color:#111;background:linear-gradient(#FF8A4C,#E8471A);box-shadow:0 0 0 1px rgba(255,255,255,.15) inset,0 4px 14px rgba(232,71,26,.35)"></button>');
    const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column'; proj.prepend(wrap); wrap.append(document.getElementById('pname'), document.getElementById('pmeta')); }
  const pill = document.getElementById('updPill');
  if (pill) pill.onclick = () => { panel.classList.add('open'); bell.setAttribute('aria-expanded', true); };
  const _show = show; show = () => { _show(); if (pill) { pill.hidden = !(info && info.available); if (info && info.available) pill.textContent = `Update to ${info.version}`; } };
  // one small web request every 2 hours: no Claude tokens, no measurable load
  check(); setInterval(check, 2 * 3600 * 1000);
})();
