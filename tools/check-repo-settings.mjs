// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Are secret scanning, push protection, private vulnerability reporting and a read-only default token on?
// Read-only unless --apply (owner, `gh` logged in as admin). Exit 0 = all on; 1 = one is off or NOT_RUN.
// Usage: node tools/check-repo-settings.mjs [--apply] [--fixture file.json]  (with --fixture nothing is ever sent)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const R = 'repos/shahvatsalofficial/niyamsutra-ai';
const args = process.argv.slice(2);
const i = args.indexOf('--fixture');
const gh = (p) => { const r = spawnSync('gh', ['api', p], { encoding: 'utf8' }); try { return r.status === 0 ? JSON.parse(r.stdout) : {}; } catch { return {}; } };
const read = () => {
  const repo = gh(R).security_and_analysis;
  return {
    secretScanning: repo?.secret_scanning?.status,
    pushProtection: repo?.secret_scanning_push_protection?.status,
    privateReporting: gh(`${R}/private-vulnerability-reporting`).enabled,
    defaultToken: gh(`${R}/actions/permissions/workflow`).default_workflow_permissions,
  };
};
const CHECKS = [
  ['secretScanning', 'Secret scanning', 'enabled', ['-X', 'PATCH', R, '-f', 'security_and_analysis[secret_scanning][status]=enabled']],
  ['pushProtection', 'Push protection', 'enabled', ['-X', 'PATCH', R, '-f', 'security_and_analysis[secret_scanning_push_protection][status]=enabled']],
  ['privateReporting', 'Private vulnerability reporting', true, ['-X', 'PUT', `${R}/private-vulnerability-reporting`]],
  ['defaultToken', 'Read-only default workflow token', 'read', ['-X', 'PUT', `${R}/actions/permissions/workflow`, '-f', 'default_workflow_permissions=read', '-F', 'can_approve_pull_request_reviews=false']],
];
const fixture = i >= 0 ? JSON.parse(fs.readFileSync(args[i + 1], 'utf8')) : null;
let s = fixture || read();
if (args.includes('--apply')) {
  for (const [key, label, want, call] of CHECKS) {
    if (s[key] === want) continue;
    if (fixture) console.log(`would run: gh api ${call.join(' ')}`);
    else if (spawnSync('gh', ['api', ...call], { stdio: ['ignore', 'ignore', 'inherit'] }).status !== 0) console.log(`${label}: could not set`);
  }
  if (!fixture) s = read();
}
let bad = 0;
for (const [key, label, want] of CHECKS) {
  console.log(`${label}: ${s[key] === want ? 'on' : s[key] === undefined ? 'NOT_RUN (cannot read)' : 'OFF'}`);
  if (s[key] !== want) bad++;
}
process.exit(bad ? 1 : 0);
