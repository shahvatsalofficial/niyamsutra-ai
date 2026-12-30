// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Every guide opens with "In short" (3 lines at most), has a runnable example with its output, and links the first use of
// each glossary term. Usage: node tools/check-docs.mjs [folder] [--write]   (--write adds the missing glossary links)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GUIDES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../documents/niyamsutra');
export const GLOSSARY = '16-limits-and-glossary.md';
const TARGET = GLOSSARY + '#glossary';
export const EXAMPLE = /^```bash runnable([^\n]*)\n([\s\S]*?)^```\n(?:\n|You will see[^\n]*\n)*```text output\n([\s\S]*?)^```/gm;

export const read = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n')]));
export const terms = (glossary) => [...(glossary.split('## Glossary')[1] || '').matchAll(/^\| (?!Term\b|-)([^|]+?) \|/gm)].map((m) => m[1]).sort((a, b) => b.length - a.length);

// blank out (same length) everything where a link cannot or need not go
function prose(md) {
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  return md
    .replace(/^```[\s\S]*?^```/gm, blank)
    .replace(/<!-- ([\w-]+):start -->[\s\S]*?<!-- \1:end -->/g, blank) // generated blocks
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/^(#.*|\*\*In short:\*\*)/gm, blank)
    .replace(/`[^`\n]*`/g, blank)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, blank)
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, (all, label, href) => (href === TARGET ? `[${label}]${blank(`(${href})`)}` : blank(all)));
}

// null, or where the first use of the term is when it is not a glossary link
export function unlinked(md, term) {
  const m = new RegExp(`(?<![\\w./-])${term}s?(?![\\w/-]|\\.\\w)`, 'i').exec(prose(md));
  if (!m) return null;
  const end = m.index + m[0].length;
  const close = md.indexOf(']', end);
  const inside = md.lastIndexOf('[', m.index) > md.lastIndexOf(']', m.index) && md.slice(close + 1).startsWith(`(${TARGET})`);
  return inside ? null : { index: m.index, text: md.slice(m.index, end) };
}

export function link(md, list) {
  for (const t of list) {
    const u = unlinked(md, t);
    if (u) md = `${md.slice(0, u.index)}[${u.text}](${TARGET})${md.slice(u.index + u.text.length)}`;
  }
  return md;
}

export function problems(pages) {
  const list = terms(pages[GLOSSARY] || '');
  const out = list.length ? [] : [`${GLOSSARY}: no glossary terms`];
  for (const [name, md] of Object.entries(pages)) {
    const short = /^# .*\n\n(\*\*In short:\*\*(?:.+\n?)+)/.exec(md)?.[1].trimEnd();
    if (!short) out.push(`${name}: no "**In short:**" right under the title`);
    else if (short.split('\n').length > 3 || short.length > 240) out.push(`${name}: "In short" is longer than 3 lines`);
    if (![...md.matchAll(EXAMPLE)].some((m) => m[2].trim() && m[3].trim())) out.push(`${name}: no runnable example followed by its output`);
    if (name !== GLOSSARY) for (const t of list) if (unlinked(md, t)) out.push(`${name}: first use of "${t}" is not linked to the glossary`);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv.slice(2).find((a) => !a.startsWith('--')) || GUIDES;
  let pages = read(dir);
  if (process.argv.includes('--write')) {
    const list = terms(pages[GLOSSARY]);
    // generated pages are left alone: their generator has to write the links
    for (const [name, md] of Object.entries(pages)) {
      if (name === GLOSSARY || /^(07|11|12|18)-/.test(name)) continue;
      const next = link(md, list);
      if (next !== md) fs.writeFileSync(path.join(dir, name), next);
    }
    pages = read(dir);
  }
  const bad = problems(pages);
  for (const b of bad) console.log(b);
  console.log(`${Object.keys(pages).length} guides, ${bad.length} problems`);
  process.exit(bad.length ? 1 : 0);
}
