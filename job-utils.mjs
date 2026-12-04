export const HANDOFF = 'If your context is getting full (over ~60%), write mg/HANDOFF.md with everything needed to continue, then stop with the word HANDOFF.';

export function needsHandoff(output, continued = 0) {
  if (continued >= 3) return false;
  const lines = String(output).split('\n');
  return lines.some(line => {
    let event; try { event = JSON.parse(line); } catch { return /(?:^|\n)HANDOFF\s*$|context.{0,30}(?:limit|exceed|full)|maximum context|prompt is too long/i.test(line); }
    const text = event.type === 'assistant' ? (event.message?.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n')
      : event.item?.type === 'agent_message' ? event.item.text : event.type === 'result' ? [event.result, ...(event.errors || [])].join('\n')
      : /error|failed/.test(event.type || '') ? JSON.stringify(event.error || event.message || event) : '';
    return /\bHANDOFF\s*$|context.{0,30}(?:limit|exceed|full)|maximum context|prompt is too long/i.test(text || '');
  });
}

export function activityLines(output) {
  const lines = [];
  for (const raw of String(output).split('\n')) {
    let event; try { event = JSON.parse(raw); } catch { continue; }
    if (event.type === 'assistant') for (const c of event.message?.content || []) {
      if (c.type === 'text') lines.push(c.text);
      if (c.type === 'tool_use') {
        const name = c.input?.file_path || c.input?.path || c.input?.pattern || '';
        lines.push(`${({ Read: 'Reading', Write: 'Writing', Edit: 'Editing', Glob: 'Finding files', Grep: 'Searching', Bash: 'Running a command' })[c.name] || c.name} ${name.split(/[\\/]/).slice(-2).join('/')}`.trim());
      }
    }
    const item = event.item;
    if (item?.type === 'agent_message') lines.push(item.text);
    if (item?.type === 'command_execution') lines.push(`Running ${item.command || 'a command'}`);
    if (item?.type === 'file_change') for (const c of item.changes || []) lines.push(`Writing ${c.path}`);
    if (event.type === 'error') lines.push(String(event.message || event.error?.message || 'The job hit an error.'));
  }
  return lines.map(s => s.replace(/\s+/g, ' ').slice(0, 220)).filter((s, i, a) => s && s !== a[i - 1]).slice(-60);
}

export function recoveredJob(saved) {
  if (!saved) return null;
  return { ...saved, code: saved.code ?? -1, interrupted: saved.code == null || saved.interrupted, proc: null, stopping: false };
}
