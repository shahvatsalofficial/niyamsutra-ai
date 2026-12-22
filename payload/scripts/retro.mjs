// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// retro [--days 7 | --since YYYY-MM-DD] [--out file.md]
// A team retrospective from facts only: commits, who, how much AI helped, tests next to code, fixes vs features, reverts, streak, escapes.
// Writes .niyamsutra/reports/retro-<date>.md and prints it. Nothing leaves the machine.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, git, today, readLedger, write, die, safeOut } from './lib.mjs';

const TEST = /(^|\/)(tests?|__tests__|spec|specs|e2e)\/|\.(test|spec)\.[a-z]+$|_test\.(go|py)$|Test\.java$/i;
const CODE = /\.(js|jsx|ts|tsx|mjs|cjs|py|java|kt|cs|go|rb|php|rs|swift|scala|vue|svelte|dart|c|cc|cpp|h)$/i;
const AI = /AI-Assisted:\s*yes|Co-Authored-By:[^\n]*(Claude|Copilot|Codex|Gemini|Cursor|Kiro|Devin|Grok|Anthropic|OpenAI)/i;

export async function run(a) {
  if (a.folder && a.folder !== true) return (await import('./many.mjs')).many('retro', a);
  if (!git(['rev-parse', '--git-dir'])) die('retro needs a git repository');
  const days = Math.min(365, Math.max(1, +a.days || 7));
  const since = a.since && a.since !== true ? String(a.since) : new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) die('--since must be YYYY-MM-DD');
  const SEP = '\u001e', FS = '\u001f';
  const raw = git(['log', `--since=${since}`, '--no-merges', '--format=%x1e%H%x1f%an%x1f%ad%x1f%s%x1f%b', '--date=short', '--numstat']);
  const commits = raw.split(SEP).filter(Boolean).map((blk) => {
    const [head, ...rest] = blk.split('\n');
    const [sha, author, date, subject, ...b] = head.split(FS);
    const files = [];
    for (const l of rest) { const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(l); if (m) files.push({ add: m[1] === '-' ? 0 : +m[1], del: m[2] === '-' ? 0 : +m[2], file: m[3] }); else b.push(l); }
    return { sha, author, date, subject, body: b.join('\n'), files };
  });
  if (!commits.length) { console.log(`retro: no commits since ${since}.`); return; }
  const by = {};
  for (const c of commits) {
    const x = (by[c.author] ||= { commits: 0, add: 0, del: 0, ai: 0, tests: 0, code: 0 });
    x.commits++; if (AI.test(c.body)) x.ai++;
    for (const f of c.files) { x.add += f.add; x.del += f.del; if (TEST.test(f.file)) x.tests += f.add + f.del; else if (CODE.test(f.file)) x.code += f.add + f.del; }
  }
  const types = {};
  for (const c of commits) { const m = /^(\w+)(?:\([^)]*\))?!?:/.exec(c.subject); const t = m ? m[1] : 'other'; types[t] = (types[t] || 0) + 1; }
  const dayset = [...new Set(commits.map((c) => c.date))].sort();
  let best = 0, run = 0, prev = null;
  for (const d of dayset) { const t = Date.parse(d); run = prev !== null && t - prev <= 864e5 + 36e5 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  const tot = Object.values(by).reduce((s, x) => ({ add: s.add + x.add, del: s.del + x.del, ai: s.ai + x.ai, tests: s.tests + x.tests, code: s.code + x.code }), { add: 0, del: 0, ai: 0, tests: 0, code: 0 });
  const reverts = commits.filter((c) => /^Revert\b/i.test(c.subject)).length;
  let escapes = 0; try { escapes = readLedger('quality-events', []).filter((e) => (e.at || e.date || '') >= since).length; } catch { /* none */ }
  const pct = (n, d) => (d ? Math.round((100 * n) / d) + '%' : '-');
  const hot = {}; for (const c of commits) for (const f of c.files) if (CODE.test(f.file)) hot[f.file] = (hot[f.file] || 0) + 1;
  const hotRows = Object.entries(hot).sort((p, q) => q[1] - p[1]).slice(0, 5);
  const span = Math.max(1, Math.round((Date.now() - Date.parse(since)) / 864e5)), pStart = new Date(Date.parse(since) - span * 864e5).toISOString().slice(0, 10);
  const prior = git(['log', `--since=${pStart}`, `--until=${since}`, '--no-merges', '--format=%H']).split('\n').filter(Boolean).length;
  const out = [
    `# Retro: ${since} to ${today()}`, '',
    `${commits.length} commits by ${Object.keys(by).length} author(s) on ${dayset.length} day(s); longest streak ${best} day(s); +${tot.add} / -${tot.del} lines.`, '',
    '| Author | Commits | Lines + | Lines - | AI-assisted | Test lines / code lines |', '|---|---|---|---|---|---|',
    ...Object.entries(by).sort((p, q) => q[1].commits - p[1].commits).map(([n, x]) => `| ${n} | ${x.commits} | ${x.add} | ${x.del} | ${pct(x.ai, x.commits)} | ${x.tests} / ${x.code} |`), '',
    `Compared with the ${span} day(s) before (${pStart} to ${since}): ${prior} commit(s) then, ${commits.length} now (${prior ? (commits.length >= prior ? '+' : '') + Math.round(((commits.length - prior) / prior) * 100) + '%' : 'no earlier commits'}).`, '',
    '## Signals', '',
    `- AI-assisted commits: ${tot.ai} of ${commits.length} (${pct(tot.ai, commits.length)}). Disclosed ones only: the trailer \`AI-Assisted: yes\` or a Co-Authored-By line.`,
    `- Test lines per code line: ${tot.code ? (tot.tests / tot.code).toFixed(2) : '-'} (a value near 0 means code is shipping without tests).`,
    `- Commit types: ${Object.entries(types).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    `- Fixes per feature: ${types.feat ? ((types.fix || 0) / types.feat).toFixed(2) : '-'}; reverts: ${reverts}; quality escapes logged: ${escapes}.`, '',
    `- Hotspots (code files changed most often, a sign of rework or a missing seam): ${hotRows.length ? hotRows.map(([f, n]) => `${f} (${n})`).join(', ') : 'none'}.`, '',
    '## Talk about', '',
    '- What went well this period? (look at the streak and the test ratio)', '- Where did rework or reverts come from?', '- What one change would make next period easier?', '',
  ].join('\n');
  const f = a.out && a.out !== true ? safeOut(a.out) : path.join(ASD, 'reports', `retro-${today()}.md`);
  write(f, out);
  console.log(out + `\nsaved: ${path.relative(ROOT, f).split(path.sep).join('/')}`);
}
