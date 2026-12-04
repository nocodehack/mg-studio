// Auto update: ask each mirror in order (GitHub -> website -> GitLab) for latest.json; the first that answers wins.
// A release is trusted only if its ed25519 signature (made with the creator's private key, never shipped) matches
// update-public.pem, and the downloaded zip's sha256 matches the signed manifest. So a hacked mirror cannot push code.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MIRRORS = [
  'https://github.com/nocodehack/mg-studio/releases/latest/download/latest.json',
  'https://guide.nocodehack.io/mg-studio/latest.json',
  'https://gitlab.com/nocodehack.io/mg-studio/-/releases/permalink/latest/downloads/latest.json',
];
export const current = () => JSON.parse(fs.readFileSync(path.join(HERE, 'version.json'), 'utf8')).version;
export const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const signed = m => `${m.version}|${m.sha256}`;
export function verify(m, pub = fs.readFileSync(path.join(HERE, 'update-public.pem'))) {
  try { return /^\d+\.\d+\.\d+$/.test(m.version) && /^[0-9a-f]{64}$/.test(m.sha256) && Array.isArray(m.zips)
    && crypto.verify(null, Buffer.from(signed(m)), pub, Buffer.from(m.sig, 'base64')); } catch { return false; }
}
export function sign(m, privPem) { return { ...m, sig: crypto.sign(null, Buffer.from(signed(m)), privPem).toString('base64') }; }

export async function check(fetchImpl = fetch, mirrors = MIRRORS) {   // -> {available, version, notes, mirror} or {available:false, error}
  const errors = [];
  for (const u of mirrors) {
    try { const r = await fetchImpl(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const m = await r.json(); if (!verify(m)) throw new Error('bad signature');
      return { available: newer(m.version, current()), current: current(), version: m.version, notes: m.notes || '', manifest: m, mirror: new URL(u).host };
    } catch (e) { errors.push(`${new URL(u).host}: ${e.message}`); }
  }
  // offline = no mirror answered at all (a 404 just means nothing is published yet)
  return { available: false, current: current(), error: errors.join('; '), offline: errors.every(e => !/HTTP \d+/.test(e)) };
}

export async function apply(m, home, fetchImpl = fetch) {   // download (any mirror), verify, back up, unpack over the app
  if (!verify(m)) throw new Error('bad signature');
  let buf, errs = [];
  for (const z of m.zips) { try { const r = await fetchImpl(z); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = Buffer.from(await r.arrayBuffer()); if (crypto.createHash('sha256').update(b).digest('hex') !== m.sha256) throw new Error('sha256 mismatch');
      buf = b; break; } catch (e) { errs.push(`${z}: ${e.message}`); } }
  if (!buf) throw new Error(`download failed: ${errs.join('; ')}`);
  const zip = path.join(os.tmpdir(), `mg-studio-${m.version}.zip`); fs.writeFileSync(zip, buf);
  const bak = path.join(home, '_app-backups', `${current()}-${Date.now()}`); fs.mkdirSync(bak, { recursive: true });
  fs.cpSync(HERE, bak, { recursive: true, filter: s => !/node_modules/.test(s) });   // undo = copy this folder back
  execFileSync('tar', ['-xf', zip, '-C', HERE]);   // Windows 10+ and macOS tar read zip
  return { updated: m.version, backup: bak };
}

export function restart() {   // start a fresh server with the same arguments once this one has freed the port
  spawn(process.execPath, ['-e', `setTimeout(()=>require('child_process').spawn(process.execPath,${JSON.stringify(process.argv.slice(1))},{detached:true,stdio:'ignore',cwd:${JSON.stringify(process.cwd())}}).unref(),1500)`],
    { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => process.exit(0), 300);
}
