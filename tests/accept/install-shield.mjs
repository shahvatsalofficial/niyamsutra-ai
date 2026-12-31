// Install guard on recorded registry answers: malicious DENY, look-alike ASK, too new ASK, normal OK; unknown is never OK.
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { vetPackage, parseInstall, lookalike } from '../../payload/scripts/vet.mjs';

const now = Date.parse('2026-03-01T00:00:00Z');
const doc = (when, extra = {}, old = {}) => ({ 'dist-tags': { latest: '2.0.0' }, time: { '1.0.0': '2025-01-01T00:00:00Z', '2.0.0': when }, versions: { '1.0.0': old, '2.0.0': extra } });
const REG = { expresss: doc('2025-06-01T00:00:00Z'), fresh: doc('2026-02-27T00:00:00Z'), normal: doc('2025-06-01T00:00:00Z'), evil: doc('2025-06-01T00:00:00Z'), script: doc('2025-06-01T00:00:00Z', { scripts: { postinstall: 'node x' } }), lost: doc('2025-06-01T00:00:00Z', {}, { dist: { attestations: {} } }) };
const get = async (url, body) => {
  if (url.includes('osv')) return body.package.name === 'evil' ? { vulns: [{ id: 'MAL-2026-9' }] } : {};
  const d = REG[url.split('/').pop()];
  if (!d) throw new Error('registry.npmjs.org answered 404');
  return d;
};
const level = async (name, opt = {}) => (await vetPackage({ eco: 'npm', name, version: '' }, { get, now, ...opt })).level;
for (const [name, want] of [['evil', 'DENY'], ['expresss', 'ASK'], ['fresh', 'ASK'], ['normal', planted ? 'DENY' : 'OK'], ['script', 'ASK'], ['lost', 'ASK'], ['unheard-of', 'ASK']]) ok(await level(name) === want, `${name}: ${await level(name)}, wanted ${want}`);
ok(await level('normal', { get: null }) === 'ASK', 'offline is ASK, never OK');
ok(await level('normal', { get: async () => { throw new Error('down'); } }) === 'ASK', 'an unreachable registry is ASK');
ok(await level('fresh', { cooldownDays: 1 }) === 'OK', 'the cooldown is configurable');
ok(await level('evil', { get: null, malicious: ['npm:evil'] }) === 'DENY', 'a recorded malicious package is denied offline too');
ok(await level('fresh', { allow: ['fresh'] }) === 'OK', 'the allow list is honoured');
ok(lookalike('npm', 'lodahs') === 'lodash' && lookalike('pypi', 'reqeusts') === 'requests' && !lookalike('npm', 'lodash') && !lookalike('npm', 'my-own-thing'), 'look-alike names');
const names = (c) => parseInstall(c).map((p) => p.name).join(' ');
for (const [c, want] of [['npm i a b@1', 'a b'], ['npm ci', ''], ['npm install', ''], ['pnpm add -D @s/n', '@s/n'], ['yarn add x', 'x'], ['cd d && pip install -r r.txt y==1', 'y'], ['python -m pip install z', 'z'], ['uv pip install "f>=2"', 'f'], ['cargo add serde', 'serde'], ['gem install rails', 'rails'], ['composer require a/b', 'a/b'], ['go get github.com/a/b@v1', 'github.com/a/b'], ['dotnet add package P --version 1', 'P'], ['npx -y tool@1 arg', 'tool'], ['echo npm install evil', '']]) ok(names(c) === want, `${c}: "${names(c)}"`);

const r = fixtureRepo();
try {
  const send = (command) => r.run(process.execPath, ['--input-type=module', '-e', `const { judgeCommand } = await import('./.niyamsutra/scripts/gate.mjs'); console.log(JSON.stringify(await judgeCommand(${JSON.stringify(command)})));`]);
  let x = send('npm install lodahs');
  ok(/"level":"ask"/.test(x.stdout) && /looks like/.test(x.stdout), 'the agent hook asks before an unchecked install: ' + x.stdout + x.stderr);
  ok(send('npm ci').stdout.trim() === 'null', 'installing from the lock file is not questioned');
  ok(!/egress|vet/.test(r.ns('egress', 'list').stdout.replace('nothing has left', '')), 'nothing left the machine without consent');
  r.ns('vet', '--defaults', '--write');
  const x2 = r.run(process.execPath, ['-e', "process.stdout.write(require('fs').readFileSync('.npmrc','utf8'))"]);
  ok(/ignore-scripts=true/.test(x2.stdout) && /min-release-age=7/.test(x2.stdout), 'safe defaults are written on request');
} finally { r.remove(); }
docs('Install guard', '10-security-and-privacy');
done('install-shield');
