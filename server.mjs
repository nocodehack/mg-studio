// MG Studio server: projects, brief, storyboard, references, review, approval for HyperFrames films.
// usage: node server.mjs [projectDir] [--home <projectsFolder>] [--styles <styleLibrary>] [--port 4400] [--no-play] [--no-stills]
// Serves the editor, the open project's mg/project.json, the real HyperFrames player (`hyperframes play` on port+1, proxied),
// and writes what the creator decides to files Claude reads:
//   mg/notes/round-<N>.json + .md (Send notes) · mg/APPROVED.json (Approve) · mg/project.json brief + beats (Brief / Storyboard)
// Claude jobs (storyboard, build) run `claude -p` inside the project folder; their log is mg/jobs/<kind>-<time>.log.
// No dependencies beyond Node 18+.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as texts from './texts.mjs';
import { randomUUID, createHash } from 'node:crypto';
import * as feedback from './feedback.mjs';
import * as updater from './updater.mjs';
import { HANDOFF, needsHandoff, activityLines, recoveredJob } from './job-utils.mjs';
import { measure } from './costmodel.mjs';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const valued = ['--port', '--home', '--styles', '--codex-guard'].map(opt);
const argDir = args.find(a => !a.startsWith('--') && !valued.includes(a));
const port = +(opt('--port') || 4400), hfPort = port + 1;
const here = path.dirname(fileURLToPath(import.meta.url));
const home = path.resolve(opt('--home') || process.env.MG_STUDIO_HOME || path.join(os.homedir(), 'mg-studio'));
const libFile = opt('--styles') || process.env.MG_STUDIO_STYLES || path.join(home, 'style-library', 'library.json');
const kit = fs.existsSync(path.join(here, 'kit')) ? path.join(here, 'kit') : path.resolve(here, '..', '..', 'kit');   // repo: kit/ next to server.mjs
const [guard5h, guardWeek] = (opt('--codex-guard') || process.env.MG_STUDIO_CODEX_GUARD || '90,90').split(',').map(Number);
fs.mkdirSync(home, { recursive: true });
const regFile = path.join(home, 'projects.json');   // extra project folders that live outside home

