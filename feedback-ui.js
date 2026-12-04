/* "Signal a bug or improvement": a header button + dialog. Posts to the local server (/api/feedback), which forwards it. */
(() => {
  const css = `.fbbtn{display:inline-flex;align-items:center;gap:6px;font:inherit;line-height:1;border:1px solid #33343a;color:#cfd0d6;border-radius:999px;padding:4px 12px 3px;cursor:pointer;position:fixed;left:50%;bottom:0;transform:translateX(-50%);border-bottom:0;border-radius:8px 8px 0 0;font-size:14px;font-weight:600;padding:9px 22px 8px;letter-spacing:.01em;z-index:60;background:#1c1512;color:#FFB48E;border-color:rgba(255,106,43,.55);box-shadow:0 -6px 24px rgba(0,0,0,.65),0 0 18px rgba(255,106,43,.28),inset 0 1px 0 rgba(255,255,255,.08);transition:background .15s}
.fbbtn:hover,.fbbtn:focus-visible{background:#2a1a12;border-color:#FF6A2B;color:#fff}
#fbOpen.fbbtn{box-shadow:0 -6px 24px rgba(0,0,0,.7),0 0 20px rgba(255,106,43,.35)!important;border:1px solid rgba(255,106,43,.6)!important;border-bottom:0!important;color:#FFC9AC}#fbOpen.fbbtn:hover{border-color:#FF6A2B!important;color:#fff}
body:has(dialog[open]) .fbbtn{display:none}
dialog.fb{background:#16171b;color:#e8e8ec;border:1px solid #2a2b31;border-radius:14px;padding:22px;width:min(460px,92vw)}
dialog.fb::backdrop{background:rgba(0,0,0,.55)}
.fb h3{margin:0 0 4px;font-size:18px}.fb p{margin:0 0 14px;color:#9a9ba3;font-size:13px}
.fb .kinds{display:flex;gap:8px;margin-bottom:12px}.fb .kinds button{flex:1;font:inherit;padding:8px;border-radius:10px;border:1px solid #33343a;background:none;color:#cfd0d6;cursor:pointer}
.fb .kinds button[aria-pressed=true]{border-color:#FF6A2B;color:#fff;background:#2a1a12}
.fb textarea,.fb input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;background:#0f1013;color:#e8e8ec;border:1px solid #2a2b31;border-radius:10px;padding:10px;margin-bottom:10px}
.fb textarea{min-height:120px;resize:vertical}.fb .row{display:flex;gap:8px;justify-content:flex-end;align-items:center}
.fb .row span{flex:1;font-size:12px;color:#9a9ba3}.fb .go{background:#FF6A2B;border:0;color:#111;font-weight:600}
.fb .row button{font:inherit;padding:8px 14px;border-radius:999px;border:1px solid #33343a;background:none;color:#cfd0d6;cursor:pointer}`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<button class="fbbtn" id="fbOpen" title="Signal a bug or improvement" aria-label="Report a bug or idea">Report a bug</button>
<dialog class="fb" id="fbDlg"><form method="dialog" id="fbForm">
<h3>Signal a bug or improvement</h3><p>It goes straight to the person who builds MG Studio. Fixed or answered within 12 hours.</p>
<div class="kinds"><button type="button" data-k="bug" aria-pressed="true">Something is broken</button><button type="button" data-k="idea" aria-pressed="false">An idea to make it better</button></div>
<label class="sr" for="fbText" style="position:absolute;left:-9999px">Message</label>
<textarea id="fbText" maxlength="1900" placeholder="What happened, or what you want. A few words is enough."></textarea>
<label class="sr" for="fbMail" style="position:absolute;left:-9999px">Your email</label>
<input id="fbMail" type="email" maxlength="200" placeholder="Your email, only if you want a reply (optional)">
<div class="row"><span id="fbMsg" role="status"></span><button type="button" id="fbCancel">Cancel</button><button type="submit" class="go" id="fbSend">Send</button></div>
</form></dialog>`);
  const $ = s => document.querySelector(s), dlg = $('#fbDlg'); let kind = 'bug';
  $('#fbOpen').onclick = () => { $('#fbMsg').textContent = ''; dlg.showModal(); $('#fbText').focus(); };
  $('#fbCancel').onclick = () => dlg.close();
  dlg.querySelectorAll('.kinds button').forEach(b => b.onclick = () => { kind = b.dataset.k;
    dlg.querySelectorAll('.kinds button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#fbForm').onsubmit = async e => { e.preventDefault(); const send = $('#fbSend'); send.disabled = true; $('#fbMsg').textContent = 'Sending...';
    try { const r = await fetch('/api/signal', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, text: $('#fbText').value, contact: $('#fbMail').value }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not send');
      $('#fbMsg').textContent = 'Sent. Thank you.'; $('#fbText').value = ''; setTimeout(() => dlg.close(), 1200);
    } catch (err) { $('#fbMsg').textContent = err.message; } finally { send.disabled = false; } };
})();
