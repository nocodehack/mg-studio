/* App background "Rising embers" (creator's pick, 3 Dec): ~110 sparks on one canvas behind the UI.
   Cheap: 30 fps cap, stops when the tab is hidden, off for reduced motion. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.head.insertAdjacentHTML('beforeend', `<style>html{background:#0B0B0D}body{background:transparent!important}
#embers{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
#embersVig{position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 50% 40%,transparent 45%,rgba(0,0,0,.6))}</style>`);
  document.body.insertAdjacentHTML('afterbegin', '<canvas id="embers" aria-hidden="true"></canvas><div id="embersVig" aria-hidden="true"></div>');
  const cv = document.getElementById('embers'), cx = cv.getContext('2d'); let W, H, run = false, last = 0;
  const fit = () => { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; }; fit(); addEventListener('resize', fit);
  const P = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, v: .00025 + Math.random() * .0006, s: Math.random() * 6.28, a: .25 + Math.random() * .6 }));
  function tick(t) { if (!run) return; requestAnimationFrame(tick); if (t - last < 33) return; last = t;
    cx.clearRect(0, 0, W, H); const g = cx.createRadialGradient(W / 2, H * 1.1, 0, W / 2, H * 1.1, H * .9);
    g.addColorStop(0, 'rgba(255,106,43,.22)'); g.addColorStop(1, 'transparent'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (const p of P) { p.y -= p.v; p.s += .01; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
      const x = (p.x + Math.sin(p.s) * .01) * W, y = p.y * H, r = p.r * devicePixelRatio, fade = Math.min(1, (1 - p.y) * 3) * Math.min(1, p.y * 4);
      cx.beginPath(); cx.arc(x, y, r * 3, 0, 6.28); cx.fillStyle = `rgba(255,106,43,${p.a * .25 * fade})`; cx.fill();
      cx.beginPath(); cx.arc(x, y, r, 0, 6.28); cx.fillStyle = `rgba(255,170,110,${p.a * fade})`; cx.fill(); } }
  const go = () => { const on = !document.hidden; if (on && !run) { run = true; requestAnimationFrame(tick); } else if (!on) run = false; };
  document.addEventListener('visibilitychange', go); go();
})();
