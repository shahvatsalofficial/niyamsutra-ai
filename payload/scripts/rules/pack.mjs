// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The rule pack format every pack shares: { id, engine, severity: 'high'|'medium', files, re, when?, fix, link }.
export const ALLOW = /niyamsutra-allow-risk:\s*(\S.{4,})/;
const lineOf = (text, i) => text.slice(0, i).split('\n').length;

// every match of every rule that applies to the file
export function match(rules, file, text) {
  const out = [], lines = text.split('\n');
  for (const r of rules) {
    if (!r.files.test(file)) continue;
    const re = new RegExp(r.re.source, r.re.flags.includes('g') ? r.re.flags : r.re.flags + 'g');
    for (const m of text.matchAll(re)) {
      const line = lineOf(text, m.index);
      if (ALLOW.test(lines[line - 1] || '') || (r.when && !r.when(m, text, line, lines))) continue;
      out.push({ rule: r.id, engine: r.engine, severity: r.severity, file, line, fix: r.fix, link: r.link });
    }
  }
  return out;
}
export const say = (f) => `${f.file}:${f.line} [${f.engine}] ${f.rule}: ${f.fix} (${f.link})`;
// true for a path inside one of these folders, or ending in one of these suffixes
export const skipper = (dirs, ends) => { const set = new Set(dirs); return (f) => { const p = f.toLowerCase().split('/'); return ends.some((e) => p.at(-1).endsWith(e)) || p.slice(0, -1).some((d) => set.has(d)); }; };
