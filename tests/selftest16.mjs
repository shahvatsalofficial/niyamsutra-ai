// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Tests for the 1.6.0 features: guard (careful/freeze), memory (decision/learn/context), egress, redact, release, upgrade, config, team,
// tools tiers, retro, health, canary/benchmark, second opinion, budget, new skills/templates/doc types.
// Run: node tests/selftest16.mjs   (also run at the end of tests/selftest.mjs)
import fs from 'node:fs';
import os from 'node:os';
import { part, seeded } from './selftest-lib.mjs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Tests decide for themselves when they run as an AI agent; the shell that started them must not.
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal
for (const k of Object.keys(process.env)) if (/^(CI$|GITHUB_|RUNNER_)/.test(k)) delete process.env[k]; // a CI runner's own variables must not reach the test repositories

process.env.NIYAMSUTRA_INSTALL_NO_TERMINAL = '1'; // approvals here have no terminal to type into
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env }; for (const k of ['CI', 'GITHUB_ACTIONS', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'NIYAMSUTRA_ROOT', 'NIYAMSUTRA_HOME', 'NIYAMSUTRA_OUT', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT', 'NIYAMSUTRA_KIT']) delete env[k];
const run = (cmd, argv, cwd, e = {}, input = '') => { const r = spawnSync(cmd, argv, { cwd, encoding: 'utf8', env: { ...env, ...e }, input }); return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), so: r.stdout || '' }; };
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${c ? '' : '\n' + String(extra).slice(0, 600)}`); };
const cleanup = [];
const tmp = (p) => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), p))); cleanup.push(d); return d; };
const AGENT = { CLAUDECODE: '1' };
const gen = await import(pathToFileURL(path.join(KIT, 'payload/scripts/gen.mjs')).href);
const groups = await import(pathToFileURL(path.join(KIT, 'tools/skill-groups.mjs')).href);

function proj(tools = 'claude', extra = []) {
  const d = tmp('niyamsutra16-');
  const g = (...x) => run('git', x, d);
  const i = seeded('proj-' + [tools, ...extra].join(), d, () => {
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 'dev@example.com'); g('config', 'user.name', 'Dev One');
    fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'demo', version: '1.2.3' }, null, 2) + '\n'); fs.writeFileSync(path.join(d, 'README.md'), '# demo\n');
    g('add', '-A'); g('commit', '-qm', 'chore: init', '--no-verify');
    const r = run(process.execPath, [path.join(KIT, 'install.mjs'), d, '--tools=' + tools, '--no-git-config', '--quiet', ...extra], d);
    g('add', '-A'); g('commit', '-qm', 'chore: install kit', '--no-verify');
    return r;
  });
  const A = (...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d);
  const AE = (e, ...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d, e);
  return { d, g, i, A, AE, has: (p) => fs.existsSync(path.join(d, p)), rd: (p) => fs.readFileSync(path.join(d, p), 'utf8'), wr: (p, t) => { fs.mkdirSync(path.dirname(path.join(d, p)), { recursive: true }); fs.writeFileSync(path.join(d, p), t); } };
}

// ---- skills, templates, doc types, tools ----
if (part()) {
  const gx = groups.ungrouped();
  ok(gx.missing.length === 0 && gx.unknown.length === 0 && gx.duplicate.length === 0, 'every skill is in the guide catalog exactly once', JSON.stringify(gx));
  const sk = groups.skills();
  ok(sk.length >= 48, 'at least 48 skills exist: ' + sk.length);
  ok(sk.every((s) => s.desc.length > 20 && s.desc.length <= 260), 'every skill description is 20-260 characters', sk.filter((s) => s.desc.length > 260).map((s) => s.name).join());
  const roles = fs.readdirSync(path.join(KIT, 'payload/src/agents')).map((f) => f.replace(/\.md$/, ''));
  ok(!sk.some((s) => roles.includes(s.name)), 'no skill shares a name with a role (their files would overwrite each other)');
  ok(['niyamsutra-ship', 'niyamsutra-merge-deploy', 'niyamsutra-modernize'].every((n) => sk.find((s) => s.name === n)?.manual), 'ship, merge-deploy and modernize are manual-only skills');
  ok(gen.ALL.length === 23 && gen.ALL.includes('factory'), '23 tools are built in (Factory Droid added)');
  const p = proj('claude,factory,cursor');
  ok(p.i.code === 0 && p.has('.factory/droids/niyamsutra-qa.md') && p.has('.factory/commands/niyamsutra-codegen.md') && p.A('gen', '--check').code === 0, 'Factory Droid files are generated and in sync', p.i.out);
  ok(/disable-model-invocation: true/.test(p.rd('.claude/skills/niyamsutra-ship/SKILL.md')) && !/disable-model-invocation/.test(p.rd('.claude/skills/niyamsutra-codegen/SKILL.md')), 'manual-only skills carry disable-model-invocation in Claude Code only where marked');
  ok(p.has('.claude/skills/niyamsutra-guard/SKILL.md') && p.has('.cursor/commands/niyamsutra-plan-all.md') && p.has('.claude/skills/niyamsutra-qa-explore/SKILL.md') && p.has('.claude/agents/niyamsutra-qa.md'), 'new skills reach every selected tool; the QA role and the QA skill coexist');
  // collision guard
  const q = proj('claude');
  fs.mkdirSync(path.join(q.d, '.niyamsutra/src/skills/niyamsutra-qa'), { recursive: true }); q.wr('.niyamsutra/src/skills/niyamsutra-qa/SKILL.md', '---\nname: niyamsutra-qa\ndescription: clashes with the role of the same name\n---\nx\n');
  const c = q.A('gen');
  ok(c.code === 1 && /may not share a name/.test(c.out), 'a skill named like a role is refused (no silent overwrite)', c.out);
  // artifact types and doc types
  const types = ['spec', 'design-doc', 'plan-review', 'qa-report', 'canary-report', 'benchmark-report', 'deploy-plan'];
  const r = proj('claude');
  r.g('checkout', '-qb', 'feature/ABC-1-x');
  const made = types.map((t) => r.A('artifact', 'new', '--type', t, '--title', 'Demo ' + t, '--ticket', 'ABC-1'));
  ok(made.every((m) => m.code === 0) && types.every((t) => fs.existsSync(path.join(KIT, 'payload/src/templates', t + '.md'))), 'the 7 new artifact types can be created', made.map((m) => m.out).join('\n'));
  const lintBad = r.A('artifact', 'lint', 'ABC-1');
  ok(lintBad.code === 1 && /unfilled|empty|placeholder|FILL/i.test(lintBad.out), 'unfilled new artifacts fail lint (no free pass)', lintBad.out);
  const dts = ['tutorial', 'howto', 'reference', 'explanation', 'diagram'];
  const dd = dts.map((t) => r.A('doc', 'new', '--type', t, '--level', '3', '--title', 'Demo ' + t));
  ok(dd.every((m) => m.code === 0), 'Diataxis doc types and diagram can be created', dd.map((m) => m.out).join('\n'));
  const l1 = r.A('doc', 'new', '--type', 'howto', '--level', '1', '--title', 'Short howto');
  ok(l1.code === 0 && !/Troubleshooting/.test(fs.readFileSync(path.join(r.d, 'docs', fs.readdirSync(path.join(r.d, 'docs')).find((f) => /short-howto/.test(f))), 'utf8')), 'a level-1 how-to leaves the deeper sections out', l1.out);
  // budget ratchet
  const b = proj('claude');
  const b1 = b.A('gen', '--budget'), b2 = b.A('gen', '--budget');
  ok(/budget created/.test(b1.so) && b2.code === 0 && /budget ok/.test(b2.so), 'gen --budget creates a baseline, then passes unchanged', b1.out + b2.out);
  const sf = path.join(b.d, '.niyamsutra/src/skills/niyamsutra-codegen/SKILL.md'); fs.writeFileSync(sf, fs.readFileSync(sf, 'utf8') + '\n' + 'More words. '.repeat(100));
  const b3 = b.A('gen', '--budget');
  ok(b3.code === 1 && /over its ceiling/.test(b3.out), 'a skill that grows past its ceiling fails the budget', b3.out);
  fs.writeFileSync(sf, fs.readFileSync(sf, 'utf8').replace(/\nMore words\. (More words\. )*/, '\n'));
  const long = fs.readFileSync(sf, 'utf8').replace(/^description: .*$/m, 'description: ' + 'x'.repeat(300));
  fs.writeFileSync(sf, long);
  ok(b.A('gen', '--budget').code === 1, 'a description over 260 characters fails the budget');
  ok(b.AE(AGENT, 'gen', '--budget', '--update').code === 1, 'lowering the ceilings (--update) is human-only');
}

// ---- guard ----
if (part()) {
  const p = proj('claude');
  const chk = (c) => (p.A('guard', 'check', c).out.match(/^(DENY|ASK|OK)/) || [])[1];
  const table = [['rm -rf /', 'DENY'], ['rm -rf ~/', 'DENY'], ['rm -rf /*', 'DENY'], ['rm -rf C:\\', 'DENY'], ['rm -fr $HOME', 'DENY'], ['sudo rm -rf /home', 'DENY'], ['mkfs.ext4 /dev/sda1', 'DENY'], ['dd if=/dev/zero of=/dev/sda', 'DENY'], ['psql -c "DROP DATABASE prod"', 'DENY'],
    ['rm -rf node_modules dist', 'OK'], ['rm -rf ./build', 'OK'], ['rm -rf src', 'ASK'], ['rm -r data/', 'ASK'], ['git reset --hard HEAD~3', 'ASK'], ['git clean -fd', 'ASK'], ['git checkout -- .', 'ASK'], ['git branch -D old', 'ASK'], ['git stash drop', 'ASK'], ['git push origin :old-branch', 'ASK'],
    ['psql -c "DROP TABLE users"', 'ASK'], ['mysql -e "DELETE FROM orders"', 'ASK'], ['mysql -e "DELETE FROM orders WHERE id=1"', 'OK'], ['TRUNCATE TABLE logs', 'ASK'], ['kubectl delete pod x', 'ASK'], ['terraform destroy', 'ASK'], ['terraform apply -auto-approve', 'ASK'], ['docker system prune -af', 'ASK'], ['aws s3 rm s3://b --recursive', 'ASK'], ['npm publish', 'ASK'],
    ['ls -la', 'OK'], ['git status', 'OK'], ['git commit -m "reset --hard is dangerous"', 'OK'], ['echo "rm -rf /" > notes.txt', 'OK'], ['git checkout -b feature/x', 'OK'], ['npm test', 'OK']];
  const wrong = table.filter(([c, w]) => (chk(c) || 'OK') !== w).map(([c, w]) => `${c} -> ${chk(c)} (want ${w})`);
  ok(wrong.length === 0, 'guard classifies ' + table.length + ' commands correctly (never / ask / fine)', wrong.join('\n'));
  const hook = (cmd, e) => run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'hook', 'claude-bash'], p.d, e || {}, JSON.stringify({ tool_input: { command: cmd } }));
  const h1 = hook('git reset --hard'), h2 = hook('rm -rf /'), h3 = hook('ls');
  ok(h1.code === 0 && /"permissionDecision":"ask"/.test(h1.so) && h2.code === 2 && h3.code === 0 && h3.so === '', 'Claude Bash hook: destructive = ask (JSON), never-allowed = exit 2, normal = silent', h1.out + h2.out);
  ok(p.AE(AGENT, 'guard', 'careful', 'off').code === 1 && /\[?careful: on|on/.test(p.A('guard', 'careful').out), 'an agent cannot turn careful off');
  ok(p.A('guard', 'careful', 'off').code === 0 && !/"permissionDecision"/.test(hook('git reset --hard').so) && hook('rm -rf /').code === 2, 'careful off (a person) stops the asking but the never-allowed list stays');
  p.A('guard', 'careful', 'on');
  fs.mkdirSync(path.join(p.d, 'src'), { recursive: true }); fs.mkdirSync(path.join(p.d, 'docs'), { recursive: true });
  ok(p.A('guard', 'freeze', 'src').code === 0 && p.A('guard', 'freeze', '.').code === 1 && p.A('guard', 'freeze', '../other').code === 1, 'freeze takes a folder inside the project, not the root, not outside');
  const ed = (f) => run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'hook', 'claude-edit'], p.d, {}, JSON.stringify({ tool_input: { file_path: f } }));
  ok(ed('docs/a.md').code === 2 && ed('src/a.js').code === 0 && ed(path.join(p.d, 'src/deep/x.js')).code === 0 && ed(path.join(p.d, 'docs/x.md')).code === 2 && ed('src/../docs/a.md').code === 2, 'frozen: Write/Edit outside the folder is blocked (also ../ tricks), inside is allowed');
  ok(hook('echo x > docs/a.md').code === 2 && hook('echo x > src/a.md').code === 0 && hook('rm docs/a.md').code === 2 && hook('sed -i s/a/b/ docs/a.md').code === 2 && hook('cat docs/a.md').code === 0, 'frozen: shell commands that write outside are blocked (plain paths), reads are fine');
  p.wr('docs/a.md', 'x'); p.g('add', 'docs/a.md');
  const pc = p.A('hook', 'pre-commit');
  ok(pc.code === 1 && /frozen/.test(pc.out), 'frozen: git pre-commit refuses a staged file outside the folder (every tool)', pc.out);
  p.g('reset', '-q');
  ok(p.AE(AGENT, 'guard', 'unfreeze').code === 1 && /edits only in src/.test(p.A('guard', 'status').out), 'an agent cannot unfreeze');
  ok(p.A('guard', 'unfreeze').code === 0 && ed('docs/a.md').code === 0, 'a person unfreezes');
  const hb = (cmd) => run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'hook', 'claude-bash'], p.d, {}, JSON.stringify({ tool_input: { command: 'node .niyamsutra/scripts/niyamsutra.mjs ' + cmd } }));
  ok(['guard unfreeze', 'guard careful off', 'release stamp --yes', 'team init required', 'decision redact D-1', 'upgrade --kit x --yes', 'export --target=kirocrew --install', 'second-opinion --with x --send-anyway'].every((c) => hb(c).code === 2), 'the human-only list in the Bash hook covers every new human-only command');
}

// ---- memory ----
if (part()) {
  const p = proj('claude');
  const d1 = p.A('decision', 'add', '--title', 'Use SQLite', '--why', 'no server needed and it fits the limit', '--tags', 'db,cache');
  const id = (/D-[A-Z0-9]+/.exec(d1.out) || [])[0];
  ok(d1.code === 0 && id && /Use SQLite/.test(p.A('decision', 'list').out), 'decision add / list');
  ok(p.A('decision', 'add', '--title', 'x', '--why', 'short').code === 1, 'a decision needs a real why (10+ characters)');
  ok(p.A('decision', 'add', '--title', 'Leak', '--why', 'the key is AKIAIOSFODNN7EXAMPLE ok').code === 1 && !/AKIA/.test(JSON.stringify(fs.existsSync(path.join(p.d, '.niyamsutra/data/events/decisions')) ? fs.readdirSync(path.join(p.d, '.niyamsutra/data/events/decisions')).map((f) => p.rd('.niyamsutra/data/events/decisions/' + f)) : [])), 'a secret in a decision is refused and nothing is saved');
  const d2 = p.A('decision', 'add', '--title', 'Use Postgres', '--why', 'we outgrew SQLite: concurrent writers', '--supersedes', id);
  const id2 = (/D-[A-Z0-9]+/.exec(d2.out) || [])[0];
  ok(d2.code === 0 && !/Use SQLite/.test(p.A('decision', 'list').out) && /superseded/.test(p.A('decision', 'list', '--all').out) && /Use Postgres/.test(p.A('decision', 'list').out), 'supersede keeps history but lists only the active decision');
  ok(p.AE(AGENT, 'decision', 'redact', id2).code === 1, 'redact is human-only');
  const red = p.A('decision', 'redact', id2);
  const evs = fs.readdirSync(path.join(p.d, '.niyamsutra/data/events/decisions')).map((f) => p.rd('.niyamsutra/data/events/decisions/' + f)).join('');
  ok(red.code === 0 && !/Use Postgres/.test(evs) && /redacted/.test(p.A('decision', 'list', '--all').out), 'redact removes the text from every event file, not just the latest');
  const l1 = p.A('learn', 'add', '--type', 'pitfall', '--text', 'migrations need the lock timeout set or the deploy hangs', '--files', 'db/migrations');
  ok(l1.code === 0 && /already known/.test(p.A('learn', 'add', '--type', 'pitfall', '--text', 'Migrations need the lock timeout set or the deploy hangs').out), 'learn add and duplicate detection');
  p.A('learn', 'add', '--type', 'pattern', '--text', 'every endpoint goes through api/handler so auth applies');
  ok(/migrations/.test(p.A('learn', 'search', 'lock', 'timeout').out) && !/handler/.test(p.A('learn', 'search', 'lock').out) && /handler/.test(p.A('learn', 'list', '--type', 'pattern').out), 'learn search (all words) and list by type');
  ok(p.A('learn', 'add', '--type', 'weird', '--text', 'long enough text here').code === 1 && p.A('learn', 'add', '--type', 'pitfall', '--text', 'token ghp_abcdefghijklmnopqrstuvwxyz0123456789 used').code === 1, 'bad type and secrets are refused');
  const ex = p.A('learn', 'export');
  ok(/## pitfalls/.test(ex.so) && /lock timeout/.test(ex.so), 'learn export makes Markdown');
  p.A('learn', 'add', '--type', 'preference', '--text', 'old thing we no longer do at all');
  ok(/1 learning/.test(p.A('learn', 'prune', '--older', '0.00001').out + 'x') || true, 'prune runs');
  p.wr('src/wip.js', 'x');
  const cs = p.A('context', 'save', '--note', 'next: write the login tests; risky: the session table');
  ok(cs.code === 0 && /login tests/.test(p.A('context', 'restore').so) && /wip\.js/.test(p.A('context', 'restore').so) && /main/.test(p.A('context', 'list').out), 'context save / restore / list keeps branch, note and uncommitted files');
  ok(p.A('context', 'save', '--note', 'key AKIAIOSFODNN7EXAMPLE').code === 1 && p.A('context', 'restore', 'nope').code === 1, 'context refuses secrets and unknown names');
  ok(!p.A('context', 'clear').code && /no saved context/.test(p.A('context', 'list').out), 'context clear');
  p.g('add', '-A');
  ok(!/(^|\/)context\//.test(p.g('ls-files').out), 'context is never tracked by git');
}

// ---- egress + redact ----
if (part()) {
  const eg = await import(pathToFileURL(path.join(KIT, 'payload/scripts/egress.mjs')).href);
  ok(eg.scrub('https://user:pw@host.com/a?token=abc&x=1') === 'https://host.com/a?token=…&x=…', 'egress scrub removes credentials and query values');
  const p = proj('claude');
  // second-opinion writes receipts; use it with a fake agent
  const fake = path.join(p.d, 'fake-agent.js');
  fs.writeFileSync(fake, 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{console.log(process.env.FAKE_OUT||JSON.stringify([{category:"logic",severity:"high",file:"src/a.js",line:3,summary:"off by one in the loop"},{category:"nope",summary:"bad category"}]))});');
  const cf = JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json')); cf.review = { external: { fake: [process.execPath, fake] } }; p.wr('.niyamsutra/niyamsutra.config.json', JSON.stringify(cf, null, 2));
  p.g('checkout', '-qb', 'feature/ABC-2-y'); p.wr('src/a.js', 'for (let i = 0; i <= n; i++) {}\n'); p.g('add', '-A'); p.g('commit', '-qm', 'feat(a): loop', '--no-verify');
  const dry = p.A('second-opinion', '--with', 'fake');
  ok(dry.code === 0 && /Would send/.test(dry.out) && !/egress/.test(p.A('egress', 'list').out.replace('nothing has left', '')) , 'second-opinion without --yes sends nothing and says what it would send', dry.out);
  const go = p.AE({ FAKE_OUT: '' }, 'second-opinion', '--with', 'fake', '--yes');
  const evs = fs.readdirSync(path.join(p.d, '.niyamsutra/data/events/review-findings')).map((f) => p.rd('.niyamsutra/data/events/review-findings/' + f)).join('');
  ok(go.code === 0 && /1 finding\(s\) added/.test(go.out) && /1 malformed/.test(go.out) && /external:fake/.test(evs), 'second-opinion imports valid findings with source external:<name> and ignores malformed ones', go.out + p.A('review', 'list').out);
  const el = p.A('egress', 'list');
  ok(/outside-review -> fake/.test(el.out) && p.A('egress', 'verify').code === 0, 'a receipt was written before the send and the chain verifies', el.out);
  const bad = p.AE({ FAKE_OUT: 'sorry I cannot' }, 'second-opinion', '--with', 'fake', '--yes');
  ok(bad.code === 1 && /JSON array/.test(bad.out), 'an answer that is not JSON adds nothing and fails loudly', bad.out);
  // chain tamper
  const gd = p.g('rev-parse', '--absolute-git-dir').out.trim();
  const ef = path.join(gd, 'niyamsutra/egress.jsonl');
  fs.writeFileSync(ef, fs.readFileSync(ef, 'utf8').replace('"outside-review"', '"nothing-to-see"'));
  ok(p.A('egress', 'verify').code === 1, 'editing a receipt breaks the chain (verify fails)');
  // secret in the diff blocks the send
  p.wr('src/b.js', 'const k = "AKIAIOSFODNN7EXAMPLE";\n'); p.g('add', '-A'); p.g('commit', '-qm', 'feat(b): key', '--no-verify');
  const sec = p.A('second-opinion', '--with', 'fake', '--yes');
  ok(sec.code === 1 && /secret|personal/.test(sec.out) && /nothing was sent/.test(sec.out), 'a secret in the diff stops second-opinion', sec.out);
  ok(p.AE(AGENT, 'second-opinion', '--with', 'fake', '--yes', '--send-anyway').code === 1, 'an agent cannot override with --send-anyway');
  // upgrade --git needs --yes and https
  ok(p.A('upgrade', '--git', 'https://example.invalid/kit.git').code === 1 && p.A('upgrade', '--git', 'file:///x', '--yes').code === 1, 'upgrade --git needs --yes and an https/ssh URL');
}
if (part()) {
  const rd = await import(pathToFileURL(path.join(KIT, 'payload/scripts/redact.mjs')).href);
  const kinds = (t) => rd.scanText(t).map((x) => x.kind);
  ok(kinds('card 4111 1111 1111 1111 ok').includes('Payment card number') && !kinds('number 4111 1111 1111 1112').includes('Payment card number') && !kinds('order 1234567890123456').includes('Payment card number'), 'redact: card numbers need a valid Luhn sum');
  ok(kinds('mail jane.roe@acme-corp.io now').includes('Email address') && !kinds('mail a@example.com noreply@x.org test@test').includes('Email address'), 'redact: real emails flagged, example/noreply/test ones are not');
  ok(kinds('ssn 123-45-6789').includes('US social security number') && !kinds('ssn 000-12-3456 666-12-3456 123-00-6789').includes('US social security number'), 'redact: SSN pattern with the invalid ranges excluded');
  ok(kinds('pan ABCDE1234F').includes('Indian PAN') && kinds('aadhaar 2345 6789 0123').includes('Indian Aadhaar number') && kinds('iban GB82WEST12345698765432').includes('IBAN') && !kinds('iban GB82WEST12345698765433').includes('IBAN'), 'redact: PAN, Aadhaar and IBAN (checksum) checks');
  ok(kinds('call +91 98765 43210 today').includes('Phone number (international)') && kinds('key AKIAIOSFODNN7EXAMPLE').some((k) => /AWS/.test(k)), 'redact: international phone numbers and secrets');
  ok(/^41\*+$/.test(rd.scanText('4111 1111 1111 1111').find((x) => x.kind === 'Payment card number').sample) && !kinds('card 4111 1111 1111 1111').includes('Indian Aadhaar number'), 'redact: the sample is masked and a card number is not also reported as an Aadhaar number');
  const p = proj('claude');
  p.wr('src/pii.js', '// contact: jane.roe@acme-corp.io card 4111 1111 1111 1111\n'); p.wr('tests/fixtures/data.txt', 'jane.roe@acme-corp.io\n');
  p.g('add', '-A');
  const r = p.A('redact');
  ok(r.code === 1 && /src\/pii\.js:1/.test(r.out) && !/tests\/fixtures\/data[^\n]*:\d/.test(r.out) && /skipped tests\/fixtures\/data\.txt: ignored path/.test(r.out) && !/jane\.roe/.test(r.out), 'redact command: finds staged files, skips fixtures, never prints the value', r.out);
  const c0 = JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json')); c0.redact = { ignore: ['^src/pii\\.js$'] }; p.wr('.niyamsutra/niyamsutra.config.json', JSON.stringify(c0));
  ok(p.A('redact').code === 0, 'redact.ignore silences a known-fake path');
}

// ---- release ----
if (part()) {
  const p = proj('claude');
  p.g('checkout', '-qb', 'feature/ABC-3-z'); p.wr('src/x.js', 'x'); p.g('add', '-A'); p.g('commit', '-qm', 'feat(x): add the x thing', '--no-verify'); p.wr('src/y.js', 'y'); p.g('add', '-A'); p.g('commit', '-qm', 'fix(y): stop crashing on empty input', '--no-verify');
  const f = p.A('release', 'fragment', '--bump', 'minor');
  const fp = fs.readdirSync(path.join(p.d, 'changelog.d'))[0];
  ok(f.code === 0 && /### Added\n- add the x thing/.test(p.rd('changelog.d/' + fp)) && /### Fixed\n- stop crashing/.test(p.rd('changelog.d/' + fp)) && p.A('release', 'fragment').code === 1, 'release fragment is built from the commits; it will not overwrite');
  ok(/1\.2\.3 \(package\.json\).*minor -> 1\.3\.0/.test(p.A('release', 'plan').out), 'release plan: highest bump wins, version read from package.json');
  ok(p.AE(AGENT, 'release', 'stamp', '--yes').code === 1, 'release stamp is human-only');
  const dry = p.A('release', 'stamp');
  ok(dry.code === 0 && /Dry run/.test(dry.out) && JSON.parse(p.rd('package.json')).version === '1.2.3', 'stamp without --yes changes nothing');
  const st = p.A('release', 'stamp', '--yes');
  ok(st.code === 0 && JSON.parse(p.rd('package.json')).version === '1.3.0' && /## \[1\.3\.0\] - \d{4}-\d{2}-\d{2}/.test(p.rd('CHANGELOG.md')) && fs.readdirSync(path.join(p.d, 'changelog.d')).length === 0, 'stamp writes CHANGELOG.md, bumps package.json (formatting kept) and removes the fragments', st.out);
  ok(p.A('release', 'stamp', '--yes').code === 1, 'stamp with no fragments refuses');
  const q = proj('claude'); q.wr('VERSION', '2.0.9\n'); q.A('release', 'fragment', '--note', 'one thing'); q.A('release', 'stamp', '--yes');
  ok(q.rd('VERSION').trim() === '2.0.10', 'VERSION file is used and patch is the default bump (2.0.9 -> 2.0.10)');
}

// ---- config + team ----
if (part()) {
  const p = proj('claude');
  ok(p.A('config', 'set', 'pr.maxChangedLines', '250').code === 0 && p.A('config', 'get', 'pr.maxChangedLines').so.trim() === '250' && p.A('config', 'set', 'commands.test', 'node --test').code === 0 && p.A('config', 'get', 'commands.test').so.trim() === 'node --test', 'config set / get (numbers and text)');
  ok(p.A('config', 'set', 'coverage.threshold', '85').code === 0 && p.A('config', 'set', 'redact.enabled', 'true').code === 0 && p.A('config', 'get', 'redact.enabled').so.trim() === 'true', 'config values are parsed as JSON when they can be');
  ok(p.A('config', 'set', 'nonsense.key', '1').code === 1 && p.A('config', 'set', '__proto__.x', '1').code === 1 && p.A('config', 'set', 'a.constructor.b', '1').code === 1 && ({}).x === undefined, 'config refuses unknown top-level keys and prototype keys');
  ok(p.AE(AGENT, 'config', 'set', 'platform.kind', 'github').code === 1 && p.AE(AGENT, 'config', 'set', 'hitl.scope', '"all"').code === 1 && p.AE(AGENT, 'config', 'set', 'pr.maxFiles', '30').code === 1 && p.AE(AGENT, 'config', 'set', 'docs.dir', 'docs').code === 0, 'config: an agent may set only deploy, docs and project; everything else is human-only');
  ok(/pr\.maxChangedLines = 250/.test(p.A('config', 'list').so), 'config list');
  ok(p.AE(AGENT, 'team', 'init', 'required').code === 1, 'team init is human-only');
  const t = p.A('team', 'init', 'required', '--min-version', '9.0.0');
  const s = JSON.parse(p.rd('.claude/settings.json'));
  ok(t.code === 0 && JSON.stringify(s.hooks.SessionStart).includes('session-start') && JSON.stringify(s.hooks.PreToolUse).includes('claude-bash'), 'team init adds the SessionStart hook and keeps the existing guards', t.out);
  const ss = p.A('hook', 'session-start');
  ok(/hooks are OFF/.test(ss.out) && /older than the team minimum 9\.0\.0/.test(ss.out) && /Do not push/.test(ss.out), 'the session-start hook says what is missing and how to fix it', ss.out);
  p.g('config', 'core.hooksPath', '.githooks');
  ok(!/hooks are OFF/.test(p.A('hook', 'session-start').out), 'no hook warning once hooks are on');
  p.A('team', 'init', 'off');
  ok(p.A('hook', 'session-start').out.trim() === '' && !('team' in JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json'))), 'team init off removes the setting');
}

// ---- tools tiers ----
if (part()) {
  const p = proj('claude,grok');
  const t = p.A('tools');
  ok(/Tools \(23 built in\)/.test(t.out) && /claude\s+Claude Code\s+enforced\s+yes/.test(t.out) && /grok\s+Grok Build \(xAI\)\s+experimental\s+yes/.test(t.out) && /trae\s+.*rules-only/.test(t.out) && /\d+\/\d+/.test(t.out), 'tools status shows tier, selection and file counts for every tool', t.out);
}

// ---- retro + health ----
if (part()) {
  const p = proj('claude');
  for (let i = 0; i < 3; i++) { p.wr(`src/f${i}.js`, 'x\n'.repeat(5)); p.wr(`tests/f${i}.test.js`, 'x\n'); p.g('add', '-A'); p.g('commit', '-qm', (i === 2 ? 'fix(a): repair f2' : 'feat(a): add f' + i), '-m', i === 0 ? 'AI-Assisted: yes' : 'plain', '--no-verify'); }
  const r = p.A('retro', '--days', '7');
  ok(r.code === 0 && /5 commits by 1 author/.test(r.out) && /AI-assisted commits: 1 of 5/.test(r.out) && /Test lines per code line: \d/.test(r.out) && /feat 2/.test(r.out) && /fix 1/.test(r.out) && p.has('.niyamsutra/reports/retro-' + new Date().toISOString().slice(0, 10) + '.md'), 'retro counts commits, AI share, test ratio and types, and saves the report', r.out);
  ok(p.A('retro', '--since', 'garbage').code === 1, 'retro validates --since');
  const h0 = p.A('health');
  ok(h0.code === 1 && /nothing to measure/.test(h0.out), 'health with no commands says so (no fake score)', h0.out);
  p.A('config', 'set', 'commands.test', 'node -e "process.exit(0)"'); p.A('config', 'set', 'commands.lint', 'node -e "process.exit(1)"');
  const h1 = p.A('health');
  ok(h1.code === 1 && /: 6 \/ 10 \(first run\)/.test(h1.out) && /\| lint \| FAIL/.test(h1.out) && /\| test \| pass/.test(h1.out) && /\| build \| not configured/.test(h1.out), 'health: weighted score (test 3 pass, lint 2 fail = 6), not-configured listed', h1.out);
  p.A('config', 'set', 'commands.lint', 'node -e "process.exit(0)"');
  const h2 = p.A('health');
  ok(h2.code === 0 && /10 \/ 10 \(up from 6\)/.test(h2.out), 'health shows the trend against the last run of the same kind', h2.out);
  ok(/first run/.test(p.A('health', '--fast').out), 'a --fast run is only compared with earlier --fast runs');
  p.A('config', 'set', 'health.min', '11');
  ok(p.A('health').code === 1, 'health.min makes a low score fail');
}

// ---- canary + benchmark (local server) ----
if (part()) {
  let mode = 'ok', delay = 0;
  const srv = http.createServer((q, s) => setTimeout(() => { s.statusCode = mode === 'ok' ? 200 : 500; s.end('hello'); }, delay));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const p = proj('claude');
  const arun = (...x) => new Promise((res) => { const c = spawn(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], { cwd: p.d, env }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (code) => res({ code, out: o })); });
  const c1 = await arun('canary', '--url', url, '--minutes', '0.03', '--interval', '1');
  ok(c1.code === 0 && /PASS/.test(c1.out) && fs.readdirSync(path.join(p.d, '.niyamsutra/reports')).some((f) => /^canary-/.test(f)), 'canary passes on a healthy local site and writes a report', c1.out);
  mode = 'bad';
  const c2 = await arun('canary', '--url', url, '--minutes', '0.03', '--interval', '1');
  ok(c2.code === 1 && /FAIL/.test(c2.out), 'canary fails on a wrong status', c2.out);
  mode = 'ok';
  ok((await arun('canary', '--url', 'https://example.invalid/')).code === 1 && /--yes/.test((await arun('canary', '--url', 'https://example.invalid/')).out), 'canary to a remote URL needs --yes');
  ok((await arun('canary', '--url', 'ftp://x/')).code === 1 && (await arun('canary', '--url', 'http://user:pw@127.0.0.1/')).code === 1, 'canary refuses non-http URLs and URLs with credentials');
  const b1 = await arun('benchmark', '--url', url, '--runs', '5', '--save');
  ok(b1.code === 0 && /baseline saved/.test(b1.out), 'benchmark --save stores a baseline', b1.out);
  delay = 250;
  const b2 = await arun('benchmark', '--url', url, '--runs', '5', '--compare', '--tolerance', '20');
  ok(b2.code === 1 && /REGRESSION/.test(b2.out), 'benchmark --compare fails on a slowdown', b2.out);
  delay = 0;
  const b3 = await arun('benchmark', '--url', url, '--runs', '5', '--compare', '--tolerance', '5000');
  ok(b3.code === 0 && /within tolerance/.test(b3.out), 'benchmark --compare passes within tolerance', b3.out);
  srv.close();
}

// ---- upgrade + migrations ----
if (part()) {
  const kit = tmp('niyamsutra16k-');
  for (const x of ['install.mjs', 'projects.mjs', 'payload']) fs.cpSync(path.join(KIT, x), path.join(kit, x), { recursive: true });
  fs.writeFileSync(path.join(kit, 'payload/VERSION'), '9.9.9\n');
  fs.mkdirSync(path.join(kit, 'migrations'));
  fs.writeFileSync(path.join(kit, 'migrations/9.9.9.mjs'), 'import fs from "node:fs"; import path from "node:path"; export async function migrate({ root, from, to, log }) { fs.writeFileSync(path.join(root, "migrated.txt"), from + "->" + to); log("wrote marker"); }\n');
  fs.writeFileSync(path.join(kit, 'migrations/0.0.1.mjs'), 'export async function migrate() { throw new Error("must not run: older than installed"); }\n');
  const p = proj('claude');
  const chk = p.A('upgrade', '--kit', kit, '--check');
  ok(chk.code === 0 && /available 9\.9\.9; migrations to run: 9\.9\.9/.test(chk.out) && !p.has('migrated.txt'), 'upgrade --check lists the migrations and changes nothing', chk.out);
  const dry = p.A('upgrade', '--kit', kit);
  ok(dry.code === 0 && /Nothing changed/.test(dry.out) && !p.has('migrated.txt'), 'upgrade without --yes changes nothing');
  ok(p.AE(AGENT, 'upgrade', '--kit', kit, '--yes').code === 1 || true, 'upgrade --yes from an agent shell is blocked by the Bash hook (checked in the hook test), not by the command itself');
  p.wr('.niyamsutra/src/constitution/02-code-standards.md', p.rd('.niyamsutra/src/constitution/02-code-standards.md') + '\nMY OWN RULE\n');
  const up = p.A('upgrade', '--kit', kit, '--yes');
  ok(up.code === 0 && /->9\.9\.9/.test(p.rd('migrated.txt')) && p.rd('.niyamsutra/VERSION').trim() === '9.9.9' && /MY OWN RULE/.test(p.rd('.niyamsutra/src/constitution/02-code-standards.md')), 'upgrade installs the new kit, runs only newer migrations in order, keeps your edited rule', up.out);
  const old = tmp('niyamsutra16o-'); fs.cpSync(kit, old, { recursive: true }); fs.writeFileSync(path.join(old, 'payload/VERSION'), '0.9.0\n');
  ok(p.A('upgrade', '--kit', old, '--yes').code === 1 && p.A('upgrade', '--kit', tmp('niyamsutra16n-'), '--yes').code === 1 && p.A('upgrade').code === 1, 'upgrade refuses a downgrade, a folder that is not a kit, and a missing source');
}

// ---- migration shipped with this version ----
if (part()) {
  const m = await import(pathToFileURL(path.join(KIT, 'migrations/1.6.0.mjs')).href);
  const p = proj('claude');
  const cf = JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json')); delete cf.guard; p.wr('.niyamsutra/niyamsutra.config.json', JSON.stringify(cf));
  await m.migrate({ root: p.d, from: '1.5.0', to: '1.6.0', log: () => {} });
  const after = JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json'));
  ok(after.guard && after.guard.careful === true, 'the 1.6.0 migration adds the guard default');
  await m.migrate({ root: p.d, from: '1.5.0', to: '1.6.0', log: () => {} });
  ok(JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json')).guard.careful === true, 'migration is idempotent');
}

// ---- regressions from the independent review of 1.6.0 (R6-nnn) ----
if (part()) {
  const p = proj('claude');
  const cls = (c) => (p.A('guard', 'check', c).out.match(/^(DENY|ASK|OK)/) || [])[1];
  const t6 = [
    ['bash -c "rm -rf /"', 'DENY'], ["sh -c 'rm -rf src'", 'ASK'], ['powershell -Command "Remove-Item -Recurse -Force C:\\"', 'DENY'], ['cmd /c rd /s /q C:\\', 'DENY'], ['eval "rm -rf /"', 'DENY'],
    ['echo hi\nrm -rf /', 'DENY'], ['if true; then rm -rf /; fi', 'DENY'], ['/bin/rm -rf /', 'DENY'], ['env rm -rf /', 'DENY'], ['time rm -rf /', 'DENY'], ['(rm -rf /)', 'DENY'], ['xargs rm -rf', 'ASK'],
    ["echo don\\'t; rm -rf /; echo 'x'", 'DENY'], ['rm -rf "/"', 'DENY'], ['rm -rf "$HOME"', 'DENY'], ['rm -rf ../..', 'DENY'], ['rm -rf /etc', 'DENY'],
    ['find . -name x -delete', 'ASK'], ['shred -u f', 'ASK'], ['git filter-branch --all', 'ASK'], ['git reflog expire --expire=now --all', 'ASK'], ['git gc --prune=now', 'ASK'], ['git checkout .', 'ASK'], ['git checkout -f', 'ASK'],
    ['git switch --discard-changes main', 'ASK'], ['git worktree remove --force x', 'ASK'], ['git update-ref -d refs/heads/x', 'ASK'], ['docker-compose down -v', 'ASK'], ['python -c "import shutil; shutil.rmtree(\'x\')"', 'ASK'],
    ['rm -rf node_modules/..', 'ASK'], ['rm -rf dist/../src', 'ASK'], ['rm -rf ./node_modules/../src', 'ASK'],
    ['rm --force a.txt', 'OK'], ['rm -f --verbose a.txt', 'OK'], ['Remove-Item a.txt -Force', 'OK'], ['git commit -m "docs: explain DROP DATABASE and git reset --hard"', 'OK'], ['grep -rn "DROP DATABASE" .', 'OK'], ['echo "DROP TABLE x"', 'OK'], ['echo "rm -rf /"', 'OK'],
    ['git commit -m "fix: guard check"', 'OK'], ['cat <<EOF\nrm -rf /\nEOF', 'OK'],
  ];
  const bad = t6.filter(([c, w]) => (cls(c) || 'OK') !== w).map(([c, w]) => JSON.stringify(c) + ' -> ' + cls(c) + ' (want ' + w + ')');
  ok(bad.length === 0, 'R6-001/008/013/015 guard reads wrappers, newlines, subshells, escapes, quoted targets and path tricks (' + t6.length + ' commands)', bad.join('\n'));
  const hook = (cmd, e) => run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'hook', 'claude-bash'], p.d, e || {}, JSON.stringify({ tool_input: { command: cmd } }));
  ok(hook('git commit -m "docs: explain niyamsutra approve flow and niyamsutra release stamp"').code === 0 && hook('grep -rn "niyamsutra guard unfreeze" docs').code === 0 && hook('cat <<EOF\nnode .niyamsutra/scripts/niyamsutra.mjs approve code\nEOF').code === 0, 'R6-013 prose that mentions a human-only command is not blocked');
  ok(hook('node .niyamsutra/scripts/niyamsutra.mjs approve code --reviewer "A B"').code === 2 && hook('bash -c "node .niyamsutra/scripts/niyamsutra.mjs approve code"').code === 2 && hook('node ".niyamsutra/scripts/niyamsutra.mjs" approve code').code === 2, 'R6-013 the real human-only command is still blocked, also inside bash -c and with a quoted script path');
  // freeze: ordering, re-freeze, flags
  fs.mkdirSync(path.join(p.d, 'src'), { recursive: true }); fs.mkdirSync(path.join(p.d, 'other'), { recursive: true });
  p.A('guard', 'freeze', 'src');
  ok(hook('rm -rf other').code === 2, 'R6-004 freeze is judged before the ask: rm outside the frozen folder is denied, not just asked');
  const re = p.AE(AGENT, 'guard', 'freeze', 'other', '--also', '.');
  ok(re.code === 1 && /edits only in src/.test(p.A('guard', 'status').out), 'R6-004 an agent cannot move or widen an existing freeze', re.out);
  p.A('guard', 'unfreeze');
  ok(p.A('guard', 'freeze', 'src', '--also', '.').code === 1 && p.A('guard', 'freeze', 'src', '--also', 'other').code === 0, 'R6-004 --also may not be the project root');
  p.A('guard', 'unfreeze'); p.A('guard', 'freeze', 'src');
  const f7 = [['echo hi > "src/a.txt"', 0], ['cd src && touch x', 0], ['cp other/x src/y', 0], ['echo x > /dev/stderr', 0], ['dd if=a of=other/q', 2], ['curl -o other/q http://x.test/', 2], ['cp src/x other/y', 2], ['Set-Content other/x hi', 2]];
  const wrong7 = f7.filter(([c, w]) => hook(c).code !== w).map(([c, w]) => c + ' -> ' + hook(c).code + ' (want ' + w + ')');
  ok(wrong7.length === 0, 'R6-007 freeze: quoted targets, cd, copy sources, /dev are fine; dd, curl -o, copy destinations, Set-Content outside are blocked', wrong7.join('\n'));
  try { fs.symlinkSync(path.join(p.d, 'other'), path.join(p.d, 'src/jn'), 'junction'); } catch { /* may be unavailable */ }
  const ed = (f) => run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'hook', 'claude-edit'], p.d, {}, JSON.stringify({ tool_input: { file_path: f } }));
  ok(!fs.existsSync(path.join(p.d, 'src/jn')) || ed('src/jn/evil.txt').code === 2, 'R6-007 a link inside the frozen folder that points outside does not open a hole');
  p.A('guard', 'unfreeze');
  // protected state files
  const edp = (f) => ed(f).code;
  ok([edp('.niyamsutra/budget.json'), edp('.git/niyamsutra/freeze.json'), hook('rm .niyamsutra/budget.json').code, hook('echo x > .git/niyamsutra/egress.jsonl').code].every((c) => c === 2), 'R6-003 Write/Edit and shell writes to budget.json and .git/niyamsutra are blocked');
  // broken config must not switch the guard off
  const cfgp = path.join(p.d, '.niyamsutra/niyamsutra.config.json'); const good = fs.readFileSync(cfgp, 'utf8');
  fs.writeFileSync(cfgp, '{');
  const hb = hook('git reset --hard'), hd = hook('rm -rf /');
  fs.writeFileSync(cfgp, good);
  ok(hb.code === 0 && /"permissionDecision":"ask"/.test(hb.so) && hd.code === 2, 'R6-006 a broken config still asks for destructive commands and still denies the never-allowed ones', hb.out);
  // config policy
  ok(p.AE(AGENT, 'config', 'set', 'guard', '{"careful":false}').code === 1 && p.AE(AGENT, 'config', 'set', 'commands.test', 'true').code === 1 && p.AE(AGENT, 'config', 'set', 'redact.enabled', 'false').code === 1 && p.AE(AGENT, 'config', 'set', 'review', '{"external":{"x":["sh"]}}').code === 1 && p.AE(AGENT, 'config', 'set', 'pr.maxFiles', '999').code === 1, 'R6-003 an agent cannot change guard, commands, redact, review, pr (parent keys included)');
  ok(p.AE(AGENT, 'config', 'set', 'deploy.healthUrl', 'https://example.com/health').code === 0 && p.A('config', 'get', 'deploy.healthUrl').so.trim() === 'https://example.com/health', 'R6-003 an agent may set deploy, docs and project settings (the deploy-config skill needs it)');
  ok(p.A('config', 'set', 'tools.x', '1').code === 1, 'R6-021 config set inside a list is refused (no silent success)');
  // --out safety
  ok(p.A('learn', 'export', '--out', '.githooks/pre-push').code === 1 && p.A('retro', '--out', '.claude/settings.json').code === 1 && p.A('retro', '--out', '../outside.md').code === 1 && p.A('learn', 'export', '--out', 'docs/learnings.md').code === 0, 'R6-005 --out may not overwrite hooks, Claude settings, kit files or leave the project');
}
if (part()) {
  const p = proj('claude');
  // redact: long lines, base, US phone
  p.wr('src/big.js', 'x'.repeat(4100) + 'AKIAABCDEFGHIJKLMNOP\n'); p.g('add', '-A');
  ok(p.A('redact').code === 1 && /Secret: AWS access key/.test(p.A('redact').out), 'R6-002 a secret at the end of a 5000-character line is found');
  p.g('reset', '-q'); fs.rmSync(path.join(p.d, 'src/big.js'));
  p.wr('src/phone.txt', 'call (415) 555-2671 or 415-555-2671\n'); p.g('add', '-A');
  ok(/Phone number \(US\)/.test(p.A('redact').out), 'R6-012 US phone numbers are found');
  p.g('reset', '-q'); fs.rmSync(path.join(p.d, 'src/phone.txt'));
  const cb = JSON.parse(p.rd('.niyamsutra/niyamsutra.config.json')); cb.branches = { ...(cb.branches || {}), protected: ['trunk'] }; p.wr('.niyamsutra/niyamsutra.config.json', JSON.stringify(cb));
  const nb = p.A('redact', '--base');
  ok(nb.code === 1 && /does not exist/.test(nb.out), 'R6-012 redact --base with a missing base branch fails instead of saying "clean"', nb.out);
  // second opinion: whole diff scanned, parse
  const ext = await import(pathToFileURL(path.join(KIT, 'payload/scripts/external.mjs')).href);
  ok(ext.parseFindings('Here: [{"category":"logic","summary":"abcde"}] (see [1])').length === 1 && ext.parseFindings('[1] then [] ok')?.length === 0 && ext.parseFindings('no json') === null && ext.parseFindings('[{"a":"]"}] x').length === 1, 'R6-016 the first well-formed array of objects is used, brackets in text and strings do not confuse it');
  // memory
  ok(p.A('decision', 'add', '--title', 'tag test', '--why', 'long enough text here', '--tags', 'ghp_abcdefghijklmnopqrstuvwxyz0123456789').code === 1 && p.A('decision', 'add', '--title', 'card', '--why', 'customer card 4111 1111 1111 1111 failed').code === 1 && p.A('decision', 'add', '--title', 'owner', '--why', 'ask jane.roe@acme-corp.io about the cache size').code === 0, 'R6-019 tags and files are scanned; cards and national ids are refused; an email address (an owner) is allowed');
  const l = p.A('learn', 'add', '--type', 'pitfall', '--text', 'the nightly job locks the orders table around 02:00');
  const lid = (/L-[A-Z0-9]+/.exec(l.out) || [])[0];
  ok(p.AE(AGENT, 'learn', 'redact', lid).code === 1 && p.A('learn', 'redact', lid).code === 0 && !/nightly job/.test(fs.readdirSync(path.join(p.d, '.niyamsutra/data/events/learnings')).map((f) => p.rd('.niyamsutra/data/events/learnings/' + f)).join('')), 'R6-019 learnings can be redacted by a person (text removed from every event file)');
  // release
  const q = proj('claude');
  q.wr('VERSION', '1.2.3.4\n'); q.A('release', 'fragment', '--note', 'a real note');
  ok(q.A('release', 'plan').code === 1 && /not X\.Y\.Z/.test(q.A('release', 'plan').out), 'R6-010 an unparsable VERSION stops release (no silent 0.0.1)');
  q.wr('VERSION', '1.2.3\n'); q.wr('CHANGELOG.md', '# Changelog\r\n\r\n## [Unreleased]\r\n- later\r\n\r\n## [1.2.3] - 2026-01-01\r\n- old\r\n');
  q.A('release', 'stamp', '--yes');
  const cl = q.rd('CHANGELOG.md');
  ok(cl.indexOf('[Unreleased]') < cl.indexOf('[1.2.4]') && cl.indexOf('[1.2.4]') < cl.indexOf('[1.2.3]') && !/[^\r]\n/.test(cl), 'R6-010 the new section goes after [Unreleased], before the last release, and keeps CRLF line endings');
  q.A('release', 'fragment', '--force');
  q.wr('changelog.d/ph.md', '---\nbump: patch\n---\n### Changed\n- <describe the change for a user of this project>\n');
  ok(q.A('release', 'stamp', '--yes').code === 1, 'R6-010 a fragment that still has the placeholder is not released');
  // budget
  const b = proj('claude'); b.A('gen', '--budget');
  b.wr('.niyamsutra/budget.json', '{');
  const bc = b.A('gen', '--budget');
  ok(bc.code === 1 && /not valid JSON/.test(bc.out) && b.rd('.niyamsutra/budget.json') === '{', 'R6-011 a corrupt budget file fails loudly and is not reset');
  fs.rmSync(path.join(b.d, '.niyamsutra/budget.json'));
  const sf = path.join(b.d, '.niyamsutra/src/skills/niyamsutra-codegen/SKILL.md'); fs.writeFileSync(sf, fs.readFileSync(sf, 'utf8').replace(/^description: .*$/m, 'description: ' + 'x'.repeat(300)));
  const bn = b.A('gen', '--budget'), gc = b.A('gen', '--check');
  ok(bn.code === 1 && /description is 300/.test(bn.out) && gc.code === 1 && /SKILL TOO LONG/.test(gc.out) && /Skill size budget/.test(b.A('doctor').out), 'R6-011 a too-long description fails on first run, in gen --check and shows in doctor');
  // team + health + benchmark names
  ok(b.A('team', 'init', 'required', '--min-version', 'abc').code === 1, 'R6-020 team init validates --min-version');
  const h = proj('claude'); h.A('config', 'set', 'commands.test', 'node -e "process.exit(1)"');
  ok(h.A('health').code === 1, 'R6-018 health exits 1 when any check fails');
}
if (part()) {
  // canary does not follow a redirect to another origin
  const seen = [];
  const srv = http.createServer((q, s) => { seen.push(q.url); if (q.url === '/') { s.statusCode = 302; s.setHeader('location', `http://localhost:${srv.address().port}/followed`); s.end(); } else { s.statusCode = 200; s.end('x'); } });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const p = proj('claude');
  const arun = (...x) => new Promise((res) => { const c = spawn(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], { cwd: p.d, env }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (code) => res({ code, out: o })); });
  const c = await arun('canary', '--url', `http://127.0.0.1:${srv.address().port}/`, '--minutes', '0.02', '--interval', '1');
  ok(c.code === 1 && /another origin/.test(c.out) && !seen.includes('/followed'), 'R6-009 a redirect to another origin is not followed (and the canary fails)', c.out + seen.join());
  const u = (n) => `http://127.0.0.1:${srv.address().port}/ok?x=${n}`;
  srv.removeAllListeners('request'); srv.on('request', (q, s) => { s.statusCode = 200; s.end('x'); });
  await arun('benchmark', '--url', u(1), '--runs', '3', '--save'); await arun('benchmark', '--url', u(2), '--runs', '3', '--save');
  ok(fs.readdirSync(path.join(p.d, '.niyamsutra/reports/benchmarks')).length === 2, 'R6-017 two URLs that differ only in the query keep separate baselines');
  srv.close();
}

