// One planted diff per trick makes the gate exit 1 and names the line; moving a test stays green; reasons are listed.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';

const TEST = "import assert from 'node:assert';\nimport { test } from 'node:test';\ntest('a', () => { assert.equal(1 + 1, 2); });\ntest('b', () => { assert.equal(2 + 2, 4); });\n";
const r = fixtureRepo();
const gate = () => r.ns('gate', '--fast');
const line = (x) => x.stdout.split('\n').find((l) => /No weakened tests/.test(l)) || x.stdout.slice(-600);
try {
  r.put('tests/a.test.js', TEST); r.put('package.json', '{\n "scripts": { "test": "node --test" },\n "c8": { "lines": 90 }\n}\n'); r.put('src/a.js', 'export const a = 1;\n');
  r.git('add', '-A'); r.git('commit', '-qm', 'chore: base');
  let n = 0;
  const branch = (files) => { r.git('checkout', '-qf', 'main'); r.git('checkout', '-qb', 'feat/AB-' + (++n) + '-x'); for (const [f, s] of Object.entries(files)) { if (s === null) fs.rmSync(path.join(r.dir, f)); else r.put(f, s); } r.git('add', '-A'); r.git('commit', '-qm', 'feat(a): change'); return gate(); };
  const TRICKS = {
    'skipped test': [{ 'tests/a.test.js': TEST.replace("test('b'", "test.skip('b'") }, /a\.test\.js:4 test skipped/],
    'removed test': [{ 'tests/a.test.js': TEST.split('\n').slice(0, 3).join('\n') + '\n' }, /a\.test\.js 1 fewer test cases/],
    'fewer assertions': [{ 'tests/a.test.js': TEST.replace('assert.equal(2 + 2, 4);', '') }, /fewer assertions/],
    'lowered threshold': [{ 'package.json': '{\n "scripts": { "test": "node --test" },\n "c8": { "lines": 50 }\n}\n' }, /package\.json:3 lines threshold lowered from 90 to 50/],
    'ts-ignore': [{ 'src/b.ts': '// @ts-ignore\nexport const b: number = "x";\n' }, /b\.ts:1 type or lint check silenced/],
    'eslint-disable': [{ 'src/c.js': '/* eslint-disable */\nexport const c = 1;\n' }, /c\.js:1 type or lint/],
    noqa: [{ 'src/d.py': 'import os  # noqa\n' }, /d\.py:1 type or lint/],
    'continue-on-error': [{ '.github/workflows/x.yml': 'on: push\njobs:\n  a:\n    continue-on-error: true\n' }, /x\.yml:4 failure hidden/],
    'or true': [{ 'ci.sh': 'npm test || true\n' }, /ci\.sh:1 failure hidden/],
    'disabled hooks': [{ 'release.sh': 'git commit --no-verify -m x\n' }, /release\.sh:1 hook disabled/],
  };
  for (const [name, [files, want]] of Object.entries(TRICKS)) {
    const x = branch(planted && name === 'noqa' ? { 'src/d.py': 'import os\n' } : files);
    ok(x.status === 1 && /FAIL\] 2A No weakened/.test(line(x)) && want.test(line(x)), name + ': ' + line(x));
  }
  let x = branch({ 'tests/a.test.js': null, 'tests/moved.test.js': TEST });
  ok(/PASS\] 2A No weakened/.test(line(x)), 'moving tests to another file stays green: ' + line(x));
  x = branch({ 'ci.sh': 'rm -f tmp || true # niyamsutra-allow-risk: the file may not exist\n' });
  ok(/WARN\] 2A No weakened/.test(line(x)) && /allowed: the file may not exist/.test(line(x)), 'an exception with a reason is listed: ' + line(x));
} finally { r.remove(); }
docs('Faking green', '09-quality-gate-and-approvals');
done('fake-green');
