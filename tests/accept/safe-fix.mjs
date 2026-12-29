// Preview changes nothing; apply makes the checks pass and is idempotent; a key is never "fixed" by deleting it.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { plan } from '../../payload/scripts/fix.mjs';

const r = fixtureRepo(['--no-ci']);
const rd = (f) => fs.readFileSync(path.join(r.dir, f), 'utf8');
const tree = () => r.git('status', '--porcelain').stdout + r.git('diff', 'HEAD').stdout;
try {
  const key = 'ghp_' + 'abcd'.repeat(9);
  r.put('.env', 'A=1\n'); r.put('src/a.js', `export const t = '${key}';\n`); r.put('package-lock.json', '{}\n');
  r.put('.github/workflows/x.yml', 'on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm install\n');
  r.git('add', '-A', '-f', '.env', 'src/a.js', 'package-lock.json', '.github/workflows/x.yml'); r.git('commit', '-qm', 'chore: planted');
  const before = tree();
  let x = r.ns('fix');
  ok(x.status === 0 && /WOULD  secret-files/.test(x.stdout) && /WOULD  workflow-permissions/.test(x.stdout) && /MANUAL leaked-key: [^\n]*rotate it first/.test(x.stdout), 'preview lists the fixes: ' + x.stdout + x.stderr);
  ok(tree() === before && !/egress|ls-remote/.test(r.ns('egress', 'list').stdout), 'preview changes nothing and sends nothing');
  r.put('src/dirty.js', '1\n'); r.git('add', 'src/dirty.js');
  ok(r.ns('fix', '--apply').status !== 0 && !/permissions/.test(rd('.github/workflows/x.yml')), 'apply refuses a tree with changes');
  r.git('rm', '-qf', 'src/dirty.js');
  x = r.ns('fix', '--apply');
  const wf = rd('.github/workflows/x.yml');
  ok(x.status === 0 && /^permissions:\n  contents: read/m.test(wf) && /run: npm ci$/m.test(wf) && /undo: git restore/.test(x.stdout), 'apply writes and gives the undo: ' + x.stdout + x.stderr);
  ok(!/^\.env$/m.test(r.git('ls-files').stdout) && fs.existsSync(path.join(r.dir, '.env')), '.env is no longer tracked and stays on disk');
  ok(rd('src/a.js').includes(key) && /MANUAL leaked-key/.test(x.stdout), 'the key line is untouched and keeps the rotate step');
  const rep = r.ns('security', '--fast').stdout;
  ok(/Secret files committed \| PASS/.test(rep) && (planted ? /least privilege token \| WARN/ : /least privilege token \| PASS/).test(rep), 'the matching checks pass');
  r.git('add', '-u'); r.git('commit', '-qm', 'fix: apply');
  const once = tree(); r.ns('fix', '--apply');
  ok(tree() === once, 'a second apply changes nothing');
} finally { r.remove(); }
const sha = 'a'.repeat(40);
const files = { '.github/workflows/y.yml': 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n' };
const pin = plan(Object.keys(files), (f) => files[f] || '', () => sha).find((f) => f.id === 'pin-actions');
ok(pin.files[0].text.includes(`actions/checkout@${sha} # v4`), 'an action is pinned with its tag kept as a comment');
ok(plan(Object.keys(files), (f) => files[f] || '', null).find((f) => f.id === 'pin-actions').manual, 'without --yes pinning is left to a person');
docs('Safe fixes', '09-quality-gate-and-approvals');
done('safe-fix');
