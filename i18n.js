/* Language pack: English is the source; i18n-<lang>.js (built from i18n\<lang>.json by build_index.py) maps each English UI text to its translation.
   Text nodes and placeholder/title/aria-label are swapped in place, also for everything the app draws later (MutationObserver).
   shortcut: exact-string dictionary, so texts with live numbers inside stay English; move those to templates if users ask. */
(() => {
const LANGS = { en: 'English', fr: 'Français', es: 'Español', ru: 'Русский', tr: 'Türkçe' };
const lang = LANGS[localStorage.getItem('mgLang')] ? localStorage.getItem('mgLang') : 'en';
document.documentElement.lang = lang;
const anchor = document.getElementById('sendTop');
if (anchor) {
  anchor.insertAdjacentHTML('afterend', `<select id="langPick" aria-label="Language" style="font:inherit;font-size:13px;background:rgba(255,255,255,.04);color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:6px 10px;margin-left:6px;cursor:pointer">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v}</option>`).join('')}</select>`);
  document.getElementById('langPick').onchange = e => { localStorage.setItem('mgLang', e.target.value); location.reload(); };
}
if (lang === 'en') return;
const SKIP = 'script,style,textarea,code,select,.slib,.scard,#refParts,.bc-sum b';
const s = document.createElement('script'); s.src = `/i18n-${lang}.js`; s.onload = () => run(window.__I18N || {}); document.head.append(s);
function run(D) {
  const tr = v => { const k = v.trim(), t = D[k]; return t && t !== k ? v.replace(k, t) : null; };
  const node = n => { const p = n.parentElement; if (!p || p.closest(SKIP)) return; const t = tr(n.nodeValue); if (t != null) n.nodeValue = t; };
  const attrs = e => { for (const a of ['placeholder', 'title', 'aria-label']) { const v = e.getAttribute && e.getAttribute(a); if (v) { const t = tr(v); if (t != null) e.setAttribute(a, t); } } };
  const walk = root => { if (root.nodeType === 3) return node(root); if (root.nodeType !== 1 || root.closest(SKIP)) return;
    attrs(root); root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(attrs);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; n = w.nextNode();) node(n); };
  walk(document.body);
  new MutationObserver(ms => { for (const m of ms) {
    if (m.type === 'characterData') node(m.target);
    else if (m.type === 'attributes') attrs(m.target);
    else m.addedNodes.forEach(walk); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
}
})();
