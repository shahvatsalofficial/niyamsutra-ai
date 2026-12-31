// Every block message has a help entry and every entry has a message; a blocked user gets an anchor that exists; no secret is printed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';
import { ENTRIES, PAGE, HEADING, page, tag, gateEntry } from '../../payload/scripts/messages.mjs';
import { link, terms, GLOSSARY } from '../../tools/check-docs.mjs';

const md = path.join(root, 'documents/niyamsutra', PAGE + '.md');
// the committed page is the module's text plus the glossary links every guide carries
const guide = () => link(page(), terms(fs.readFileSync(path.join(root, 'documents/niyamsutra', GLOSSARY), 'utf8')));
if (process.argv.includes('--write')) { fs.writeFileSync(md, guide()); console.log('wrote ' + md); process.exit(0); }
if (planted) ENTRIES.splice(0, 1); // the human-only entry goes missing

const dir = path.join(root, 'payload/scripts');
const src = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'messages.mjs').map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const all = (re) => [...src.matchAll(re)].map((m) => m[m.length - 1]);

// message -> entry. Guard reasons reach the user with a "guard:" prefix, install-guard ones with "install guard:".
const blocks = [...all(/\bblock\((['`])((?:\\.|(?!\1)[^\\])*)\1/g), ...all(/level: 'deny', why: (['`])((?:\\.|(?!\1)[^\\])*)\1/g).map((w) => 'guard: ' + w), ...all(/level: 'ask', why: (['`])((?:\\.|(?!\1)[^\\])*)\1/g).map((w) => 'guard (careful): ' + w)];
ok(blocks.length > 40, 'block messages found: ' + blocks.length);
for (const m of blocks) ok(tag(m).includes('help NS-'), 'no help entry for: ' + m.slice(0, 80));
for (const m of ['records a HUMAN decision', 'approve needs a real terminal', 'commit message must match', 'this commit changes files outside', 'gate checks the CHECKED-OUT branch', 'auto-updated but are not committed', 'report is required']) ok(src.includes(m) && tag(m).includes('help NS-'), 'no help entry for: ' + m);
const gateSrc = fs.readFileSync(path.join(dir, 'gate.mjs'), 'utf8');
const inGate = (re) => [...gateSrc.matchAll(re)].map((m) => m[1]);
const checks = [...new Set([...inGate(/\badd\('([a-z-]+)(?::'[^,]*|')?,/g), ...inGate(/\breport\('([a-z-]+)',/g)])];
ok(checks.length > 20, 'gate checks found: ' + checks.length);
for (const c of checks) ok(gateEntry(c), 'gate check without a help entry: ' + c);
// entry -> message
const text = src.replace(/\\(['`])/g, '$1');
for (const x of ENTRIES) ok(x.gate ? checks.includes(x.gate) : x.re.test(text), 'help entry without a message: ' + x.id);
ok(new Set(ENTRIES.map((x) => x.id)).size === ENTRIES.length, 'ids are unique');

const have = fs.existsSync(md) ? fs.readFileSync(md, 'utf8').replace(/\r\n/g, '\n') : '';
ok(have === guide(), `${PAGE}.md matches the module (node tests/accept/error-help.mjs --write)`);
ok(['.github/CODEOWNERS', '.github/pull_request_template.md'].every((f) => fs.readFileSync(path.join(root, f), 'utf8').includes('vatsalshah-ai')), 'the reviewer is in CODEOWNERS and the PR template');

// three real blocks: the printed anchor must exist on the page
const r = fixtureRepo();
try {
  const secret = 'ghp_' + 'abcd'.repeat(9);
  const hook = (kind, input) => spawnSync(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', 'hook', kind], { cwd: r.dir, encoding: 'utf8', input: JSON.stringify({ tool_input: input }) });
  const samples = {
    'human-only': r.run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', 'approve', 'code'], { CLAUDECODE: '1' }),
    'guard deny': hook('claude-bash', { command: 'git push --force origin main' }),
    'protected file': hook('claude-edit', { file_path: '.niyamsutra/niyamsutra.config.json' }),
    'guard with a secret': hook('claude-bash', { command: 'rm -rf /srv/' + secret }),
  };
  r.put('k.js', `const k = "${secret}";\n`); r.git('add', '-A');
  samples['gate fail'] = r.ns('gate', '--staged');
  for (const [name, x] of Object.entries(samples)) {
    const out = x.stdout + x.stderr, a = /help (NS-[A-Z0-9-]+): \S+#(ns-[a-z0-9-]+)/.exec(out);
    ok(a && a[2] === a[1].toLowerCase() && page().includes(`### ${a[1]}\n`), `${name}: prints an anchor that exists: ${out.slice(0, 300)}`);
    ok(!out.includes(secret), name + ': no secret value is printed');
  }
  const off = r.ns('explain', 'ns-human-only');
  ok(off.status === 0 && /Windows:/.test(off.stdout) && /Linux:/.test(off.stdout), 'explain works offline in the installed project: ' + off.stdout + off.stderr);
} finally { r.remove(); }
docs(HEADING, PAGE);
done('error-help');
