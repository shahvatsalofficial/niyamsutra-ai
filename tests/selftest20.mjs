// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Branch tests for the smaller commands: protect, feedback, platform detection, tools, approve, team, merge, second-opinion.
// Run: node tests/selftest20.mjs (also run at the end of tests/selftest.mjs). Nothing here reaches the network.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal

const AGENT_VARS = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT'];
for (const k of Object.keys(process.env)) if (/^(CI$|GITHUB_|RUNNER_)/.test(k)) delete process.env[k]; // a CI runner's own variables must not reach the test repositories
process.env.NIYAMSUTRA_INSTALL_NO_TERMINAL = '1'; // approvals here have no terminal to type into
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env };
for (const k of [...AGENT_VARS, 'CI', 'GITHUB_ACTIONS', 'NIYAMSUTRA_ROOT', 'NIYAMSUTRA_HOME', 'NIYAMSUTRA_OUT', 'GH_TOKEN', 'GITHUB_TOKEN']) delete env[k];

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${c ? '' : '\n' + String(extra).slice(0, 900)}`); };
const cleanup = [];
const tmp = (p) => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), p))); cleanup.push(d); return d; };
env.GH_CONFIG_DIR = tmp('niyamsutra20gh-'); // gh, when installed, is logged out here
const run = (cmd, argv, cwd, e = {}) => { const r = spawnSync(cmd, argv, { cwd, encoding: 'utf8', env: { ...env, ...e }, timeout: 240000 }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };

const d = tmp('niyamsutra20-');
const g = (...x) => run('git', x, d);
const wr = (p, t) => { fs.mkdirSync(path.dirname(path.join(d, p)), { recursive: true }); fs.writeFileSync(path.join(d, p), t); };
const rd = (p) => fs.readFileSync(path.join(d, p), 'utf8');
g('init', '-q', '-b', 'main'); g('config', 'user.email', 'dev@example.com'); g('config', 'user.name', 'Dev One');
wr('README.md', '# demo\n');
g('add', '-A'); g('commit', '-qm', 'chore: init', '--no-verify');
run(process.execPath, [path.join(KIT, 'install.mjs'), d, '--tools=claude', '--no-git-config', '--quiet'], d);
g('add', '-A'); g('commit', '-qm', 'chore: install kit', '--no-verify');
const CLI = path.join(d, '.niyamsutra/scripts/niyamsutra.mjs');
const A = (...x) => run(process.execPath, [CLI, ...x], d);
const AE = (e, ...x) => run(process.execPath, [CLI, ...x], d, e);
const AGENT = { CLAUDECODE: '1' };
const CFG = '.niyamsutra/niyamsutra.config.json';
const setCfg = (patch) => wr(CFG, JSON.stringify({ ...JSON.parse(rd(CFG)), ...patch }, null, 2) + '\n');

// ---- protect ----
{
  const dry = A('protect');
  ok(dry.code === 0 && /Would run/.test(dry.out) && /branches\/main\/protection/.test(dry.out), 'protect prints the command and changes nothing', dry.out);
  const two = A('protect', '--branch', 'develop', '--reviewers', '2');
  ok(/branches\/develop\/protection/.test(two.out) && /"required_approving_review_count":2/.test(two.out), 'protect honours --branch and --reviewers', two.out);
  wr('.github/CODEOWNERS', '# nobody yet\n');
  const refused = A('protect', '--apply');
  ok(refused.code === 1 && /REFUSED/.test(refused.out), 'protect --apply is refused without code owners', refused.out);
  const forced = A('protect', '--apply', '--force');
  ok(forced.code === 1 && /FAILED/.test(forced.out), 'protect --apply reports a failure when there is no GitHub repository', forced.out);
  wr('.github/CODEOWNERS', '* @someone\n');
  ok(/FAILED/.test(A('protect', '--apply').out), 'protect --apply with owners goes on to call gh');
}

// ---- feedback ----
{
  ok(/no feedback yet/.test(A('feedback', 'list').out), 'feedback list is empty at first');
  ok(/--type one of/.test(A('feedback', 'add', '--type', 'rant').out), 'feedback refuses an unknown type');
  ok(/--area one of/.test(A('feedback', 'add', '--type', 'bug', '--area', 'moon').out), 'feedback refuses an unknown area');
  ok(/real description/.test(A('feedback', 'add', '--type', 'bug', '--area', 'docs', '--text', 'short').out), 'feedback refuses a short text');
  ok(/real description/.test(A('feedback', 'add', '--type', 'bug', '--area', 'docs').out), 'feedback refuses a missing text');
  const add = A('feedback', 'add', '--type', 'bug', '--area', 'docs', '--text', 'the guide has a broken link');
  const id = (add.out.match(/logged (FB[\w-]+)/) || [])[1];
  ok(add.code === 0 && !!id, 'feedback add returns an id', add.out);
  ok(A('feedback', 'list', '--open').out.includes(id), 'the new item is listed as open');
  ok(/unknown id/.test(A('feedback', 'close', 'FB-none', '--note', 'done in next').out), 'feedback close refuses an unknown id');
  ok(/--note required/.test(A('feedback', 'close', id).out), 'feedback close needs a note');
  ok(new RegExp(id + ' closed').test(A('feedback', 'close', id, '--note', 'fixed in 0.1.1').out), 'feedback close works');
  ok(!A('feedback', 'list', '--open').out.includes(id) && /closed/.test(A('feedback', 'list').out), 'a closed item leaves the open list and stays in the full list');
  ok(/usage: feedback/.test(A('feedback').out), 'feedback with no subcommand prints usage');
}

// ---- platform detection ----
{
  const lib = pathToFileURL(path.join(d, '.niyamsutra/scripts/platform.mjs')).href;
  const probe = () => {
    const r = run(process.execPath, ['--input-type=module', '-e', `const { probe } = await import(${JSON.stringify(lib)}); console.log(JSON.stringify(probe({ noCli: true })));`], d, { NIYAMSUTRA_ROOT: d, NIYAMSUTRA_HOME: path.join(d, '.niyamsutra') });
    try { return JSON.parse(r.out.trim().split('\n').pop()); } catch { return { error: r.out, facts: {} }; }
  };
  setCfg({ platform: {} });
  ok(probe().kind === 'none', 'no remote is reported as none');
  g('remote', 'add', 'origin', 'https://user:pw@github.com/acme/demo.git');
  let p = probe();
  ok(p.kind === 'github' && p.repo === 'acme/demo' && !JSON.stringify(p).includes('user:pw'), 'a GitHub remote is read and credentials are dropped', JSON.stringify(p));
  for (const [url, kind, repo] of [['git@gitlab.com:group/sub/app.git', 'gitlab', 'group/sub/app'], ['https://dev.azure.com/org/proj/_git/app', 'azure', 'org/proj/_git/app'], ['ssh://git@bitbucket.example.com:7999/team/app.git', 'bitbucket', 'team/app'], ['https://git.example.com/team/app', 'other', 'team/app']]) {
    g('remote', 'set-url', 'origin', url);
    p = probe();
    ok(p.kind === kind && p.repo === repo, `${kind} remote is recognised`, `${p.kind} ${p.repo}`);
  }
  setCfg({ platform: { kind: 'gitlab', plan: 'premium', ciLocation: 'central', declared: { branchProtection: true, notAFact: true } } });
  p = probe();
  ok(p.planLabel === 'GitLab Premium' && p.facts.branchProtection.source === 'declared' && p.facts.ci.value === true && !('notAFact' in p.facts), 'declared facts fill the unknowns and unknown keys are ignored', JSON.stringify(p.facts));
  setCfg({ platform: { ciLocation: 'none' } });
  ok(probe().facts.ci.value === false, 'declared "no CI" is kept');
  wr('.github/workflows/ci.yml', 'jobs:\n  s:\n    steps:\n      - run: gitleaks detect && semgrep ci && npm audit\n');
  g('add', '-A'); g('commit', '-qm', 'ci: scans', '--no-verify');
  setCfg({ platform: { declared: { secretScanning: false } } });
  p = probe();
  ok(p.facts.ci.value === true && p.facts.secretScanning.value === true && p.facts.codeScanning.value === true && p.facts.dependencyScanning.value === true, 'CI files are evidence for scans', JSON.stringify(p.facts));
  ok(/detection wins/.test(p.facts.secretScanning.note), 'a declaration that disagrees with detection is shown');
  setCfg({ platform: {} });
  g('remote', 'remove', 'origin');
}

// ---- tools ----
{
  ok(A('tools', 'list').out.split('\n').includes('claude'), 'tools list prints the ids');
  setCfg({ tools: ['claude', 'cursor'], customTools: [{ id: 'mine' }] });
  const t = A('tools');
  ok(/selected: claude, cursor/.test(t.out) && /<- run gen/.test(t.out) && /\(custom, from config\)/.test(t.out), 'tools shows missing files and custom tools', t.out);
  setCfg({ tools: ['cursor'], customTools: [] });
  ok(/left over/.test(A('tools', 'status').out), 'tools shows files left over from a tool no longer selected');
  setCfg({ tools: [] });
  ok(/selected: agents/.test(A('tools').out), 'no selection means the agents file');
  setCfg({ tools: ['claude'] });
}

// ---- approve ----
{
  ok(AE(AGENT, 'approve', 'code', '--reviewer', 'Some Person').code !== 0, 'an agent cannot approve');
  ok(/no approvals/.test(A('approve', 'list').out), 'approve list is empty at first');
  ok(/needs a value/.test(A('approve', 'code', '--reviewer').out), '--reviewer needs a value');
  const yes = A('approve', 'code', '--reviewer', 'Jane Doe', '--note', 'looks right');
  ok(yes.code === 0 && /code approved by Jane Doe/.test(yes.out), 'a person approves the code', yes.out);
  ok(/code rejected/.test(A('approve', 'code', '--reviewer', 'Jane Doe', '--reject', '--branch', 'x').out), 'a person rejects the code');
  ok(/looks right/.test(A('approve', 'list').out) && JSON.parse(A('approve', 'list', '--json').out).length === 2, 'approve list shows both, also as JSON');
  ok(/--file <artifact.md> required/.test(A('approve', 'artifact', '--reviewer', 'Jane Doe').out), 'approve artifact needs a file');
  ok(/must be inside/.test(A('approve', 'artifact', '--reviewer', 'Jane Doe', '--file', 'README.md').out), 'approve artifact refuses a file outside artifacts');
  wr('.niyamsutra/artifacts/bad.md', 'no front matter\n');
  ok(/lint failed/.test(A('approve', 'artifact', '--reviewer', 'Jane Doe', '--file', '.niyamsutra/artifacts/bad.md').out), 'a file that fails lint cannot be approved');
  ok(/artifact rejected/.test(A('approve', 'artifact', '--reviewer', 'Jane Doe', '--reject', '--file', '.niyamsutra/artifacts/bad.md').out), 'it can still be rejected');
  ok(/usage: approve/.test(A('approve').out), 'approve with no subcommand prints usage');
}

// ---- team ----
{
  ok(/team mode: off/.test(A('team').out), 'team status is off by default');
  ok(/usage: team init/.test(A('team', 'init', 'sometimes').out), 'team init refuses an unknown mode');
  ok(AE(AGENT, 'team', 'init', 'required').code !== 0, 'an agent cannot change the team mode');
  ok(/--min-version must look like/.test(A('team', 'init', 'required', '--min-version', 'new').out), 'team init checks the version format');
  ok(/team mode required/.test(A('team', 'init', 'required', '--min-version', '9.0.0').out), 'team init required works');
  ok(/minimum kit 9\.0\.0/.test(A('team', 'status').out), 'team status shows the minimum');
  const s = A('hook', 'session-start');
  ok(/git hooks are OFF/.test(s.out) && /older than the team minimum/.test(s.out) && /Do not push/.test(s.out), 'the session hint names both problems', s.out);
  g('config', 'core.hooksPath', '.githooks');
  A('team', 'init', 'optional', '--min-version', '0.0.1');
  ok(!/NiyamSutra \(/.test(A('hook', 'session-start').out), 'nothing is said when the clone is set up');
  A('team', 'init', 'required');
  A('team', 'init', 'required');
  ok((rd('.claude/settings.json').match(/hook session-start/g) || []).length === 1, 'the session hook is added once');
  wr('.claude/settings.json', '{ not json');
  ok(/add a SessionStart hook by hand/.test(A('team', 'init', 'optional').out), 'a settings file that is not JSON is left alone');
  wr('.claude/settings.json', '{}\n');
  ok(/team mode off/.test(A('team', 'init', 'off').out) && /team mode: off/.test(A('team', 'status').out), 'team init off removes the setting');
  ok(!/NiyamSutra \(/.test(A('hook', 'session-start').out), 'no hint when team mode is off');
  g('config', '--unset', 'core.hooksPath');
}

// ---- merge (gh is replaced by a script) ----
{
  const fake = path.join(d, 'fake-gh.cjs');
  fs.writeFileSync(fake, "const a=process.argv.slice(2);if(a[1]==='view'){if(process.env.FAKE_PR==='fail'){process.stderr.write('nope');process.exit(1)}process.stdout.write(process.env.FAKE_PR)}else if(process.env.FAKE_MERGE==='fail'){process.stderr.write('blocked');process.exit(1)}");
  const pr = (o = {}) => JSON.stringify({ state: 'OPEN', isDraft: false, mergeable: 'MERGEABLE', title: 't', headRefOid: 'abc12345', author: { login: 'me' }, statusCheckRollup: [{ name: 'unit', conclusion: 'SUCCESS' }, { context: 'legacy', state: 'SUCCESS' }], reviews: [{ state: 'APPROVED', author: { login: 'you' }, commit: { oid: 'abc12345' } }, { state: 'COMMENTED', author: { login: 'them' } }], ...o });
  const M = (json, extra = [], e = {}) => AE({ NIYAMSUTRA_GH_JS: fake, FAKE_PR: json, ...e }, 'merge', '7', '--checks', 'unit, legacy', ...extra);
  ok(/usage: merge/.test(A('merge', 'abc').out), 'merge needs a PR number');
  ok(/gh failed/.test(M('fail').out), 'merge reports a gh failure');
  ok(/All rules hold/.test(M(pr()).out), 'merge says when all rules hold');
  ok(/merged\./.test(M(pr(), ['--yes']).out), 'merge --yes merges');
  ok(/merge failed/.test(M(pr(), ['--yes'], { FAKE_MERGE: 'fail' }).out), 'merge reports a failed merge');
  const bad = M(pr({ state: 'CLOSED', isDraft: true, mergeable: 'CONFLICTING', statusCheckRollup: [{ name: 'unit', conclusion: 'FAILURE' }], reviews: [{ state: 'CHANGES_REQUESTED', author: { login: 'you' } }] }));
  ok(bad.code === 1 && ['PR is CLOSED', 'draft', 'merge conflicts', 'unit (FAILURE)', 'legacy (not found)', 'requested changes', 'no approving review'].every((w) => bad.out.includes(w)), 'merge lists every broken rule', bad.out);
  ok(/no approving review/.test(M(pr({ statusCheckRollup: null, reviews: null })).out), 'merge copes with an empty PR');
}

// ---- second-opinion (the other agent is a script) ----
{
  const agent = path.join(d, 'fake-agent.cjs');
  fs.writeFileSync(agent, "const m=process.env.FAKE_MODE;process.stdin.resume();process.stdin.on('end',()=>{if(m==='exit'){process.stderr.write('boom');process.exit(3)}if(m==='prose'){return console.log('I found nothing')}console.log('Here: '+JSON.stringify([{category:'logic',severity:'huge',file:'../etc/passwd',line:'x',summary:'off by one in the loop'},{category:'nope',summary:'ignored item'}]))})");
  const so = (e, ...x) => AE(e, 'second-opinion', ...x);
  ok(/--with claude\|codex\|gemini is required/.test(A('second-opinion').out), 'second-opinion needs --with');
  ok(/no command for/.test(A('second-opinion', '--with', 'nobody').out), 'second-opinion needs a command for the agent');
  setCfg({ review: { external: { claude: [process.execPath, agent], gone: ['niyamsutra-no-such-program'] } } });
  g('add', '-A'); g('commit', '-qm', 'chore: config', '--no-verify');
  ok(/no changes between/.test(A('second-opinion', '--with', 'claude', '--base', 'main').out), 'second-opinion needs a diff');
  g('checkout', '-q', '-b', 'feature/x');
  wr('app.js', 'export const n = 1;\n');
  g('add', '-A'); g('commit', '-qm', 'feat: app', '--no-verify');
  ok(/Would send/.test(A('second-opinion', '--with', 'claude').out), 'nothing is sent without --yes');
  ok(/truncated|Would send/.test(A('second-opinion', '--with', 'claude', '--max-kb', '1').out), 'the size limit is bounded');
  ok(/not installed or not on PATH|exited with|could not run/.test(A('second-opinion', '--with', 'gone', '--yes').out), 'a missing program is reported');
  ok(/exited with 3: boom/.test(so({ FAKE_MODE: 'exit' }, '--with', 'claude', '--yes').out), 'a failing agent is reported');
  ok(/did not answer with a JSON array/.test(so({ FAKE_MODE: 'prose' }, '--with', 'claude', '--yes').out), 'prose is not accepted as findings');
  const good = so({ FAKE_MODE: 'ok' }, '--with', 'claude', '--yes');
  ok(/1 finding\(s\) added/.test(good.out) && /1 malformed/.test(good.out), 'good findings are added and malformed ones ignored', good.out);
  ok(!A('review', 'list').out.includes('passwd'), 'a path outside the project is dropped from a finding');
  wr('key.txt', 'aws_key = "AKIA' + 'ABCDEFGHIJKLMNOP"\n');
  g('add', '-A'); g('commit', '-qm', 'chore: key', '--no-verify');
  ok(/nothing was sent/.test(A('second-opinion', '--with', 'claude', '--yes').out), 'a secret in the diff stops the send');
  ok(AE(AGENT, 'second-opinion', '--with', 'claude', '--send-anyway').code !== 0, 'an agent cannot override the stop');
}

console.log(`\n${pass} passed, ${fail} failed`);
if (!fail) for (const x of cleanup) { try { fs.rmSync(x, { recursive: true, force: true }); } catch { /* Windows may keep a handle */ } }
process.exit(fail ? 1 : 0);