/* ---------- projects ---------- */
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const projFileOf = d => path.join(d, 'mg', 'project.json');
function hasComposition(d) {
  try { return /<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*>/i.test(fs.readFileSync(path.join(d, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, '')); } catch { return false; }
}
function projectDirs() {
  const inHome = fs.readdirSync(home, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(home, e.name)).filter(d => fs.existsSync(projFileOf(d)));
  const reg = readJson(regFile, []).filter(d => fs.existsSync(path.join(d, 'index.html')) || fs.existsSync(projFileOf(d)));
  return [...new Set([...inHome, ...reg].map(d => path.resolve(d)))];
}
function register(d) { const reg = readJson(regFile, []); if (!reg.some(x => path.resolve(x) === d) && path.dirname(d) !== home) { reg.push(d); fs.writeFileSync(regFile, JSON.stringify(reg, null, 2)); } }
function summary(d) {
  let p = readJson(projFileOf(d), null);
  if (!p) { try { const h = fs.readFileSync(path.join(d, 'index.html'), 'utf8').match(/<[^>]*data-composition-id="[^"]+"[^>]*>/)?.[0] || '', n = k => +(h.match(new RegExp(`data-${k}="([\\d.]+)"`))?.[1] || 0); p = { width: n('width'), height: n('height'), duration: n('duration'), beats: [] }; } catch { p = {}; } }
  if (!p.name && path.basename(d) === 'film') p.name = path.basename(path.dirname(d));   // <name>/film layout
  const st = path.join(d, 'mg', 'stills', 'times.json');
  const stills = readJson(st, []), mid = stills[Math.floor(stills.length / 3)];
  const beats = p.beats || [], cnt = s => beats.filter(b => b.status === s).length;
  return { dir: d, name: p.name || path.basename(d), line: p.brief?.line || '', round: p.round || 1, duration: p.duration, width: p.width, height: p.height,
    beats: beats.length, planned: cnt('planned'), approved: fs.existsSync(path.join(d, 'mg', 'APPROVED.json')), built: hasComposition(d),
    thumb: mid ? `/thumb?dir=${encodeURIComponent(d)}&f=${encodeURIComponent(path.basename(mid.file))}` : null,
    updated: Math.max(...[projFileOf(d), path.join(d, 'index.html')].filter(f => fs.existsSync(f)).map(f => fs.statSync(f).mtimeMs), 0) };
}
const slug = s => (s || 'film').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'film';
const SIZES = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };

/* ---------- the open project ---------- */
let dir = null, mg, projFile, stillsDir, hf = null;
function rootInfo() {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const root = html.match(/<[^>]*data-composition-id="[^"]+"[^>]*>/)?.[0] || '';
  const num = (k, d) => +(root.match(new RegExp(`data-${k}="([\\d.]+)"`))?.[1] || d);
  return { width: num('width', 1920), height: num('height', 1080), fps: num('fps', 30), duration: num('duration', 10) };
}
const built = () => !!dir && hasComposition(dir);
function stopPlayer() { if (!hf) return; try { process.platform === 'win32' ? execSync(`taskkill /pid ${hf.pid} /T /F`, { stdio: 'ignore' }) : hf.kill(); } catch {} hf = null; }
function startPlayer() {
  stopPlayer(); if (args.includes('--no-play') || !built()) return;
  hf = spawn('npx', ['hyperframes', 'play', JSON.stringify(dir), '--port', String(hfPort), '--no-open'], { shell: true, stdio: 'ignore' });
}
function openProject(d) {
  d = path.resolve(d);
  if (!fs.existsSync(path.join(d, 'index.html')) && !fs.existsSync(projFileOf(d))) throw new Error(`Not a project: ${d}`);
  dir = d; mg = path.join(dir, 'mg'); projFile = path.join(mg, 'project.json'); stillsDir = path.join(mg, 'stills');
  fs.mkdirSync(path.join(mg, 'notes'), { recursive: true });
  if (!fs.existsSync(projFile)) {   // first open of a built film: read size, fps and length from the root composition
    const r = rootInfo();
    writeProject({ name: path.basename(dir), round: 1, ...r, bpm: 120, usage: { before: 0, roundBase: 3, perSmall: 1, perBig: 4 },
      beats: [{ id: 'all', name: 'Whole video', start: 0, end: r.duration, status: 'built', source: 'drawn', morph: false, pick: 'A', idea: '', words: [], in: '', out: '', look: {}, drafts: {} }],
      music: { title: '' }, sfx: [], checks: [], passed: [], notes: [] });
  }
  register(dir); startPlayer();
  if (built() && !stillList().length && !args.includes('--no-stills')) makeStills(); else stillsVer = lastVer = version(true);
  console.log(`open: ${dir}`);
}
const readProject = () => JSON.parse(fs.readFileSync(projFile, 'utf8'));
const writeProject = p => fs.writeFileSync(projFile, JSON.stringify(p, null, 2));

// Stills for storyboard + contact sheet: one per second, made by `hyperframes snapshot` (re-made on /api/stills).
function stillList() {
  const map = readJson(path.join(stillsDir, 'times.json'), null);
  return map ? map.map(s => ({ t: s.t, src: '/stills/' + encodeURIComponent(path.basename(s.file)) })) : [];
}
let stillsBusy = false, stillsVer = 0, lastVer = 0, lastChange = 0;
function makeStills() {
  if (stillsBusy || !built()) return; stillsBusy = true; stillsVer = version(true);
  const d = dir, sd = stillsDir, n = Math.max(2, Math.round(readProject().duration));
  const p = spawn('npx', ['hyperframes', 'snapshot', JSON.stringify(d), '--frames', String(n), '--output', JSON.stringify(sd), '--json'], { shell: true });
  let out = ''; p.stdout.on('data', x => out += x);
  p.on('close', code => {
    stillsBusy = false;
    try {
      const j = JSON.parse(out.slice(out.indexOf('{')));
      const shots = (j.frames || j.snapshots || j.files || []).map(f => ({ t: +(f.time ?? f.t ?? f.seconds), file: f.path || f.file }));
      if (shots.length) fs.writeFileSync(path.join(sd, 'times.json'), JSON.stringify(shots));
      console.log(`stills: ${shots.length} frames`);
      if (shots.length && d === dir) { lockCheck(); runChecks(); }
    } catch (e) { console.log(`stills: snapshot exited ${code}, no JSON (${e.message})`); }
  });
}
// Fresh stills after every change (Claude's fixes, text edits, restores), once the files have been quiet for 8 s.
setInterval(() => { if (!dir || !built() || stillsBusy || (job && job.code == null) || args.includes('--no-stills')) return;
  const v = version(true); if (v !== lastVer) { lastVer = v; lastChange = Date.now(); return; }
  if (v !== stillsVer && Date.now() - lastChange > 8000) makeStills(); }, 4000);

/* ---------- versions: a copy of the project before every Claude pass, restore in one click ---------- */
const SKIP = new Set(['node_modules', 'renders', 'refs', 'jobs', 'versions', 'notes', '.git']);
function walkFiles(root, rel = '', out = []) {
  for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) { if (SKIP.has(e.name)) continue;
    const r = path.join(rel, e.name); e.isDirectory() ? walkFiles(root, r, out) : out.push(r); } return out;
}
const versionsDir = () => path.join(mg, 'versions');
function snapshot(label) {
  const id = `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${slug(label)}`, dst = path.join(versionsDir(), id);
  let skipped = 0;
  for (const r of walkFiles(dir)) { const s = path.join(dir, r); if (fs.statSync(s).size > 25e6) { skipped++; continue; }   // big media never changes; not copied
    fs.mkdirSync(path.dirname(path.join(dst, r)), { recursive: true }); fs.copyFileSync(s, path.join(dst, r)); }
  fs.writeFileSync(path.join(dst, 'version.json'), JSON.stringify({ id, label, at: Date.now(), round: readProject().round, skipped }));
  console.log(`version: ${id}`); return id;
}
function versions() {
  if (!fs.existsSync(versionsDir())) return [];
  return fs.readdirSync(versionsDir()).map(id => readJson(path.join(versionsDir(), id, 'version.json'), null)).filter(Boolean).sort((a, b) => b.at - a.at)
    .map(v => { const st = readJson(path.join(versionsDir(), v.id, 'mg', 'stills', 'times.json'), []), mid = st[Math.floor(st.length / 3)];
      return { ...v, thumb: mid ? `/vthumb/${encodeURIComponent(v.id)}/${encodeURIComponent(path.basename(mid.file))}` : null }; });
}
function restore(id) {
  const src = path.join(versionsDir(), path.basename(id)); if (!fs.existsSync(path.join(src, 'version.json'))) throw new Error('Unknown version.');
  const keep = snapshot('before restore'), want = new Set(walkFiles(src).filter(r => r !== 'version.json'));
  for (const r of walkFiles(dir)) if (!want.has(r) && fs.statSync(path.join(dir, r)).size <= 25e6) fs.rmSync(path.join(dir, r));   // saved in `keep` first
  for (const r of want) { fs.mkdirSync(path.dirname(path.join(dir, r)), { recursive: true }); fs.copyFileSync(path.join(src, r), path.join(dir, r)); }
  return keep;
}

/* ---------- locked beats: after every change, their frames are compared with the last version (ffmpeg, frameDiff) ---------- */
// Biggest local change between two frames: both shrunk to a 64x36 grey grid, max |a-b| (0 = same, 255 = black vs white).
// shortcut: a whole-frame score (SSIM) missed a changed caption (0.98 for a real edit); the grid max catches any local change.
function frameDiff(a, b) { try { const o = execSync(`ffmpeg -hide_banner -i "${a}" -i "${b}" -lavfi "[0:v]format=gray,scale=64:36[x];[1:v]format=gray,scale=64:36[y];[x][y]blend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YMAX" -f null - 2>&1`, { encoding: 'utf8' });
  const m = o.match(/YMAX=(\d+)/); return m ? +m[1] : null; } catch { return null; } }
function lockCheck() {
  const pr = readProject(), locked = pr.beats.filter(b => b.locked), checks = (pr.checks || []).filter(c => !String(c.id).startsWith('lock-'));
  const prev = versions().find(v => fs.existsSync(path.join(versionsDir(), v.id, 'mg', 'stills', 'times.json')));
  if (locked.length && prev) {
    const old = readJson(path.join(versionsDir(), prev.id, 'mg', 'stills', 'times.json'), []), now = readJson(path.join(stillsDir, 'times.json'), []);
    for (const b of locked) for (const s of now.filter(s => s.t >= b.start && s.t < b.end)) {
      const o = old.find(x => Math.abs(x.t - s.t) < .05); if (!o) continue;
      const v = frameDiff(path.join(versionsDir(), prev.id, 'mg', 'stills', path.basename(o.file)), path.join(stillsDir, path.basename(s.file)));
      if (v == null) { console.log(`lock check: could not compare frame ${s.t}`); continue; }
      if (v > 40) { checks.push({ id: `lock-${b.id}`, t: s.t, sev: 'red', size: 'Big', name: `Locked beat "${b.name}" changed`, detail: `Frame at ${s.t.toFixed(1)} s differs from version "${prev.label}" (difference ${v}/255). Locked beats must not change.`, fix: `Put beat "${b.name}" back exactly as in version ${prev.id}, or restore that version.` }); break; }
    }
  }
  pr.checks = checks; writeProject(pr);
  console.log(`lock check: ${locked.length} locked, ${checks.filter(c => String(c.id).startsWith('lock-')).length} changed`);
}
const recentTextVersion = () => versions().some(v => v.label === 'text edits' && Date.now() - v.at < 600000);
/* ---------- automatic checks: `hyperframes check --json` (lint, runtime, layout, contrast, craft, audio) -> the Checks lane ---------- */
let checksBusy = false;
const SECTION_SIZE = { lint: 'Small', runtime: 'Small', layout: 'Small', contrast: 'Small', motion: 'Small', craft: 'Big', audio: 'Big' };
function runChecks() {
  if (checksBusy || !built()) return; checksBusy = true;
  const d = dir, pc = spawn('npx', ['hyperframes', 'check', '--json', JSON.stringify(d)], { shell: true });
  let out = ''; pc.stdout.on('data', x => out += x);
  pc.on('close', () => { checksBusy = false; if (d !== dir) return;
    try {
      const j = JSON.parse(out.slice(out.indexOf('{'))), list = [];
      for (const [sec, r] of Object.entries(j)) for (const f of (r && Array.isArray(r.findings) ? r.findings : [])) {
        if (f.severity !== 'error' && f.severity !== 'warning' && !(sec === 'layout' && f.severity === 'info')) continue;
        const name = String(f.code || sec).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
        list.push({ id: `hf-${sec}-${list.length}`, t: +(f.time ?? 0), sev: f.severity === 'error' ? 'red' : 'amber', size: SECTION_SIZE[sec] || 'Small', name,
          detail: `${f.message || ''}${f.selector ? ` (${f.selector})` : ''}`.slice(0, 400), fix: `${f.fixHint || f.fix || f.message || name}${f.selector ? ` Element: ${f.selector}.` : ''}`.slice(0, 400), from: 'hyperframes check' });
      }
      const pr = readProject(); pr.checks = [...(pr.checks || []).filter(c => !String(c.id).startsWith('hf-')), ...list.slice(0, 40)]; writeProject(pr);
      console.log(`checks: ${list.length} findings`);
    } catch (e) { console.log(`checks: could not read the report (${e.message})`); }
  });
}
const lockLine = p => { const l = p.beats.filter(b => b.locked); return l.length ? `LOCKED beats, do not change anything visible in them: ${l.map(b => `"${b.name}" ${tc(b.start)}-${tc(b.end)}`).join(', ')}. Change only what is asked.` : ''; };

/* ---------- style library (read-only catalogue; videos stay on the sites' CDNs until one is picked) ---------- */
const styles = () => [...myStyles(), ...readJson(libFile, [])];
let styleFetch = null;
let styleStatus = { state: fs.existsSync(libFile) ? 'ready' : 'missing', count: readJson(libFile, []).length, done: 0, total: 0, errors: [], at: Date.now() };
function refreshStyles() {
  if (styleFetch) return;
  styleStatus = { ...styleStatus, state: 'fetching', done: 0, total: 0, errors: [], at: Date.now() };
  styleFetch = import('./styles-fetch.mjs').then(({ fetchLibrary }) => fetchLibrary({ out: libFile, onProgress: p => {
    Object.assign(styleStatus, p); console.log(`styles: ${p.done}/${p.total}, ${p.count} entries, ${p.errors.length} errors`);
  } })).then(r => { styleStatus.state = r.count && Object.values(r.counts).some(Boolean) ? 'ready' : 'error'; })
    .catch(e => { Object.assign(styleStatus, { state: 'error', errors: [...styleStatus.errors, { error: e.message }], at: Date.now() }); console.error('styles:', e.message); })
    .finally(() => { styleFetch = null; });
}
async function pickStyle(s, target) {
  const rd = path.join(target, 'refs'); fs.mkdirSync(rd, { recursive: true });
  const name = `${slug(s.id)}-${randomUUID()}.mp4`;
  let video = null;
  if (s.video) {
    const r = await fetch(s.video, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) throw new Error(`Could not download the reference video (${r.status}).`);
    fs.writeFileSync(path.join(rd, name), Buffer.from(await r.arrayBuffer()), { flag: 'wx' }); video = `refs/${name}`;
  }
  return { id: s.id, name: s.title, creator: s.creator, site: s.site, url: s.url, video, poster: s.poster,
    style: `By ${s.creator} (${s.creator_url || ''}), from ${s.site}: ${s.url || ''}\n\n${s.prompt || ''}\n${s.full_prompt || ''}`, note: '', ranges: [] };
}
function references(pr) {
  if (Array.isArray(pr.brief?.references)) return pr.brief.references;
  const b = pr.brief || {};
  return b.refPick ? [{ ...b.refPick, note: '', ranges: [] }] : b.refFile || b.refUrl ? [{ id: 'legacy-reference', name: b.ref || b.refFile || b.refUrl, video: b.refFile || null, url: b.refUrl || '', note: '', ranges: [] }] : [];
}
function saveReferences(target, refs) {
  const file = projFileOf(target), pr = readJson(file, {}); pr.brief ||= {};
  pr.brief.references = refs; pr.brief.ref = refs.map(r => r.name).join(', ');
  delete pr.brief.refPick; delete pr.brief.refFile; delete pr.brief.refUrl;
  if (refs[0]?.site) pr.brief.refPick = refs[0]; // Keep older clients working while all references live in the list.
  fs.writeFileSync(file, JSON.stringify(pr, null, 2));
  const folder = path.join(target, 'mg');
  fs.writeFileSync(path.join(folder, 'REFERENCES.json'), JSON.stringify(refs, null, 2));
  const guide = path.join(folder, 'STYLE.md'), previous = fs.existsSync(guide) ? fs.readFileSync(guide, 'utf8') : '';
  const start = '<!-- studio-references -->', end = '<!-- /studio-references -->';
  const block = `${start}\n# References\nTake ONLY its style (look, type, motion, pacing). Never its subject, words, logos or characters.\n\n` + refs.map(r =>
    `## ${r.name}\nReference: ${r.video || r.url || 'saved style'}\n${r.style || ''}\nThe user liked: ${r.note || '(no note yet)'}\n` + (r.ranges || []).map(x => `- From ref ${r.name}, ${tc(x.t0)}-${tc(x.t1)}: the user liked ${x.note || r.note || '(no note yet)'}`).join('\n')).join('\n\n') + `\n${end}`;
  const i = previous.indexOf(start), j = previous.indexOf(end);
  fs.writeFileSync(guide, i >= 0 && j >= i ? previous.slice(0, i) + block + previous.slice(j + end.length) : previous + '\n\n' + block);
  return pr.brief;
}
function myWork() {   // the user's finished films: renders of their OTHER projects
  const out = [];
  for (const d of projectDirs()) { if (dir && path.resolve(d) === path.resolve(dir)) continue;
    const rd = path.join(d, 'renders'); if (!fs.existsSync(rd)) continue; const s = summary(d);
    for (const n of fs.readdirSync(rd)) { if (!/\.(mp4|mov|webm)$/i.test(n)) continue; const file = path.join(rd, n), st = fs.statSync(file);
      out.push({ id: 'work-' + createHash('sha1').update(file).digest('hex').slice(0, 12), name: `${s.name} · ${n.replace(/\.[^.]+$/, '')}`, project: s.name, file, mb: +(st.size / 1e6).toFixed(1), at: st.mtimeMs, poster: s.thumb }); } }
  return out.sort((a, b) => b.at - a.at);
}
function validLink(value) {
  const u = new URL(String(value)); if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('Use an http or https video link.'); return u.href;
}
async function uploadMedia(req, target, folder, name) {
  name = path.basename(name || '').replace(/[^\w.\- ]+/g, '_');
  if (!/\.(png|jpe?g|webp|gif|svg|mp4|webm|mov)$/i.test(name)) throw new Error('Video or image files only.');
  const root = path.join(target, folder); fs.mkdirSync(root, { recursive: true });
  const file = `${path.parse(name).name}-${randomUUID()}${path.extname(name)}`, full = path.join(root, file);
  const ws = fs.createWriteStream(full, { flags: 'wx' }); let n = 0;
  await new Promise((ok, no) => {
    req.on('data', c => { n += c.length; if (n > 1e9) { req.unpipe(ws); ws.destroy(new Error('Choose a file smaller than 1 GB.')); req.resume(); } });
    req.on('aborted', () => ws.destroy(new Error('Upload interrupted. Please try again.')));
    req.on('error', no); ws.on('error', no); ws.on('finish', ok); req.pipe(ws);
  });
  return { name, file: `${folder}/${file}` };
}
function assetList(target) {
  const folder = path.join(target, 'assets'); fs.mkdirSync(folder, { recursive: true });
  return { folder, assets: walkFiles(folder).map(f => ({ name: f, file: 'assets/' + f.replaceAll(path.sep, '/') })) };
}

/* ---------- Claude jobs: storyboard (brief -> beats) and build (beats -> film) ---------- */
const runningFile = path.join(home, 'running-job.json');
let job = recoveredJob(readJson(runningFile, null));
function persistJob() { if (job) { const { proc, ...saved } = job; fs.writeFileSync(runningFile + '.tmp', JSON.stringify(saved, null, 2)); fs.renameSync(runningFile + '.tmp', runningFile); } }
if (job) persistJob();
const skill = n => { try { return fs.readFileSync(path.join(kit, n, 'SKILL.md'), 'utf8'); } catch { return ''; } };
const CRAFT = `CRAFT RULES (on top of the look in mg/STYLE.md; use the hyperframes skill for the HyperFrames authoring rules):
- Camera close: the main element fills 50-70% of the frame. Never a small object in a big empty frame, never text hiding in corners.
- One main element carries the film and turns into the next beat's element (size, shape, fill change). No slide-after-slide.
- Depth: background with slow life (drift, grain, light), the hero in the middle with light and shadow, one foreground accent.
- Real screens from assets/ are pushed in until their text is readable (28 px or more at 1080p).
- Few words: headlines 64 px or more, nothing readable under 40 px, one accent word at most per line.
- Rhythm: the picture rests, but a small move starts every 0.4-0.6 s; a move takes about 5 frames, fast in, settles, no bounce. Hard cuts or very short crossfades.
- Frame 0 is a finished picture; the last 1.5 s holds.
- Before you finish: npx hyperframes snapshot (6 frames) and LOOK at them; fix anything small, empty, clipped, overlapping or unreadable; then npx hyperframes check and fix every error.`;
// Claude cannot watch video: each reference video becomes frame sheets (4x3 grid, time order) it reads before designing.
// shortcut: 12 frames per picked part (or per whole video), cached by file name; raise the grid if Claude misses fast motion.
function refSheets(p) {
  const out = [], fd = path.join(mg, 'ref-frames'); fs.mkdirSync(fd, { recursive: true });
  for (const r of references(p)) {
    if (!r.video || /^https?:/.test(r.video) || /\.(png|jpe?g|gif|webp|svg)$/i.test(r.video)) continue;
    const src = path.join(dir, r.video); if (!fs.existsSync(src)) continue;
    let len = 0; try { len = +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${src}"`).toString().trim() || 0; } catch {}
    const parts = (r.ranges || []).length ? r.ranges : len ? [{ t0: 0, t1: len }] : [];
    for (const x of parts) {
      const span = Math.max(.5, x.t1 - x.t0), fps = +(12 / span).toFixed(3), name = `${String(r.id).replace(/[^\w-]/g, '')}-${x.t0}-${x.t1}.jpg`, to = path.join(fd, name);
      if (!fs.existsSync(to)) try { execSync(`ffmpeg -y -hide_banner -loglevel error -ss ${x.t0} -t ${span} -i "${src}" -vf "fps=${fps},scale=480:-2,tile=4x3:padding=4" -frames:v 1 "${to}"`); } catch { continue; }
      out.push(`mg/ref-frames/${name} (${r.name}, ${x.t0}-${(+x.t1).toFixed(1)} s, one frame every ${(1 / fps).toFixed(2)} s)`);
    }
  }
  return out;
}
const CAPSTYLE = {   // the brief's caption designs (brief-cards.js), as rules Claude can build
  pop: 'BOLD POP: heavy sans, white, uppercase, 2-4 words on screen, the word being spoken scales up 1.25x in the brand accent colour with a quick pop (0.12 s), soft dark shadow.',
  karaoke: 'KARAOKE: one full line of the sentence in white at 55% opacity; the word being spoken turns full white on a rounded accent-colour highlight that slides from word to word.',
  boxed: 'BOXED: each word on its own solid black rounded box (padding 0.15em 0.35em), bold white text, the spoken word in the accent colour, boxes appear one by one.',
  clean: 'CLEAN SUBTITLE: medium-weight white sentence case, small (about 3.5% of the height), centred low, subtle shadow, no animation beyond a fade per line.',
  glow: 'GLOW: one word at a time, centred, bold, warm white with a soft accent-colour glow, each word fades and scales in from 0.9.' };
function jobPrompt(kind, p, request = {}) {
  const b = p.brief || {}, ref = references(p).length ? `Read EVERY reference and the user's notes and time ranges in mg/REFERENCES.json and mg/STYLE.md. From each ref X, t0-t1: use what the user liked. Inspect the selected sections, match only style, never subject, words, logos or characters.${(sh => sh.length ? `
FRAME SHEETS of the references (4x3 grid, read left to right, top to bottom, in time order). Read EVERY sheet with the Read tool BEFORE you design or change anything, and study the motion between frames: what moves, how far, the easing, the timing, the type, colour and layout:
- ${sh.join('\n- ')}` : '')(refSheets(p))}` : 'There is no reference: choose one clear look and write it in numbers into mg/STYLE.md.';
  const facts = `Music: ${b.music === 'none' ? 'NONE (silent film)' : 'if assets/ has a music file the creator dropped, use it; otherwise, when the `heygen` command works (heygen auth status), add an instrumental background track that fits the style and BPM with the HyperFrames media-use skill (bgm), if neither is possible, leave it silent and say so in one line'}
Sound effects: ${b.sfx === false ? 'NONE' : '3-5 subtle SFX on key moments (a whoosh on a big move, a click on a click, a soft hit on a reveal) with the HyperFrames media-use skill or free local sounds; always under the voice and music'}\nCaptions: ${b.captions === false ? 'OFF: no on-screen captions or subtitles' : `ON: word-by-word captions synced to the voice, readable, inside the safe zone (skip if the film has no voice). Caption design: ${CAPSTYLE[b.captionStyle] || CAPSTYLE.pop}${p.height > p.width ? ' VERTICAL 9:16 (Shorts/Reels/TikTok): captions sit at about 60-68% of the height, never in the top 220 px, the bottom 420 px or the right 140 px; max 3 words per line; text at least 64 px.' : ''}`}\nFilm in one line: ${b.line || '(none)'}\nWho it is for: ${b.audience || '(none)'}\nProduct URL: ${b.url || '(none)'}\nLength: ${p.duration} s · ${p.width}x${p.height} · ${p.fps} fps · music ${p.bpm} BPM · voice: ${b.voice || 'none'}\nWords from the creator (LOCKED, never reword): ${b.words || '(none: write them)'}\n${ref}\nBrand assets and text: read assets/ and mg/ASSETS.json.${b.lengthMode === 'script' ? ' FOLLOW MY SCRIPT: derive the duration from the voice file if present; otherwise estimate from the full script at 150 words/minute. Keep every word.' : ''}${voiceLine()}`;
  if (kind === 'feedback') return `Read mg/project.json. A client sent feedback on this ${p.duration} s film. Split it into separate change requests and place each on the timeline using the beats. Feedback:\n${request.text}\nAnswer with ONLY a JSON array, no prose: [{"t":seconds inside the right beat,"tag":"Small" (text/timing/colour) or "Big" (redesign),"text":"short change request","quote":"the client's own words"}]. Whole-film requests start at 0. Skip praise. Keep every real request. Do not edit the film.`;
  if (kind === 'chat') return `You are inside a MG Studio project. Read mg/project.json, BRIEF.md if present, mg/STYLE.md, mg/REFERENCES.json, mg/chat.json, recent mg/jobs/ logs, assets/ and review notes. ${lockLine(p)}\n${facts}\nThe creator asks:\n${request.message}\nMake only the requested change. Keep locked beats unchanged. Do not render unless asked.`;
  if (kind === 'fix') { const nd = path.join(mg, 'notes'), last = fs.existsSync(nd) ? fs.readdirSync(nd).filter(f => /^round-\d+\.md$/.test(f)).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6))).at(-1) : null;
    return `You are inside a built MG Studio film (HyperFrames). The creator sent review notes: read mg/notes/${last || 'round-N.md'} (each note has a time or time range, a beat and what to change). Fix ONLY what the notes ask, in the composition files; leave everything else byte-for-byte unchanged. ${lockLine(p)}
${facts}
After fixing, run npx hyperframes lint and fix errors you caused. Do not render. Finish with one line per note: done or why not.`; }
  if (kind === 'assets') return `Capture real brand images, videos, logos and UI screenshots from this product URL into assets/: ${b.url}. Use npx hyperframes capture. Keep all existing assets. Write mg/ASSETS.json listing the files and what they show. Do not build the film.`;
  if (kind === 'beat') { const b = p.beats.find(x => x.id === request.beats[0]), r = request.how === 'ref' && references(p).find(x => x.id === request.refId), n = request.notes ? `"${request.notes}"` : '';
    const how = request.how === 'notes' ? `Follow the creator's notes for this board: ${n}. Keep everything else about it.`
      : r ? `Rebuild it following the reference "${r.name}" (its frame sheets are listed above, read them first). Take only its style, never its subject.${n ? ` The creator likes about it: ${n}` : ''}`
      : `Make something else: invent a NEW idea for this board, clearly different from the current one ("${b.idea || 'none yet'}"). Keep its seconds and its words.`;
    const where = built() ? `The film is built: change ONLY this board's scene in the composition files (its seconds ${tc(b.start)}-${tc(b.end)}). Every other second stays byte-for-byte unchanged. Then set its status to "built" in mg/project.json.`
      : `The film is not built yet: rewrite only this board in mg/project.json (name, idea, motion, look) and its section of BRIEF.md.`;
    return `Rebuild ONLY the board (beat) with ID ${b.id}, "${b.name}", ${tc(b.start)}-${tc(b.end)}. Read mg/project.json first. ${how}
${where}
Keep every other beat unchanged, with its order, ID, start/end and lock. ${lockLine(p)}
${facts}
Do not render the final film.`; }
  if (kind === 'storyboard' && request.beats?.length) return `Redo ONLY these beat IDs: ${request.beats.join(', ')}. Read mg/project.json first. Keep every other beat byte-for-byte unchanged, including its order, ID, start/end and lock. For selected beats keep ID and start/end; rewrite their name, idea, words, motion and look as needed. Locked beats never change.\n${facts}\nUpdate mg/project.json and the matching beat sections of BRIEF.md only. Do not build or render. ${lockLine(p)}`;
  if (kind === 'storyboard') return `You are inside a MG Studio project folder. The creator pressed "Make the storyboard" and chose "let me decide": do NOT ask questions, decide and write files.\n\n${facts}\n\nFollow the mg-brief skill below (sections 2-4). Steps:\n1. If there is a product URL, capture real assets into assets/ (npx hyperframes capture <url>). Never draw logos or UI from memory.\n2. Update mg/STYLE.md as said above; preserve EVERY reference note and selected time range from mg/REFERENCES.json. Include each "from ref X, t0-t1: the user liked ..." in BRIEF.md too.\n3. Write the beat grid INTO mg/project.json: replace "beats" only, keep every other field. Each beat: id (short slug), name (3-5 words), start, end (seconds, on bars of the BPM, covering 0 to ${p.duration} with no gaps), idea (one line: "you do X, Y visibly changes"), words ([[seconds, "word"], ...] for on-screen/spoken words), in, out, source ("real asset" | "screen capture" | "drawn"), morph (true when it continues the previous beat's main element), status "planned", pick "A", look {}, drafts {}.\n4. Write BRIEF.md (the build prompt a fresh session follows).\n${lockLine(p)}\nDo not build or render the film.\n\n--- mg-brief skill (its folder, for references/: ${path.join(kit, 'mg-brief')}) ---\n${skill('mg-brief')}`;
  if (kind === 'reflow') { const f = p.reflowFrom || {}, vert = p.height > p.width;
    return `You are inside a MG Studio project folder: a copy of a finished ${f.width}x${f.height} film that must become ${p.width}x${p.height}. Do it now, do not ask questions.\n\n${facts}\n${lockLine(p)}\n\nRe-lay out EVERY scene for the new frame: set data-width="${p.width}" data-height="${p.height}" on the root composition (and every sub-composition), then recompose each beat so its main element fills the new frame well (not a letterboxed copy). Keep the beats, their times, the words (LOCKED), the morph links, the style (mg/STYLE.md) and the assets.${vert ? ' Vertical safe zones: keep text and key UI out of the top 220 px, the bottom 420 px and the right 140 px (Shorts/TikTok/Reels buttons and captions). Text at least 48 px.' : ''}\n${CRAFT}\n Set each beat's status to "built" in mg/project.json (keep every other field). Write NOTES.md (what changed per beat). Do not render.`; }
  if (kind === 'style') return `You are inside a finished MG Studio project. The creator pressed "Promote to my style": turn this film into a reusable style they own.\n\nRead mg/STYLE.md, BRIEF.md, the composition (index.html, compositions/) and EVERY review note in mg/notes/*.md (the creator's taste: what they asked to change is what they dislike).\nWrite mg/MY-STYLE.md (under 300 lines, plain English, numbers not adjectives):\n# Name (3-5 words)\n## Look (palette hex, type families + px sizes at 1080p, grain/texture)\n## Motion (easing curves, durations ms, how things enter/leave, camera)\n## Pacing (seconds per beat, cuts per bar at the BPM)\n## The creator's rules (one line each, learned from the notes: "never ...", "always ...")\n## Paste block (one paragraph prompt anyone can paste to get this style about THEIR subject)\nDo not change any other file.`;
  return `You are inside a MG Studio project folder. The creator approved the storyboard and pressed "Build the film". Build it now, do not ask questions.\n\n${facts}\n${lockLine(p)}\n\nBuild a HyperFrames composition in THIS folder (index.html + compositions/ + assets/) that follows BRIEF.md, mg/STYLE.md and the beats in mg/project.json exactly (one idea per beat, its times, its words, morph links). Use real assets from assets/.\n${CRAFT}\n Then set each built beat's status to "built" in mg/project.json (keep every other field). Write NOTES.md (what you built, any defect you could not fix). Do not render the final video.`;
}
// Every job is measured (stream-json result: cost, tokens, minutes) into <home>/jobs-history.json: the estimate for the next one.
const histFile = path.join(home, 'jobs-history.json');
const MODELS = { draft: 'sonnet', polish: 'opus', cheap: 'haiku' };
// the user's own model/effort per job (job dialog, chat chip); anything else falls back to the Draft/Polish preset
const TUNE = { model: ['haiku', 'sonnet', 'opus'], effort: ['low', 'medium', 'high', 'xhigh', 'max'] };
const cleanTune = b => ({ ...(TUNE.model.includes(b?.model) ? { model: b.model } : {}), ...(TUNE.effort.includes(b?.effort) ? { effort: b.effort } : {}) });
const STAGE = { storyboard: 'storyboard', beat: 'storyboard', build: 'build', reflow: 'build', fix: 'edit', chat: 'edit', feedback: 'edit' };
function spent() {   // this project's AI use per stage: storyboard cost is visible before the build starts
  const out = {};
  for (const x of readJson(histFile, []).filter(x => dir && x.project === path.basename(dir) && STAGE[x.kind])) {
    const s = out[STAGE[x.kind]] ||= { runs: 0, cost: 0, mins: 0, codex5h: 0 }; s.runs++; s.cost += x.cost || 0; s.mins += x.mins || 0;
    if (x.plan?.h5) s.codex5h += Math.max(0, (x.plan.h5[1] ?? 0) - (x.plan.h5[0] ?? 0));
    s.last = x.model + (x.effort && x.engine !== 'codex' ? ' · ' + x.effort : ''); }
  try { const jd = path.join(dir, 'mg', 'jobs');   // Claude 5-hour / weekly % per job, from the rate_limit_event lines in its log
    for (const f of fs.readdirSync(jd).filter(f => f.endsWith('.log'))) { const st = STAGE[f.split('-')[0]]; if (!st) continue;
      const fp = path.join(jd, f), mt = fs.statSync(fp).mtimeMs, c = pctCache.get(fp);
      const m = c?.mt === mt ? c.m : measure(fs.readFileSync(fp, 'utf8')); pctCache.set(fp, { mt, m });
      if (!m || m.five < 0 || m.week < 0) continue; const s = out[st] ||= { runs: 0, cost: 0, mins: 0, codex5h: 0 };
      s.five = +((s.five || 0) + m.five).toFixed(1); s.week = +((s.week || 0) + m.week).toFixed(1); } } catch {}
  return out;
}
const pctCache = new Map();
// shortcut: plan % estimates come from cost-model.json steps (measured with Opus on a 30 s film, scaled by length); per-model % needs more measured runs
function stepPct(kind) { const c = readJson(path.join(here, 'cost-model.json'), {}), st = c.steps?.[{ storyboard: 'storyboard', beat: 'storyboard', build: 'build', reflow: 'build', fix: 'fix', chat: 'fix' }[kind]];
  const k = kind === 'build' && dir ? (readProject().duration || 30) / 30 : 1;
  return { pct: st ? { five: +(st.five * k).toFixed(1), week: +(st.week * k).toFixed(1) } : null, basis: c.plan || 'max5x', planScale: c.planScale || { pro: 5, max5x: 1, max20x: 0.25 } }; }
