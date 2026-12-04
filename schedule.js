/* Blotato API checked 2026-12-04: status YES (GET /posts/:submissionId), update YES
   (PATCH /schedules/:scheduleId), delete YES (DELETE /schedules/:scheduleId).
   Schedule IDs come from paginated GET /schedules, not the create response's submission ID.
   Docs: https://help.blotato.com/rest-api-reference/schedules
   https://help.blotato.com/rest-api-reference/publish-post/get-post
   Standalone: load after the mode buttons; no changes to the existing export panel. */
(() => {
  if (!location.protocol.startsWith('http')) return;
  const start = () => {
    const modes = document.querySelector('.modes');
    if (!modes || document.querySelector('#scheduleTab')) return;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const api = async (url, body) => {
      const r = await fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not save. Try again.'); return j;
    };
    const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const localDate = s => new Date(s + 'T12:00:00');
    const time = d => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const videoUrl = r => '/api/schedule/video?project=' + encodeURIComponent(r.project) + '&file=' + encodeURIComponent(r.file || r.name);
    const extraFields = { youtube: ['title', 'YouTube title'], facebook: ['pageId', 'Facebook Page ID'], pinterest: ['boardId', 'Pinterest Board ID'], discord: ['channelId', 'Discord Channel ID'], googlebusiness: ['locationId', 'Google Business Profile location ID'] };
    let cursor = new Date(), week = false, all = false, posts = [], renders = [], accounts = [], project = '', hasKey = false, busy = false, selected = null;
    document.head.insertAdjacentHTML('beforeend', `<style>
      #scheduleView,#scheduleEditor{color:var(--ink);background:var(--panel,var(--card));border:1px solid var(--line);font:inherit;color-scheme:dark;box-sizing:border-box}
      #scheduleView{position:fixed;inset:var(--schedule-top,78px) 0 0;margin:0;width:100%;max-width:none;height:calc(100dvh - var(--schedule-top,78px));max-height:none;padding:0;border-radius:0}
      #scheduleView[open]{display:flex;flex-direction:column}#scheduleView::backdrop{background:transparent}#scheduleEditor::backdrop{background:#0009}
      #scheduleView .sc-head{display:flex;align-items:center;gap:12px;flex-shrink:0;padding:20px 24px;border-bottom:1px solid var(--line)}
      #scheduleView h2{margin:0;font-size:23px;letter-spacing:-.02em}#scheduleView .sc-title{margin-right:auto}
      #scheduleView .sc-period{min-width:210px;text-align:center;font-size:16px;font-weight:600}
      #scheduleView .sc-layout{display:grid;grid-template-columns:244px minmax(0,1fr);flex:1;min-height:0}
      #scheduleView aside{padding:22px 18px;border-right:1px solid var(--line);overflow:auto;background:var(--lane)}
      #scheduleView aside h3{margin:0 0 6px;font-size:15px}#scheduleView .fine,#scheduleEditor .fine{color:var(--muted);font-size:12px}
      #scheduleView .sc-renders{display:grid;gap:12px;margin-top:22px}#scheduleView .sc-render{display:block;width:100%;text-align:left;padding:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;cursor:grab;overflow-wrap:anywhere}
      #scheduleView .sc-render video{width:100%;height:90px;object-fit:contain;background:var(--paper);border-radius:4px;display:block;margin-bottom:8px;pointer-events:none}
      #scheduleView .sc-body{display:flex;flex-direction:column;min-width:0;min-height:0}#scNotice{padding:10px 20px;color:var(--muted);border-bottom:1px solid var(--line);font-size:13px;min-height:40px;box-sizing:border-box}
      #scheduleView .sc-weekdays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid var(--line);color:var(--muted);font-size:12px}#scheduleView .sc-weekdays span{padding:10px 14px}
      #scGrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(108px,1fr);overflow:auto;flex:1;background:var(--lane)}
      #scGrid.sc-week{grid-template-rows:1fr}#scheduleView .sc-day{border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:10px;min-width:0;min-height:0;overflow:auto;background:var(--panel,var(--card))}
      #scheduleView .sc-day.sc-out{background:var(--lane)}#scheduleView .sc-date{background:none;color:var(--muted);border:0;border-radius:6px;padding:3px 6px;margin-bottom:5px;font:inherit;cursor:pointer;font-variant-numeric:tabular-nums}
      #scheduleView .sc-today .sc-date{background:var(--accent,#ff7a3d);color:var(--paper);font-weight:700}#scheduleView .sc-day.sc-over{outline:2px solid var(--accent,#ff7a3d);outline-offset:-3px}
      #scheduleView .sc-post{display:block;width:100%;text-align:left;overflow-wrap:anywhere;border:1px solid var(--line);border-radius:7px;padding:8px;margin:4px 0;background:var(--lane);color:var(--ink);font:inherit;cursor:grab;font-size:12px}
      #scheduleView .sc-post b{display:block;font-weight:500;margin:5px 0}#scheduleView .sc-meta{display:flex;justify-content:space-between;gap:4px;color:var(--muted);font-variant-numeric:tabular-nums}
      #scheduleView .sc-status{font-size:10px;border-radius:4px;padding:2px 5px;border:1px solid var(--line);display:inline-block}#scheduleView .sc-status[data-status=scheduled]{color:var(--accent,#ff7a3d)}#scheduleView .sc-status[data-status=failed]{color:var(--red,#e5412d)}
      #scheduleEditor{width:min(720px,94vw);max-height:88dvh;padding:26px;border-radius:14px;overflow:auto}#scheduleEditor h2{margin:0 0 20px;font-size:22px}#scheduleEditor label.sc-field{display:grid;gap:6px;margin:14px 0}#scheduleEditor input:not([type=checkbox]),#scheduleEditor select,#scheduleEditor textarea{box-sizing:border-box;width:100%;background:var(--lane);color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:9px;font:inherit}#scheduleEditor textarea{min-height:80px;resize:vertical}
      #scheduleEditor .sc-preview{width:180px;height:101px;object-fit:contain;background:var(--lane);border-radius:6px}#scheduleEditor .sc-video-row{display:flex;gap:18px;align-items:center}#scheduleEditor .sc-video-row label{flex:1}#scheduleEditor fieldset{border:1px solid var(--line);border-radius:8px;padding:12px;margin:18px 0}#scheduleEditor .sc-account{display:inline-flex;align-items:center;gap:7px;margin:5px 16px 5px 0}#scheduleEditor .sc-dates{display:grid;grid-template-columns:1fr 1fr;gap:18px}#scheduleEditor .sc-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:22px;flex-wrap:wrap}#scEditorError{color:var(--red,#e5412d);margin:10px 0}#scheduleEditor [hidden]{display:none!important}
      #scheduleView button:focus-visible,#scheduleEditor :focus-visible{outline:2px solid var(--accent,#ff7a3d);outline-offset:3px}#scheduleView button:disabled,#scheduleEditor button:disabled{opacity:.5;cursor:wait}#scheduleView input,#scheduleEditor input{accent-color:var(--accent,#ff7a3d)}#scheduleView ::selection,#scheduleEditor ::selection{background:var(--accent,#ff7a3d);color:var(--paper)}
      @media(max-width:900px){#scheduleView .sc-head{flex-wrap:wrap;padding:12px}#scheduleView .sc-layout{grid-template-columns:180px minmax(0,1fr)}#scheduleView .sc-period{min-width:140px}#scheduleView .sc-day{padding:4px}#scheduleView .sc-post{padding:4px;font-size:11px}}
      @media(prefers-reduced-motion:no-preference){#scheduleEditor[open]{animation:sc-enter .16s ease-out}@keyframes sc-enter{from{transform:translateY(8px)}to{transform:translateY(0)}}}
    </style>`);
    const tab = document.createElement('button'); tab.id = 'scheduleTab'; tab.textContent = 'Schedule'; tab.type = 'button'; tab.setAttribute('aria-haspopup', 'dialog'); modes.append(tab);
    document.body.insertAdjacentHTML('beforeend', `<dialog id="scheduleView" aria-labelledby="scHeading">
      <header class="sc-head"><button class="btn" id="scBack">Back</button><div class="sc-title"><h2 id="scHeading">Schedule</h2><span class="fine">Your finished videos, ready to go.</span></div><button class="btn" id="scPrev" aria-label="Previous period">Previous</button><span class="sc-period" id="scPeriod"></span><button class="btn" id="scNext" aria-label="Next period">Next</button><button class="btn" id="scToday">Today</button><button class="btn" id="scMonth" aria-pressed="true">Month</button><button class="btn" id="scWeek" aria-pressed="false">Week</button><button class="btn blue pri" id="scNew">New post</button></header>
      <div class="sc-layout"><aside><h3>Finished videos</h3><div class="fine">Drag a video to a day, or select it.</div><label class="sc-account"><input id="scAll" type="checkbox"> All projects</label><div id="scRenders" class="sc-renders"></div></aside><section class="sc-body" aria-label="Calendar"><div id="scNotice" role="status" aria-live="polite"></div><div class="sc-weekdays">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span>${x}</span>`).join('')}</div><div id="scGrid"></div></section></div></dialog>
      <dialog id="scheduleEditor" aria-labelledby="scEditorTitle"></dialog>`);
    const $ = id => document.getElementById(id), view = $('scheduleView'), editor = $('scheduleEditor');
    const notice = message => { $('scNotice').textContent = message || (!hasKey ? 'Add your Blotato key in Tools > Render & export to send' : 'Drag a video to a day to schedule a post. Times are local.'); };
    const report = e => notice(e.message);
    function draw() {
      $('scMonth').setAttribute('aria-pressed', String(!week)); $('scWeek').setAttribute('aria-pressed', String(week));
      const first = week ? new Date(cursor) : new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      first.setDate(first.getDate() - (first.getDay() + 6) % 7);
      const end = new Date(first); end.setDate(end.getDate() + 6);
      $('scPeriod').textContent = week ? `${first.toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}` : cursor.toLocaleDateString([], { month: 'long', year: 'numeric' });
      const count = week ? 7 : Math.ceil(((new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay() + 6) % 7 + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7) * 7;
      $('scGrid').classList.toggle('sc-week', week);
      $('scGrid').innerHTML = Array.from({ length: count }, (_, i) => {
        const d = new Date(first); d.setDate(d.getDate() + i); const key = day(d);
        const items = posts.filter(p => (all || p.project === project) && day(new Date(p.when)) === key).sort((a, b) => new Date(a.when) - new Date(b.when));
        return `<div class="sc-day ${d.getMonth() !== cursor.getMonth() ? 'sc-out' : ''} ${key === day(new Date()) ? 'sc-today' : ''}" data-day="${key}"><button class="sc-date" aria-label="New post on ${key}">${d.getDate()}</button>${items.map(p => `<button class="sc-post" draggable="${['draft', 'scheduled'].includes(p.status)}" data-post="${esc(p.id)}" title="${esc(p.error || p.syncError || p.accountName || '')}"><span class="sc-meta"><span>${esc(p.platform || 'Draft')}</span><time>${esc(time(new Date(p.when)))}</time></span><b>${esc(p.file)}</b><span class="sc-status" data-status="${esc(p.status)}">${esc(p.status)}</span></button>`).join('')}</div>`;
      }).join('');
      $('scRenders').innerHTML = renders.map((r, i) => `<button class="sc-render" draggable="true" data-render="${i}"><video muted preload="none" src="${esc(videoUrl(r))}"></video><b>${esc(r.name)}</b>${all ? `<div class="fine">${esc(r.projectName || '')}</div>` : ''}</button>`).join('') || '<p class="fine">No finished MP4s yet. Render a video in Tools > Render & export.</p>';
    }
    async function refresh() { const r = await api('/api/schedule'); posts = r.posts; hasKey = r.hasKey; draw(); notice(); }
    async function loadRenders() {
      const r = await api('/api/renders' + (all ? '?all=1' : ''));
      renders = r.renders.filter(x => !x.folder && /\.mp4$/i.test(x.name)).map(r => ({ ...r, project: r.project || project })); draw();
    }
    tab.onclick = async () => {
      view.style.setProperty('--schedule-top', Math.max(0, modes.closest('header')?.getBoundingClientRect().bottom || 0) + 'px');
      view.showModal(); tab.setAttribute('aria-expanded', 'true'); notice('Loading schedule…');
      try {
        project = (await api('/api/projects')).open;
        await refresh(); await loadRenders();
        accounts = []; if (hasKey) { accounts = (await api('/api/blotato/accounts')).accounts; if (!accounts.length) notice('Connect a social account in Blotato to send. You can still save drafts.'); }
      } catch (e) { report(e); }
    };
    view.addEventListener('close', () => { tab.setAttribute('aria-expanded', 'false'); tab.focus(); });
    $('scBack').onclick = () => view.close();
    for (const [id, delta] of [['scPrev', -1], ['scNext', 1]]) $(id).onclick = () => { if (week) cursor.setDate(cursor.getDate() + 7 * delta); else cursor = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1); draw(); };
    $('scToday').onclick = () => { cursor = new Date(); draw(); };
    $('scMonth').onclick = () => { week = false; draw(); }; $('scWeek').onclick = () => { week = true; draw(); };
    $('scAll').onchange = async e => { all = e.target.checked; try { await loadRenders(); } catch (e) { report(e); } };
    $('scNew').onclick = () => openEditor(day(cursor));
    view.addEventListener('click', e => {
      const post = e.target.closest('[data-post]'), render = e.target.closest('[data-render]'), cell = e.target.closest('[data-day]');
      if (post) openEditor(null, posts.find(p => p.id === post.dataset.post));
      else if (render) openEditor(day(cursor), null, renders[+render.dataset.render]);
      else if (cell) openEditor(cell.dataset.day);
    });
    view.addEventListener('dragstart', e => {
      const post = e.target.closest('[data-post]'), render = e.target.closest('[data-render]');
      if (post || render) { e.dataTransfer.setData('application/x-mg-schedule', JSON.stringify(post ? { id: post.dataset.post } : { render: +render.dataset.render })); e.dataTransfer.effectAllowed = post ? 'move' : 'copy'; }
    });
    view.addEventListener('dragover', e => { const cell = e.target.closest('[data-day]'); if (cell) { e.preventDefault(); cell.classList.add('sc-over'); } });
    view.addEventListener('dragleave', e => e.target.closest('[data-day]')?.classList.remove('sc-over'));
    view.addEventListener('drop', async e => {
      const cell = e.target.closest('[data-day]'); if (!cell) return; e.preventDefault(); cell.classList.remove('sc-over');
      try {
        const value = JSON.parse(e.dataTransfer.getData('application/x-mg-schedule'));
        if (value.id) {
          const p = posts.find(p => p.id === value.id); if (!p || busy) return;
          const d = localDate(cell.dataset.day), old = new Date(p.when); d.setHours(old.getHours(), old.getMinutes(), old.getSeconds(), 0);
          if (p.remoteId && !confirm(`Move this ${p.platform} post to ${d.toLocaleString()}?`)) return;
          busy = true; await api('/api/schedule/update', { id: p.id, when: d.toISOString() }); await refresh();
        } else if (renders[value.render]) openEditor(cell.dataset.day, null, renders[value.render]);
      } catch (e) { report(e); } finally { busy = false; }
    });
    function openEditor(date, post = null, render = null) {
      selected = post;
      const sent = !!post && post.status !== 'draft', editable = !post || ['draft', 'scheduled'].includes(post.status);
      const d = post ? new Date(post.when) : localDate(date); if (!post) d.setHours(18, 0, 0, 0);
      const choices = [...renders];
      if (post && !choices.some(r => r.project === post.project && r.name === post.file)) choices.push({ name: post.file, project: post.project });
      const chosen = post ? choices.findIndex(r => r.project === post.project && r.name === post.file) : Math.max(0, choices.indexOf(render));
      const platforms = [...new Set(accounts.map(a => a.platform))];
      editor.innerHTML = `<form id="scForm"><h2 id="scEditorTitle">${post ? 'Edit post' : 'New post'}</h2><div class="sc-video-row"><video class="sc-preview" id="scPreview" controls preload="metadata"></video><label class="sc-field">Video<select id="scVideo" ${sent ? 'disabled' : ''}>${choices.map((r, i) => `<option value="${i}" ${i === chosen ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label></div>
        ${sent ? `<p>${esc(post.platform)} · ${esc(post.accountName || post.accountId)} · ${esc(post.status)}</p>` : `<fieldset><legend>Social accounts</legend>${accounts.map(a => `<label class="sc-account"><input type="checkbox" name="account" value="${esc(a.id)}" ${post?.accountId === a.id ? 'checked' : ''}>${esc(a.name)} <span class="fine">${esc(a.platform)}</span></label>`).join('') || '<span class="fine">Add your Blotato key in Tools > Render & export to send</span>'}</fieldset>`}
        <label class="sc-field">Caption<textarea id="scCaption" ${editable ? '' : 'disabled'}>${esc(post?.text || '')}</textarea></label>
        ${sent ? '' : platforms.map(p => `<div data-platform="${esc(p)}" hidden><details><summary>${esc(p)} caption override</summary><label class="sc-field">Caption for ${esc(p)}<textarea data-override="${esc(p)}" placeholder="Use the main caption"></textarea></label></details>${extraFields[p] ? (() => { const [field, label] = extraFields[p]; return `<label class="sc-field">${label}<input data-extra="${esc(p)}" data-field="${field}" value="${esc(post?.extra?.[field] || '')}"></label>`; })() : ''}</div>`).join('')}
        <div class="sc-dates"><label class="sc-field">Date<input id="scDate" type="date" required value="${day(d)}" ${editable ? '' : 'disabled'}></label><label class="sc-field">Time<input id="scTime" type="time" required value="${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}" ${editable ? '' : 'disabled'}></label></div><p class="fine">Times use your local time zone: ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}.</p>
        <div id="scEditorError" role="alert">${esc(post?.error || post?.syncError || '')}</div><div class="sc-actions">${post && editable ? '<button class="btn" type="button" id="scCancelPost">Cancel post</button>' : ''}<button class="btn" type="button" id="scCloseEditor">Back</button>${editable ? (sent ? '<button class="btn blue" type="submit" data-action="update">Save changes</button>' : `<button class="btn" type="submit" data-action="draft">Save draft</button><button class="btn blue pri" type="submit" data-action="send" ${!hasKey || !accounts.length ? 'disabled' : ''}>Schedule posts</button>`) : ''}</div></form>`;
      const updatePreview = () => { const r = choices[+$('scVideo').value]; if (r) $('scPreview').src = videoUrl(r); };
      $('scVideo').onchange = updatePreview; updatePreview();
      const fields = () => editor.querySelectorAll('[data-platform]').forEach(el => { el.hidden = !accounts.some(a => a.platform === el.dataset.platform && [...editor.querySelectorAll('[name=account]:checked')].some(c => c.value === a.id)); });
      editor.querySelectorAll('[name=account]').forEach(el => el.onchange = fields); fields();
      $('scCloseEditor').onclick = () => editor.close();
      if ($('scCancelPost')) $('scCancelPost').onclick = async () => {
        if (busy || !confirm('Cancel this post?')) return;
        await action(async () => { await api('/api/schedule/cancel', { id: post.id }); editor.close(); await refresh(); });
      };
      $('scForm').onsubmit = async e => {
        e.preventDefault(); if (busy) return;
        const actionName = e.submitter?.dataset.action || (sent ? 'update' : 'draft');
        await action(async () => {
          const when = new Date($('scDate').value + 'T' + $('scTime').value).toISOString(), text = $('scCaption').value;
          if (sent) await api('/api/schedule/update', { id: selected.id, when, text });
          else {
            const r = choices[+$('scVideo').value]; if (!r) throw new Error('Render an MP4 first.');
            const selectedAccounts = accounts.filter(a => [...editor.querySelectorAll('[name=account]:checked')].some(c => c.value === a.id));
            if (actionName === 'send' && !selectedAccounts.length) throw new Error('Choose at least one account.');
            const batch = (selectedAccounts.length ? selectedAccounts : [{ id: '', platform: '', name: '' }]).map((a, i) => {
              const override = [...editor.querySelectorAll('[data-override]')].find(el => el.dataset.override === a.platform)?.value;
              const extra = [...editor.querySelectorAll('[data-extra]')].find(el => el.dataset.extra === a.platform);
              return { ...(selected && i === 0 ? { id: selected.id } : {}), project: r.project, file: r.name, accountId: a.id, accountName: a.name, platform: a.platform, text: override || text, extra: extra ? { [extra.dataset.field]: extra.value } : {}, when };
            });
            if (actionName === 'send' && !confirm(`Schedule ${batch.length} posts to ${selectedAccounts.map(a => a.name + ' (' + a.platform + ')').join(', ')} on ${new Date(when).toLocaleString()}?`)) return;
            const result = await api('/api/schedule', { posts: batch, send: actionName === 'send' });
            const errors = result.posts.filter(p => p.error || p.status === 'sending');
            if (errors.length) { editor.close(); await refresh(); notice(errors.map(p => p.error || 'Waiting for Blotato. Check the post in Blotato before sending again.').join(' ')); return; }
          }
          editor.close(); await refresh();
        });
      };
      editor.showModal();
    }
    async function action(fn) {
      busy = true; editor.querySelectorAll('button').forEach(b => b.disabled = true);
      try { await fn(); } catch (e) { $('scEditorError').textContent = e.message; }
      finally { busy = false; editor.querySelectorAll('button').forEach(b => b.disabled = b.dataset.action === 'send' && (!hasKey || !accounts.length)); }
    }
    setInterval(() => { if (view.open && !editor.open && !busy) refresh().catch(report); }, 60000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
