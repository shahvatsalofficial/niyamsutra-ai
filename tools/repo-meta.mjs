#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Compares .github/repo-meta.json (About text, homepage, topics) with GitHub. Dry run by default; --apply writes with the owner's gh login.
// Exit 0 = compared (differences are only reported), 1 = the local file is wrong, 2 = NOT_RUN (GitHub could not be read or written).
// --from=file.json reads a recorded API answer instead of calling gh.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// every disagreement between repo-meta.json, the README and package.json, plus GitHub's topic rules
export function checkMeta(meta, readme, pkg) {
  const bad = [], phrase = String(meta.phrase || '').toLowerCase();
  const has = (s) => !!phrase && String(s).toLowerCase().includes(phrase);
  const text = readme.replace(/\r\n/g, '\n').replace(/^```[\s\S]*?^```/gm, '');
  const h1 = /^# (.+)$/m.exec(text);
  const first = h1 ? text.slice(h1.index + h1[0].length).trim().split(/\n\s*\n/)[0] : '';
  if (!phrase) bad.push('repo-meta.json has no phrase');
  if (!has(h1?.[1])) bad.push('README H1 lacks the main phrase');
  if (!has(first)) bad.push('README first paragraph lacks the main phrase');
  if (!has(pkg.description)) bad.push('package.json description lacks the main phrase');
  if (!has(meta.description)) bad.push('repo-meta.json description lacks the main phrase');
  if (String(meta.description).length > 350) bad.push('repo-meta.json description is over 350 characters');
  if (meta.homepage !== pkg.homepage) bad.push('homepage differs from package.json');
  const topics = meta.topics || [];
  if (!topics.length || topics.length > 20) bad.push(`${topics.length} topics; GitHub allows 1 to 20`);
  if (new Set(topics).size !== topics.length) bad.push('a topic is repeated');
  for (const t of topics) {
    if (!/^[a-z0-9][a-z0-9-]{0,49}$/.test(t)) bad.push(`topic "${t}" breaks the GitHub topic rules`);
    if (!(pkg.keywords || []).includes(t)) bad.push(`topic "${t}" is not a package.json keyword`);
  }
  return bad;
}

export function drift(meta, live) {
  const out = [], a = [...meta.topics].sort().join(' '), b = [...(live.topics || [])].sort().join(' ');
  if ((live.description || '') !== meta.description) out.push(`description: GitHub has ${JSON.stringify(live.description || '')}`);
  if ((live.homepage || '') !== meta.homepage) out.push(`homepage: GitHub has ${JSON.stringify(live.homepage || '')}`);
  if (a !== b) out.push(`topics: GitHub has [${b}]`);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const meta = JSON.parse(read('.github/repo-meta.json')), pkg = JSON.parse(read('package.json'));
  const bad = checkMeta(meta, read('README.md'), pkg);
  if (bad.length) { for (const b of bad) console.log('FAIL ' + b); process.exit(1); }
  const repo = /github\.com[/:]([\w.-]+\/[\w.-]+?)(\.git)?$/.exec(pkg.repository.url)[1];
  const gh = (...args) => {
    const r = spawnSync('gh', ['api', ...args], { encoding: 'utf8', timeout: 60000 });
    if (r.status !== 0) { console.log('NOT_RUN gh: ' + (r.error?.message || r.stderr.trim())); process.exit(2); }
    return JSON.parse(r.stdout);
  };
  const from = process.argv.find((x) => x.startsWith('--from='))?.slice(7);
  const apply = process.argv.includes('--apply');
  if (from && apply) { console.log('NOT_RUN --from cannot be used with --apply'); process.exit(2); }
  const diff = drift(meta, from ? JSON.parse(fs.readFileSync(from, 'utf8')) : gh(`repos/${repo}`));
  for (const d of diff) console.log('DRIFT ' + d);
  if (!diff.length) console.log(`repo-meta: ${repo} matches`);
  else if (apply) {
    gh('-X', 'PATCH', `repos/${repo}`, '-f', `description=${meta.description}`, '-f', `homepage=${meta.homepage}`);
    gh('-X', 'PUT', `repos/${repo}/topics`, ...meta.topics.flatMap((t) => ['-f', `names[]=${t}`]));
    console.log(`repo-meta: ${repo} updated`);
  } else console.log('dry run: nothing changed (--apply writes)');
}
