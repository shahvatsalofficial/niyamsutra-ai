// The ruleset kept in the repo, the dry-run apply, the drift check and the CI rules.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { folder, tool } from './_fixture.mjs';
import { applyRuleset } from '../../tools/apply-ruleset.mjs';

const good = JSON.parse(fs.readFileSync(path.join(root, '.github/rulesets/main.json'), 'utf8')).rules;
const verify = (rules) => tool('verify-ruleset.mjs', '--fixture', path.join(folder({ 'r.json': JSON.stringify(rules) }), 'r.json')).status;
const change = (type, parameters) => good.map((r) => (r.type === type ? { type, parameters: { ...r.parameters, ...parameters } } : r));
ok(verify(planted ? [] : good) === 0, 'matching rules pass');
ok(verify(change('required_status_checks', { required_status_checks: [] })) === 1, 'missing gate check fails');
ok(verify(good.filter((r) => r.type !== 'non_fast_forward')) === 1, 'force push allowed fails');
ok(verify(change('pull_request', { required_approving_review_count: 1 })) === 1, 'approvals above 0 fails');
ok(verify(null) === 1, 'unreadable rules fail');

for (const [live, method] of [[[], 'POST'], [[{ name: 'main', id: 7 }], 'PUT']]) {
  const calls = [];
  const mock = (args) => { calls.push(args); return live; };
  applyRuleset(mock, false);
  ok(calls.length === 1 && !calls[0].includes('-X'), 'a dry run makes no write call');
  applyRuleset(mock, true);
  ok(calls.at(-1)[1] === method, `--apply sends ${method}`);
}

const wf = (job, on = 'pull_request') => folder({ '.github/workflows/a.yml': `on:\n  ${on}:\njobs:\n  a:\n${job}\n` });
const rules = (dir) => tool('check-ci-rules.mjs', dir).status;
const clean = '    runs-on: ubuntu-latest\n    timeout-minutes: 10';
ok(rules(wf(clean)) === 0, 'the clean fixture passes');
ok(rules(wf(clean.replace('ubuntu', 'macos'))) === 1, 'a macOS runner fails');
ok(rules(wf(`${clean}\n    environment: prod`)) === 1, 'an environment in a PR workflow fails');
ok(rules(wf('    runs-on: ubuntu-latest')) === 1, 'no timeout fails');
ok(rules(wf(clean.replace('10', '11'))) === 1, 'a timeout over 10 fails');
ok(rules(wf(clean, 'pull_request_target')) === 1, 'pull_request_target fails');
ok(rules(root) === 0, 'this repository passes');
done('ruleset');
