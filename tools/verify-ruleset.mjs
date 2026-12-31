// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Do the live rules of main still match what we rely on? Read only. Exit 1 when they differ or cannot be read.
// Usage: node tools/verify-ruleset.mjs [--fixture rules.json]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const RULES_URL = 'repos/shahvatsalofficial/niyamsutra-ai/rules/branches/main';
const of = (rules, type) => (Array.isArray(rules) ? rules.filter((r) => r.type === type) : []);
export const requiresGate = (rules) => of(rules, 'required_status_checks').some((r) => r.parameters?.required_status_checks?.some((c) => c.context === 'gate'));

export function problems(rules) {
  if (!Array.isArray(rules)) return ['live rules cannot be read'];
  const out = [];
  for (const type of ['pull_request', 'non_fast_forward', 'deletion', 'required_linear_history']) if (!of(rules, type).length) out.push(`missing rule: ${type}`);
  if (!requiresGate(rules)) out.push('the check "gate" is not required');
  for (const { parameters: p = {} } of of(rules, 'pull_request')) {
    if (p.required_approving_review_count !== 0) out.push('approvals required is not 0');
    if (p.require_code_owner_review) out.push('code owner review is required');
    if (p.allowed_merge_methods && String(p.allowed_merge_methods) !== 'squash') out.push('merge methods other than squash are allowed');
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--fixture');
  let rules = null;
  try {
    if (i >= 0) rules = JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8'));
    else rules = JSON.parse(spawnSync('gh', ['api', RULES_URL], { encoding: 'utf8' }).stdout);
  } catch { /* unreadable is a failure below */ }
  const bad = problems(rules);
  for (const b of bad) console.log(`DIFF ${b}`);
  console.log(bad.length ? 'ruleset: differs' : 'ruleset: matches');
  process.exit(bad.length ? 1 : 0);
}