function estimate(kind, model) {
  const h = readJson(histFile, []).filter(x => x.kind === kind && x.model === model && x.ok), dur = dir ? readProject().duration : 30;
  if (!h.length) return null;
  if (model.startsWith('codex')) { const d = h.map(x => x.plan?.h5?.[1] - x.plan?.h5?.[0]).filter(x => x >= 0).sort((a, b) => a - b), m = h.map(x => x.mins).sort((a, b) => a - b);
    const k = kind === 'build' ? dur / (h[0].duration || 30) : 1; return { n: h.length, plan: d.length ? +(d[Math.floor(d.length / 2)] * k).toFixed(1) : null, mins: +(m[Math.floor(m.length / 2)] * k).toFixed(1) }; }
  const per = h.map(x => ({ c: x.cost / (kind === 'build' ? x.duration || 30 : 1), m: x.mins / (kind === 'build' ? x.duration || 30 : 1) })), med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const k = kind === 'build' ? dur : 1;
  return { n: h.length, cost: +(med(per.map(x => x.c)) * k).toFixed(2), mins: +(med(per.map(x => x.m)) * k).toFixed(1) };
}
/* ---------- Codex as the engine (ChatGPT plan): plan % from its own session logs, tokens from `codex exec --json` ---------- */
let hasCodex = null;
const codexOk = () => hasCodex ??= (() => { try { execSync(process.platform === 'win32' ? 'where codex' : 'which codex', { stdio: 'ignore' }); return true; } catch { return false; } })();
function codexUsage() {   // newest rollout's rate limits: primary = 5 h window, secondary = week
  const root = path.join(os.homedir(), '.codex', 'sessions'); let files = [];
  try { files = fs.globSync('*/*/*/*.jsonl', { cwd: root }).map(f => path.join(root, f)).sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs).slice(-5); } catch {}
  const out = {};
  for (const key of ['primary', 'secondary']) for (const f of files.slice().reverse()) {
    const hits = fs.readFileSync(f, 'utf8').match(new RegExp(`"${key}":\{[^}]*\}`, 'g')); if (!hits) continue;
    const o = JSON.parse(hits.at(-1).slice(key.length + 3)); out[key] = o.resets_at * 1000 < Date.now() ? { used: 0, resets: o.resets_at } : { used: o.used_percent, resets: o.resets_at }; break; }
  return out;
}
function codexResult(log) {   // tokens + last message from `codex exec --json`
  let tokens = 0, said = ''; for (const line of (() => { try { return fs.readFileSync(log, 'utf8').split('\n'); } catch { return []; } })()) { let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.type === 'turn.completed' && o.usage) tokens += (o.usage.input_tokens || 0) + (o.usage.output_tokens || 0);
    if (o.type === 'item.completed' && o.item?.type === 'agent_message') said = o.item.text; }
  return { tokens, said: said.slice(-600) };
}
function codexGuard() {
  const u = codexUsage();
  if ((u.primary?.used ?? 0) >= guard5h || (u.secondary?.used ?? 0) >= guardWeek) throw new Error(`Codex plan too full: ${u.primary?.used ?? '?'}% of the 5 h window, ${u.secondary?.used ?? '?'}% of the week (limit ${guard5h}% / ${guardWeek}%).`);
  return u;
}
const codexArgs = (cwd, effort) => ['exec', '--skip-git-repo-check', '-s', 'danger-full-access', '-C', cwd, '--json', '-c', `model_reasoning_effort=${effort}`, '-'].map(a => `"${a}"`);

