// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The one `gate` check: green only when every job of the named workflows passed on this commit.
// It waits for their runs instead of calling them (workflow_call would rename every check).
// Usage: node tools/gate.mjs ci.yml ... (env REPO SHA EVENT GH_TOKEN)  |  --fixture results.json
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// jobs that may be skipped, and on which events
const MAY_SKIP = { 'security.yml / dependency review': (event) => event !== 'pull_request' };

export function verdict(results, event) {
  if (!Array.isArray(results) || !results.length) return ['no results'];
  return results.filter((r) => r.result !== 'success' && !(r.result === 'skipped' && MAY_SKIP[r.name]?.(event)))
    .map((r) => `${r.name}: ${r.result || 'no result'}`);
}

// null while any workflow has not finished on this commit
export function collect(api, files, { repo, sha, event }) {
  const only = ['pull_request', 'push'].includes(event) ? `&event=${event}` : '';
  const runs = api(`repos/${repo}/actions/runs?head_sha=${sha}&per_page=100${only}`).workflow_runs;
  const latest = files.map((f) => runs.filter((r) => r.path.split('@')[0] === `.github/workflows/${f}`).sort((a, b) => b.id - a.id)[0]);
  if (latest.some((r) => r?.status !== 'completed')) return null;
  return latest.flatMap((run, i) => {
    const { jobs, total_count: total } = api(`repos/${repo}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`);
    const all = jobs.length && jobs.length === total;
    return [{ name: files[i], result: all ? run.conclusion : 'job list incomplete' }, ...jobs.map((j) => ({ name: `${files[i]} / ${j.name}`, result: j.conclusion }))];
  });
}

function gh(p) {
  const r = spawnSync('gh', ['api', p], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(r.stderr || 'gh failed');
  return JSON.parse(r.stdout);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const { REPO: repo, SHA: sha, EVENT: event } = process.env;
  let results = null;
  if (args[0] === '--fixture') results = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  else if (repo && sha && args.length) {
    // longer than the longest job it waits for (full self-test, 150 minutes)
    for (const end = Date.now() + 160 * 60e3; !results && Date.now() < end;) {
      try { results = collect(gh, args, { repo, sha, event }); } catch (e) { console.log(`cannot read the runs yet: ${e.message}`); }
      if (!results) await new Promise((r) => setTimeout(r, 30e3));
    }
  }
  const bad = verdict(results, event);
  for (const b of bad) console.log(`FAIL ${b}`);
  console.log(bad.length ? 'gate: red' : `gate: green (${results.length} results)`);
  process.exit(bad.length ? 1 : 0);
}
