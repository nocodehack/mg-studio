// Cost model per step, in % of the Claude 5-hour and weekly limits. Measured from the rate_limit_event lines that every
// `claude -p --output-format stream-json` job log carries (unifiedWindows.five_hour / seven_day utilization before -> after).
// Usage: node costmodel.mjs <projects home> [more folders]  -> writes cost-model.json next to this file.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
// shortcut: plan sizes relative to Max 5x are approximate (Pro ~1/5, Max 20x ~4x); replace when Anthropic publishes exact ratios.
export const PLAN_SCALE = { pro: 5, max5x: 1, max20x: 0.25 };
const SEED = {   // measured 3 Dec 2026 on Max 5x (one run each), used until this PC has its own runs
  storyboard: { label: 'Write the storyboard', model: 'Sonnet', minutes: 1.4, five: 1, week: 0, usd: 0.26, measured: 'seed' },
  build: { label: 'Build the film', model: 'Opus', minutes: 13.8, five: 13, week: 1, usd: 2.85, measured: 'seed' },
  fix: { label: 'One fix round (notes)', model: 'Sonnet', minutes: 4, five: 3, week: 0.3, usd: 0.6, measured: 'estimate' },
  draft: { label: 'Draft render (low quality)', model: 'none, on your PC', minutes: 1, five: 0, week: 0, usd: 0, measured: 'measured 3 Dec, 30 s film' },
  final4k: { label: 'Final 4K render', model: 'none, on your PC', minutes: 3.1, five: 0, week: 0, usd: 0, measured: 'measured 3 Dec, 30 s film' },
};

export function measure(logText) {   // -> {five, week, minutes, usd, model} or null
  let first = null, last = null, res = null;
  for (const line of logText.split('\n')) { if (line[0] !== '{') continue; let j; try { j = JSON.parse(line); } catch { continue; }
    const w = j.type === 'rate_limit_event' && j.rate_limit_info?.unifiedWindows;
    if (w?.five_hour) { const u = [w.five_hour.utilization, w.seven_day?.utilization ?? 0]; first ||= u; last = u; }
    if (j.type === 'result') res = j; }
  if (!first || !res) return null;
  const model = Object.keys(res.modelUsage || {})[0] || '';
  return { five: Math.round((last[0] - first[0]) * 1000) / 10, week: Math.round((last[1] - first[1]) * 1000) / 10,
    minutes: Math.round(res.duration_ms / 6000) / 10, usd: Math.round((res.total_cost_usd || 0) * 100) / 100,
    model: /opus/.test(model) ? 'Opus' : /sonnet/.test(model) ? 'Sonnet' : /haiku/.test(model) ? 'Haiku' : model };
}

const KIND = { storyboard: 'storyboard', build: 'build', notes: 'fix', fix: 'fix', redo: 'storyboard' };
export function build(folders) {
  const runs = {};
  const walk = d => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!/node_modules|versions|^\./.test(e.name)) walk(p); }
      else if (/[\\/]mg[\\/]jobs$/.test(d) && e.name.endsWith('.log')) { const k = KIND[e.name.split('-')[0]]; const m = k && measure(fs.readFileSync(p, 'utf8'));
        if (m && m.five >= 0) (runs[k] ||= []).push(m); } } };
  folders.forEach(walk);
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  const steps = structuredClone(SEED);
  for (const [k, rs] of Object.entries(runs)) steps[k] = { ...steps[k], minutes: med(rs.map(r => r.minutes)), five: med(rs.map(r => r.five)),
    week: med(rs.map(r => r.week)), usd: med(rs.map(r => r.usd)), model: rs.at(-1).model, measured: `${rs.length} run${rs.length > 1 ? 's' : ''} on this PC` };
  return { plan: 'max5x', planScale: PLAN_SCALE, steps,
    tip: 'Render a draft, fix everything on it, render 4K last. A 4K render costs no Claude usage, only PC time.',
    note: 'Measured on a Max 5x plan. On Pro the same step uses about 5x more of your limit; on Max 20x about 4x less.' };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = build(process.argv.slice(2).length ? process.argv.slice(2) : ['D:/mg-clean']);
  fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'cost-model.json'), JSON.stringify(out, null, 2));
  console.log(Object.entries(out.steps).map(([k, s]) => `${k}: ${s.minutes} min, 5h +${s.five}%, week +${s.week}% (${s.measured})`).join('\n'));
}
