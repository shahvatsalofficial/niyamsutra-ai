// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Documentation auto-update: regenerate tool files, refresh the folder map in the project context,
// and (with --changelog) draft a changelog from Conventional Commits.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SRC, ASD, config, read, write, git } from './lib.mjs';
import { generate } from './gen.mjs';

const SKIP = /^(\.|node_modules$|dist$|build$|out$|target$|vendor$|coverage$|__pycache__$|ready$)/;
const BEGIN = '<!-- NiyamSutra:MAP:BEGIN auto-updated by `niyamsutra docs`; put human notes below the block -->';
const END = '<!-- NiyamSutra:MAP:END -->';

function folderMap() {
  const rows = [];
  for (const e of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!e.isDirectory() || SKIP.test(e.name)) continue;
    const files = git(['ls-files', '--', e.name]).split('\n').filter(Boolean);
    if (!files.length) continue;
    const ext = {};
    for (const f of files) { const x = path.extname(f).toLowerCase() || '(none)'; ext[x] = (ext[x] || 0) + 1; }
    const top = Object.entries(ext).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(', ');
    rows.push(`- \`${e.name}/\` - mostly ${top}`); // no counts: the map must stay stable between commits
  }
  return rows.join('\n') || '- (no tracked folders yet)';
}

function updateContext() {
  const f = path.join(SRC, 'constitution', '00-project-context.md');
  let t = read(f);
  if (!t) return false;
  const block = `${BEGIN}\n${folderMap()}\n${END}`;
  const re = /<!-- NiyamSutra:MAP:BEGIN[\s\S]*?<!-- NiyamSutra:MAP:END -->/;
  const next = re.test(t) ? t.replace(re, () => block) : t.replace(/<FILL the 5-10 top-level folders[^\n]*/, () => block);
  if (next !== t) { write(f, next); return true; }
  return false;
}

function changelog() {
  const tag = git(['describe', '--tags', '--abbrev=0']);
  const log = git(['log', tag ? `${tag}..HEAD` : '-n200', '--no-merges', '--format=%h%x09%s']).split('\n').filter(Boolean);
  const groups = { feat: 'Features', fix: 'Fixes', perf: 'Performance', refactor: 'Refactoring', docs: 'Documentation', test: 'Tests', other: 'Other' };
  const by = {};
  for (const l of log) {
    const [sha, subj] = l.split('\t');
    const m = subj.match(/^(\w+)(\([^)]*\))?(!)?:\s*(.*)$/);
    const k = m && groups[m[1]] ? m[1] : 'other';
    (by[k] = by[k] || []).push(`- ${m ? m[4] : subj}${m?.[3] ? ' **(breaking)**' : ''} (${sha})`);
  }
  const body = Object.entries(groups).filter(([k]) => by[k]).map(([k, n]) => `### ${n}\n${by[k].join('\n')}`).join('\n\n');
  const f = path.join(ASD, 'reports', 'changelog-draft.md');
  write(f, `# Changelog draft (${tag ? 'since ' + tag : 'last 200 commits'})\n\n${body || '_no commits_'}\n`);
  return f;
}

export async function run(a = {}) {
  const ctx = updateContext();
  const gen = generate(config());
  if (a.changelog) console.log('Changelog draft: ' + path.relative(ROOT, changelog()));
  if (!a.quiet || ctx || gen.length) console.log(`NiyamSutra docs: folder map ${ctx ? 'updated' : 'unchanged'}, ${gen.length} tool file(s) regenerated.`);
}
