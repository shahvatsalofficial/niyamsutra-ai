// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Create or update the ruleset in .github/rulesets/main.json. Dry run unless --apply (owner, `gh` logged in as admin).
// Usage: node tools/apply-ruleset.mjs [--apply]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const R = 'repos/shahvatsalofficial/niyamsutra-ai';
const FILE = fileURLToPath(new URL('../.github/rulesets/main.json', import.meta.url));

function gh(args, input) {
  const r = spawnSync('gh', ['api', ...args], { encoding: 'utf8', input });
  if (r.status !== 0) throw new Error(r.stderr || 'gh failed');
  return JSON.parse(r.stdout || 'null');
}

export function applyRuleset(api, write) {
  const body = fs.readFileSync(FILE, 'utf8');
  const { name } = JSON.parse(body);
  const old = api([`${R}/rulesets?includes_parents=false`]).find((r) => r.name === name);
  const [method, url] = old ? ['PUT', `${R}/rulesets/${old.id}`] : ['POST', `${R}/rulesets`];
  if (!write) return `dry run: would ${method} ${url} (add --apply)`;
  api(['-X', method, url, '--input', '-'], body);
  return `${method} ${url}: done`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { console.log(applyRuleset(gh, process.argv.includes('--apply'))); }
  catch (e) { console.log(`NOT_RUN: ${e.message}`); process.exit(1); }
}
