// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// `npm run check:all`: what the pull request workflows run, on your machine. Checks that need GitHub or Docker are NOT_RUN.
// Usage: node tools/check-all.mjs [--list] [--fast]
// --fast (`npm run precheck`): run before a push. Leaves out the full self-test, planted problems and sample rebuilds.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STEPS = [
  'tools/check-syntax.mjs', 'tools/check-versions.mjs', 'tools/check-deps.mjs', 'tools/check-skills.mjs', 'tools/check-pins.mjs', 'tools/check-ci-rules.mjs', 'tools/secret-scan.mjs',
  'tests/package.mjs', 'tools/publish-check.mjs', 'tools/build-all.mjs', 'tools/build-samples.mjs', 'tools/build-site.mjs', 'tools/build-plugin.mjs',
  'tools/check-links.mjs', 'tests/accept/all.mjs', 'tools/check-coverage.mjs', 'tests/selftest.mjs', 'tests/planted.mjs',
];
const SLOW = ['tools/build-all.mjs', 'tools/build-samples.mjs', 'tools/check-coverage.mjs', 'tests/selftest.mjs', 'tests/planted.mjs'];
export const FAST = STEPS.filter((s) => !SLOW.includes(s));
// a push check takes the cheap acceptance scripts plus the ones this branch changed; CI runs them all
const CORE = ['check-all.mjs', 'ci-hardening.mjs', 'docs-hub.mjs', 'manual-path.mjs', 'seo.mjs', 'workflow-limits.mjs'];
const quick = () => [...new Set([...CORE, ...spawnSync('git', ['diff', '--name-only', 'origin/main', '--', 'tests/accept'], { cwd: KIT, encoding: 'utf8', windowsHide: true }).stdout.split('\n').filter(Boolean).map((p) => path.basename(p))])];
// these must leave the committed files as they are
const SYNC = ['tools/build-site.mjs', 'tools/build-plugin.mjs'];
export const CI_ONLY = {
  'workflow lint (actionlint, needs Docker)': /^docker (build|run) /,
  'browser checks and screenshots': /^(npm install --no-save |npx playwright install )/,
  'gate and auto-merge decisions (read GitHub)': /^node tools\/(gate|automerge-decide|main-health)\.mjs\b/,
  'adding up the CI shards': /^(gh run download |node tests\/selftest-run\.mjs --verify=)/,
  'adding up the acceptance shards': /^test "\$\{\{ needs\.accept-shard\.result/,
  'CodeQL': /^github\/codeql-action\//,
  'workflow security scan (zizmor)': /^zizmorcore\/zizmor-action@/,
  'dependency review': /^actions\/dependency-review-action@/,
  'reusable action on a planted fixture': /^\.\/$/,
};
// steps that prepare a job and check nothing
const SETUP = /^(actions\/(checkout|setup-node|upload-artifact)@|\.\/\.github\/workflows\/|(git|mkdir|cd|echo|printf|test) )/;

// every command and action of the pull request workflows that neither STEPS nor CI_ONLY covers
export function uncovered(root = KIT) {
  const dir = path.join(root, '.github/workflows');
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
    const lines = fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#'));
    if (!lines.some((l) => /\b(pull_request|workflow_call)\b/.test(l))) continue;
    const items = [];
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(\s*(?:- )?)(run|uses):\s*(.*?)\s*(?:\s#.*)?$/);
      if (!m) continue;
      if (m[2] === 'uses' || !/^[|>]/.test(m[3])) items.push(m[3]);
      else while (i + 1 < lines.length && (!lines[i + 1].trim() || lines[i + 1].search(/\S/) > m[1].length)) items.push(lines[++i].trim());
    }
    for (let c of items.flatMap((x) => x.split('&&')).map((x) => x.trim()).filter(Boolean)) {
      c = c.replace(/^(\w+=("[^"]*"|\S*)\s+)+/, '');
      if (c === 'npm run build') c = 'node tools/build-all.mjs';
      const script = c.match(/^node (\S+\.mjs)\b/)?.[1];
      // acceptance scripts are all run by tests/accept/all.mjs
      if (script && (STEPS.includes(script) || /^tests\/accept\/[^_]\S*$/.test(script))) continue;
      if (SETUP.test(c) || Object.values(CI_ONLY).some((re) => re.test(c))) continue;
      out.push(`${f}: ${c}`);
    }
  }
  return out;
}

const state = () => ['status --porcelain', 'diff'].map((a) => spawnSync('git', a.split(' '), { cwd: KIT, encoding: 'utf8', maxBuffer: 256 << 20 }).stdout).join('\n');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--list')) { console.log(STEPS.join('\n')); process.exit(0); }
  const failed = uncovered().map((u) => `not in check:all: ${u}`);
  const steps = process.argv.includes('--fast') ? FAST : STEPS;
  for (const s of steps) {
    console.log(`\n== ${s}`);
    const before = SYNC.includes(s) ? state() : '';
    if (spawnSync(process.execPath, s === 'tests/accept/all.mjs' && process.argv.includes('--fast') ? [s, '--clean', ...quick()] : [s], { cwd: KIT, stdio: 'inherit', windowsHide: true }).status !== 0) failed.push(s);
    else if (SYNC.includes(s) && state() !== before) failed.push(`${s}: committed files were out of date`);
  }
  console.log('');
  for (const name of Object.keys(CI_ONLY)) console.log(`NOT_RUN (CI only): ${name}`);
  for (const f of failed) console.log(`FAIL ${f}`);
  console.log(failed.length ? `check:all: ${failed.length} failed` : `check:all: ${steps.length} local checks passed; the NOT_RUN checks are not covered`);
  process.exit(failed.length ? 1 : 0);
}