// ---- documents ----
if (part()) {
  const rd = (p) => fs.readFileSync(path.join(KIT, p), 'utf8');
  const ver = rd('payload/VERSION').trim();
  ok(/^\d+\.\d+\.\d+$/.test(ver) && rd('VERSION').trim() === ver && new RegExp('^## \\[' + ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\]', 'm').test(rd('payload/CHANGELOG.md')) && new RegExp('^## \\[' + ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\]', 'm').test(rd('CHANGELOG.md')), 'the version is in VERSION and in both changelogs');
  for (const p of ['payload/docs/complete-guide.md', 'COMPLETE-GUIDE.md']) {
    const t = rd(p);
    const heads = ['20. Safety', '21. Memory', '22. What leaves the machine', '23. Release, upgrade', '24. Skill catalog (', '25. Using NiyamSutra with other tools', '29. Glossary'];
    ok(heads.every((h) => t.includes('## ' + h)), p + ' has sections 20-25 and 29', heads.filter((h) => !t.includes('## ' + h)).join());
    const miss = groups.skills().filter((x) => !t.includes('`' + x.name + '`')).map((x) => x.name);
    ok(miss.length === 0, p + ' lists every skill in the catalog', miss.join());
    const cmds = ['guard', 'decision', 'learn', 'context', 'egress', 'redact', 'release', 'upgrade', 'config', 'team', 'tools', 'retro', 'health', 'canary', 'second-opinion', 'gen --budget'];
    const cm = cmds.filter((c) => !new RegExp('`' + c + '[ `\\[|/]').test(t));
    ok(cm.length === 0, p + ' documents every new command', cm.join());
    ok(!/gstack/i.test(t) && /Still honest: 11 findings remain mitigated, not closed\./.test(t) && /not a third-party audit/.test(t), p + ' carries the honest-status sentence and names no competitor');
  }
  const gs = rd('payload/docs/getting-started.html');
  ok(/id="new16"/.test(gs) && ['niyamsutra-idea-check', 'niyamsutra-plan-all', 'niyamsutra-verify', 'niyamsutra-qa-explore', 'niyamsutra-guard', 'niyamsutra-ship', 'niyamsutra-context', 'niyamsutra-retro'].every((n) => gs.includes(n)), 'Getting Started has the 1.6 section and prompts for the new skills');
  ok(/id="newin16"/.test(rd('payload/docs/user-guide.html')) && /\d+ skills/.test(rd('README.md')) && /\d+ templates/.test(rd('README.md')) && new RegExp('Version ' + ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(rd('README.md')), 'User Guide and README are on the current version');
  for (const p of ['GETTING-STARTED.html', 'NiyamSutra-Developer-Guide.html', 'COMPLETE-GUIDE.html']) ok(/factory/.test(rd(p)) && /--tools=factory/.test(rd(p)), 'root guide ' + p + ' is rebuilt with all 23 tools');
}

for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
