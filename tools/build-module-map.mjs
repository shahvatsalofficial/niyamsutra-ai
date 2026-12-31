// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Rewrites the module map in documents/niyamsutra/06-architecture.md from the header comment of every module in payload/scripts.
//   node tools/build-module-map.mjs [--check]     --check writes nothing and exits 1 when the chapter is out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = path.join(KIT, 'payload/scripts');
export const CHAPTER = path.join(KIT, 'documents/niyamsutra/06-architecture.md');
const BLOCK = /(<!-- module-map:start -->\n)[\s\S]*?(<!-- module-map:end -->)/;

export const modules = () => fs.readdirSync(SCRIPTS, { recursive: true }).map((f) => f.replace(/\\/g, '/')).filter((f) => f.endsWith('.mjs')).sort();

// the first sentence of the module's own header comment; usage lines that stand before it are left out
export function purpose(source) {
  const lines = [];
  for (const l of source.split(/\r?\n/)) {
    if (/^(#!|\/\/ SPDX)/.test(l)) continue;
    const m = /^\/\/ (\S.*)$/.exec(l);
    if (!m) { if (lines.length) break; continue; }
    if (!lines.length && /\[--(?!.*\]: )|^----/.test(m[1])) continue;
    lines.push(m[1]);
  }
  return lines.join(' ').split(/(?<=\.)\s+(?=[A-Z]|shortcut:)/)[0].replace(/[:;,]$/, '.');
}

export function table() {
  const cell = (s) => s.replace(/\|/g, '/').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return ['| Module | What its own header says |', '|---|---|', ...modules().map((f) => {
    const p = purpose(fs.readFileSync(path.join(SCRIPTS, f), 'utf8'));
    if (!p) throw new Error('no header comment in payload/scripts/' + f);
    return `| \`${f}\` | ${cell(p)} |`;
  })].join('\n');
}

export function render(md) {
  if (!BLOCK.test(md)) throw new Error('no module-map markers in 06-architecture.md');
  return md.replace(BLOCK, (_, a, b) => a + table() + '\n' + b);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const md = fs.readFileSync(CHAPTER, 'utf8').replace(/\r\n/g, '\n');
  const next = render(md);
  if (process.argv.includes('--check')) {
    console.log(next === md ? 'module map is up to date' : 'module map is out of date: node tools/build-module-map.mjs');
    process.exit(next === md ? 0 : 1);
  }
  fs.writeFileSync(CHAPTER, next);
  console.log(`module map written: ${modules().length} modules`);
}
