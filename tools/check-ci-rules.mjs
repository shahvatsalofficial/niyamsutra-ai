// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// No later change may bring back a human wait, a macOS job, pull_request_target or an unlimited PR job.
// Usage: node tools/check-ci-rules.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// shortcut: today's jobs over 10 minutes, capped where they are; drop each once the job is fast (OSC-1866).
const LONGER = { 'ci.yml package': 20, 'ci.yml accept': 20, 'ci.yml selftest': 150, 'codeql.yml analyze': 30, 'gate.yml gate': 170 };

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const dir = path.join(root, '.github/workflows');
const bad = [];
let files = [];
try { files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)); } catch { /* reported below */ }
if (!files.length) bad.push('no workflows found');
for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, '').replace(/^\s*#.*\n/gm, '').replace(/\s#.*$/gm, '');
  const [head, body = ''] = text.split(/^jobs:.*$/m);
  if (/\bmacos-\w/i.test(text)) bad.push(`${f}: macOS runner`);
  if (/\bpull_request_target\b/.test(head)) bad.push(`${f}: pull_request_target`);
  if (!/\b(pull_request|workflow_call)\b/.test(head)) continue;
  for (const job of body.split(/^(?=  [\w-]+:\s*$)/m).filter((x) => /^  [\w-]+:/.test(x))) {
    const at = `${f} ${job.match(/[\w-]+/)[0]}`;
    if (/^    environment:/m.test(job)) bad.push(`${at}: environment (can wait for a person)`);
    const limit = Number(job.match(/^    timeout-minutes: (\d+)\s*$/m)?.[1]);
    if (!(limit <= (LONGER[at] || 10)) && !/^    uses:/m.test(job)) bad.push(`${at}: timeout-minutes must be ${LONGER[at] || 10} or less`);
  }
}
for (const b of bad) console.log(b);
console.log(`ci rules: ${files.length} workflows, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
