// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// queue: a merge train for pull requests. One at a time, each brought up to date with the new main, each through the SAME gatekeeper rules as `merge`.
//   queue add <PR> | remove <PR> | list | clear
//   queue run [--yes] [--wait 20] [--no-update] [--checks "NiyamSutra Gate,Secret scan"]
// update-branch gives the next PR a NEW head commit, so an approval given before that no longer counts (the gatekeeper wants it on the CURRENT head): the train stops there and says so.
// Use --no-update to merge without updating the branches (then the PRs are not re-tested on top of each other).
// Without --yes nothing is merged: it shows, per PR in order, whether the gatekeeper would accept it. With --yes (HUMAN-ONLY) it merges the first,
// updates the branch of the next, waits for its checks (up to --wait minutes), merges it, and so on. It STOPS at the first PR that fails; the rest stay queued.
// Needs the gh CLI logged in. Why a train: two PRs that are each green can break main together; the train re-tests every PR on top of the one before it.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SCRIPTS, ASD, readLedger, putRecord, newId, me, die, humanOnly } from './lib.mjs';
import { allow } from './net.mjs';

const gh = (x) => (process.env.NIYAMSUTRA_GH_JS ? spawnSync(process.execPath, [process.env.NIYAMSUTRA_GH_JS, ...x], { encoding: 'utf8' }) : (allow('https://github.com', { kind: 'gh', why: 'gh ' + x.slice(0, 2).join(' ') }), spawnSync('gh', x, { encoding: 'utf8' })));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = () => readLedger('merge-queue', []);
const latest = () => { const by = new Map(); for (const r of rows()) by.set(r.pr, r); return [...by.values()].filter((r) => r.status === 'queued').sort((a, b) => (a.at < b.at ? -1 : 1)); };
const set = (r, status, note = '') => putRecord('merge-queue', { ...r, id: r.id, status, note, doneAt: new Date().toISOString() });

export async function run(a) {
  const sub = a._[0] || 'list';
  const pr = a._[1];
  if (sub === 'add') {
    if (!/^\d+$/.test(String(pr))) die('usage: queue add <PR number>');
    if (latest().some((r) => r.pr === String(pr))) { console.log(`#${pr} is already queued`); return; }
    putRecord('merge-queue', { id: newId('Q'), pr: String(pr), status: 'queued', at: new Date().toISOString(), by: me() });
    console.log(`#${pr} queued (position ${latest().length}). Run: queue run`);
    return;
  }
  if (sub === 'remove') { const r = latest().find((x) => x.pr === String(pr)); if (!r) die('#' + pr + ' is not queued'); set(r, 'removed'); console.log('removed #' + pr); return; }
  if (sub === 'clear') { for (const r of latest()) set(r, 'removed'); console.log('queue cleared'); return; }
  if (sub === 'list') { const l = latest(); console.log(l.length ? l.map((r, i) => `${i + 1}. #${r.pr}  queued ${r.at.slice(0, 16)} by ${r.by}`).join('\n') : 'the merge queue is empty'); return; }
  if (sub !== 'run') die('usage: queue add|remove|list|clear|run');
  if (a.yes) humanOnly('queue run --yes');
  const q = latest();
  if (!q.length) { console.log('the merge queue is empty'); return; }
  const wait = Math.min(120, Math.max(1, +a.wait || 20));
  const asd = path.join(SCRIPTS, 'niyamsutra.mjs');
  let merged = 0;
  for (const r of q) {
    const v = gh(['pr', 'view', r.pr, '--json', 'state,isDraft,baseRefName']);
    if (v.status) die('gh failed (installed and logged in?): ' + (v.stderr || '').trim());
    const j = JSON.parse(v.stdout);
    if (j.state !== 'OPEN') { console.log(`#${r.pr}: is ${j.state}, taken off the queue`); if (a.yes) set(r, j.state === 'MERGED' ? 'merged' : 'skipped', j.state); continue; }
    if (merged > 0 && a.yes && !a['no-update']) { // the base moved: bring this PR up to date and wait for its checks to run again
      const u = gh(['pr', 'update-branch', r.pr]);
      if (u.status && !/already up to date|up-to-date/i.test((u.stderr || '') + (u.stdout || ''))) { console.log(`#${r.pr}: could not update the branch (${(u.stderr || '').trim().split('\n').pop()}). Train stopped.`); set(r, 'queued', 'update-branch failed'); process.exitCode = 1; return; }
      const end = Date.now() + wait * 60000;
      let none = 0;
      for (;;) {
        await sleep(process.env.NIYAMSUTRA_GH_JS ? 50 : 30000);
        const c = gh(['pr', 'view', r.pr, '--json', 'statusCheckRollup']);
        const checks = c.status ? [] : JSON.parse(c.stdout).statusCheckRollup || [];
        none = checks.length ? 0 : none + 1;
        if (none >= 3) break; // no checks are reported for this PR: nothing to wait for (the gatekeeper still demands the named checks)
        if (checks.length && checks.every((x) => x.status === 'COMPLETED' || x.state === 'SUCCESS' || x.state === 'FAILURE' || x.conclusion)) break;
        if (Date.now() > end) { console.log(`#${r.pr}: checks did not finish within ${wait} min. Train stopped.`); process.exitCode = 1; return; }
      }
    }
    console.log(`--- #${r.pr} ---`);
    const m = spawnSync(process.execPath, [asd, 'merge', r.pr, ...(a.yes ? ['--yes'] : []), ...(a.checks && a.checks !== true ? ['--checks', String(a.checks)] : [])], { encoding: 'utf8' });
    process.stdout.write(m.stdout || ''); process.stderr.write(m.stderr || '');
    if (m.status) { if (merged > 0 && !a['no-update'] && /CURRENT head/.test((m.stdout || '') + (m.stderr || ''))) console.log(`#${r.pr}: the branch was just updated, so earlier approvals are stale. Approve it again (a person), or run the train with --no-update.`);
      console.log(`#${r.pr}: not merged. Train stopped here; ${q.length - q.indexOf(r) - 1} PR(s) behind it stay queued.`); process.exitCode = 1; return; }
    if (a.yes) { set(r, 'merged'); merged++; }
  }
  console.log(a.yes ? `train done: ${merged} merged` : 'dry run: every queued PR passes the gatekeeper now (the train will re-check each one after the one before it is merged). Add --yes to run it.');
}
