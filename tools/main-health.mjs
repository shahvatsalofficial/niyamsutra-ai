// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// After the gate on main: red opens one issue (and, for a merge a bot made, one revert pull request); green closes it.
// A person's commit is never reverted, nothing is merged here, and history is never rewritten. Env: GATE REPO SHA EVENT GH_TOKEN
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collect, verdict } from './gate.mjs';

export const TITLE = 'main is red';

export function plan({ gate, issue, merged, revertOpen }) {
  if (gate === 'success') return issue ? ['close-issue'] : [];
  if (gate !== 'failure') return []; // cancelled or skipped says nothing about main
  const out = issue ? [] : ['open-issue'];
  if (merged?.byBot && !revertOpen) out.push('revert');
  return out;
}

// `cli` runs gh and returns its output, throwing on failure
export function run(cli, env) {
  const { GATE: gate, REPO: repo, SHA: sha, EVENT: event } = env;
  const json = (args) => JSON.parse(cli(args));
  const issue = json(['issue', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'number,title']).find((i) => i.title === TITLE)?.number;
  let merged = null, revertOpen = false;
  if (gate === 'failure') {
    const found = json(['api', `repos/${repo}/commits/${sha}/pulls`]).find((p) => p.merge_commit_sha === sha);
    if (found) {
      const pr = json(['api', `repos/${repo}/pulls/${found.number}`]);
      merged = { number: pr.number, id: pr.node_id, byBot: pr.merged_by?.type === 'Bot' };
      revertOpen = json(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'headRefName']).some((p) => p.headRefName.startsWith(`revert-${pr.number}-`));
    }
  }
  const steps = plan({ gate, issue, merged, revertOpen });
  for (const step of steps) {
    if (step === 'close-issue') cli(['issue', 'close', String(issue), '--repo', repo, '--comment', `The gate is green again at ${sha}.`]);
    if (step === 'open-issue') {
      const api = (p) => json(['api', p]);
      let failed = ['the failing jobs could not be read'];
      try { failed = verdict(collect(api, ['ci.yml', 'quality.yml', 'security.yml', 'codeql.yml'], { repo, sha, event }), event); } catch { /* keep the note */ }
      cli(['issue', 'create', '--repo', repo, '--title', TITLE, '--body', `The gate failed on ${sha}.\n\n${failed.map((f) => '- ' + f).join('\n')}\n\nFix it or revert the commit. This issue closes when the gate is green.`]);
    }
    if (step === 'revert') {
      // GitHub builds the revert branch itself; a person reviews and merges it
      cli(['api', 'graphql', '-f', 'query=mutation($id:ID!){revertPullRequest(input:{pullRequestId:$id}){revertPullRequest{number}}}', '-f', `id=${merged.id}`]);
    }
  }
  return steps;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const gh = (args) => {
    const r = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 << 20 });
    if (r.status !== 0) throw new Error(r.stderr || 'gh failed');
    return r.stdout;
  };
  console.log(`main health: ${run(gh, process.env).join(', ') || 'nothing to do'}`);
}
