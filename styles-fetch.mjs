// Public catalogues only; downloaded pages and the library live in the user's home.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const PM = 'https://prompt-motion.com', CT = 'https://www.cliptalk.pro/claude-motion-graphics';
const UA = 'MG Studio (+https://github.com/nocodehack/mg-studio)';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const decode = s => String(s || '').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, e) => {
  if (e[0] !== '#') return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[e.toLowerCase()];
  const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
});
const text = h => decode(String(h).replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const num = s => { const m = String(s ?? '').replaceAll(',', '').trim().match(/^([\d.]+)\s*([km])?$/i); return m ? Math.round(+m[1] * ({ k: 1000, m: 1e6 }[m[2]?.toLowerCase()] || 1)) : 0; };
const tweet = s => String(s || '').match(/\d{15,}/)?.[0] || null;

export function parseIndex(html, site) {
  const urls = site === 'prompt-motion.com'
    ? [...html.matchAll(/<loc>\s*(https:\/\/prompt-motion\.com\/[\w-]+-[a-f\d]{6,})\s*<\/loc>/gi)].map(m => m[1])
    : [...html.matchAll(/href=["']\/claude-motion-graphics\/([^"'#?\/]+)["']/g)].map(m => `${CT}/${m[1]}`);
  return [...new Set(urls)];
}

export function parsePromptMotion(html, url) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || html;
  const json = [...main.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m => {
    try { const j = JSON.parse(m[1]); return Array.isArray(j) ? j : (j['@graph'] || [j]); } catch { return []; }
  });
  const video = json.find(j => j['@type'] === 'VideoObject') || {};
  const raw = main.match(/<div\b[^>]*\bid=["']entry-prompt["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
  // Strip markup before decoding so literal <inputs> and other prompt instructions survive.
  const prompt = decode(raw.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]+>/g, '')).trim();
  const source = decode(main.match(/href=["'](https:\/\/(?:x|twitter)\.com\/[^"']+\/status\/\d+)["']/)?.[1] || '');
  const t = text(main), field = name => text(main.match(new RegExp(`<dt\\b[^>]*>${name}</dt>\\s*<dd\\b[^>]*>([\\s\\S]*?)</dd>`, 'i'))?.[1] || '');
  const entry = {
    id: 'pm-' + new URL(url).pathname.split('/').filter(Boolean).at(-1), site: 'prompt-motion.com',
    title: text(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || video.name || ''),
    creator: video.creator?.name || '', creator_url: video.creator?.url || '', url, source,
    video: video.contentUrl || decode(main.match(/<video\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1] || ''),
    poster: (Array.isArray(video.thumbnailUrl) ? video.thumbnailUrl[0] : video.thumbnailUrl) || '',
    prompt, prompt_kind: 'full prompt', model: field('Model'),
    tags: [...new Set([...main.matchAll(/href=["']\/tags\/([^"']+)["']/g)].map(m => decode(m[1])))],
    // shortcut: absent public engagement counts stay zero; use a stats API if the site adds one.
    likes: num(t.match(/([\d,.]+[km]?)\s+likes/i)?.[1]), views: num(t.match(/([\d,.]+[km]?)\s+views/i)?.[1]),
    date: video.uploadDate || main.match(/<time\b[^>]*datetime=["']([^"']+)["']/i)?.[1] || '', tweet: tweet(source)
  };
  return /^https:\/\//.test(entry.video) && prompt ? entry : null;
}

