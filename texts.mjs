import { readFileSync, writeFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';

const stale = 'The file changed since you opened it. Reload.';
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, name) => {
    if (name[0] !== '#') return entities[name.toLowerCase()];
    const n = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : entity;
  });
}

function runs(bytes) {
  // Latin-1 keeps scanner offsets equal to byte offsets, including non-UTF-8 bytes.
  const source = bytes.toString('latin1');
  const tags = /<!--[\s\S]*?(?:-->|$)|<(?:"[^"]*"|'[^']*'|[^'">])*>/g;
  const result = [];
  let cursor = 0, svg = 0, defs = 0;
  for (let tag; (tag = tags.exec(source));) {
    if (cursor && !defs && !source.slice(cursor, tag.index).includes('<')) {
      const raw = bytes.subarray(cursor, tag.index).toString('utf8');
      const trimmed = raw.trim();
      const text = decode(trimmed);
      if (trimmed.length <= 300 && /[\p{L}\p{N}]/u.test(text.replace(/&(?:[a-z]\w*|#\d+|#x[\da-f]+);/gi, ''))) {
        const start = cursor + Buffer.byteLength(raw.slice(0, raw.length - raw.trimStart().length));
        const end = tag.index - Buffer.byteLength(raw.slice(raw.trimEnd().length));
        result.push({ start, end, text });
      }
    }
    cursor = tags.lastIndex;
    if (tag[0].startsWith('<!--')) continue;
    const name = /^<\s*(\/?)\s*([\w:-]+)/.exec(tag[0]);
    if (!name) continue;
    const closing = Boolean(name[1]);
    const kind = name[2].toLowerCase();
    if (!closing && /^(script|style|title)$/.test(kind)) {
      const close = new RegExp(`</${kind}\\s*>`, 'gi');
      close.lastIndex = cursor;
      const end = close.exec(source);
      cursor = tags.lastIndex = end ? close.lastIndex : source.length;
    } else if (kind === 'svg') {
      svg = Math.max(0, svg + (closing ? -1 : /\/\s*>$/.test(tag[0]) ? 0 : 1));
      if (!svg) defs = 0;
    } else if (kind === 'defs' && svg) {
      defs = Math.max(0, defs + (closing ? -1 : /\/\s*>$/.test(tag[0]) ? 0 : 1));
    }
  }
  return result;
}

function inside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function checkedFile(dir, file) {
  if (typeof file !== 'string' || path.posix.isAbsolute(file) || path.win32.isAbsolute(file)
      || file.split(/[\\/]/).includes('..') || !/\.html$/i.test(file)) {
    throw new Error('Expected an HTML file inside the film folder.');
  }
  const root = realpathSync(dir);
  const target = realpathSync(path.resolve(root, file));
  if (!inside(root, target)) throw new Error('Expected an HTML file inside the film folder.');
  return target;
}

export function list(dir) {
  const files = [];
  function walk(folder) {
    for (const entry of readdirSync(path.join(dir, folder), { withFileTypes: true })) {
      const file = `${folder}/${entry.name}`;
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile() && /\.html$/i.test(file)) files.push(file);
    }
  }
  try { walk('compositions'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  return ['index.html', ...files.sort()].flatMap(file =>
    runs(readFileSync(checkedFile(dir, file))).map(({ text }, i) => ({ file, i, text })));
}

export function set(dir, { file, i, old, text }) {
  if (typeof text !== 'string' || text.length > 300 || /[\r\n\u2028\u2029]/.test(text)) {
    throw new Error('Text must be a single line of at most 300 characters.');
  }
  const target = checkedFile(dir, file);
  const bytes = readFileSync(target);
  const run = Number.isInteger(i) && i >= 0 ? runs(bytes)[i] : undefined;
  if (!run || run.text !== old) throw new Error(stale);
  const encoded = text.replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
  writeFileSync(target, Buffer.concat([bytes.subarray(0, run.start), Buffer.from(encoded), bytes.subarray(run.end)]));
}
