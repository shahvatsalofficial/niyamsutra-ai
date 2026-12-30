// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Branch protection + required reviewers (GitHub). Prints the command; --apply sends it.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, read } from './lib.mjs';
import { allow } from './net.mjs';

export async function run(a) {
  const branch = a.branch || 'main';
  const body = JSON.stringify({
    required_status_checks: { strict: true, contexts: ['NiyamSutra Gate', 'Secret scan', 'SAST (Semgrep)'] },
    enforce_admins: true,
    required_pull_request_reviews: { required_approving_review_count: a.reviewers ? +a.reviewers : 1, require_code_owner_reviews: true, dismiss_stale_reviews: true },
    restrictions: null,
    required_linear_history: true,
    allow_force_pushes: false,
  });
  const cmd = `gh api -X PUT repos/{owner}/{repo}/branches/${branch}/protection --input -`;
  const owners = /^[^#\n].*@\S+/m.test(read(path.join(ROOT, '.github/CODEOWNERS')));
  if (a.apply && !owners && !a.force) { console.log('REFUSED: .github/CODEOWNERS has no owners, so require_code_owner_reviews would make every PR unmergeable. Add owners first (or --force).'); process.exitCode = 1; return; }
  if (!a.apply) { console.log(`Would run (add --apply to send; this changes GitHub settings):\n  ${cmd}\n  body: ${body}\nRequires: gh CLI logged in with admin rights, and CODEOWNERS with real owners.`); return; }
  allow('https://github.com', { kind: 'gh', why: 'branch protection' });
  const r = spawnSync('gh', ['api', '-X', 'PUT', `repos/{owner}/{repo}/branches/${branch}/protection`, '--input', '-'], { input: body, encoding: 'utf8' });
  console.log(r.status === 0 ? `Protected ${branch}.` : 'FAILED: ' + (r.stderr || r.stdout || 'gh not installed?'));
  process.exitCode = r.status === 0 ? 0 : 1;
}
