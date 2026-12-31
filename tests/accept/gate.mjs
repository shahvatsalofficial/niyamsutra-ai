// The gate is red on a failed, cancelled or unexpectedly skipped job, and waits for all four workflows.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { folder, tool } from './_fixture.mjs';
import { verdict, collect } from '../../tools/gate.mjs';

const exit = (results) => tool('gate.mjs', '--fixture', path.join(folder({ 'r.json': JSON.stringify(results) }), 'r.json')).status;
const r = (result, name = 'ci.yml / package') => [{ name: 'ci.yml', result: 'success' }, { name, result }];
ok(exit(r(planted ? 'success' : 'failure')) === 1, 'a failed job is red');
ok(exit(r('cancelled')) === 1, 'a cancelled job is red');
ok(exit(r('skipped')) === 1, 'an unexpected skip is red');
ok(exit(r('success')) === 0, 'all green is green');
ok(exit([]) === 1, 'no results is red');
const review = r('skipped', 'security.yml / dependency review');
ok(!verdict(review, 'push').length && verdict(review, 'pull_request').length === 1, 'dependency review may be skipped outside a pull request only');

const api = (runs) => (p) => (p.includes('/jobs') ? { total_count: 1, jobs: [{ name: 'j', conclusion: 'success' }] } : { workflow_runs: runs });
const wf = (id, f, conclusion = 'success', status = 'completed') => ({ id, path: `.github/workflows/${f}`, status, conclusion });
const at = { repo: 'o/r', sha: 'x', event: 'pull_request' };
ok(collect(api([wf(1, 'a.yml')]), ['a.yml', 'b.yml'], at) === null, 'a workflow with no run is waited for');
ok(collect(api([wf(1, 'a.yml', null, 'in_progress')]), ['a.yml'], at) === null, 'a running workflow is waited for');
ok(verdict(collect(api([wf(1, 'a.yml'), wf(2, 'a.yml', 'failure')]), ['a.yml'], at), 'pull_request').length === 1, 'the newest run counts');

const gate = fs.readFileSync(path.join(root, '.github/workflows/gate.yml'), 'utf8');
for (const f of ['ci.yml', 'quality.yml', 'security.yml', 'codeql.yml']) ok(new RegExp(`node tools/gate\\.mjs.* ${f.replace('.', '\\.')}`).test(gate), `gate.yml judges ${f}`);
ok(/^ {2}gate:\n {4}name: gate\n {4}if: always\(\)/m.test(gate.replace(/\r/g, '')), 'the job is named gate and always runs');
ok(!/^\s*paths(-ignore)?:/m.test(gate), 'no path filters');
done('gate');
