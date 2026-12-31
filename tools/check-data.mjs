// SPDX-License-Identifier: Apache-2.0
// Checks the website data pack (data/, flows/) against the sources and the command line. No network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FLOWS, build, parse, svg } from '../scripts/build-flows.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const json = (f) => JSON.parse(read(f));
export const load = () => ({ gaps: json('data/gaps.json'), scenarios: json('data/scenarios.json'), index: json('data/site/index.json'), issues: json('data/issues.recorded.json'), flows: Object.fromEntries(FLOWS.map((n) => [n, fs.existsSync(path.join(ROOT, 'flows', n + '.mmd')) ? read(`flows/${n}.mmd`) : ''])) });

// every bullet under a "limits" heading
export const limitItems = (text) => text.split(/^(?=## )/m).filter((s) => /^## .*limits/i.test(s)).flatMap((s) => s.match(/^- .+$/gm) || []);

export function commands() {
  const map = /^const MAP = \{(.*)\};$/m.exec(read('payload/scripts/niyamsutra.mjs'))[1];
  return new Set([...[...map.matchAll(/(?:^|, )\s*'?([\w-]+)'?:/g)].map((m) => m[1]), 'init', 'one-click', 'commands', 'help', 'version']);
}

export function problems(d) {
  const out = [], seen = new Set(), known = commands();
  const fields = (kind, item, names) => { for (const n of names) if (item[n] === undefined || item[n] === '') out.push(`${kind} ${item.id}: missing ${n}`); if (seen.has(`${kind} ${item.id}`)) out.push(`${kind}: duplicate id ${item.id}`); seen.add(`${kind} ${item.id}`); };
  for (const g of d.gaps) {
    fields('gap', g, ['id', 'missing', 'why', 'workaround', 'planned', 'source', 'quote', 'issue']);
    if (g.source && g.quote && !(fs.existsSync(path.join(ROOT, g.source)) && read(g.source).includes(g.quote))) out.push(`gap ${g.id}: the quoted sentence is not in ${g.source}`);
    if (g.issue && g.issue !== 'NOT_CREATED' && !d.issues.some((i) => i.url === g.issue)) out.push(`gap ${g.id}: ${g.issue} is not in the recorded issues`);
  }
  for (const source of ['documents/niyamsutra/16-limits-and-glossary.md', 'README.md']) {
    const items = limitItems(read(source));
    if (!items.length) out.push(`${source}: no limits found`);
    for (const item of items) if (!d.gaps.some((g) => g.source === source && g.quote && item.includes(g.quote))) out.push(`${source}: no gap entry for "${item.slice(2, 60)}"`);
  }
  for (const s of d.scenarios) fields('scenario', s, ['id', 'who', 'problem', 'command', 'exit', 'expected']);
  if (d.scenarios.length < 4 || d.scenarios.length > 6) out.push('scenarios: 4 to 6 are needed');
  for (const p of Object.values(d.index).flat()) if (p !== 'NOT_AVAILABLE' && !fs.existsSync(path.join(ROOT, p))) out.push(`index.json: ${p} does not exist`);
  for (const name of FLOWS) {
    const flow = parse(d.flows[name] || '');
    if (!flow.title || !flow.desc || !flow.steps.length) out.push(`flow ${name}: missing, or lacks title, desc or steps`);
    if (/<script|https?:|\bhref\b/i.test((d.flows[name] || '') + svg(flow).replace(' xmlns="http://www.w3.org/2000/svg"', ''))) out.push(`flow ${name}: script or external link`);
  }
  for (const [where, text] of [...d.scenarios.map((s) => [`scenario ${s.id}`, s.command || '']), ...Object.entries(d.flows)]) {
    for (const [, c] of text.matchAll(/npx niyamsutra ([\w-]+)/g)) if (!known.has(c)) out.push(`${where}: ${c} is not a command`);
    for (const [, code] of text.matchAll(/exit (\d+)/g)) if (!['0', '1'].includes(code)) out.push(`${where}: exit ${code} is not used by the CLI`);
  }
  for (const s of d.scenarios) if (![0, 1].includes(s.exit) || !/^npx niyamsutra [\w-]+/.test(s.command || '')) out.push(`scenario ${s.id}: command or exit code is not from the CLI`);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const out = [...problems(load()), ...build(ROOT, true).map((f) => `${f} differs from a fresh build (node scripts/build-flows.mjs)`)];
  for (const o of out) console.log('FAIL ' + o);
  console.log(`data pack: ${out.length} problem(s)`);
  process.exit(out.length ? 1 : 0);
}
