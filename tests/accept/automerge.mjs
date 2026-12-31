// What auto-merge does and, mostly, does not do. gh is a mock; nothing is sent.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { decide, run } from '../../tools/automerge-decide.mjs';

const rules = JSON.parse(fs.readFileSync(path.join(root, '.github/rulesets/main.json'), 'utf8')).rules;
const commit = (type) => ({ author: { login: 'dependabot[bot]' }, commit: { verification: { verified: true }, message: `Bump x\n\nupdated-dependencies:\n- dependency-name: x\n  dependency-type: direct:production\n  update-type: version-update:semver-${type}\n` } });
const file = (filename, extra = {}) => ({ filename, status: 'modified', additions: 1, deletions: 1, ...extra });
const base = { fork: false, draft: false, base: 'main', labels: [], versionChanged: false, changedFiles: 1, files: [file('payload/a.mjs')] };
const bot = (type) => ({ ...base, author: 'dependabot[bot]', files: [file('.github/workflows/ci.yml')], commits: [commit(type)] });
const me = { ...base, author: 'vatsalshah-ai', labels: ['automerge'] };
const action = (pr, more = {}) => decide({ enabled: 'true', rules, pr, ...more }).action;

const table = [
  ['patch', action(bot('patch')), 'merge'],
  ['minor', action(bot('minor')), 'merge'],
  ['major', action(bot(planted ? 'patch' : 'major')), 'hold'],
  ['trusted with label', action(me), 'merge'],
  ['trusted without label', action({ ...me, labels: [] }), 'ignore'],
  ['fork', action({ ...me, fork: true }), 'ignore'],
  ['version bump', action({ ...me, versionChanged: true }), 'hold'],
  ['workflow edit by a person', action({ ...me, files: [file('.github/workflows/ci.yml')] }), 'hold'],
  ['rules unreadable', action(me, { rules: null }), 'hold'],
  ['switch off', action(me, { enabled: 'false' }), 'hold'],
  ['unknown author', action({ ...me, author: 'someone' }), 'ignore'],
  ['gate logic edit', action({ ...me, files: [file('tools/gate.mjs')] }), 'hold'],
  ['test removed', action({ ...me, files: [file('tests/a.mjs', { status: 'removed' })] }), 'hold'],
  ['test moved away', action({ ...me, files: [file('a.mjs', { status: 'renamed', previous_filename: 'tests/a.mjs' })] }), 'hold'],
  ['file list cut short', action({ ...me, changedFiles: 2 }), 'hold'],
  ['version unreadable', action({ ...me, versionChanged: null }), 'hold'],
  ['person commit on a Dependabot PR', action({ ...bot('patch'), commits: [commit('patch'), { ...commit('patch'), author: { login: 'x' } }] }), 'hold'],
];
for (const [name, got, want] of table) ok(got === want, `${name}: ${got}, want ${want}`);
for (const enabled of ['false', '', undefined, 'TRUE']) ok(decide({ enabled, rules, pr: bot('patch') }).action !== 'merge', `AUTOMERGE_ENABLED=${enabled} never merges`);

const env = { AUTOMERGE_ENABLED: 'true', REPO: 'o/r', PR: '1', SHA: 'head' };
function mock({ liveRules = rules, sha = 'head', refuse = false, armed = null, headVersion = '1.0.0' } = {}) {
  const calls = [];
  const cli = (args) => {
    calls.push(args.join(' '));
    const p = args.at(-1);
    if (args[0] === 'pr') { if (refuse && args.includes('--auto')) throw new Error('refused'); return ''; }
    if (args.includes('POST')) return '';
    if (p === 'repos/o/r/pulls/1') return JSON.stringify({ head: { sha, repo: { full_name: 'o/r' } }, base: { ref: 'main', sha: 'base' }, user: { login: 'vatsalshah-ai' }, draft: false, labels: [{ name: 'automerge' }], changed_files: 1, auto_merge: armed });
    if (p.includes('/rules/')) return JSON.stringify(liveRules);
    if (p.includes('/files')) return JSON.stringify([[file('payload/a.mjs')]]);
    if (p.includes('/contents/')) {
      const v = p.endsWith('head') ? headVersion : '1.0.0';
      return JSON.stringify({ content: Buffer.from(p.includes('package.json') ? JSON.stringify({ version: v }) : v).toString('base64') });
    }
    return '[[]]';
  };
  return { calls, cli };
}
const merges = (m) => m.calls.filter((c) => c.startsWith('pr merge') && !c.includes('--disable-auto'));
const writes = (m) => m.calls.filter((c) => c.startsWith('pr ') || c.includes('-X'));

let m = mock(); run(m.cli, env);
ok(merges(m).length === 1 && merges(m)[0].includes('--auto --squash --match-head-commit head'), 'merges only through --auto, so GitHub waits for a green gate');
for (const [name, opts, e] of [['switch off', {}, { ...env, AUTOMERGE_ENABLED: 'false' }], ['gate not required', { liveRules: [] }, env], ['newer commit', { sha: 'other' }, env]]) {
  m = mock(opts); run(m.cli, e);
  ok(!writes(m).length, `${name}: nothing is written`);
}
m = mock({ headVersion: '1.0.1', armed: {} }); run(m.cli, env);
ok(!merges(m).length && m.calls.some((c) => c.includes('--disable-auto')) && m.calls.some((c) => c.includes('needs-attention')) && m.calls.some((c) => c.includes('/comments -f body=')), 'a hold disarms, labels and comments');
m = mock({ refuse: true });
ok(run(m.cli, env).action === 'hold' && m.calls.some((c) => c.includes('needs-attention')), 'a refused merge is held');

const wf = fs.readFileSync(path.join(root, '.github/workflows/automerge.yml'), 'utf8').replace(/^\s*#.*$/gm, '');
ok(!/pull_request_target/.test(wf) && /vars\.AUTOMERGE_ENABLED == 'true'/.test(wf), 'pull_request only, behind the variable');
ok(/ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/.test(wf), 'only base branch code is checked out');
done('automerge');
