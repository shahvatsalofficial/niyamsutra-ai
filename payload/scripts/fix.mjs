// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// fix: mechanical fixes only. Application code is never edited, and a leaked key is never "fixed" by deleting it.
//   fix                       preview (changes nothing)
//   fix --apply [id]          write, on a clean tree only
//   fix --apply --yes         also pin actions, which asks GitHub for the commit of each tag
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, read, write, git, die } from './lib.mjs';
import { egress } from './egress.mjs';
import { hits } from './leak.mjs';

const SECRET_FILE = /(^|\/)(\.env(\.(?!example|sample|template)[\w.-]+)?|id_rsa|id_ed25519|[^/]+\.(pem|p12|pfx|keystore|jks))$/i;
const WORKFLOW = /^\.github\/workflows\/[^/]+\.ya?ml$/i;
const USES = /^(\s*-?\s*uses:\s*)([\w.-]+\/[\w.-]+)((?:\/[\w./-]+)?)@([^\s#]+)(\s*#.*)?$/;

// tag or branch -> commit, from the action's own repository
export function lookup(repo, ref) {
  const url = `https://github.com/${repo}`;
  egress({ kind: 'fix-pin', target: url, why: 'niyamsutra fix: commit of ' + ref });
  const r = spawnSync('git', ['ls-remote', url, `refs/tags/${ref}`, `refs/tags/${ref}^{}`, `refs/heads/${ref}`], { encoding: 'utf8', timeout: 30000 });
  const lines = String(r.stdout || '').trim().split('\n').filter(Boolean);
  return (lines.find((l) => l.endsWith('^{}')) || lines[0] || '').split(/\s/)[0];
}

// -> [{ id, title, files: [{ file, text }], untrack: [], rollback, manual }]
export function plan(tracked, rd, resolve) {
  const out = [], wf = tracked.filter((f) => WORKFLOW.test(f));
  const fix = (id, title, files, extra = {}) => { if (files.length || extra.untrack?.length || extra.manual) out.push({ id, title, files, rollback: `git restore --staged --worktree ${[...files.map((f) => f.file), ...(extra.untrack || [])].join(' ')}`, ...extra }); };

  const secretFiles = tracked.filter((f) => SECRET_FILE.test(f));
  if (secretFiles.length) {
    const have = rd('.gitignore').split(/\r?\n/), add = secretFiles.filter((f) => !have.includes('/' + f));
    fix('secret-files', `stop tracking ${secretFiles.join(', ')} (kept on disk). It stays in history: rotate every value in it`, add.length ? [{ file: '.gitignore', text: [...have, ...add.map((f) => '/' + f)].join('\n').replace(/\n*$/, '\n').replace(/^\n+/, '') }] : [], { untrack: secretFiles });
  }
  const permissions = [], pins = [], installs = [], unresolved = [];
  for (const f of wf) {
    const text = rd(f);
    if (!/^permissions:/m.test(text) && /^jobs:/m.test(text)) permissions.push({ file: f, text: text.replace(/^jobs:/m, 'permissions:\n  contents: read\n\njobs:') });
    if (tracked.includes('package-lock.json')) { const t = text.replace(/^(\s*(?:-\s*)?(?:run:\s*)?)npm (?:install|i)\s*$/gm, '$1npm ci'); if (t !== text) installs.push({ file: f, text: t }); }
    const pinned = text.split('\n').map((line) => {
      const m = USES.exec(line.replace(/\r$/, ''));
      if (!m || /^[0-9a-f]{40}$/.test(m[4])) return line;
      const sha = resolve?.(m[2], m[4]);
      if (!/^[0-9a-f]{40}$/.test(sha || '')) { unresolved.push(`${m[2]}@${m[4]}`); return line; }
      return `${m[1]}${m[2]}${m[3]}@${sha} # ${m[4]}`;
    }).join('\n');
    if (pinned !== text) pins.push({ file: f, text: pinned });
  }
  fix('workflow-permissions', 'give workflows a read-only token (a job that writes needs its own permissions block)', permissions);
  fix('lockfile-install', 'install from the lock file in CI (npm ci)', installs);
  fix('pin-actions', 'pin actions to the commit behind their tag' + (unresolved.length ? `; not resolved: ${[...new Set(unresolved)].join(', ')} (needs --yes)` : ''), pins, unresolved.length && !pins.length ? { manual: true } : {});

  const leaks = tracked.filter((f) => !/(^|\/)(node_modules|\.niyamsutra|tests?|fixtures)\//.test(f)).filter((f) => rd(f).split('\n').some((l) => hits(l).length));
  fix('leaked-key', `a key is written in ${leaks.slice(0, 5).join(', ')}. Not fixed automatically: rotate it first (run: leak)`, [], leaks.length ? { manual: true } : {});
  return out;
}

export function run(a) {
  const only = typeof a.apply === 'string' ? a.apply : a._?.[0];
  const tracked = (git(['ls-files']) || '').split('\n').filter(Boolean);
  const rd = (f) => read(path.join(ROOT, f));
  if (a.apply && (git(['status', '--porcelain', '--untracked-files=no']) || '').trim()) die('commit or set aside your changes first: fix --apply writes on a clean tree only');
  // apply can touch the same workflow twice, so each fix is planned again from what is on disk
  const all = plan(tracked, rd, a.yes ? lookup : null);
  const list = all.filter((x) => !only || x.id === only);
  if (!list.length) { console.log(only ? `fix: nothing to do for "${only}"` : 'fix: nothing mechanical to fix'); return; }
  for (const x of list) {
    console.log(`${x.manual ? 'MANUAL' : a.apply ? 'FIXED ' : 'WOULD '} ${x.id}: ${x.title}`);
    for (const f of x.files) console.log(`         ${f.file}`);
    if (x.manual || !a.apply) continue;
    const now = plan(tracked, rd, a.yes ? lookup : null).find((y) => y.id === x.id) || { files: [] };
    for (const f of now.files) write(path.join(ROOT, f.file), f.text);
    for (const f of now.untrack || []) git(['rm', '--cached', '-q', '--', f]);
    console.log(`         undo: ${x.rollback}`);
  }
  if (!a.apply) console.log('\nNothing was changed. To write: fix --apply [id]');
}
