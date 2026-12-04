// "Signal a bug or improvement": the local server forwards the message to guide.nocodehack.io/feedback.php
// (which emails the creator; the address lives only on that server). The relay wants our user agent + a proof of work.
import { createHash } from 'node:crypto';
export const RELAY = 'https://guide.nocodehack.io/feedback.php';

export function proofOfWork(ts, text) {   // sha256(ts|text|nonce) must start with 5 zero hex digits (~1 s once)
  for (let n = 0; ; n++) if (createHash('sha256').update(`${ts}|${text}|${n}`).digest('hex').startsWith('00000')) return String(n);
}

export function clean(b = {}) {
  const text = String(b.text || '').trim(), kind = b.kind === 'idea' ? 'Improvement' : 'Bug';
  if (text.length < 10) throw new Error('Write at least a few words (10 characters).');
  if (text.length > 1900) throw new Error('Keep it under 1900 characters.');
  return { text: `${kind}: ${text}`, contact: String(b.contact || '').slice(0, 200) };
}

export async function sendFeedback(b, version = '', fetchImpl = fetch) {
  const { text, contact } = clean(b), ts = Math.floor(Date.now() / 1000);
  const r = await fetchImpl(RELAY, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': `mg-studio/${version || '2'}` },
    body: JSON.stringify({ text, contact, app: 'MG Studio', version, ts, nonce: proofOfWork(ts, text), site: '' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || `relay ${r.status}`);
  return { sent: true };
}
