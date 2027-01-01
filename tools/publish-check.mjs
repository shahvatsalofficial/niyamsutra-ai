// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Checks around publishing. Usage: node tools/publish-check.mjs [dry-run | smoke <version> | catch-up]
//   dry-run   packed file list is clean; `npm publish --dry-run` unless this version is already on npm
//   smoke     install the published version in an empty folder and run it, retrying while the registry catches up
//   catch-up  main's head has no CI run (a merge made with the workflow token): start the push workflows by hand
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// one command string, because npm and npx are .cmd files on Windows
const sh = (command, cwd = KIT) => spawnSync(command, { cwd, shell: true, encoding: 'utf8', timeout: 120e3, maxBuffer: 64 << 20, windowsHide: true });
const NAME = /^[\w.-]+$/; // versions and repository parts that are safe inside a command

export const leaks = (files) => files.filter((f) => /(^|\/)(\.env(\.[\w-]+)?|\.npmrc|id_rsa|node_modules)($|\/)|\.(pem|key|p12)$/.test(f) && !/\.env\.(example|sample)$/.test(f));

export async function smoke(version, run, wait = 30e3, tries = 10) {
  for (let i = 1; i <= tries; i++) {
    if (run(version).trim() === version) return true;
    if (i < tries) await new Promise((r) => setTimeout(r, wait));
  }
  return false;
}

// order matters only for reading the log; release and pages wait for the others themselves
export const FLOWS = ['ci.yml', 'quality.yml', 'security.yml', 'codeql.yml', 'gate.yml', 'release.yml', 'pages.yml'];
export const missing = (runs) => (runs.some((r) => r.path.split('@')[0] === '.github/workflows/ci.yml') ? [] : FLOWS);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode = 'dry-run', version] = process.argv.slice(2);
  const fail = (message) => { console.log('FAIL ' + message); process.exit(1); };
  if (mode === 'dry-run') {
    const pack = sh('npm pack --dry-run --json --ignore-scripts');
    if (pack.status !== 0) fail(pack.stderr);
    const files = JSON.parse(pack.stdout.slice(pack.stdout.indexOf('[')))[0].files.map((f) => f.path);
    if (leaks(files).length) fail('files that must not be published: ' + leaks(files).join(', '));
    const own = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
    if (sh(`npm view ${own.name}@${own.version} version`).stdout?.trim()) console.log(`${own.version} is already on npm: publish dry run not possible, file list checked`);
    else {
      const dry = sh('npm publish --dry-run --ignore-scripts');
      if (dry.status !== 0) fail(dry.stderr);
    }
    console.log(`publish check: ${files.length} files, ok`);
  } else if (mode === 'smoke') {
    if (!NAME.test(version || '')) fail('usage: smoke <version>');
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-smoke-'));
    const ok = await smoke(version, (v) => sh(`npx -y --prefer-online niyamsutra@${v} --version`, empty).stdout || '');
    fs.rmSync(empty, { recursive: true, force: true });
    if (!ok) fail(`niyamsutra@${version} does not install and run`);
    console.log(`smoke: niyamsutra@${version} installs and runs`);
  } else if (mode === 'catch-up') {
    const { REPO: repo = '', SHA: sha = '' } = process.env;
    if (!repo.split('/').every((p) => NAME.test(p)) || !NAME.test(sha)) fail('REPO and SHA are needed');
    const runs = sh(`gh api "repos/${repo}/actions/runs?head_sha=${sha}&per_page=100"`);
    if (runs.status !== 0) fail(runs.stderr);
    const start = missing(JSON.parse(runs.stdout).workflow_runs);
    for (const f of start) if (sh(`gh workflow run ${f} --ref main --repo ${repo}`).status !== 0) fail('cannot start ' + f);
    console.log(start.length ? `started: ${start.join(', ')}` : 'nothing to catch up');
  } else fail('unknown mode ' + mode);
}
