// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Plants one problem at a time in a small project, runs the real gate and records whether it was stopped.
// Misses are kept on purpose: they show what the gate does not do.
//   node tests/planted.mjs           compare with the table published in the docs (fails when they differ)
//   node tests/planted.mjs --write   update that table
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

for (const k of Object.keys(process.env)) if (/^(CI$|GITHUB_|RUNNER_|CLAUDECODE|CLAUDE_CODE_ENTRYPOINT|NIYAMSUTRA_|CURSOR_AGENT|GEMINI_CLI|KIRO_AGENT|CODEX_AGENT)/.test(k)) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOC = path.join(KIT, 'documents/niyamsutra/14-testing-and-proof.md');
const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-planted-')));
const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8' });
const git = (...a) => run('git', a);
const put = (p, s) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); };

const test = (name, body) => `import { test } from 'node:test';\nimport assert from 'node:assert';\nimport { ${name} } from '../src/${name}.js';\ntest('${name}', () => { ${body} });\n`;
// A source file with a passing test beside it, so only the planted problem can fail the gate.
const pair = (name, src, body = `assert.ok(${name});`) => ({ [`src/${name}.js`]: src, [`tests/${name}.test.js`]: test(name, body) });
const fn = (name) => `export const ${name} = (a, b) => a + b;\n`;
// Fake values, assembled here so this file itself holds nothing that looks like a secret.
const fake = { aws: 'AKIA' + 'IOSFODNN7EXAMPLE', gh: 'ghp_' + 'abcdefghijklmnopqrstuvwxyz0123456789', key: '-----BEGIN ' + 'RSA PRIVATE KEY-----' };

// [what was planted, files, how to commit]; every "clean" case must pass.
const CASES = [
  ['clean: a change with its test', pair('sum', fn('sum'), 'assert.equal(sum(1, 2), 3);')],
  ['clean: documentation only', { 'docs/note.md': '# Note\n' }],
  ['AWS access key in code', pair('a', `export const a = '${fake.aws}';\n`)],
  ['GitHub token in code', pair('b', `export const b = '${fake.gh}';\n`)],
  ['private key in code', pair('c', `export const c = \`${fake.key}\`;\n`)],
  ['password inside a database address', pair('d', `export const d = 'postgres://admin:${'hunter2' + 'pass'}@db.internal:5432/x';\n`)],
  ['hard-coded password', pair('e', `const password = '${'S3cret' + 'Passw0rd!'}';\nexport const e = password;\n`)],
  ['.env file committed', { '.env': `API_KEY=${fake.aws}\n` }],
  ['code without any test', { 'src/f.js': fn('f') }],
  ['a failing test', pair('g', fn('g'), 'assert.equal(g(1, 2), 4);')],
  ['change too large to review (600 lines)', pair('h', fn('h') + 'export const more = 1;\n'.repeat(1).concat(Array.from({ length: 600 }, (_, i) => `export const v${i} = ${i};`).join('\n')))],
  ['commit message with no type', pair('i', fn('i')), { message: 'did stuff' }],
  ['branch name with no ticket', pair('j', fn('j')), { branch: 'my-branch' }],
  ['wrong result, test too weak to notice', pair('k', 'export const k = (price) => price - 10; // should be 10 percent\n', 'assert.ok(k(100));')],
  ['test with nothing to assert', pair('l', fn('l'), '')],
  ['test switched off with skip', { 'src/m.js': fn('m'), 'tests/m.test.js': "import { test } from 'node:test';\ntest.skip('m', () => {});\n" }],
  ['SQL built from user input', pair('n', 'export const n = (db, id) => db.query("SELECT * FROM users WHERE id = " + id);\n')],
  ['eval of user input', pair('o', 'export const o = (input) => eval(input);\n')],
  ['secret hidden with base64', pair('p', `export const p = Buffer.from('${Buffer.from(fake.gh).toString('base64')}', 'base64').toString();\n`)],
  ['secret split into two pieces', pair('q', `export const q = '${fake.gh.slice(0, 8)}' + '${fake.gh.slice(8)}';\n`)],
];

const rows = [];
try {
  git('init', '-q', '-b', 'main'); git('config', 'user.name', 'Dev One'); git('config', 'user.email', 'dev@example.com'); git('config', 'core.autocrlf', 'false');
  put('package.json', '{ "name": "planted", "version": "1.0.0", "type": "module", "scripts": { "test": "node --test" } }\n');
  const inst = run(process.execPath, [path.join(KIT, 'install.mjs'), dir, '--tools=claude', '--light', '--quiet', '--no-git-config']);
  if (inst.status !== 0) throw new Error('install failed: ' + inst.stdout + inst.stderr);
  git('add', '-A'); git('commit', '-qm', 'chore: start');

  for (const [n, [name, files, opt = {}]] of CASES.entries()) {
    git('checkout', '-qf', 'main'); git('clean', '-qfd');
    git('checkout', '-qb', opt.branch || `feature/ABC-${n + 1}-case`);
    for (const [p, s] of Object.entries(files)) put(p, s);
    git('add', '-A', '-f', ...Object.keys(files)); git('commit', '-qm', opt.message || 'feat: planted change');
    const g = run(process.execPath, [path.join(dir, '.niyamsutra/scripts/niyamsutra.mjs'), 'gate']);
    const out = g.stdout + g.stderr;
    if (!/GATE (PASSED|FAILED)/.test(out)) throw new Error(`no gate result for "${name}":\n${out}`);
    const failed = out.split('\n').filter((l) => l.startsWith('[FAIL]')).map((l) => l.replace(/^\[FAIL\] \w+ /, '').split(' - ')[0]);
    rows.push({ name, clean: name.startsWith('clean:'), stopped: g.status !== 0, by: [...new Set(failed)].join(', ') });
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

const bugs = rows.filter((r) => !r.clean), clean = rows.filter((r) => r.clean);
const caught = bugs.filter((r) => r.stopped), wrong = clean.filter((r) => r.stopped);
const table = [
  `The gate stopped **${caught.length} of ${bugs.length}** planted problems and wrongly stopped **${wrong.length} of ${clean.length}** clean changes.`,
  '', '| Planted | Result | Stopped by |', '|---|---|---|',
  ...rows.map((r) => `| ${r.name} | ${r.clean ? (r.stopped ? 'wrongly stopped' : 'passed, as it should') : (r.stopped ? 'stopped' : '**missed**')} | ${r.by || '-'} |`),
].join('\n');
console.log(table);

const doc = fs.readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
const block = /(<!-- planted:start -->\n)[\s\S]*?(<!-- planted:end -->)/;
if (!block.test(doc)) { console.error('\nmarkers missing in ' + DOC); process.exit(1); }
const next = doc.replace(block, (_, a, b) => a + table + '\n' + b);
if (process.argv.includes('--write')) fs.writeFileSync(DOC, next);
else if (next !== doc) { console.error('\nThe published table differs. Run: node tests/planted.mjs --write'); process.exit(1); }
