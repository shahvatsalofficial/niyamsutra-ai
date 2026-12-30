// Default commands work with sockets blocked; only net.mjs opens connections; stale data warns; the docs list every call.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { ok, done, docs, planted, fixtureRepo, root } from './_lib.mjs';
import { freshness, bundle, openBundle } from '../../payload/scripts/net.mjs';

const dir = path.join(root, 'payload/scripts');
const sources = fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.mjs')).map((f) => [f.replace(/\\/g, '/'), fs.readFileSync(path.join(dir, f), 'utf8')]);
if (planted) sources.push(['planted.mjs', "await fetch('https://example.com');"]);
const direct = sources.filter(([f, s]) => f !== 'net.mjs' && /(?<![.\w])fetch\s*\(\s*[\w`'"(]|\bhttps?\.(request|get)\s*\(|from 'node:https'|\bnet\.(connect|createConnection)\s*\(/.test(s.replace(/^\s*\/\/.*$/gm, '')));
ok(!direct.length, 'only net.mjs opens a connection: ' + direct.map(([f]) => f).join(', '));

const log = path.join(os.tmpdir(), `ns-block-${process.pid}`);
const env = { BLOCK_LOG: log, NODE_OPTIONS: `--import ${pathToFileURL(path.join(root, 'tests/accept/_block-sockets.mjs')).href}`, HTTPS_PROXY: 'http://127.0.0.1:9' };
const r = fixtureRepo(['--no-ci']);
try {
  const blocked = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '');
  r.run(process.execPath, ['-e', "fetch('https://example.com').catch(() => {})"], env);
  ok(blocked().split('\n').some((h) => h === 'example.com'), 'the harness sees a connection that the program swallows');
  fs.rmSync(log, { force: true });
  r.put('package.json', '{"name":"x","dependencies":{"left-pad":"1.3.0"}}\n');
  r.put('package-lock.json', '{"lockfileVersion":3,"packages":{"node_modules/left-pad":{"version":"1.3.0"}}}\n');
  r.git('add', '-A'); r.git('commit', '-qm', 'chore: a dependency');
  for (const c of [['gate', '--fast'], ['security'], ['doctor'], ['eol'], ['intel'], ['vet', 'npm install left-pad'], ['leak'], ['fix'], ['agent-scan'], ['maturity'], ['modernize'], ['offline']]) {
    const x = r.run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', ...c], env);
    const out = x.stdout + x.stderr;
    ok([0, 1].includes(x.status) && !/BLOCKED_SOCKET|TypeError|ReferenceError|SyntaxError/.test(out), `${c[0]} completes offline (${x.status}): ${out.slice(-300)}`);
  }
  ok(!blocked(), 'no default command tried to connect: ' + blocked());
  ok(/nothing has left this machine/.test(r.ns('egress', 'list').stdout), 'and no receipt was written');
  const x = r.run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', 'intel', '--yes'], { ...env, NIYAMSUTRA_OFFLINE: '1' });
  ok(/offline mode/.test(x.stdout + x.stderr), 'offline mode stops an asked-for call');
  ok(!blocked(), 'offline mode opens no socket: ' + blocked());
  // the platform probe asks through gh: that call is recorded too (dead proxy, so nothing really leaves)
  r.git('remote', 'add', 'origin', 'https://github.com/example/example.git');
  r.run(process.execPath, ['-e', "import('./.niyamsutra/scripts/platform.mjs').then((m) => m.probe())"], { HTTPS_PROXY: 'http://127.0.0.1:1', HTTP_PROXY: 'http://127.0.0.1:1', GH_TOKEN: '', NIYAMSUTRA_OFFLINE: '' });
  ok(/gh api/.test(r.ns('egress', 'list').stdout), 'the platform probe writes a receipt');
} finally { r.remove(); fs.rmSync(log, { force: true }); }

const now = Date.parse('2026-12-30');
const f = Object.fromEntries(freshness({ intel: { fetchedAt: '2026-12-01' }, eol: { fetchedAt: '2026-12-29' } }, now).map((s) => [s.name, s]));
ok(f.intel.state === 'WARN' && f.intel.age === 29 && f.eol.state === 'OK' && freshness({}, now).every((s) => s.state === 'NOT_RUN'), 'stale data warns with its age; missing data is NOT_RUN');
const b = bundle({ eol: { fetchedAt: '2026-12-29' } }, '0.4.0', now);
ok(openBundle(JSON.stringify(b)).version === '0.4.0', 'a bundle opens');
let refused = false; try { openBundle(JSON.stringify({ ...b, data: { eol: { fetchedAt: '2027-01-01' } } })); } catch { refused = true; }
ok(refused, 'a changed bundle is refused');

const kinds = [...new Set(sources.flatMap(([, s]) => [...s.matchAll(/kind: '([a-z-]+)', (?:why|bytes)/g)].map((m) => m[1])))];
const page = fs.readFileSync(path.join(root, 'documents/niyamsutra/10-security-and-privacy.md'), 'utf8');
const missing = kinds.filter((k) => !page.includes(`| ${k} |`));
ok(kinds.length >= 9 && !missing.length, 'the privacy page lists every outbound call: ' + missing.join(', '));
docs('Offline and privacy', '10-security-and-privacy');
done('offline-trust');
