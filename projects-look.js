/* projects-look: creator pick 3 Dec 22:50 = style 3 (hero) + a touch of style 4 (lanes) for the other films. Loaded after brief-cards.js.
   renderProjects() (projects.js) still builds the wired .pcard buttons and #newProj; this file only re-arranges those same nodes
   (so their click handlers keep working) after it runs, using the same GET /api/projects data. */
(() => {
const pg = document.getElementById('pgrid'); if (!pg || !location.protocol.startsWith('http')) return;
const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = ms => { const m = (Date.now() - ms) / 60000; return m < 60 ? `${Math.max(1, Math.round(m))} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const LANES = [['brief', 'Brief'], ['storyboard', 'Storyboard'], ['built', 'Built'], ['approved', 'Approved']];
const stage = p => p.approved ? 'approved' : p.built ? 'built' : p.beats > 1 ? 'storyboard' : 'brief';
const meta = p => `${p.duration ? Math.round(p.duration) + ' s' : '0 s'} · ${p.width}×${p.height}`;
const thumb = p => p.thumb ? `<img src="${e(p.thumb)}" alt="" loading="lazy">` : `<span class="pl-ph">${p.built ? 'Built, no stills yet' : e(stage(p) === 'brief' ? 'Brief stage' : 'Storyboard stage')}</span>`;

document.head.insertAdjacentHTML('beforeend', `<style>
#v-projects .pad{max-width:1320px;margin:0 auto}
#v-projects .vhead h2{font-size:34px;letter-spacing:-.02em;font-weight:700!important}
#v-projects #newProj{display:inline-flex;align-items:center;gap:6px;padding:11px 22px!important;font-size:15px;font-weight:700;border-radius:999px!important;border:0!important;color:#111!important;background:linear-gradient(#FF8A4C,#E8471A)!important;box-shadow:0 6px 20px rgba(232,71,26,.35)!important;cursor:pointer;min-height:0}
#v-projects .pad{display:flex;flex-direction:column}#v-projects #doctor{order:3;margin-top:18px;font-size:13px}#v-projects #pgrid{order:2;display:block!important}
#v-projects .pl-hero{position:relative;overflow:hidden;display:grid!important;grid-template-columns:minmax(300px,440px) 1fr;gap:44px;align-items:center;width:100%;padding:18px;margin-bottom:22px;text-align:left;border-radius:16px!important;cursor:pointer;color:var(--ink);font:inherit;aspect-ratio:auto!important;height:auto!important;min-height:0!important}
#v-projects .pl-hero:before{content:"";position:absolute;left:-10%;top:-60%;width:70%;height:200%;background:radial-gradient(closest-side,rgba(255,106,43,.2),transparent);pointer-events:none}
#v-projects .pl-poster,#v-projects .tk .pl-poster{position:relative;aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:linear-gradient(135deg,#2a1510,#7a2f12 60%,#c2501c);border:1px solid rgba(255,160,100,.22);display:grid;place-items:center}
#v-projects .pl-hero .pl-poster{box-shadow:0 26px 50px rgba(0,0,0,.55)}
#v-projects .pl-poster img{width:100%;height:100%;object-fit:cover;display:block}
#v-projects .pl-ph{font-size:13px;color:#F3C6AE;letter-spacing:.04em}
#v-projects .pl-info{position:relative}
#v-projects .pl-eye{font-size:12px;letter-spacing:2.5px;text-transform:uppercase;color:#FF8A4C}
#v-projects .pl-info h3{font-size:40px;line-height:1.05;margin:8px 0 10px;letter-spacing:-1px;font-weight:700!important;overflow-wrap:anywhere}
#v-projects .pl-info .m,#v-projects .tk .m{font-size:14px;color:var(--muted);display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
#v-projects .pl-line{margin:10px 0 0;color:#CFC7BF;font-size:15px;max-width:60ch}
#v-projects .pl-go{margin-top:22px;display:inline-block;padding:12px 26px;border-radius:999px;font-weight:700;font-size:16px;color:#111;background:linear-gradient(#FF8A4C,#E8471A);box-shadow:0 6px 20px rgba(232,71,26,.35)}
#v-projects .pill{display:inline-block;line-height:18px;font-size:12px;padding:3px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);white-space:nowrap;font-style:normal}
#v-projects .pill.s-brief{color:#C9BFB5}#v-projects .pill.s-storyboard{color:#FFC38F;border-color:rgba(255,170,110,.4)}#v-projects .pill.s-built{color:#FF8A4C;border-color:rgba(255,106,43,.55);background:rgba(255,106,43,.1)}#v-projects .pill.s-approved{color:#111;background:linear-gradient(#FFB070,#FF7A3A);border:0;font-weight:700}
#v-projects .pl-sec{display:flex;align-items:baseline;gap:12px;margin:4px 2px 10px}#v-projects .pl-sec h3{margin:0;font-size:13px;letter-spacing:2.5px;text-transform:uppercase;color:var(--muted);font-weight:600!important}#v-projects .pl-sec span{font-size:13px;color:#6f6862}
#v-projects .pl-lanes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid rgba(255,255,255,.08);border-radius:18px;background:rgba(10,9,11,.45);overflow:hidden}
#v-projects .pl-lane{padding:16px 16px 20px;border-left:1px dashed rgba(255,255,255,.1);display:flex;flex-direction:column;gap:16px;min-height:240px}#v-projects .pl-lane:first-child{border-left:0}
#v-projects .pl-lane h4{margin:0;display:flex;justify-content:space-between;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--muted);font-weight:600!important}#v-projects .pl-lane h4 span{color:#FF8A4C}
#v-projects .pl-none{flex:1;border:1px dashed rgba(255,255,255,.12);border-radius:10px;display:grid;place-items:center;color:#6f6862;font-size:13px;min-height:80px}
#v-projects .tk{position:relative;display:block!important;width:100%;height:auto!important;min-height:0!important;aspect-ratio:auto!important;text-align:left;padding:10px;margin:0;border-radius:6px!important;background:linear-gradient(#2a211b,#1d1713)!important;border:1px solid rgba(255,255,255,.1)!important;box-shadow:0 12px 22px rgba(0,0,0,.45)!important;color:var(--ink);font:inherit;cursor:pointer;transition:transform .2s,border-color .2s}
#v-projects .tk:nth-of-type(odd){transform:rotate(-.8deg)}#v-projects .tk:nth-of-type(even){transform:rotate(.7deg)}
#v-projects .tk:hover{transform:rotate(0) translateY(-3px);border-color:rgba(255,106,43,.6)!important}
#v-projects .tk:before{content:"";position:absolute;left:50%;top:-6px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFC08C,#C2410C);box-shadow:0 3px 5px rgba(0,0,0,.6);z-index:3}
#v-projects .tk .pl-poster{border-radius:8px;margin-bottom:10px}
#v-projects .tk b{display:block;font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#v-projects .tk .m{font-size:12.5px;margin-top:3px}#v-projects .tk .op{display:block;text-align:right;color:#FF8A4C;font-size:13px;margin-top:4px}
#v-projects .pcard.open.tk,#v-projects .pcard.open.pl-hero{outline:0}
@media(max-width:1100px){#v-projects .pl-lanes{grid-template-columns:repeat(2,minmax(0,1fr))}#v-projects .pl-hero{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){#v-projects .tk{transition:none}}
</style>`);

let busy = false;
async function arrange() {
  if (busy || !pg.querySelector(':scope > .pcard:not(.pl-hero):not(.tk)')) return; busy = true;
  try {
    const r = await (await fetch('/api/projects')).json(), by = new Map();
    pg.querySelectorAll('[data-dir]').forEach(c => by.set(c.dataset.dir, c));
    const nb = pg.querySelector('#newProj'); const vh = document.querySelector('#v-projects .vhead');
    if (nb) { nb.className = ''; nb.innerHTML = '+ New project'; vh.insertBefore(nb, document.getElementById('addFolder')); }
    const list = r.projects.filter(p => by.has(p.dir)); const frag = document.createDocumentFragment();
    const fill = (p, hero) => { const c = by.get(p.dir), st = stage(p), when = ago(p.updated);
      c.className = 'pcard ' + (hero ? 'pl-hero' : 'tk') + (p.dir === r.open ? ' open' : '');
      c.innerHTML = hero
        ? `<div class="pl-poster">${thumb(p)}</div><div class="pl-info"><div class="pl-eye">Continue where you left off</div><h3>${e(p.name)}</h3>
          <div class="m"><span class="pill s-${st}">${st}</span><span>${meta(p)}</span><span>${p.beats} beat${p.beats === 1 ? '' : 's'}${p.planned ? `, ${p.planned} still planned` : ''}</span><span>changed ${when}</span></div>
          ${p.line ? `<p class="pl-line">${e(p.line)}</p>` : ''}<span class="pl-go">${p.dir === r.open ? 'Continue' : 'Open'}</span></div>`
        : `<div class="pl-poster">${thumb(p)}</div><b>${e(p.name)}</b><div class="m"><span>${meta(p)}</span><span>${when}</span></div><span class="op">Open &rarr;</span>`; return c; };
    if (list.length) { frag.append(fill(list[0], true)); }
    const rest = list.slice(1);
    const sec = document.createElement('div'); sec.className = 'pl-sec'; sec.innerHTML = `<h3>Other films</h3><span>${rest.length ? 'pinned in the stage where each one stands' : 'nothing else yet. New projects land here.'}</span>`; frag.append(sec);
    const lanes = document.createElement('div'); lanes.className = 'pl-lanes';
    for (const [k, l] of LANES) { const f = rest.filter(p => stage(p) === k), lane = document.createElement('div'); lane.className = 'pl-lane';
      lane.innerHTML = `<h4>${l}<span>${f.length}</span></h4>`; f.forEach(p => lane.append(fill(p))); if (!f.length) lane.insertAdjacentHTML('beforeend', '<div class="pl-none">nothing here yet</div>'); lanes.append(lane); }
    frag.append(lanes); pg.replaceChildren(frag);
  } catch (er) { console.warn('projects-look', er); } finally { busy = false; }
}
new MutationObserver(arrange).observe(pg, { childList: true });
arrange();
})();