function resultOf(log) {   // the last stream-json "result" line + the last thing Claude said
  let txt = ''; try { const f = fs.openSync(log, 'r'), size = fs.fstatSync(f).size, n = Math.min(size, 200000), b = Buffer.alloc(n); fs.readSync(f, b, 0, n, size - n); fs.closeSync(f); txt = b.toString('utf8'); } catch {}
  let result = null, said = '';
  for (const line of txt.split('\n').reverse()) { let o; try { o = JSON.parse(line); } catch { continue; }
    if (!result && o.type === 'result') result = o;
    if (!said && o.type === 'assistant') said = (o.message?.content || []).filter(c => c.type === 'text').map(c => c.text).join(' ');
    if (result && said) break; }
  return { result, said: (said || txt.slice(-400)).slice(-600) };
}
function startJob(kind, mode = 'polish', engine = 'claude', request = {}, continuation = null) {
  if (!continuation && job && (job.code == null || job.stopping)) throw new Error(`A ${job.kind} job is still running.`);
  const cx = engine === 'codex'; if (cx && !codexOk()) throw new Error('Codex is not installed on this PC.');
  const before = cx ? codexGuard() : null, target = continuation?.dir || dir;
  const p = readJson(projFileOf(target), {}), jd = path.join(target, 'mg', 'jobs');
  const t = request.tune || {}, cEff = t.effort ? t.effort.replace('max', 'xhigh') : mode === 'draft' || mode === 'cheap' ? 'low' : 'high';   // Codex has no 'max'
  const model = cx ? `codex-${cEff}` : t.model || MODELS[mode] || 'opus', effort = cx ? cEff : t.effort || null; fs.mkdirSync(jd, { recursive: true });
  if (!continuation && (kind !== 'storyboard' || built())) snapshot(kind === 'beat' ? `before beat ${request.beats[0]}` : `before ${kind}`);   // 'before beat <id>' = the earlier builds the viewer lists
  const log = path.join(jd, `${kind}-${randomUUID()}.log`), out = fs.openSync(log, 'a');
  const proc = cx ? spawn('codex', codexArgs(target, cEff), { cwd: target, shell: true, stdio: ['pipe', out, out] })
    : spawn('claude', ['-p', '--model', model, '--output-format', 'stream-json', '--verbose', ...(effort ? ['--effort', effort] : []), '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash(npx hyperframes:*)', 'Bash(npx hyperframes *)', 'Bash(yt-dlp:*)', 'Bash(ffmpeg:*)'].map(a => `"${a}"`),
    { cwd: target, shell: true, stdio: ['pipe', out, out] });
  const j = job = continuation || { kind, dir: target, model, effort, engine, started: Date.now(), code: null, duration: p.duration, before, continued: 0, request, mode,
    originalBeats: kind === 'storyboard' || kind === 'beat' ? p.beats : null, queued: [] };
  j.proc = proc; j.log = log; j.code = null;
  const prompt = continuation ? `Read mg/HANDOFF.md and continue the unfinished job. If it is missing after a context-limit error, recover from the existing files and logs in mg/jobs/. Original task:\n${jobPrompt(kind, p, request)}` : jobPrompt(kind, p, request);
  proc.stdin.on('error', e => fs.appendFileSync(log, `\n${e.message}\n`));
  proc.on('error', e => fs.appendFileSync(log, `\n${e.message}\n`));
  const input = `Work ONLY inside this folder: ${target}. Never touch files outside it.\n${HANDOFF}\n\n${prompt}`;
  fs.writeFileSync(log.replace(/\.log$/, '.prompt.md'), input);
  proc.stdin.end(input);
  persistJob();
  proc.on('close', code => {
    fs.closeSync(out); j.stopping = false;
    const output = fs.readFileSync(log, 'utf8');
    if (cx) { const r = codexResult(log), a = codexUsage(); j.tokens = (j.tokens || 0) + r.tokens; j.plan = { h5: [j.before.primary?.used, a.primary?.used], week: [j.before.secondary?.used, a.secondary?.used] }; }
    else { const { result } = resultOf(log); j.cost = (j.cost || 0) + (result?.total_cost_usd || 0); j.tokens = (j.tokens || 0) + (result?.usage?.input_tokens || 0) + (result?.usage?.output_tokens || 0) + (result?.usage?.cache_read_input_tokens || 0); if (result?.is_error) code = 1; }
    if (!j.stopped && needsHandoff(output, j.continued)) {
      j.continued++; persistJob();
      try { startJob(kind, mode, engine, request, j); return; } catch (e) { fs.appendFileSync(log, `\nCould not continue: ${e.message}`); code = 1; }
    }
    j.finished = Date.now();
    j.code = j.stopped ? -1 : needsHandoff(output, 0) ? 1 : code ?? -1;
    if ((kind === 'storyboard' || kind === 'beat') && j.originalBeats) {
      const current = readJson(projFileOf(target), p), selected = request.beats;
      if (selected?.length) current.beats = j.originalBeats.map(b => b.locked || !selected.includes(b.id) ? b : { ...(current.beats || []).find(x => x.id === b.id) || b, id: b.id, start: b.start, end: b.end, locked: b.locked });
      else for (const old of j.originalBeats.filter(b => b.locked)) { const i = current.beats.findIndex(b => b.id === old.id); if (i >= 0) current.beats[i] = old; else current.beats.push(old); }
      fs.writeFileSync(projFileOf(target), JSON.stringify(current, null, 2));
    }
    const h = readJson(histFile, []); h.push({ kind, engine, model, effort, ok: j.code === 0, cost: j.cost || 0, tokens: j.tokens, plan: j.plan, mins: +((Date.now() - j.started) / 60000).toFixed(2), duration: j.duration, at: Date.now(), project: path.basename(j.dir) });
    fs.writeFileSync(histFile, JSON.stringify(h, null, 1)); persistJob();
    console.log(`job ${kind} exit ${j.code}`);
    if ((kind === 'build' || kind === 'reflow') && j.code === 0 && target === dir) { startPlayer(); makeStills(); }
    if (kind === 'style' && j.code === 0) promoteStyle(target);
    runQueuedChat(j);
  });
  console.log(`job ${kind} (${model}) -> ${log}`); return job;
}
function runQueuedChat(j) {
  if (j.stopped || !j.queued?.length || j.dir !== dir) return;
  const messages = j.queued; j.queued = []; persistJob();
  const engine = j.engine === 'codex' ? 'codex' : messages[0].engine || 'claude';
  try { startJob('chat', 'draft', engine, { message: messages.map(x => x.text).join('\n\n'), tune: messages.at(-1).tune }); }
  catch (e) { j.queued = messages; fs.appendFileSync(j.log, `\nQueued messages saved; could not start: ${e.message}`); persistJob(); }
}
function jobInfo() {
  if (!job) return null;
  const { proc, originalBeats, request, ...info } = job;
  let output = ''; try { const f = fs.openSync(job.log, 'r'), size = fs.fstatSync(f).size, n = Math.min(size, 200000), buffer = Buffer.alloc(n); fs.readSync(f, buffer, 0, n, size - n); fs.closeSync(f); output = buffer.toString('utf8'); } catch {}
  const activity = activityLines(output);
  return { ...info, running: job.code == null, mins: +(((job.finished || Date.now()) - job.started) / 60000).toFixed(1), activity, tail: activity.at(-1) || output.slice(-300) };
}
function stopJob() {
  if (!job || job.code != null || !job.proc) return;
  job.stopped = true; job.stopping = true;
  try { process.platform === 'win32' ? execSync(`taskkill /pid ${job.proc.pid} /T /F`, { stdio: 'ignore' }) : job.proc.kill('SIGTERM'); } catch {}
  job.code = -1; persistJob();
}

