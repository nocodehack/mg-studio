/* Loaded by projects.js; Lane A owns the Claude tab and its empty panel. */
(() => {
if (window.__NOPROJECT) return;
const api = async (url, data) => {
  const r = await fetch(url, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : undefined);
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not reach the server. Try again.'); return j;
};
const draftKey = 'mg-chat:' + P.dir;
let panel, input, feed, status, active, lastActivity = '', messages = [];
function mount() {
  if (panel) return true;
  panel = document.getElementById('claudePanel'); if (!panel) return false;
  document.head.insertAdjacentHTML('beforeend', `<style>
  #claudePanel{min-height:0}#claudePanel .claude-chat{display:flex;flex-direction:column;gap:12px;padding:14px;min-height:0;height:100%;box-sizing:border-box}
  #claudeFeed{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;min-height:90px;max-height:48vh;flex:1;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
  #claudeFeed p{margin:0 0 10px}#claudeFeed .chat-who{display:block;color:var(--muted);font-size:12px;margin-bottom:3px}
  #claudeMessage{width:100%;box-sizing:border-box;resize:vertical;min-height:80px;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:9px;font:inherit;font-size:14px}
  #claudePanel .chat-actions{display:flex;align-items:center;gap:8px}#claudeStatus{font-size:13px;color:var(--muted);margin:0;line-height:1.4}#claudePanel .chat-note{font-size:12px;color:var(--muted);line-height:1.4;margin:0}
  </style>`);
  panel.innerHTML = `<div class="claude-chat"><div id="claudeFeed" role="log" aria-label="Job activity and your messages" aria-live="polite"></div><p id="claudeStatus" role="status">Ready for your message.</p><form id="claudeForm"><label for="claudeMessage">Ask for a change</label><textarea id="claudeMessage" rows="3" maxlength="20000" placeholder="Tell Claude what to change..."></textarea><div class="chat-actions"><button class="btn blue" id="claudeSend">Send</button><button type="button" class="btn" id="claudeStop" hidden>Stop job</button><button type="button" class="btn" id="claudeTune" title="Model and effort for fixes and chat"></button></div></form><p class="chat-note">Closing the window does NOT stop the job. The server keeps it running. Stopping the app server stops it.</p></div>`;
  const tuneBtn = document.getElementById('claudeTune'), tuneLabel = () => { const t = window.__tuneOf?.('edit') || {}, cx = localStorage.getItem('mgEngine') === 'codex';
    tuneBtn.textContent = 'AI: ' + (cx ? 'Codex' : t.model || 'sonnet') + (t.effort ? ' · ' + t.effort : ''); };
  tuneLabel(); tuneBtn.onclick = async () => { await window.__tuneDlg?.(); tuneLabel(); };
  input = document.getElementById('claudeMessage'); feed = document.getElementById('claudeFeed'); status = document.getElementById('claudeStatus');
  input.value = localStorage.getItem(draftKey) || '';
  input.oninput = () => { localStorage.setItem(draftKey, input.value); window.__holdReload = !!input.value || !!window.__studioJobRunning; };
  document.getElementById('claudeForm').onsubmit = async e => {
    e.preventDefault(); const text = input.value.trim(); if (!text) return input.focus();
    const button = document.getElementById('claudeSend'); button.disabled = true;
    try { const r = await api('/api/chat', { text, engine: localStorage.getItem('mgEngine') || 'claude', ...(window.__tuneOf?.('edit') || {}) }); messages = r.messages; input.value = ''; localStorage.removeItem(draftKey); render(r.job); status.textContent = r.queued ? 'Saved. Your message will run after the current job.' : 'Your message is running.'; window.dispatchEvent(new CustomEvent('studio:chatjob', { detail: r.job })); }
    catch (e) { status.textContent = e.message; }
    finally { button.disabled = false; }
  };
  document.getElementById('claudeStop').onclick = async () => {
    try { const r = await api('/api/job/stop', {}); render(r.job); window.dispatchEvent(new CustomEvent('studio:chatjob', { detail: r.job })); } catch (e) { status.textContent = e.message; }
  };
  poll(); return true;
}
function render(job) {
  if (!mount()) return;
  if (job?.dir !== P.dir) job = null;
  active = job?.dir === P.dir && job.running;
  document.getElementById('claudeStop').hidden = !active;
  document.getElementById('claudeSend').textContent = active ? 'Queue message' : 'Send';
  status.textContent = active ? 'Working. You can queue another change.' : job?.interrupted ? 'The app server stopped. Your files and messages are saved.' : job?.code === 0 ? 'Done. You can ask for another change.' : job && job.code !== 0 ? 'Job stopped. Your files and messages are saved.' : 'Ready for your message.';
  const lines = job?.dir === P.dir ? job.activity || [] : [];
  const key = JSON.stringify([messages, lines]); if (key === lastActivity) return; lastActivity = key;
  const nearEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
  feed.replaceChildren();
  const add = (who, text) => { const p = document.createElement('p'), label = document.createElement('span'); label.className = 'chat-who'; label.textContent = who; p.append(label, document.createTextNode(text)); feed.append(p); };
  for (const message of messages) add('You', message.text);
  for (const line of lines) add(job.engine === 'codex' ? 'Codex' : job.engine === 'local' ? 'Render' : 'Claude', line);
  if (!messages.length && !lines.length) add('Claude', 'Job activity appears here. Pick parts of the timeline to include their times in a message.');
  if (nearEnd) feed.scrollTop = feed.scrollHeight;
}
async function poll() { try { const r = await api('/api/chat'); messages = r.messages; render(r.job); } catch (e) { if (status) status.textContent = 'Server unavailable. Your draft is saved. Reopen the app server to continue.'; } }
window.addEventListener('studio:job', e => render(e.detail));
window.addEventListener('studio:selection', e => {
  if (!mount()) return;
  const time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  const ranges = (e.detail?.ranges || []).filter(r => Number.isFinite(r.t0) && Number.isFinite(r.t1) && r.t0 >= 0 && r.t1 > r.t0);
  const text = ranges.map(r => `${time(r.t0)}-${time(r.t1)}: `).join('\n') + (e.detail?.text || '');
  input.value += (input.value ? '\n' : '') + text; input.oninput(); input.focus();
});
if (!mount()) { const observer = new MutationObserver(() => { if (mount()) observer.disconnect(); }); observer.observe(document.body, { childList: true, subtree: true }); }
setInterval(() => { if (panel) poll(); }, 3000);
})();