export function parseCliptalk(html, url) {
  const title = text(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
  if (!title) return null;
  const t = text(html), escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = t.match(new RegExp(escaped + ' @(\\S+) · ([\\d.,]+[kKmM]?) likes(?: · (.*?))? Prompt Make in Claude Copy (.*?) Contact sheet'));
  if (!m) return null;
  const [, handle, likes, model, prompt] = m;
  const videos = [...html.matchAll(/https:\/\/cdn\.cliptalk\.pro\/[^"'\s\\<>]+\.mp4/g)].map(m => m[0]);
  const video = videos.find(v => v.split('/').at(-1).toLowerCase().startsWith(handle.toLowerCase().replaceAll('_', '').slice(0, 5))) || videos[0];
  if (!video || !prompt.trim()) return null;
  return { id: 'ct-' + new URL(url).pathname.split('/').filter(Boolean).at(-1), site: 'cliptalk.pro', title,
    creator: t.match(/Made by (.*?) \(@\s*/)?.[1]?.trim() || '@' + handle, creator_url: `https://x.com/${handle}`,
    url, source: '', video, poster: video.slice(0, -4) + '.webp', prompt: prompt.trim(), prompt_kind: 'style prompt',
    model: (model || '').trim(), tags: [], likes: num(likes), views: 0, date: '', tweet: tweet(video) };
}

export function mergeEntries(entries) {
  const out = [], byTweet = new Map();
  const unique = new Map();
  for (const e of entries) {
    const old = unique.get(e.id);
    unique.set(e.id, old ? { ...old, ...e, tags: e.tags.length ? e.tags : old.tags, likes: Math.max(old.likes, e.likes), views: Math.max(old.views, e.views) } : e);
  }
  for (const e of unique.values()) {
    const a = e.tweet && byTweet.get(e.tweet);
    if (a) {
      const [keep, other] = e.site === 'cliptalk.pro' ? [e, a] : [a, e];
      const merged = { ...keep, also: other.url,
        full_prompt: other.site === 'prompt-motion.com' ? other.prompt : (keep.full_prompt || ''),
        likes: Math.max(a.likes, e.likes), views: Math.max(a.views, e.views), tags: a.tags.length ? a.tags : e.tags };
      out[out.indexOf(a)] = merged; byTweet.set(e.tweet, merged);
    } else { out.push({ ...e }); if (e.tweet) byTweet.set(e.tweet, out.at(-1)); }
  }
  return out.sort((a, b) => b.likes - a.likes);
}

async function writeJSON(out, value) {
  const tmp = `${out}.${randomUUID()}.tmp`;
  try { await fs.writeFile(tmp, JSON.stringify(value, null, 1), { flag: 'wx' }); await fs.rename(tmp, out); }
  finally { await fs.rm(tmp, { force: true }); }
}
const readJSON = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; } };

export async function fetchLibrary({ out, onProgress = () => {}, limit } = {}) {
  if (!out) throw new Error('An output library path is required.');
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) throw new Error('limit must be a positive integer per site.');
  const cacheDir = path.join(path.dirname(out), 'cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const previous = await readJSON(out, []), entries = [], errors = [], failedSites = new Set();
  let done = 0, total = 2, nextStart = 0;
  const report = () => onProgress({ count: entries.length, done, total, errors: [...errors], at: Date.now() });
  const fail = (site, url, e) => { failedSites.add(site); errors.push({ site, url, error: e.message }); };
  async function get(url, site) {
    const file = path.join(cacheDir, createHash('sha256').update(url).digest('hex') + '.json');
    const cached = await readJSON(file, null), headers = { 'User-Agent': UA };
    if (cached?.etag) headers['If-None-Match'] = cached.etag;
    if (cached?.modified) headers['If-Modified-Since'] = cached.modified;
    const delay = Math.max(0, nextStart - Date.now()); nextStart = Math.max(nextStart, Date.now()) + 300;
    await sleep(delay);
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
      if (r.status === 304 && cached) return cached.body;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const body = await r.text();
      await writeJSON(file, { url, body, etag: r.headers.get('etag'), modified: r.headers.get('last-modified') });
      return body;
    } catch (e) { if (!cached) throw e; fail(site, url, e); return cached.body; }
  }
  report();
  const sites = [
    { site: 'prompt-motion.com', index: PM + '/sitemap.xml', parse: parsePromptMotion },
    { site: 'cliptalk.pro', index: CT, parse: parseCliptalk }
  ];
  const lists = await Promise.all(sites.map(async s => {
    try {
      const urls = parseIndex(await get(s.index, s.site), s.site).slice(0, limit);
      if (!urls.length) throw new Error('No entry URLs found; the site layout may have changed.');
      total += urls.length; return urls.map(url => ({ ...s, url }));
    } catch (e) { fail(s.site, s.index, e); return []; }
    finally { done++; report(); }
  }));
  const pages = lists.flat(), counts = Object.fromEntries(sites.map(s => [s.site, 0]));
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, pages.length) }, async () => {
    while (cursor < pages.length) {
      const p = pages[cursor++];
      try { const e = p.parse(await get(p.url, p.site), p.url); if (e) { entries.push(e); counts[p.site]++; } }
      catch (e) { fail(p.site, p.url, e); }
      finally { done++; report(); }
    }
  }));
  for (const s of sites) if (pages.some(p => p.site === s.site) && !counts[s.site]) fail(s.site, s.index, new Error('No entries with a video and prompt; the site layout may have changed.'));
  const retained = previous.filter(e => failedSites.has(e.site) || (e.also && [...failedSites].some(s => new URL(e.also).hostname.endsWith(s))));
  const library = mergeEntries([...retained, ...entries]);
  if (library.length) await writeJSON(out, library);
  const result = { count: library.length, done, total, errors, at: Date.now(), counts, merged: retained.length + entries.length - library.length };
  onProgress(result); return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  fetchLibrary({ out: process.argv[2] }).then(result => {
    console.log(JSON.stringify(result, null, 2)); if (!result.count) process.exitCode = 1;
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
