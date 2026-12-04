// MG Studio logo intro: plays once per browser session, click or any key skips.
(function () {
  var KEY = 'mgstudio-intro-played';
  try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch (e) {}
  if (!document.documentElement.animate) return;

  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var OUT = 'cubic-bezier(.16,1,.3,1)';        // expo out
  var BACK = 'cubic-bezier(.34,1.56,.64,1)';   // overshoot
  var INOUT = 'cubic-bezier(.65,0,.35,1)';
  var ANTIC = 'cubic-bezier(.36,0,.66,-0.56)'; // pull back before moving
  var END = 2200;                              // timeline length in ms, exit starts here

  var NS = 'http://www.w3.org/2000/svg';
  var root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0B0B0D;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;font-family:"Inter","Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,sans-serif;';
  root.innerHTML =
    '<div data-r="glow" style="position:absolute;left:50%;top:50%;width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,90,31,.22),rgba(255,90,31,.06) 45%,transparent 70%);opacity:0"></div>' +
    '<div data-r="vig" style="position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 40%,rgba(0,0,0,.55))"></div>' +
    '<div data-r="group" style="position:relative;display:flex;align-items:center;gap:30px;perspective:700px">' +
      '<div data-r="mark" style="width:132px;height:132px;flex:none;transform-style:preserve-3d">' +
        '<svg viewBox="0 0 140 140" width="132" height="132" style="overflow:visible;display:block">' +
          '<defs>' +
            '<linearGradient id="mgi-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF8A4C"/><stop offset=".5" stop-color="#FF5A1F"/><stop offset="1" stop-color="#C93A0B"/></linearGradient>' +
            '<linearGradient id="mgi-edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
            '<linearGradient id="mgi-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
            '<clipPath id="mgi-clip"><rect x="0" y="0" width="140" height="140" rx="34"/></clipPath>' +
            '<filter id="mgi-bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
          '</defs>' +
          '<circle data-r="ring" cx="70" cy="70" r="70" fill="none" stroke="#FF5A1F" stroke-width="2" opacity="0"/>' +
          '<g data-r="tile" opacity="0">' +
            '<rect x="0" y="8" width="140" height="140" rx="34" fill="#000" opacity=".45" style="filter:blur(14px)"/>' +
            '<rect x="0" y="0" width="140" height="140" rx="34" fill="url(#mgi-fill)"/>' +
            '<rect x="1" y="1" width="138" height="138" rx="33" fill="none" stroke="url(#mgi-edge)" stroke-width="2"/>' +
            '<g clip-path="url(#mgi-clip)"><rect data-r="sheen" x="-60" y="-40" width="50" height="220" fill="url(#mgi-sheen)" transform="skewX(-20)" opacity="0"/></g>' +
            // M then G (arc + bar); pathLength=100 normalises the draw-on dash
            '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
              '<path data-r="ink" pathLength="100" d="M30 94 L30 48 L50 74 L70 48 L70 94" stroke="#0B0B0D" stroke-width="10"/>' +
              '<path data-r="ink" pathLength="100" d="M106.1 56.9 A20 20 0 1 0 112 71 L95 71" stroke="#0B0B0D" stroke-width="10"/>' +
              '<path data-r="trail" pathLength="100" d="M30 94 L30 48 L50 74 L70 48 L70 94" stroke="#FFE7D4" stroke-width="4" filter="url(#mgi-bloom)"/>' +
              '<path data-r="trail" pathLength="100" d="M106.1 56.9 A20 20 0 1 0 112 71 L95 71" stroke="#FFE7D4" stroke-width="4" filter="url(#mgi-bloom)"/>' +
            '</g>' +
          '</g>' +
          '<circle data-r="p" cx="70" cy="70" r="20" fill="#FF5A1F"/>' +
          '<path data-r="p" d="M53 88 L70 50 L87 88 Z" fill="#FF7A3D" stroke="#FF7A3D" stroke-width="4" stroke-linejoin="round"/>' +
          '<rect data-r="p" x="52" y="52" width="36" height="36" rx="8" fill="#E8430F"/>' +
        '</svg>' +
      '</div>' +
      '<div data-r="words" style="display:flex;flex-direction:column;gap:10px;white-space:nowrap">' +
        '<div data-r="title" style="font-size:64px;line-height:1;letter-spacing:-.035em;color:#F4F1EC;overflow:hidden;padding:4px 0 6px"></div>' +
        '<div data-r="by" style="font-size:13px;font-weight:600;letter-spacing:.32em;text-transform:uppercase;color:#7C7A80;padding-left:3px">by <span style="color:#FF5A1F">NoCodeHack</span></div>' +
      '</div>' +
    '</div>';

  var title = q('title')[0];
  'MG Studio'.split('').forEach(function (ch, i) {
    var s = document.createElement('span');
    s.textContent = ch === ' ' ? ' ' : ch;
    s.style.cssText = 'display:inline-block;font-weight:' + (i < 2 ? 800 : 300) + (i < 2 ? '' : ';color:#CFCAC4');
    title.appendChild(s);
  });

  function q(name) { return root.querySelectorAll('[data-r="' + name + '"]'); }
  function svgOrigin(el) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; return el; }
  var anims = [];
  function A(el, frames, opts) {
    opts.fill = 'both';
    var a = el.animate(frames, opts);
    anims.push(a);
    return a;
  }

  document.documentElement.appendChild(root);

  // Mark starts centred; it slides left once the wordmark arrives.
  var words = q('words')[0];
  var shift = (words.getBoundingClientRect().width + 30) / 2;
  var mark = q('mark')[0];

  // 1. Three primitives: wind up, fly in with overshoot, collide at centre.
  var from = [[-190, 30, -120], [0, -170, 90], [190, 40, 180]];
  q('p').forEach(function (el, i) {
    svgOrigin(el);
    var f = from[i], d = i * 60;
    A(el, [
      { transform: 'translate(' + f[0] + 'px,' + f[1] + 'px) rotate(' + f[2] + 'deg) scale(0)', opacity: 0, easing: BACK },
      { transform: 'translate(' + f[0] * 1.12 + 'px,' + f[1] * 1.12 + 'px) rotate(' + f[2] + 'deg) scale(1)', opacity: 1, offset: .3, easing: ANTIC },
      { transform: 'translate(0,0) rotate(0deg) scale(1.15)', opacity: 1, offset: .82, easing: 'linear' },
      { transform: 'translate(0,0) rotate(0deg) scale(0.2)', opacity: 0 }
    ], { duration: 580 - i * 60, delay: d, easing: 'linear' });
  });

  // 2. Merge: tile snaps out of the collision with a shockwave ring.
  var tile = svgOrigin(q('tile')[0]);
  A(tile, [
    { transform: 'scale(.25) rotate(-45deg)', opacity: 0 },
    { transform: 'scale(.25) rotate(-45deg)', opacity: 1, offset: .01 },
    { transform: 'scale(1) rotate(0deg)', opacity: 1 }
  ], { duration: 520, delay: 520, easing: BACK });
  A(svgOrigin(q('ring')[0]), [
    { transform: 'scale(.35)', opacity: 0, strokeWidth: 6 },
    { transform: 'scale(.36)', opacity: .9, strokeWidth: 6, offset: .01 },
    { transform: 'scale(1.9)', opacity: 0, strokeWidth: 0.5 }
  ], { duration: 650, delay: 540, easing: OUT });
  A(q('glow')[0], [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 900, delay: 500, easing: OUT });
  A(mark, [
    { transform: 'translateX(' + shift + 'px) rotateY(-28deg) rotateX(14deg)', easing: OUT },
    { transform: 'translateX(' + shift + 'px) rotateY(0deg) rotateX(0deg)', offset: .36 },
    { transform: 'translateX(' + shift + 'px) rotateY(0deg) rotateX(0deg)', offset: .4, easing: 'cubic-bezier(.7,0,.15,1)' },
    { transform: 'translateX(0px) rotateY(0deg) rotateX(0deg)' }
  ], { duration: 1050, delay: 520, easing: 'linear' });

  // 3. Monogram draws on, a light comet runs ahead of the ink.
  q('ink').forEach(function (el, i) {
    el.style.strokeDasharray = '100 100';
    A(el, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 420, delay: 760 + i * 150, easing: INOUT });
  });
  q('trail').forEach(function (el, i) {
    el.style.strokeDasharray = '9 200';
    A(el, [{ strokeDashoffset: 9, opacity: 1 }, { strokeDashoffset: -92, opacity: 1, offset: .92 }, { strokeDashoffset: -100, opacity: 0 }],
      { duration: 420, delay: 760 + i * 150, easing: INOUT });
  });
  A(q('sheen')[0], [{ transform: 'skewX(-20deg) translateX(0px)', opacity: 1 }, { transform: 'skewX(-20deg) translateX(260px)', opacity: 1 }],
    { duration: 650, delay: 1180, easing: INOUT });

  // 4. Wordmark: letters rise through a mask, staggered; byline tracks in.
  [].forEach.call(title.children, function (s, i) {
    A(s, [{ transform: 'translateY(110%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
      { duration: 560, delay: 1260 + i * 32, easing: OUT });
  });
  A(q('by')[0], [{ opacity: 0, letterSpacing: '.7em', transform: 'translateY(6px)' }, { opacity: 1, letterSpacing: '.32em', transform: 'translateY(0)' }],
    { duration: 600, delay: 1500, easing: OUT });

  // Exit: lift and fade, then hand the page back. Timeline-driven (not setTimeout) so seeking stays deterministic.
  var tail = null;
  function fade(delay, ms) {
    var a = root.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }],
      { duration: ms, delay: delay, easing: 'cubic-bezier(.4,0,1,1)', fill: 'both' });
    a.onfinish = function () { release(); root.remove(); };
    return a;
  }
  function release() { root.style.pointerEvents = 'none'; removeEventListener('keydown', skip, true); removeEventListener('pointerdown', skip, true); }
  function skip() {
    release();
    if (tail) tail.cancel();
    anims.forEach(function (a) { a.finish(); });
    tail = fade(0, 260);
  }
  // clicks pass through: the first click skips the intro AND reaches the button under it
  root.style.pointerEvents = 'none';
  addEventListener('pointerdown', skip, { capture: true, once: true });
  addEventListener('keydown', skip, true);

  if (reduced) anims.forEach(function (a) { a.finish(); });
  tail = fade(reduced ? 400 : END, reduced ? 300 : 380);
})();