// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Read-only: are Dependabot alerts and security updates on? Needs `gh` logged in with admin read. Changes nothing.
// Exit 0 = both on. Exit 1 = off, or NOT_RUN (could not check). Usage: node tools/check-dependabot-settings.mjs [--fixture file.json]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const REPO = 'shahvatsalofficial/niyamsutra-ai';
const i = process.argv.indexOf('--fixture');
const gh = (p) => spawnSync('gh', ['api', '-i', `repos/${REPO}/${p}`], { encoding: 'utf8' }).stdout || '';
function live() {
  const alerts = gh('vulnerability-alerts');
  const fixes = gh('automated-security-fixes');
  const status = (r) => r.match(/^HTTP\/\S+ (\d+)/)?.[1];
  return {
    alerts: status(alerts) === '204' ? true : status(alerts) === '404' ? false : null,
    securityUpdates: status(fixes) === '200' ? /"enabled":\s*true/.test(fixes) : null,
  };
}
const s = i > 0 ? JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8')) : live();
let bad = 0;
for (const [k, label] of [['alerts', 'Dependabot alerts'], ['securityUpdates', 'Dependabot security updates']]) {
  console.log(`${label}: ${s[k] === true ? 'on' : s[k] === false ? 'OFF (Settings, Code security)' : 'NOT_RUN (cannot read; log in with `gh auth login` as an admin)'}`);
  if (s[k] !== true) bad++;
}
process.exit(bad ? 1 : 0);
