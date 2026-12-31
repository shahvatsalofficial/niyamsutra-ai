// gate and security write SARIF and JSON with the same counts; the action script fails a planted fixture and its pins hold.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';

const schema = JSON.parse(fs.readFileSync(path.join(root, 'tests/schemas/sarif-2.1.0.required.json'), 'utf8'));
const has = (o, keys) => keys.every((k) => o[k] !== undefined);
const valid = (s) => s.version === '2.1.0' && has(s, schema.root) && s.runs.every((r) => has(r, schema.run) && has(r.tool.driver, schema.driver) && r.tool.driver.rules.every((x) => has(x, schema.rule)) && r.results.every((x) => has(x, schema.result) && schema.levels.includes(x.level) && r.tool.driver.rules.some((y) => y.id === x.ruleId)));
const r = fixtureRepo();
const read = (f) => JSON.parse(fs.readFileSync(path.join(r.dir, '.niyamsutra/reports', f), 'utf8'));
try {
  r.git('checkout', '-qb', 'feat/AB-1-x'); r.put('migrations/1.sql', planted ? 'SELECT 1;\n' : 'DROP TABLE users;\n'); r.git('add', '-A'); r.git('commit', '-qm', 'feat(db): drop');
  for (const tool of ['gate', 'security']) {
    const x = r.ns(tool, '--fast', '--json', '--sarif');
    const j = read(tool + '.json'), s = read(tool + '.sarif');
    ok(valid(s), tool + ': SARIF has the required 2.1.0 members');
    ok(s.runs[0].results.filter((v) => v.level === 'error').length === j.counts.fail && s.runs[0].results.filter((v) => v.level === 'warning').length === j.counts.warn, tool + ': SARIF and JSON count the same');
    const printed = tool === 'gate' ? (x.stdout.match(/^\[FAIL\]/gm) || []).length : +/(\d+) fail,/.exec(x.stdout)[1];
    ok(printed === j.counts.fail && j.counts.fail > 0, `${tool}: the printed report counts the same (${printed} / ${j.counts.fail})`);
    ok(s.runs[0].results.some((v) => v.locations[0].physicalLocation.artifactLocation.uri === 'migrations/1.sql' && v.locations[0].physicalLocation.region.startLine === 1), tool + ': the finding points at the file and line');
  }
  r.ns('gate', '--fast', '--json');
  r.ns('report');
  const html = fs.readFileSync(path.join(r.dir, '.niyamsutra/reports/niyamsutra-report.html'), 'utf8'), rep = read('niyamsutra-report.json');
  const all = rep.areas.flatMap((a) => a.checks);
  ok(+/<b>(\d+)<\/b>fail/.exec(html)[1] === all.filter((c) => c.status === 'fail').length && all.filter((c) => c.status === 'fail').length === read('gate.json').counts.fail, 'HTML and JSON report the same fail count');
  const out = path.join(r.dir, 'out.txt');
  const act = (failOn) => spawnSync(process.execPath, [path.join(root, 'tools/action/run.mjs')], { encoding: 'utf8', env: { ...process.env, INPUT_DIRECTORY: r.dir, INPUT_FAIL_ON: failOn, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: path.join(r.dir, 'sum.md') } });
  let x = act('fail');
  ok(x.status === 1 && /^fail=[1-9]/m.test(fs.readFileSync(out, 'utf8')), 'the action fails on the planted fixture and reports the count: ' + x.stderr);
  ok(/Database safety/.test(fs.readFileSync(path.join(r.dir, 'sum.md'), 'utf8')), 'the summary names the check');
  ok(act('never').status === 0, 'fail-on never does not fail the job');
  ok(act('sometimes').status === 2, 'a wrong input is refused');
} finally { r.remove(); }
const yml = fs.readFileSync(path.join(root, 'action.yml'), 'utf8');
ok(/contents: read/.test(yml) && /pull-requests: write/.test(yml), 'the action states the permissions it needs');
ok([...yml.matchAll(/uses:\s*(\S+)/g)].every((m) => /@[0-9a-f]{40}$/.test(m[1])), 'every action used is pinned to a commit');
ok(!/run:.*\$\{\{/.test(yml), 'no expression is expanded inside a shell line');
docs('GitHub Action', '09-quality-gate-and-approvals');
done('sarif-action');
