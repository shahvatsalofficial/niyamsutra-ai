// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Regenerates documents/samples/ by running the real CLI on a throwaway demo project. Nothing in the samples is typed by hand:
// the only edits are replacing the temporary folder with `demo-shop` and removing terminal colour codes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(KIT, 'documents', 'samples');
const BIN = path.join(KIT, 'bin', 'niyamsutra.mjs');
const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyam-demo-')));
const demo = path.join(base, 'demo-shop');

const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(CLAUDE|CURSOR|GROK|AI_AGENT|AGENT|CODEX|GEMINI|NIYAMSUTRA|CI$|GITHUB_|GITLAB_|RUNNER_)/i.test(k)) delete env[k];
Object.assign(env, { GIT_AUTHOR_NAME: 'Demo Developer', GIT_AUTHOR_EMAIL: 'dev@example.com', GIT_COMMITTER_NAME: 'Demo Developer', GIT_COMMITTER_EMAIL: 'dev@example.com', GIT_CONFIG_GLOBAL: path.join(base, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' });

const clean = (s) => {
  let t = String(s).replace(/\x1b\[[0-9;]*m/g, '').replace(/\r\n/g, '\n');
  for (const p of [demo, demo.replace(/\\/g, '/'), demo.replace(/\\/g, '\\\\')]) t = t.split(p).join('demo-shop');
  for (const p of [base, base.replace(/\\/g, '/'), KIT, KIT.replace(/\\/g, '/'), os.homedir(), os.homedir().replace(/\\/g, '/')]) t = t.split(p).join('.');
  return t;
};
const wr = (rel, text) => {
  const f = path.join(demo, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const git = (...a) => spawnSync('git', a, { cwd: demo, env, encoding: 'utf8' });
const commit = (m) => { git('add', '-A'); git('commit', '-q', '--no-verify', '-m', m); };

const index = [];
/** Run the CLI in the demo project and save exactly what it printed. */
function capture(file, title, shown, args, extraEnv = {}) {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd: demo, env: { ...env, ...extraEnv }, encoding: 'utf8' });
  const body = clean((r.stdout || '') + (r.stderr || '')).trimEnd();
  fs.writeFileSync(path.join(OUT, file), `$ ${shown}\n${body}\n\n[exit code ${r.status}]\n`);
  index.push({ file, title, command: shown, exit: r.status });
  console.log(`${file}: exit ${r.status}`);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(demo, { recursive: true });
fs.writeFileSync(env.GIT_CONFIG_GLOBAL, '');
try {
  wr('package.json', JSON.stringify({ name: 'demo-shop', version: '1.0.0', type: 'module', scripts: { test: 'node --test' } }, null, 2) + '\n');
  wr('README.md', '# demo-shop\n\nA tiny project used to show what NiyamSutra AI prints.\n');
  wr('src/cart.js', 'export const total = (items) => items.reduce((sum, i) => sum + i.price * i.qty, 0);\n');
  git('init', '-q', '-b', 'main');
  commit('chore: first commit');

  capture('01-scan-before.txt', 'Maturity scan of a project without the kit', 'npx niyamsutra scan', ['scan', '.', '--no-gh']);
  capture('02-init.txt', 'Install into the project', 'npx niyamsutra init . --tools=claude,cursor', ['init', '.', '--tools=claude,cursor']);

  const cfgFile = path.join(demo, '.niyamsutra/niyamsutra.config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
  cfg.commands.test = 'node --test';
  cfg.pr.base = 'main';
  cfg.pr.maxChangedLines = 100000;
  cfg.pr.maxFiles = 1000;
  fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');
  commit('chore: add niyamsutra');

  git('checkout', '-q', '-b', 'feature/SHOP-1-discount');
  wr('src/discount.js', 'export const discount = (amount, percent) => amount - (amount * percent) / 100;\n');
  commit('feat(cart): add discount');
  capture('03-gate-missing-test.txt', 'Gate: code changed, no test', 'npx niyamsutra gate', ['gate']);

  wr('test/discount.test.js', "import test from 'node:test';\nimport assert from 'node:assert';\nimport { discount } from '../src/discount.js';\n\ntest('ten percent off', () => assert.equal(discount(200, 10), 180));\n");
  commit('test(cart): cover discount');
  capture('04-gate-with-test.txt', 'Gate: test added', 'npx niyamsutra gate', ['gate']);

  // A fake, obviously invalid token shape used only to show the secret scan.
  wr('src/config.js', `export const token = '${'ghp_' + 'abcdefghijklmnopqrstuvwxyz0123456789'}';\n`);
  git('add', '-A');
  capture('05-gate-secret.txt', 'Gate: a credential in the change is blocked', 'npx niyamsutra gate --staged', ['gate', '--staged']);
  git('reset', '-q', 'HEAD', '--', 'src/config.js');
  fs.rmSync(path.join(demo, 'src/config.js'));

  capture('06-approve-by-ai-refused.txt', 'An AI agent cannot approve its own work', 'npx niyamsutra approve code --reviewer "AI Assistant"', ['approve', 'code', '--reviewer', 'AI Assistant'], { CLAUDECODE: '1' });
  capture('07-guard.txt', 'Guard stops a destructive command', 'npx niyamsutra guard check "git push --force"', ['guard', 'check', 'git push --force origin main']);
  capture('08-doctor.txt', 'Doctor: is the setup healthy', 'npx niyamsutra doctor', ['doctor']);
  capture('09-scan-after.txt', 'Maturity scan after install', 'npx niyamsutra maturity --no-gh', ['maturity', '--no-gh']);
  capture('10-tools.txt', 'Which AI tools are served', 'npx niyamsutra tools', ['tools']);

  const reports = path.join(demo, '.niyamsutra/reports');
  for (const [from, to] of [['niyamsutra-maturity.html', 'sample-maturity-report.html'], ['niyamsutra-report.html', 'sample-gate-report.html']]) {
    const f = path.join(reports, from);
    if (fs.existsSync(f)) fs.writeFileSync(path.join(OUT, to), clean(fs.readFileSync(f, 'utf8')));
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'README.md'), `# Samples\n\nReal output of the CLI on a small demo project. Regenerate with \`node tools/build-samples.mjs\`.\n\n| Sample | Command | Exit code |\n|---|---|---|\n${index.map((s) => `| [${s.title}](${s.file}) | \`${s.command}\` | ${s.exit} |`).join('\n')}\n\nHTML reports: [maturity](sample-maturity-report.html), [gate](sample-gate-report.html).\n\nExit code 1 from a check means the check did its job and stopped something.\n`);
} finally {
  fs.rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
