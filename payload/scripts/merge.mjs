// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// GitHub-Free workaround for missing required reviews/status checks: a gatekeeper merge.
// `merge <PR>` prints what it would check; `--yes` merges (squash) only if every rule holds.
// Needs the gh CLI logged in. Pair with: few people with Write access + niyamsutra-main-watch.yml (detects bypass).
import { spawnSync } from 'node:child_process';
import { die } from './lib.mjs';
import { allow } from './net.mjs';

const REQUIRED = ['NiyamSutra Gate', 'Secret scan', 'SAST (Semgrep)'];

export async function run(a) {
  const pr = a._[0];
  if (!pr || !/^\d+$/.test(String(pr))) die('usage: merge <PR number> [--yes] [--checks "NiyamSutra Gate,Secret scan"]');
  // NIYAMSUTRA_GH_JS is a test seam: a node script that stands in for the gh CLI (used by tests/selftest.mjs)
  const gh = (x) => (process.env.NIYAMSUTRA_GH_JS ? spawnSync(process.execPath, [process.env.NIYAMSUTRA_GH_JS, ...x], { encoding: 'utf8' }) : (allow('https://github.com', { kind: 'gh', why: 'gh ' + x.slice(0, 2).join(' ') }), spawnSync('gh', x, { encoding: 'utf8' })));
  const v = gh(['pr', 'view', String(pr), '--json', 'state,author,reviews,statusCheckRollup,isDraft,mergeable,title,headRefOid']);
  if (v.status) die('gh failed (installed and logged in? run: gh auth login): ' + (v.stderr || '').trim());
  const j = JSON.parse(v.stdout);
  const need = a.checks ? String(a.checks).split(',').map((s) => s.trim()) : REQUIRED;
  const errs = [];
  if (j.state !== 'OPEN') errs.push('PR is ' + j.state);
  if (j.isDraft) errs.push('PR is a draft');
  if (j.mergeable === 'CONFLICTING') errs.push('merge conflicts');
  for (const n of need) {
    const c = (j.statusCheckRollup || []).find((x) => (x.name || x.context) === n);
    const ok = c && (c.conclusion === 'SUCCESS' || c.state === 'SUCCESS');
    if (!ok) errs.push(`required check not green: ${n} (${c ? c.conclusion || c.state : 'not found'})`);
  }
  // latest APPROVED / CHANGES_REQUESTED / DISMISSED per reviewer; plain comments do not cancel either
  const author = j.author?.login;
  const latest = {};
  for (const r of j.reviews || []) if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(r.state)) latest[r.author?.login] = r;
  const approvers = Object.values(latest).filter((r) => r.state === 'APPROVED' && r.author?.login !== author && r.commit?.oid === j.headRefOid).map((r) => r.author.login);
  for (const r of Object.values(latest)) if (r.state === 'CHANGES_REQUESTED') errs.push(`${r.author?.login} requested changes`);
  if (!approvers.length) errs.push('no approving review on the CURRENT head commit from someone other than the author (reviews on older commits do not count)');
  console.log(`PR #${pr}: ${j.title}\nhead: ${String(j.headRefOid).slice(0, 8)}  approvers: ${approvers.join(', ') || 'none'}`);
  if (errs.length) { console.log('NOT MERGEABLE:\n- ' + errs.join('\n- ')); process.exitCode = 1; return; }
  if (!a.yes) { console.log('All rules hold. Add --yes to squash-merge and delete the branch.'); return; }
  const m = gh(['pr', 'merge', String(pr), '--squash', '--delete-branch', '--match-head-commit', j.headRefOid]);
  console.log(m.status ? 'merge failed: ' + m.stderr : 'merged.');
  process.exitCode = m.status ? 1 : 0;
}
