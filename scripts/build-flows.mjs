// SPDX-License-Identifier: Apache-2.0
// flows/*.mmd (a small mermaid subset) to documents/flows/<name>.svg (360 px wide) and a numbered text version.
// --check writes nothing and exits 1 when a committed file differs from a fresh build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { light } from '../tools/site/tokens.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FLOWS = ['how-it-works', 'architecture', 'setup', 'ci-use', 'results'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function parse(text) {
  const meta = {}, nodes = new Map(), edges = [];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = /^%% (title|desc): (.+)$/.exec(line);
    if (m) meta[m[1]] = m[2];
    const e = /^\s*(\w+)(?:\[(.+?)\])?\s*-->(?:\|(.+?)\|)?\s*(\w+)(?:\[(.+?)\])?\s*$/.exec(line);
    if (!e) continue;
    for (const [id, label] of [[e[1], e[2]], [e[4], e[5]]]) if (label || !nodes.has(id)) nodes.set(id, label || nodes.get(id) || id);
    edges.push({ from: e[1], to: e[4], when: e[3] || '' });
  }
  const ids = [...nodes.keys()];
  const steps = ids.map((id, i) => ({ n: i + 1, label: nodes.get(id), next: edges.filter((x) => x.from === id).map((x) => `${x.when ? `${x.when}: ` : 'next: '}step ${ids.indexOf(x.to) + 1}`) }));
  return { ...meta, steps };
}

const wrap = (s, max) => s.split(' ').reduce((l, w) => (l.length && (l[l.length - 1] + ' ' + w).length <= max ? l.splice(-1, 1, l[l.length - 1] + ' ' + w) : l.push(w), l), []);

export function svg(flow) {
  let y = 8;
  const body = flow.steps.map((s) => {
    const lines = [...wrap(`${s.n}. ${s.label}`, 42).map((t) => [t, 600]), ...s.next.flatMap((t) => wrap(t, 44).map((x) => [x, 400]))];
    const h = lines.length * 18 + 14;
    const out = `<rect x="8" y="${y}" width="344" height="${h}" rx="8" fill="${light.card}" stroke="${light.line}"/>` + lines.map(([t, weight], i) => `<text x="20" y="${y + 22 + i * 18}" font-weight="${weight}">${esc(t)}</text>`).join('');
    y += h + 10;
    return out;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${y}" width="360" height="${y}" role="img" font-family="system-ui,sans-serif" font-size="13" fill="${light.ink}"><title>${esc(flow.title || '')}</title><desc>${esc(flow.desc || '')}</desc>${body}</svg>\n`;
}
export const textOf = (flow) => `${flow.title}\n${flow.desc}\n\n${flow.steps.map((s) => `${s.n}. ${s.label}${s.next.length ? ` (${s.next.join('; ')})` : ''}`).join('\n')}\n`;

export function outputs(root = ROOT) {
  return FLOWS.flatMap((name) => {
    const flow = parse(fs.readFileSync(path.join(root, 'flows', name + '.mmd'), 'utf8'));
    return [[`documents/flows/${name}.svg`, svg(flow)], [`documents/flows/${name}.txt`, textOf(flow)]];
  });
}

export function build(root = ROOT, check = false) {
  return outputs(root).filter(([file, text]) => {
    const at = path.join(root, file);
    let old = null;
    try { old = fs.readFileSync(at, 'utf8').replace(/\r\n/g, '\n'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (!check && old !== text) { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, text); }
    return old !== text;
  }).map(([file]) => file);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const check = process.argv.includes('--check');
  const changed = build(ROOT, check);
  console.log(changed.length ? `${check ? 'STALE' : 'written'}: ${changed.join(', ')}` : 'flows are up to date');
  process.exit(check && changed.length ? 1 : 0);
}