/* ---------- client feedback (email, doc, chat) -> timed notes on the beats, by the cheap model ---------- */
async function parseFeedback(text, engine = 'claude') {
  if (text.trim().length < 5) throw new Error('Paste the feedback first.');
  const pr = readProject();
  const j = startJob('feedback', 'cheap', engine, { text: text.slice(0, 20000) });
  await new Promise(resolve => { const timer = setInterval(() => { if (j.code != null) { clearInterval(timer); resolve(); } }, 250); });
  if (j.code !== 0) throw new Error('Feedback import stopped. Your feedback is saved in the job prompt. Try again.');
  let said = '';
  for (const raw of fs.readFileSync(j.log, 'utf8').split('\n')) {
    let event; try { event = JSON.parse(raw); } catch { continue; }
    if (event.type === 'assistant') said = (event.message?.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n') || said;
    if (event.type === 'result' && event.result) said = event.result;
    if (event.item?.type === 'agent_message') said = event.item.text;
  }
  let arr; try { arr = JSON.parse(said.match(/\[[\s\S]*\]/)?.[0]); } catch { throw new Error('Could not read the feedback. Try again.'); }
  if (!Array.isArray(arr)) throw new Error('Could not read the feedback. Try again.');
  return { notes: arr.filter(n => n && n.text).map(n => ({ t: Math.min(pr.duration - .05, Math.max(0, +n.t || 0)), tag: n.tag === 'Big' ? 'Big' : 'Small', text: String(n.text).slice(0, 500), quote: String(n.quote || '').slice(0, 500) })), cost: j.cost, tokens: j.tokens, engine };
}

/* ---------- renders: draft MP4, final MP4, and the NLE hand-off pack (alpha MOV + audio + .srt + beat markers) ---------- */
const srtTime = t => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
function handoffExtras(d, outDir, mix) {   // captions from the beats' words, beat markers, every audio clip as its own file with its start time
  const pr = readJson(path.join(d, 'mg', 'project.json'), { beats: [] }); fs.mkdirSync(outDir, { recursive: true });
  let srt = '', n = 1;
  for (const b of pr.beats) { const w = b.words || []; if (!w.length) continue;
    srt += `${n++}\n${srtTime(w[0][0])} --> ${srtTime(Math.min(b.end, (w.at(-1)[0] || b.start) + 1.2))}\n${w.map(x => x[1]).join(' ')}\n\n`; }
  fs.writeFileSync(path.join(outDir, 'captions.srt'), srt || '');
  fs.writeFileSync(path.join(outDir, 'beat-markers.csv'), 'name,start_seconds,end_seconds,timecode_30fps\n' + pr.beats.map(b => `"${String(b.name).replace(/"/g, "'")}",${b.start.toFixed(3)},${b.end.toFixed(3)},${tc(b.start)}`).join('\n') + '\n');
  const html = ['index.html', ...(fs.existsSync(path.join(d, 'compositions')) ? fs.globSync('compositions/**/*.html', { cwd: d }) : [])].map(f => fs.readFileSync(path.join(d, f), 'utf8')).join('\n');
  const clips = [...html.matchAll(/<audio[^>]*>/g)].map(m => ({ src: m[0].match(/src="([^"]+)"/)?.[1], start: +(m[0].match(/data-start="([\d.]+)"/)?.[1] || 0), id: m[0].match(/id="([^"]+)"/)?.[1] || '' })).filter(c => c.src && !/^https?:/.test(c.src));
  const lines = ['file,start_seconds,element'];
  clips.forEach((c, i) => { const src = path.resolve(d, c.src); if (!src.startsWith(d) || !fs.existsSync(src)) return;
    const to = path.join(outDir, 'audio', `${String(i + 1).padStart(2, '0')}-${path.basename(src, path.extname(src))}.wav`); fs.mkdirSync(path.dirname(to), { recursive: true });
    try { execSync(`ffmpeg -y -hide_banner -loglevel error -i "${src}" "${to}"`); lines.push(`audio/${path.basename(to)},${c.start},${c.id}`); } catch {} });
  fs.writeFileSync(path.join(outDir, 'audio-clips.csv'), lines.join('\n') + '\n');
  if (mix && fs.existsSync(mix)) try { execSync(`ffmpeg -y -hide_banner -loglevel error -i "${mix}" -vn "${path.join(outDir, 'full-mix.wav')}"`); } catch {}
  fs.writeFileSync(path.join(outDir, 'README.txt'), `Hand-off pack for CapCut / Premiere / DaVinci / Final Cut\n\noverlay-alpha.mov  the film with transparency (ProRes 4444). Only parts with no background are see-through.\nfull-mix.wav       all sound in one track\naudio/             every sound clip as its own file; audio-clips.csv says where each one starts\ncaptions.srt       the on-screen and spoken words, timed\nbeat-markers.csv   where each beat starts and ends\n`);
}
function lastUsage() {   // newest Claude 5-hour / weekly % seen in this project's job logs (claude -p stream-json)
  try { const jd = path.join(mg, 'jobs'); const logs = fs.readdirSync(jd).filter(f => f.endsWith('.log')).map(f => path.join(jd, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const f of logs.slice(0, 5)) { const m = [...fs.readFileSync(f, 'utf8').matchAll(/"unifiedWindows":\{"five_hour":\{"utilization":([\d.]+)[^}]*\},"seven_day":\{"utilization":([\d.]+)/g)].at(-1);
      if (m) return { five: Math.round(m[1] * 100), week: Math.round(m[2] * 100), at: fs.statSync(f).mtimeMs }; } } catch {}
  return {};
}
function startRender(kind) {   // kind: draft | final | handoff
  if (job && job.code == null) throw new Error(`A ${job.kind} job is still running.`);
  if (!built()) throw new Error('Build the film first.');
  const freeGB = os.freemem() / 2 ** 30; if (freeGB < 4) throw new Error(`Only ${freeGB.toFixed(1)} GB of memory free: close something and try again (a render needs about 4 GB).`);
  const pr = readProject(), stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 13), base = path.join(dir, 'renders', `${slug(pr.name)}-r${pr.round}-${kind}-${stamp}`);
  fs.mkdirSync(path.join(dir, 'renders'), { recursive: true }); fs.mkdirSync(path.join(mg, 'jobs'), { recursive: true });
  const workers = String(Math.max(1, Math.min(6, Math.floor(freeGB - 2))));
  const steps = kind === 'handoff' ? [['mov', base + '/overlay-alpha.mov', 'standard'], ['mp4', base + '/full.mp4', 'draft']] : [['mp4', base + '.mp4', kind === 'final' ? 'delivery' : 'draft']];
  if (kind === 'handoff') fs.mkdirSync(base, { recursive: true });
  const log = path.join(mg, 'jobs', `render-${kind}-${stamp}.log`), out = fs.openSync(log, 'a'), d = dir;
  const j = job = { kind: 'render', what: kind, dir, model: 'hyperframes', engine: 'local', started: Date.now(), log, proc: null, code: null, output: kind === 'handoff' ? base : base + '.mp4' };
  const next = i => {
    if (i >= steps.length) { fs.closeSync(out); j.code = 0; persistJob();
      if (kind === 'handoff') { try { handoffExtras(d, base, base + '/full.mp4'); fs.rmSync(base + '/full.mp4', { force: true }); } catch (e) { fs.appendFileSync(log, String(e)); } }
      const h = readJson(histFile, []); h.push({ kind: 'render', engine: 'local', model: kind, ok: true, cost: 0, mins: +((Date.now() - j.started) / 60000).toFixed(2), duration: pr.duration, at: Date.now(), project: path.basename(d) }); fs.writeFileSync(histFile, JSON.stringify(h, null, 1));
      console.log(`render ${kind} -> ${j.output}`); runQueuedChat(j); return; }
    const [fmt, o, q] = steps[i];
    const res4k = kind === 'final' ? ['--resolution', pr.width > pr.height ? 'landscape-4k' : pr.width < pr.height ? 'portrait-4k' : 'square-4k'] : [];
    j.proc = spawn('npx', ['hyperframes', 'render', JSON.stringify(d), '--format', fmt, '--quality', q, ...res4k, '--workers', workers, '--output', JSON.stringify(o)], { shell: true, stdio: ['ignore', out, out] });
    persistJob();
    j.proc.on('close', code => { j.stopping = false; if (j.stopped || code !== 0) { j.code = j.stopped ? -1 : code ?? -1; fs.closeSync(out); persistJob(); console.log(`render ${kind} failed (${code})`); runQueuedChat(j); return; } next(i + 1); });
  };
  next(0); return j;
}
const renders = () => { const rd = path.join(dir, 'renders'); if (!fs.existsSync(rd)) return [];
  return fs.readdirSync(rd).map(n => { const f = path.join(rd, n), st = fs.statSync(f); return { name: n, folder: st.isDirectory(), mb: st.isDirectory() ? null : +(st.size / 1e6).toFixed(1), at: st.mtimeMs, path: f }; }).sort((a, b) => b.at - a.at); };

/* ---------- voice first: the creator's voice -> word times (hyperframes transcribe, on this PC) -> beats on the spoken lines ---------- */
function voiceWords(j) {   // tolerant reader: {words:[{text|word,start,end}]} or {segments:[{words}]} or {transcript:{words}}
  const ws = Array.isArray(j) ? j : j.words || j.transcript?.words || (j.segments || j.transcript?.segments || []).flatMap(x => x.words || []) || [];
  return ws.map(w => ({ w: String(w.text ?? w.word ?? '').trim(), s: +(w.start ?? w.startTime ?? 0), e: +(w.end ?? w.endTime ?? w.start ?? 0) })).filter(w => w.w);
}
function repeats(words, n = 4) {   // the same 4+ words said twice = a restart that was not cut
  const norm = words.map(w => w.w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '')), seen = new Map(), out = [];
  for (let i = 0; i + n <= norm.length; i++) { const g = norm.slice(i, i + n).join(' '); if (!g.replace(/ /g, '')) continue;
    if (seen.has(g) && i - seen.get(g) >= n && !out.some(r => Math.abs(r.again - words[i].s) < 2)) out.push({ text: words.slice(i, i + n).map(w => w.w).join(' '), first: words[seen.get(g)].s, again: words[i].s });
    else if (!seen.has(g)) seen.set(g, i); }
  return out;
}
function transcribe(file) {
  return new Promise((ok, no) => {
    const pc = spawn('npx', ['hyperframes', 'transcribe', JSON.stringify(file), '-d', JSON.stringify(dir), '--json'], { shell: true });
    let out = '', err = ''; pc.stdout.on('data', d => out += d); pc.stderr.on('data', d => err += d);
    pc.on('close', () => { let j; try { j = JSON.parse(out.slice(out.indexOf('{'))); } catch { return no(new Error('Transcription gave no result. ' + err.slice(-200))); }
      if (j.ok === false) return no(new Error(j.reason === 'whisper_unavailable' ? 'No speech model on this PC yet: run `npx hyperframes models install parakeet` once.' : `Transcription failed: ${j.reason || j.error || 'unknown'}`));
      ok(voiceWords(j.transcriptPath ? readJson(j.transcriptPath, []) : j)); });
  });
}
async function setVoice(file) {
  const words = await transcribe(file); if (!words.length) throw new Error('No words found in the voice file.');
  let dur = words.at(-1).e; try { dur = +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${file}"`, { encoding: 'utf8' }).trim() || dur; } catch {}
  const v = { file: path.relative(dir, file).replace(/\\/g, '/'), duration: +dur.toFixed(2), words, repeats: repeats(words), at: Date.now() };
  fs.writeFileSync(path.join(mg, 'voice.json'), JSON.stringify(v, null, 1));
  const pr = readProject(); pr.brief ||= {}; pr.brief.voice = 'record'; pr.brief.voiceFile = v.file;
  if (!built()) { pr.duration = Math.min(600, Math.ceil((v.duration + 1.5) * 2) / 2); const last = pr.beats.at(-1); if (last) last.end = pr.duration; }
  writeProject(pr); return { duration: v.duration, words: words.length, repeats: v.repeats, text: words.map(w => w.w).join(' ').slice(0, 2000), file: v.file };
}
function beatsFromVoice() {   // zero tokens: one beat per spoken sentence, short ones merged, words locked with their times
  const v = readJson(path.join(mg, 'voice.json'), null); if (!v) throw new Error('Add your voice first.');
  const pr = readProject(), sentences = [[]];
  for (const w of v.words) { sentences.at(-1).push(w); if (/[.!?]["')\]]?$/.test(w.w)) sentences.push([]); }
  const groups = []; for (const sn of sentences.filter(x => x.length)) { const g = groups.at(-1); if (g && sn.at(-1).e - g[0].s < 2.5) g.push(...sn); else groups.push([...sn]); }
  const beats = groups.map((g, i) => ({ id: `v${i + 1}`, name: g.slice(0, 4).map(w => w.w).join(' ').replace(/[.,!?]$/, ''), start: i ? +g[0].s.toFixed(2) : 0, end: 0, status: 'planned', source: 'drawn', morph: i > 0, pick: 'A',
    idea: '', words: g.map(w => [+w.s.toFixed(2), w.w]), in: '', out: '', look: {}, drafts: {} }));
  beats.forEach((b, i) => b.end = i < beats.length - 1 ? beats[i + 1].start : pr.duration);
  pr.beats = beats; writeProject(pr); return beats.length;
}
const voiceLine = () => { const v = readJson(path.join(mg, 'voice.json'), null); return v ? `\nVOICE FIRST: the creator's voice is ${v.file} (${v.duration} s), word times in mg/voice.json. Every beat starts and ends on a spoken line boundary; each beat's "words" = the spoken words inside it with their exact times (LOCKED, never reword). Key visual changes land on key words. The film ends 1.5 s after the last word.${v.repeats.length ? ` Repeated lines were found (${v.repeats.map(r => `"${r.text}" at ${r.again.toFixed(1)} s`).join('; ')}): keep only the LAST take.` : ''}` : ''; };

/* ---------- integrations helpers: the users bring their own keys; base URLs overridable for tests ---------- */
const settingsFile = path.join(home, 'settings.json'), readSettings = () => readJson(settingsFile, {});
const SVC = { elevenlabs: { base: () => process.env.MG_ELEVEN_BASE || 'https://api.elevenlabs.io', hdr: 'xi-api-key', name: 'ElevenLabs' },
  blotato: { base: () => process.env.MG_BLOTATO_BASE || 'https://backend.blotato.com/v2', hdr: 'blotato-api-key', name: 'Blotato' } };
const keyInfo = s => { const k = readSettings()[s + 'Key']; return k ? { saved: true, hint: '••••' + k.slice(-4) } : { saved: false }; };
async function svc(s, p, o = {}) {   // key only ever goes to this service's base URL
  const S = SVC[s], key = readSettings()[s + 'Key']; if (!key) throw Object.assign(new Error(`Paste your ${S.name} key first.`), { status: 400 });
  let r; try { r = await fetch(S.base() + p, { method: o.method || 'GET', headers: { [S.hdr]: key, ...(o.json ? { 'content-type': 'application/json' } : {}) }, body: o.json ? JSON.stringify(o.json) : undefined }); }
  catch (e) { throw Object.assign(new Error(`Could not reach ${S.name}: ${e.message}`), { status: 502 }); }
  if (!r.ok) { const t = await r.text().catch(() => ''); let m = t.slice(0, 300); try { const j = JSON.parse(t); m = typeof j.detail === 'string' ? j.detail : j.detail?.message || j.message || j.error || m; } catch {}
    throw Object.assign(new Error(`${S.name} says (${r.status}): ${m || r.statusText}${r.status === 401 ? ' Check the key.' : ''}`), { status: r.status === 401 ? 401 : 502, upstreamStatus: r.status }); }
  return o.raw ? r : r.json();
}

/* ---------- calendar: shared Blotato publishing and durable local drafts ---------- */
const scheduleFile = path.join(home, 'schedule.json');
let scheduleQueue = Promise.resolve();
const scheduleError = message => Object.assign(new Error(message), { status: 400 });
function readSchedule() { return fs.existsSync(scheduleFile) ? JSON.parse(fs.readFileSync(scheduleFile, 'utf8')) : []; }
function saveSchedule(posts) {
  fs.writeFileSync(scheduleFile + '.tmp', JSON.stringify(posts, null, 2));
  fs.renameSync(scheduleFile + '.tmp', scheduleFile);
}
function renderFile(b) {
  const project = path.resolve(String(b.project || dir)), root = path.join(project, 'renders');
  const file = String(b.file || ''), f = path.resolve(root, file);
  if (![dir, ...projectDirs()].includes(project) || !/\.mp4$/i.test(file) || path.basename(file) !== file || !fs.existsSync(f) || !fs.statSync(f).isFile() || !fs.realpathSync(f).startsWith(fs.realpathSync(root) + path.sep)) throw scheduleError('Pick a rendered MP4.');
  return { project, f };
}
function scheduleTime(value, future = true) {
  const d = new Date(value);
  if (!value || isNaN(d) || (future && d <= Date.now())) throw scheduleError('Pick a time in the future.');
  return d.toISOString();
}
function blotatoPayload(b, mediaUrl) {
  if (!b.accountId || !/^[a-z]+$/.test(b.platform || '')) throw scheduleError('Pick an account.');
  const text = String(b.text || ''), t = b.platform, x = b.extra || {};
  if (t === 'facebook' && !x.pageId) throw scheduleError('Facebook needs a Page ID.');
  if (t === 'pinterest' && !x.boardId) throw scheduleError('Pinterest needs a Board ID.');
  if (t === 'discord' && !x.channelId) throw scheduleError('Discord needs a Channel ID.');
  if (t === 'googlebusiness' && !x.locationId) throw scheduleError('Google Business Profile needs a location ID.');
  if (t === 'slack') throw scheduleError('Blotato does not support video posts to Slack.');
  const target = { targetType: t, ...(t === 'youtube' ? { title: String(x.title || text.split('\n')[0] || 'Video').slice(0, 100), privacyStatus: x.privacyStatus || 'public', shouldNotifySubscribers: true }
    : t === 'tiktok' ? { privacyLevel: 'PUBLIC_TO_EVERYONE', disabledComments: false, disabledDuet: false, disabledStitch: false, isBrandedContent: false, isYourBrand: false, isAiGenerated: true }
    : t === 'facebook' ? { pageId: String(x.pageId) } : t === 'pinterest' ? { boardId: String(x.boardId) }
    : t === 'discord' ? { channelId: String(x.channelId) } : t === 'googlebusiness' ? { locationId: String(x.locationId) } : {}) };
  return { accountId: String(b.accountId), content: { text, mediaUrls: [mediaUrl], platform: t }, target };
}
async function blotatoUpload(f) {
  const up = await svc('blotato', '/media/uploads', { method: 'POST', json: { filename: path.basename(f) } });
  const put = await fetch(up.presignedUrl, { method: 'PUT', body: fs.readFileSync(f) }); // shortcut: whole MP4 in memory, stream uploads if large renders become common.
  if (!put.ok) throw Object.assign(new Error(`Upload failed (${put.status}).`), { status: 502 });
  return up.publicUrl;
}
async function blotatoCreate(b, mediaUrl) {
  return svc('blotato', '/posts', { method: 'POST', json: { post: blotatoPayload(b, mediaUrl), ...(b.when ? { scheduledTime: b.when } : {}) } });
}
async function remoteSchedule(post) {
  if (post.scheduleId) return post.scheduleId;
  // Blotato returns a submission ID on create, but schedule management requires a different ID.
  const matches = []; let cursor;
  do {
    const r = await svc('blotato', '/schedules?limit=50' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
    matches.push(...(r.items || []).filter(s => String(s.draft?.accountId) === post.accountId && s.draft?.content?.platform === post.platform && s.draft.content.text === post.text && JSON.stringify(s.draft.content.mediaUrls) === JSON.stringify([post.mediaUrl]) && new Date(s.scheduledAt).getTime() === new Date(post.when).getTime()));
    if (r.cursor === cursor) break;
    cursor = r.cursor;
  } while (cursor);
  if (matches.length !== 1) throw Object.assign(new Error('Could not identify this scheduled post safely. Refresh, or manage it in Blotato.'), { status: 409 });
  return post.scheduleId = matches[0].id;
}
async function scheduleRoute(req, res, p, b) {
  const posts = readSchedule();
  if (req.method === 'GET') {
    if (keyInfo('blotato').saved) for (const post of posts) {
      if (!post.remoteId || !['scheduled', 'sending'].includes(post.status) || Date.now() - (post.checkedAt || 0) < 60000) continue;
      post.checkedAt = Date.now();
      try {
        const r = await svc('blotato', '/posts/' + encodeURIComponent(post.remoteId));
        if (r.status === 'published') post.status = 'posted';
        else if (r.status === 'failed') { post.status = 'failed'; post.error = r.errorMessage; }
        else if (r.status === 'scheduled') { post.status = 'scheduled'; if (r.scheduledTime) post.when = r.scheduledTime; }
        delete post.syncError;
      } catch (e) { post.syncError = e.message; }
    }
    saveSchedule(posts); return json(res, 200, { posts, hasKey: keyInfo('blotato').saved });
  }
  if (p === '/api/schedule') {
    if (!Array.isArray(b.posts) || !b.posts.length || b.posts.length > 50 || typeof b.send !== 'boolean') throw scheduleError('Choose 1 to 50 posts and whether to send them.');
    const batch = b.posts.map(input => {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw scheduleError('Choose a post.');
      const { project } = renderFile(input), old = input.id && posts.find(x => x.id === input.id);
      if (input.id && (!old || old.status !== 'draft')) throw scheduleError('Only a draft can be sent again.');
      const post = { id: old?.id || randomUUID(), project, file: input.file, accountId: String(input.accountId || ''), platform: String(input.platform || ''), accountName: String(input.accountName || ''), text: String(input.text || ''), extra: input.extra || {}, when: scheduleTime(input.when, b.send), status: 'draft' };
      if (b.send) blotatoPayload(post, '');
      return post;
    });
    if (new Set(batch.map(x => x.id)).size !== batch.length) throw scheduleError('Choose each draft once.');
    if (b.send && !keyInfo('blotato').saved) throw scheduleError('Add your Blotato key in Tools > Render & export to send.');
    for (const post of batch) { const i = posts.findIndex(x => x.id === post.id); if (i < 0) posts.push(post); else posts[i] = post; }
    saveSchedule(posts);
    const uploads = new Map();
    if (b.send) for (const post of batch) {
      try {
        const { f } = renderFile(post);
        if (!uploads.has(f)) uploads.set(f, await blotatoUpload(f));
        post.mediaUrl = uploads.get(f); post.status = 'sending'; saveSchedule(posts);
        const r = await blotatoCreate(post, post.mediaUrl);
        post.remoteId = r.postSubmissionId; post.status = r.postSubmissionId ? 'scheduled' : 'sending';
        if (r.scheduledTime) post.when = r.scheduledTime;
      } catch (e) { post.error = e.message; if (post.status !== 'sending' || e.upstreamStatus < 500) post.status = 'failed'; }
      saveSchedule(posts);
    }
    return json(res, 200, { posts: batch });
  }
  const post = posts.find(x => x.id === b.id);
  if (!post) return json(res, 404, { error: 'Post not found.' });
  if (!['draft', 'scheduled'].includes(post.status)) throw scheduleError('Only drafts and scheduled posts can be changed.');
  if (p.endsWith('/cancel')) {
    if (post.remoteId) await svc('blotato', '/schedules/' + encodeURIComponent(await remoteSchedule(post)), { method: 'DELETE', raw: true });
    posts.splice(posts.indexOf(post), 1); saveSchedule(posts); return json(res, 200, { cancelled: true });
  }
  if (b.when === undefined && b.text === undefined) throw scheduleError('Change the time or caption.');
  const when = b.when === undefined ? post.when : scheduleTime(b.when, post.status !== 'draft');
  const text = b.text === undefined ? post.text : String(b.text);
  if (post.remoteId) {
    const id = await remoteSchedule(post), r = await svc('blotato', '/schedules/' + encodeURIComponent(id));
    const draft = r.schedule.draft;
    await svc('blotato', '/schedules/' + encodeURIComponent(id), { method: 'PATCH', raw: true, json: { patch: { ...(b.when === undefined ? {} : { scheduledTime: when }), ...(b.text === undefined ? {} : { draft: { ...draft, content: { ...draft.content, text } } }) } } });
  }
  Object.assign(post, { when, text }); saveSchedule(posts); return json(res, 200, { post });
}

/* ---------- setup check (no terminal needed): what MG Studio needs on this PC, and the exact fix for anything missing ---------- */
const sh = (cmd, ms = 120000) => new Promise(ok => { const pc = spawn(cmd, { shell: true }); let out = ''; pc.stdout.on('data', d => out += d); pc.stderr.on('data', d => out += d);
  const t = setTimeout(() => { try { pc.kill(); } catch {} ok({ code: -1, out }); }, ms); pc.on('close', code => { clearTimeout(t); ok({ code, out }); }); });
let doctorCache = null;
async function doctor(fresh) {
  if (doctorCache && !fresh && Date.now() - doctorCache.at < 600000) return doctorCache;
  const [hf, models, cl, cx] = await Promise.all([sh('npx hyperframes doctor --json'), sh('npx hyperframes models list --json'), sh('claude --version', 30000), sh('codex --version', 30000)]);
  const items = [];
  try { const j = JSON.parse(hf.out.slice(hf.out.indexOf('{')));
    for (const c of j.checks) if (['Version', 'Node.js', 'FFmpeg', 'FFprobe', 'Chrome', 'Memory', 'Disk'].includes(c.name) || (!c.ok && !/whisper/i.test(c.name)))
      items.push({ name: c.name === 'Version' ? 'HyperFrames' : c.name, ok: !!c.ok, detail: c.detail || '', fix: c.hint || '', need: ['Version', 'Node.js', 'FFmpeg', 'FFprobe', 'Chrome'].includes(c.name) }); }
  catch { items.push({ name: 'HyperFrames', ok: false, detail: 'npx hyperframes did not answer', fix: 'Install Node.js 22 from https://nodejs.org, then run: npx hyperframes doctor', need: true }); }
  let speech = false; try { speech = JSON.parse(models.out.slice(models.out.indexOf('{'))).models.some(m => m.installed); } catch {}
  items.push({ name: 'Speech model (voice first)', ok: speech, detail: speech ? 'Parakeet installed' : 'Not installed (only needed for "Record" voice)', fix: 'npx hyperframes models install parakeet', need: false });
  items.push({ name: 'Claude Code', ok: cl.code === 0, detail: cl.code === 0 ? cl.out.trim().split('\n')[0] : 'Not found', fix: 'npm install -g @anthropic-ai/claude-code, then run: claude (and log in)', need: !(cx.code === 0) });
  items.push({ name: 'Codex (optional engine)', ok: cx.code === 0, detail: cx.code === 0 ? cx.out.trim().split('\n').at(-1) : 'Not found', fix: 'npm install -g @openai/codex, then run: codex login', need: false });
  if (cx.code === 0) { const sk = ['.agents', '.codex'].some(x => fs.existsSync(path.join(os.homedir(), x, 'skills', 'hyperframes', 'SKILL.md')));
    items.push({ name: 'HyperFrames skills for Codex', ok: sk, detail: sk ? 'Installed' : 'Codex builds without the HyperFrames authoring rules', fix: 'npx hyperframes skills', need: false }); }
  const hg = await sh('heygen auth status', 60000), music = hg.code === 0 && !/not (signed|logged)|no credentials/i.test(hg.out);
  items.push({ name: 'Music (HeyGen, automatic)', ok: music, detail: music ? 'Signed in: builds add music by themselves' : 'Not set up: films stay silent unless you drop your own music',
    fix: process.platform === 'win32' ? 'Click "Set up music" (installs Ubuntu in WSL + the HeyGen CLI; one Windows restart the first time)' : 'curl -fsSL https://static.heygen.ai/cli/install.sh | bash && heygen auth login --oauth', need: false, action: music ? null : 'music-setup' });
  doctorCache = { at: Date.now(), ready: items.filter(i => i.need).every(i => i.ok), items }; return doctorCache;
}

/* ---------- my styles: "Promote to my style" copies mg/MY-STYLE.md + a still into <home>/_my-styles/<slug>/ ---------- */
const myDir = path.join(home, '_my-styles');
function promoteStyle(d) {
  const f = path.join(d, 'mg', 'MY-STYLE.md'); if (!fs.existsSync(f)) return;
  const md = fs.readFileSync(f, 'utf8'), name = (md.match(/^#\s+(.+)/m)?.[1] || path.basename(d)).trim().slice(0, 60), to = path.join(myDir, slug(name));
  fs.mkdirSync(to, { recursive: true }); fs.copyFileSync(f, path.join(to, 'STYLE.md'));
  const st = readJson(path.join(d, 'mg', 'stills', 'times.json'), []), mid = st[Math.floor(st.length / 3)];
  if (mid) fs.copyFileSync(path.join(d, 'mg', 'stills', path.basename(mid.file)), path.join(to, 'poster.png'));
  fs.writeFileSync(path.join(to, 'source.json'), JSON.stringify({ name, from: d, at: Date.now() }));
  console.log(`my style: ${to}`);
}
function myStyles() {
  if (!fs.existsSync(myDir)) return [];
  return fs.readdirSync(myDir).filter(n => fs.existsSync(path.join(myDir, n, 'STYLE.md'))).map(n => { const s = readJson(path.join(myDir, n, 'source.json'), {}), md = fs.readFileSync(path.join(myDir, n, 'STYLE.md'), 'utf8');
    return { id: 'my-' + n, site: 'my styles', title: s.name || n, creator: 'you', creator_url: '', url: '', video: null, poster: fs.existsSync(path.join(myDir, n, 'poster.png')) ? `/mystyle/${n}/poster.png` : '', prompt: md, prompt_kind: 'style', likes: 0, model: '', at: s.at || 0 }; })
    .sort((a, b) => b.at - a.at);
}

/* ---------- http ---------- */
function proxy(req, res) {
  const up = http.request({ host: '127.0.0.1', port: hfPort, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${hfPort}` } }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on('error', () => { res.writeHead(503); res.end('player server is still starting, reload in a few seconds'); });
  req.pipe(up);
}
// Version = newest mtime of project.json and the composition files: the page reloads when Claude changes them.
function version(compOnly) {
  if (!dir) return 0;
  let v = 0; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || ['node_modules', 'renders', 'refs', 'jobs'].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (p !== path.join(mg, 'notes') && p !== stillsDir && !(compOnly && p === mg)) walk(p); } else v = Math.max(v, fs.statSync(p).mtimeMs);
  } }; walk(dir); return v;
}
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 5e6) no(new Error('too big')); }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } }); });
const tc = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.gif': 'image/gif' };
// Files under root only (no ../ escapes); Range support so <video> can seek.
function sendFile(req, res, root, rel) {
  const f = path.resolve(root, rel);
  if (!f.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile() || !fs.realpathSync(f).startsWith(fs.realpathSync(root) + path.sep)) { res.writeHead(404); return res.end(); }
  res.setHeader('x-content-type-options', 'nosniff');
  if (path.extname(f) === '.svg') res.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  const size = fs.statSync(f).size, type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (m) { const a = m[1] ? +m[1] : Math.max(0, size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1; if (a > b || a >= size) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); } res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(res); }
  res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': size }); fs.createReadStream(f).pipe(res);
}
function notesMd(round, notes) {
  const by = {}; for (const n of notes) (by[n.beat] ||= []).push(n);
  const lk = lockLine(readProject());
  let md = `# Notes, round ${round}\n\nSmall = text / timing / colour: the mg-fixer agent. Big = redesign: the main model. Fix every note, bump "round" in mg/project.json, keep the creator's locked words.\n${lk ? '\n' + lk + '\n' : ''}`;
  for (const [beat, ns] of Object.entries(by)) {
    md += `\n## Beat ${beat}: ${ns[0].beatName}\n`;
    for (const n of ns) md += `- [${n.tag}] ${tc(n.t)} (frame ${n.frame})${n.area ? ` area x${n.area.x.toFixed(2)} y${n.area.y.toFixed(2)} w${n.area.w.toFixed(2)} h${n.area.h.toFixed(2)}` : ''}: ${n.text || '(no text)'}\n`;
  }
  return md;
}
const needDir = res => { if (dir) return false; json(res, 409, { error: 'No project is open.' }); return true; };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
    if (p === '/' || p === '/index.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(fs.readFileSync(path.join(here, 'index.html'))); }
    if (p === '/project.js') {
      res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
      if (!dir) return res.end('window.__PROJECT = null; window.__NOPROJECT = true;');
      const pr = readProject(); pr.dir = dir; pr.built = built(); pr.composition = hf && built() ? '/composition/index.html' : null; pr.stills = stillList(); pr.version = version();
      return res.end('window.__PROJECT = ' + JSON.stringify(pr) + ';');
    }
    if (['/player.js','/runtime.js'].includes(p)) return proxy(req, res);
    if (/^\/[a-zA-Z0-9_-]+\.(js|css|svg|png)$/.test(p)) return sendFile(req, res, here, p.slice(1));
    if (p === '/api/signal' && req.method === 'POST') { try { return json(res, 200, await feedback.sendFeedback(await body(req), updater.current())); } catch (e) { return json(res, 400, { error: e.message }); } }
    if (p === '/api/update/check') return json(res, 200, await updater.check());
    if (p === '/api/update/apply' && req.method === 'POST') { if (job && job.code == null) return json(res, 409, { error: 'Wait for the running job to finish, then update.' });
      try { const c = await updater.check(); if (!c.available) return json(res, 400, { error: 'No update available.' }); const r = await updater.apply(c.manifest, home); json(res, 200, r); return updater.restart(); }
      catch (e) { return json(res, 500, { error: e.message }); } }
    if (p === '/api/music-setup' && req.method === 'POST') {   // opens a visible window so the user sees each step and the HeyGen sign-in link
      if (process.platform !== 'win32') return json(res, 400, { error: 'Run: curl -fsSL https://static.heygen.ai/cli/install.sh | bash, then heygen auth login --oauth' });
      spawn('cmd', ['/c', 'start', '"MG Studio music setup"', 'cmd', '/k', 'node', JSON.stringify(path.join(here, 'music-setup.mjs'))], { shell: true, detached: true, stdio: 'ignore' }).unref();
      doctorCache = null; return json(res, 200, { started: true }); }
    if (p === '/api/usage') return json(res, 200, lastUsage());
    if (p === '/api/costmodel') return json(res, 200, readJson(path.join(here, 'cost-model.json'), {}));
    if (p === '/api/job' && req.method === 'GET') return json(res, 200, { job: jobInfo() });
    if (p === '/api/version') return json(res, 200, { version: version(), stillsBusy, checksBusy, dir, job: jobInfo() });
    if (p === '/api/projects' && req.method === 'GET') return json(res, 200, { home, open: dir, projects: projectDirs().map(summary).sort((a, b) => b.updated - a.updated) });
    if (p === '/api/projects' && req.method === 'POST') {
      if (job?.code == null && job) return json(res, 409, { error: 'Wait for the running job or stop it before creating another project.' });   // new project: a folder in home with a brief and one planned beat
      const b = await body(req), name = String(b.name || '').trim() || 'Untitled film';
      let d = path.join(home, slug(name)), k = 2; while (fs.existsSync(d)) d = path.join(home, `${slug(name)}-${k++}`);
      const [w, h] = SIZES[b.format] || SIZES['16:9'], dur = Math.min(600, Math.max(5, +b.length || 30)), bpm = Math.min(180, Math.max(60, +b.bpm || 120));
      fs.mkdirSync(path.join(d, 'mg'), { recursive: true });
      fs.writeFileSync(projFileOf(d), JSON.stringify({ name, round: 1, width: w, height: h, fps: 30, duration: dur, bpm, usage: { before: 0, roundBase: 3, perSmall: 1, perBig: 4 },
        brief: { line: b.line || '', audience: b.audience || '', url: b.url || '', ref: '', voice: 'none', words: '' },
        beats: [{ id: 'whole', name: 'Whole film', start: 0, end: dur, status: 'planned', source: 'drawn', morph: false, pick: 'A', idea: b.line || '', words: [], in: '', out: '', look: {}, drafts: {} }],
        music: { title: '' }, sfx: [], checks: [], passed: [], notes: [] }, null, 2));
      openProject(d); return json(res, 200, { dir: d });
    }
    if (p === '/api/open' && req.method === 'POST') {
      const b = await body(req), d = path.resolve(String(b.dir || ''));
      if (job && job.code == null && job.dir !== d) return json(res, 409, { error: 'Wait for the running job or stop it before opening another project.' });
      if (!projectDirs().includes(d) && !(b.add && fs.existsSync(path.join(d, 'index.html')))) return json(res, 400, { error: 'Unknown project folder.' });
      openProject(d); return json(res, 200, { dir: d });
    }
    if (p === '/thumb') { const d = path.resolve(url.searchParams.get('dir') || ''); if (!projectDirs().includes(d)) { res.writeHead(404); return res.end(); } return sendFile(req, res, path.join(d, 'mg', 'stills'), path.basename(url.searchParams.get('f') || '')); }
    if (p === '/api/costs') return json(res, 200, { history: readJson(histFile, []) });
    if (p === '/api/doctor') return json(res, 200, await doctor(url.searchParams.has('fresh')));
    if (p === '/api/styles/status' && req.method === 'GET') return json(res, 200, styleStatus);
    if (p === '/api/styles/refresh' && req.method === 'POST') { refreshStyles(); return json(res, 202, styleStatus); }
    if (p === '/api/styles') return json(res, 200, { styles: styles(), fetching: styleStatus.state === 'fetching' });
    if (p.startsWith('/mystyle/')) return sendFile(req, res, myDir, p.slice(9));
    if ((p === '/api/schedule' && ['GET', 'POST'].includes(req.method)) || (['/api/schedule/update', '/api/schedule/cancel'].includes(p) && req.method === 'POST')) {
      const b = req.method === 'POST' ? await body(req) : null;
      const task = scheduleQueue.then(() => scheduleRoute(req, res, p, b));
      scheduleQueue = task.catch(() => {});
      try { await task; } catch (e) { json(res, e.status || 500, { error: e.message }); }
      return;
    }
    if (p === '/api/schedule/video') {
      try { const { project } = renderFile({ project: url.searchParams.get('project'), file: url.searchParams.get('file') }); return sendFile(req, res, path.join(project, 'renders'), url.searchParams.get('file')); }
      catch (e) { return json(res, 400, { error: e.message }); }
    }
    if (needDir(res)) return;
    if (p === '/api/brief' && req.method === 'POST') {   // brief fields, size, length, bpm; beats are kept
      const b = await body(req), pr = readProject();
      if (b.projectDir && path.resolve(b.projectDir) !== dir) return json(res, 409, { error: 'This brief belongs to another project. Reopen it before saving.' });
      pr.brief = { ...(pr.brief || {}), ...(b.brief || {}) };
      if (b.name) pr.name = String(b.name).slice(0, 80);
      if (SIZES[b.format] && !built()) [pr.width, pr.height] = SIZES[b.format];
      if (+b.length && !built()) { pr.duration = Math.min(600, Math.max(5, +b.length)); const last = pr.beats[pr.beats.length - 1]; if (last) last.end = pr.duration; }
      // shortcut: typed scripts estimate 150 words/minute; use voice timings as soon as a voice exists.
      if (pr.brief.lengthMode === 'script' && !built()) { const voice = readJson(path.join(mg, 'voice.json'), null); const words = String(pr.brief.words || '').trim().split(/\s+/).filter(Boolean).length; if (voice || words) { pr.duration = Math.min(600, Math.max(5, voice ? Math.ceil((voice.duration + 1.5) * 2) / 2 : Math.ceil(words / 2.5 + 1.5))); if (pr.beats.length === 1) pr.beats[0].end = pr.duration; } }
      if (+b.bpm) pr.bpm = Math.min(180, Math.max(60, +b.bpm));
      writeProject(pr); return json(res, 200, { ok: true, duration: pr.duration, width: pr.width, height: pr.height, version: version() });
    }
    if (p === '/api/beats' && req.method === 'POST') {   // the storyboard the creator edited by hand
      const b = await body(req); if (!Array.isArray(b.beats) || !b.beats.length) return json(res, 400, { error: 'no beats' });
      const pr = readProject(); pr.beats = b.beats; writeProject(pr); return json(res, 200, { ok: true, version: version() });
    }
    if (p === '/api/mywork') return json(res, 200, { films: myWork().map(({ file, ...f }) => f) });
    if (p === '/api/references' && req.method === 'GET') return json(res, 200, { references: references(readProject()) });
    if (p === '/api/ref' && req.method === 'POST') {
      const target = dir, b = await body(req); let refs = references(readJson(projFileOf(target), {}));
      if (b.id) {
        const ref = refs.find(r => r.id === b.id); if (!ref) return json(res, 400, { error: 'Unknown reference.' });
        if (b.remove) refs = refs.filter(r => r !== ref);
        else {
          if (b.note != null && typeof b.note !== 'string') return json(res, 400, { error: 'Write a text note.' });
          if (b.ranges != null && (!Array.isArray(b.ranges) || b.ranges.length > 100 || b.ranges.some(x => !Number.isFinite(x.t0) || !Number.isFinite(x.t1) || x.t0 < 0 || x.t1 <= x.t0 || x.t1 > 86400 || (x.note != null && typeof x.note !== 'string')))) return json(res, 400, { error: 'Choose a start and end time for each part.' });
          if (b.note != null) ref.note = b.note.slice(0, 4000);
          if (b.ranges) ref.ranges = b.ranges.map(x => ({ t0: x.t0, t1: x.t1, note: (x.note || '').slice(0, 4000) }));
        }
      } else if (b.style) {
        const style = styles().find(x => x.id === b.style); if (!style) return json(res, 400, { error: 'Unknown style.' });
        if (!refs.some(r => r.id === style.id)) { const picked = await pickStyle(style, target); refs = references(readJson(projFileOf(target), {})); if (!refs.some(r => r.id === style.id)) refs.push(picked); }
      } else if (b.work) {
        const w = myWork().find(x => x.id === b.work); if (!w) return json(res, 400, { error: 'That film is not in My work any more.' });
        if (!refs.some(r => r.id === w.id)) { const rd = path.join(target, 'refs'); fs.mkdirSync(rd, { recursive: true }); const name = w.id + path.extname(w.file), to = path.join(rd, name);
          if (!fs.existsSync(to)) try { fs.linkSync(w.file, to); } catch { fs.copyFileSync(w.file, to); }   // hard link: no second copy of a big render
          refs.push({ id: w.id, name: w.name, creator: 'you', video: `refs/${name}`, poster: w.poster || '', style: `The user's own finished film "${w.name}" (project ${w.project}). Study its look, type, motion and pacing.`, note: '', ranges: [] }); }
      } else if (b.url) {
        const link = validLink(b.url); refs.push({ id: randomUUID(), name: link, url: link, video: /\.(mp4|webm|mov)(\?|$)/i.test(link) ? link : null, note: '', ranges: [] });
      } else if (b.clear) refs = [];
      return json(res, 200, { brief: saveReferences(target, refs), version: version() });
    }
    if (p === '/api/ref/preview' && req.method === 'POST') {
      const target = dir, b = await body(req), refs = references(readProject()), ref = refs.find(r => r.id === b.id);
      if (!ref?.url) return json(res, 400, { error: 'This reference has no video link.' });
      if (!ref.video) {
        const folder = path.join(target, 'refs'); fs.mkdirSync(folder, { recursive: true });
        const file = `link-${randomUUID()}.mp4`;
        await new Promise((ok, no) => {
          const pc = spawn('yt-dlp', ['--no-playlist', '--max-filesize', '500M', '-f', 'best[ext=mp4]/best', '-o', path.join(folder, file), '--', validLink(ref.url)], { windowsHide: true });
          let error = ''; pc.stderr.on('data', x => error = (error + x).slice(-2000)); pc.on('error', () => no(new Error('Video preview needs yt-dlp. Upload the video file instead.')));
          pc.on('close', code => code === 0 && fs.existsSync(path.join(folder, file)) ? ok() : no(new Error('Could not preview this link. Upload the video file instead. ' + error.slice(-200))));
        });
        ref.video = `refs/${file}`; const latest = references(readJson(projFileOf(target), {})); const match = latest.find(r => r.id === ref.id); if (match) { match.video = ref.video; saveReferences(target, latest); }
      }
      return json(res, 200, { reference: ref, version: version() });
    }
    if (p === '/api/upload' && req.method === 'POST') {
      const target = dir, upload = await uploadMedia(req, target, 'refs', url.searchParams.get('name'));
      const refs = references(readJson(projFileOf(target), {})); refs.push({ id: randomUUID(), name: upload.name, video: upload.file, note: '', ranges: [] });
      return json(res, 200, { brief: saveReferences(target, refs), version: version() });
    }
    if (p === '/api/assets' && req.method === 'GET') return json(res, 200, assetList(dir));
    if (p === '/api/assets' && req.method === 'POST') {
      const target = dir;
      if (url.searchParams.has('name')) await uploadMedia(req, target, 'assets', url.searchParams.get('name'));
      else {
        const b = await body(req); if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 20000) return json(res, 400, { error: 'Write a slogan or some facts (up to 20,000 characters).' });
        fs.mkdirSync(path.join(target, 'assets'), { recursive: true });
        fs.writeFileSync(path.join(target, 'assets', `notes-${randomUUID()}.txt`), b.text.trim(), { flag: 'wx' });
      }
      const list = assetList(target); fs.writeFileSync(path.join(target, 'mg', 'ASSETS.json'), JSON.stringify(list.assets, null, 2));
      return json(res, 200, { ...list, version: version() });
    }
    if (p === '/api/chat' && req.method === 'GET') return json(res, 200, { messages: readJson(path.join(mg, 'chat.json'), []), job: jobInfo() });
    if (p === '/api/chat' && req.method === 'POST') {
      const b = await body(req), text = typeof b.text === 'string' ? b.text.trim() : '';
      if (!text || text.length > 20000) return json(res, 400, { error: 'Write a message (up to 20,000 characters).' });
      if (job?.code == null && job?.dir !== dir) return json(res, 409, { error: 'Another project is still running. Stop it or wait for it to finish.' });
      const file = path.join(mg, 'chat.json'), messages = readJson(file, []), message = { text, at: Date.now(), engine: b.engine === 'codex' ? 'codex' : 'claude', tune: cleanTune(b) }; messages.push(message);
      fs.writeFileSync(file, JSON.stringify(messages, null, 2));
      if (job && job.code == null) { (job.queued ||= []).push(message); persistJob(); }
      else startJob('chat', 'draft', b.engine === 'codex' ? 'codex' : 'claude', { message: text, tune: message.tune });
      return json(res, 200, { messages, queued: job.kind !== 'chat' || job.queued?.includes(message), job: jobInfo() });
    }
    if (p.startsWith('/refs/')) return sendFile(req, res, path.join(dir, 'refs'), p.slice(6));
    if (p === '/api/voice' && req.method === 'POST') {   // upload (or a browser recording) -> assets/voice/ -> word times
      const name = path.basename(url.searchParams.get('name') || 'voice.webm').replace(/[^\w.\- ]+/g, '_');
      if (!/\.(wav|mp3|m4a|webm|ogg|mp4|mov|aac|flac)$/i.test(name)) return json(res, 400, { error: 'Audio or video files only.' });
      const vd = path.join(dir, 'assets', 'voice'); fs.mkdirSync(vd, { recursive: true }); const f = path.join(vd, name);
      const ws = fs.createWriteStream(f); let n = 0; req.on('data', c => { n += c.length; if (n > 5e8) req.destroy(); });
      req.pipe(ws); await new Promise((ok, no) => { ws.on('finish', ok); ws.on('error', no); req.on('error', no); });
      return json(res, 200, { ...(await setVoice(f)), version: version() });
    }
    if (p === '/api/voice' && req.method === 'GET') { const v = readJson(path.join(mg, 'voice.json'), null); return json(res, 200, v ? { duration: v.duration, words: v.words.length, repeats: v.repeats, text: v.words.map(w => w.w).join(' ').slice(0, 2000), file: v.file } : {}); }
    if (p === '/api/voice/beats' && req.method === 'POST') { const n = beatsFromVoice(); return json(res, 200, { beats: n, version: version() }); }
    /* ---------- integrations: the user's own keys (home/settings.json), sent only to ElevenLabs / Blotato ---------- */
    if (p === '/api/integrations' && req.method === 'GET') return json(res, 200, { elevenlabs: keyInfo('elevenlabs'), blotato: keyInfo('blotato') });
    if (p === '/api/integrations/key' && req.method === 'POST') {
      const b = await body(req); if (!SVC[b.service]) return json(res, 400, { error: 'Unknown service.' });
      const s = readSettings(); const k = String(b.key || '').trim(); if (k) s[b.service + 'Key'] = k; else delete s[b.service + 'Key'];
      fs.writeFileSync(settingsFile, JSON.stringify(s, null, 2)); return json(res, 200, keyInfo(b.service));
    }
    if (p === '/api/eleven/voices' && req.method === 'GET') {
      try {
        const voices = (await svc('elevenlabs', '/v2/voices?page_size=100')).voices || [];
        const ms = await svc('elevenlabs', '/v1/models').catch(() => []);
        const tts = (Array.isArray(ms) ? ms : []).filter(m => m.can_do_text_to_speech !== false);
        const model = tts.find(m => m.model_id === 'eleven_v4')?.model_id || tts.filter(m => /multilingual/.test(m.model_id)).map(m => m.model_id).sort().at(-1) || 'eleven_multilingual_v2';   // shortcut: newest multilingual by name sort
        return json(res, 200, { voices: voices.map(v => ({ id: v.voice_id, name: v.name })), model });
      } catch (e) { return json(res, e.status || 500, { error: e.message }); }
    }
    if (p === '/api/eleven/generate' && req.method === 'POST') {
      const b = await body(req), text = String(b.text || '').trim();
      if (!b.voiceId || !/^[\w-]+$/.test(b.voiceId)) return json(res, 400, { error: 'Pick a voice first.' });
      if (!text || text.length > 20000) return json(res, 400, { error: 'Write your script first (up to 20,000 characters).' });
      try {
        const r = await svc('elevenlabs', `/v1/text-to-speech/${b.voiceId}?output_format=mp3_44100_128`, { method: 'POST', json: { text, model_id: String(b.model || 'eleven_multilingual_v2') }, raw: true });
        const vd = path.join(dir, 'assets', 'voice'); fs.mkdirSync(vd, { recursive: true }); const f = path.join(vd, `elevenlabs-${Date.now()}.mp3`);
        fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
        return json(res, 200, { ...(await setVoice(f)), version: version() });
      } catch (e) { return json(res, e.status || 500, { error: e.message }); }
    }
    if (p === '/api/blotato/accounts' && req.method === 'GET') {
      try { return json(res, 200, { accounts: ((await svc('blotato', '/users/me/accounts')).items || []).map(a => ({ id: String(a.id), platform: a.platform, name: a.fullname || a.username || a.name || String(a.id) })) }); }
      catch (e) { return json(res, e.status || 500, { error: e.message }); }
    }
    if (p === '/api/blotato/schedule' && req.method === 'POST') {
      try {
        const b = await body(req), { f } = renderFile(b);
        if (b.when) b.when = scheduleTime(b.when);
        blotatoPayload(b, '');
        const r = await blotatoCreate(b, await blotatoUpload(f));
        return json(res, 200, { id: r.postSubmissionId, scheduledTime: r.scheduledTime || null });
      } catch (e) { return json(res, e.status || 500, { error: e.message }); }
    }
    if (p.startsWith('/voicefile/')) return sendFile(req, res, path.join(dir, 'assets', 'voice'), p.slice(11));
    if (p === '/api/job' && req.method === 'POST') {
      const b = await body(req); if (!['storyboard', 'build', 'style', 'reflow', 'assets', 'fix', 'beat'].includes(b.kind)) return json(res, 400, { error: 'unknown job' });
      if (b.beats != null && (!['storyboard', 'beat'].includes(b.kind) || !Array.isArray(b.beats) || !b.beats.length || b.beats.some(id => !readProject().beats.some(x => x.id === id && !x.locked)))) return json(res, 400, { error: 'Pick at least one unlocked beat.' });
      if (b.kind === 'beat') { if (b.beats?.length !== 1) return json(res, 400, { error: 'Pick one board.' });
        if (!['notes', 'fresh', 'ref'].includes(b.how)) return json(res, 400, { error: 'Choose how to rebuild it.' });
        if (b.notes != null && typeof b.notes !== 'string') return json(res, 400, { error: 'Write a text note.' });
        if (b.how === 'notes' && !String(b.notes || '').trim()) return json(res, 400, { error: 'Write your notes for this board first.' });
        if (b.how === 'ref' && !references(readProject()).some(r => r.id === b.refId)) return json(res, 400, { error: 'Pick a reference first.' }); }
      startJob(b.kind, b.mode, b.engine, { beats: b.beats, tune: cleanTune(b), ...(b.kind === 'beat' ? { how: b.how, notes: String(b.notes || '').slice(0, 4000), refId: b.refId } : {}) }); return json(res, 200, { job: jobInfo() });
    }
    if (p === '/api/estimate') { const k = url.searchParams.get('kind'); return json(res, 200, { ...Object.fromEntries(Object.entries(MODELS).map(([m, id]) => [m, estimate(k, id)])), codexDraft: estimate(k, 'codex-low'), codexPolish: estimate(k, 'codex-high'),
      ...Object.fromEntries([...TUNE.model, ...['low', 'medium', 'high', 'xhigh'].map(e => 'codex-' + e)].map(m => [m, estimate(k, m)])), spent: spent(), ...stepPct(k) }); }
    if (p === '/api/engines') return json(res, 200, { claude: true, codex: codexOk(), codexUsage: codexOk() ? codexUsage() : null, guard: [guard5h, guardWeek] });
    if (p === '/api/job/stop' && req.method === 'POST') { stopJob(); return json(res, 200, { job: jobInfo() }); }
    if (p === '/api/aspect' && req.method === 'POST') {   // copy the film into a new project at another size, then a reflow job
      const b = await body(req); if (!SIZES[b.format]) return json(res, 400, { error: 'Pick 16:9, 9:16 or 1:1.' }); if (!built()) return json(res, 400, { error: 'Build the film first.' });
      if (job && job.code == null) return json(res, 409, { error: `A ${job.kind} job is still running.` });
      const pr = readProject(), [w, h] = SIZES[b.format]; if (pr.width === w && pr.height === h) return json(res, 400, { error: 'The film already has this size.' });
      const tag = b.format.replace(':', 'x'); let d = path.join(home, `${slug(pr.name)}-${tag}`), k = 2; while (fs.existsSync(d)) d = path.join(home, `${slug(pr.name)}-${tag}-${k++}`);
      for (const r of walkFiles(dir)) { if (r.startsWith('mg' + path.sep + 'stills') || r === path.join('mg', 'APPROVED.json')) continue;
        fs.mkdirSync(path.dirname(path.join(d, r)), { recursive: true }); fs.copyFileSync(path.join(dir, r), path.join(d, r)); }
      const np = { ...pr, name: `${pr.name} ${b.format}`, width: w, height: h, round: 1, checks: [], notes: [], reflowFrom: { dir, width: pr.width, height: pr.height }, beats: pr.beats.map(x => ({ ...x, status: 'planned', locked: false })) };   // a new size changes every frame: locks start fresh
      fs.writeFileSync(projFileOf(d), JSON.stringify(np, null, 2)); openProject(d); startJob('reflow', b.mode, b.engine, { tune: cleanTune(b) });
      return json(res, 200, { dir: d, job: jobInfo() });
    }
    if (p === '/api/render' && req.method === 'POST') { const b = await body(req); if (!['draft', 'final', 'handoff'].includes(b.kind)) return json(res, 400, { error: 'unknown render' }); startRender(b.kind); return json(res, 200, { job: jobInfo() }); }
    if (p === '/api/renders') {
      if (!url.searchParams.has('all')) return json(res, 200, { renders: renders(), folder: path.join(dir, 'renders') });
      const all = [];
      for (const project of new Set([dir, ...projectDirs()])) {
        const root = path.join(project, 'renders'); if (!fs.existsSync(root)) continue;
        for (const name of fs.readdirSync(root)) { const f = path.join(root, name), st = fs.statSync(f); if (st.isFile() && /\.mp4$/i.test(name)) all.push({ name, project, projectName: summary(project).name, at: st.mtimeMs }); }
      }
      return json(res, 200, { renders: all.sort((a, b) => b.at - a.at) });
    }
    if (p === '/api/reveal' && req.method === 'POST') {
      const b = await body(req), f = path.resolve(String(b.path || ''));
      const roots = ['renders', 'assets'].map(n => path.join(dir, n));
      if (!roots.some(root => f === root || f.startsWith(root + path.sep)) || !fs.existsSync(f) || !roots.some(root => fs.existsSync(root) && (fs.realpathSync(f) === fs.realpathSync(root) || fs.realpathSync(f).startsWith(fs.realpathSync(root) + path.sep)))) return json(res, 400, { error: 'Choose this project’s assets or renders folder.' });
      const folder = fs.statSync(f).isDirectory();
      spawn(process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open', process.platform === 'win32' ? [folder ? f : `/select,${f}`] : process.platform === 'darwin' && !folder ? ['-R', f] : [folder ? f : path.dirname(f)], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
      return json(res, 200, { ok: true });
    }
    if (p.startsWith('/renders/')) return sendFile(req, res, path.join(dir, 'renders'), p.slice(9));
    if (p === '/api/versions' && req.method === 'GET') return json(res, 200, { versions: versions() });
    if (p === '/api/versions' && req.method === 'POST') { const b = await body(req); return json(res, 200, { id: snapshot(String(b.label || 'saved by hand').slice(0, 40)) }); }
    if (p === '/api/versions/restore' && req.method === 'POST') { if (job && job.code == null) return json(res, 409, { error: 'Claude is still working. Stop the job first.' });
      const b = await body(req), keep = restore(b.id); startPlayer(); return json(res, 200, { keep, version: version() }); }
    if (p.startsWith('/vthumb/')) { const [, , id, f] = p.split('/'); return sendFile(req, res, path.join(versionsDir(), path.basename(id), 'mg', 'stills'), path.basename(f || '')); }
    if (p === '/api/texts' && req.method === 'GET') return json(res, 200, { texts: texts.list(dir) });
    if (p === '/api/texts' && req.method === 'POST') { const b = await body(req); if (!recentTextVersion()) snapshot('text edits'); texts.set(dir, b); return json(res, 200, { version: version() }); }
    if (p === '/api/feedback' && req.method === 'POST') { const b = await body(req); return json(res, 200, await parseFeedback(String(b.text || ''), b.engine)); }
    if (p === '/api/checks' && req.method === 'POST') { runChecks(); return json(res, 200, { started: true }); }
    if (p === '/api/stills') { makeStills(); return json(res, 200, { started: true }); }
    if (p.startsWith('/stills/')) return sendFile(req, res, stillsDir, path.basename(p));
    if (p === '/api/notes' && req.method === 'POST') {
      const b = await body(req), round = +b.round || readProject().round;
      if (!Array.isArray(b.notes) || !b.notes.length) return json(res, 400, { error: 'no notes' });
      const pr = readProject();
      if (Array.isArray(b.beats)) pr.beats = b.beats;      // beat edges, morph and draft picks the creator changed
      if (Array.isArray(b.sfx)) pr.sfx = b.sfx;
      pr.notes = []; writeProject(pr);
      if (built()) snapshot(`round ${round} before fixes`);
      const base = path.join(mg, 'notes', `round-${round}`);
      // a second send in the same round adds to the file, never overwrites notes Claude has not read yet
      const prev = fs.existsSync(base + '.json') ? JSON.parse(fs.readFileSync(base + '.json', 'utf8')).notes : [];
      const all = [...prev, ...b.notes].sort((x, y) => x.t - y.t);
      fs.writeFileSync(base + '.json', JSON.stringify({ round, sentAt: new Date().toISOString(), notes: all }, null, 2));
      fs.writeFileSync(base + '.md', notesMd(round, all));
      console.log(`notes: +${b.notes.length} (${all.length} this round) -> ${base}.md`);
      return json(res, 200, { saved: base + '.md', version: version() });
    }
    if (p === '/api/approve' && req.method === 'POST') {
      const b = await body(req), f = path.join(mg, 'APPROVED.json');
      fs.writeFileSync(f, JSON.stringify({ round: b.round, approvedAt: new Date().toISOString(), openRedChecks: b.openRedChecks || 0 }, null, 2));
      console.log(`approved round ${b.round} -> ${f}`);
      let render = null; try { startRender('final'); render = jobInfo(); } catch (e) { render = { error: e.message }; }
      return json(res, 200, { saved: f, version: version(), render });
    }
    if (p.startsWith('/composition/') || p.startsWith('/api/hf')) return proxy(req, res);
    res.writeHead(404); res.end('not found');
  } catch (e) { json(res, 500, { error: String(e.message || e) }); }
}).listen(port, '127.0.0.1', () => console.log(`MG Studio: http://127.0.0.1:${port}  (projects in ${home}, player on ${hfPort})`));

if (!fs.existsSync(libFile)) refreshStyles();

process.on('exit', () => { stopJob(); stopPlayer(); }); process.on('SIGINT', () => process.exit()); process.on('SIGTERM', () => process.exit());
if (argDir) openProject(argDir);
else if (job?.dir && projectDirs().includes(job.dir)) openProject(job.dir);
