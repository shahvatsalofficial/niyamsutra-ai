// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Every line ever added in the history of HEAD, checked with the kit's own leak rules. Exit 1 = a key (or NOT_RUN).
// Known fake keys go in .github/secret-allow.json as { "id": "<printed id>", "reason": "..." }.
// Usage: node tools/secret-scan.mjs [repo folder]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hits } from '../payload/scripts/leak.mjs';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const git = (...a) => {
  const r = spawnSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 30 });
  if (r.status !== 0) { console.log(`secret-scan: NOT_RUN (git ${a[0]} failed: ${(r.stderr || String(r.error)).trim()})`); process.exit(1); }
  return r.stdout;
};
if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') { console.log('secret-scan: NOT_RUN (shallow clone; fetch the whole history)'); process.exit(1); }

const file = path.join(root, '.github/secret-allow.json');
const allow = new Map((fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []).map((e) => [e.id, e.reason]));
const found = new Map();
let commit = '', name = '', hunk = false;
// shortcut: binary files are skipped by git's patch output; add a blob scan if keys could ship inside archives.
for (const line of git('-c', 'core.quotePath=false', 'log', 'HEAD', '-p', '-U0', '--diff-merges=first-parent', '--no-color', '--no-ext-diff', '--no-textconv', '--format=commit %H').split('\n')) {
  if (line.startsWith('commit ')) { commit = line.slice(7, 19); hunk = false; }
  else if (line.startsWith('diff --git ')) hunk = false;
  else if (!hunk && line.startsWith('+++ ')) name = line.slice(6);
  else if (line.startsWith('@@')) hunk = true;
  else if (hunk && line.startsWith('+')) {
    for (const h of hits(line.slice(1))) {
      const id = createHash('sha256').update(h.value).digest('hex').slice(0, 16);
      if (!allow.get(id)?.trim()) found.set(id, `${h.rule.id} in ${name} (commit ${commit}), id ${id}, value ${h.value.slice(0, 4)}****`);
    }
  }
}
for (const f of found.values()) console.log(f);
console.log(`secret-scan: ${found.size} key(s) not on the allow list`);
process.exit(found.size ? 1 : 0);
