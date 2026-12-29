// Breach radar: recorded answers give FAIL, FAIL, PASS; old or missing data is NOT_RUN; nothing is sent without consent.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { collect, assess, line, key } from '../../payload/scripts/intel.mjs';

const vuln = { id: 'GHSA-aaaa', aliases: ['CVE-2026-0001'], database_specific: { severity: 'HIGH' }, affected: [{ package: { name: 'web' }, ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '1.2.0' }, { fixed: '2.0.1' }] }] }] };
const RECORDED = { 'web@1.0.0': ['GHSA-aaaa'], 'evil@9.9.9': ['MAL-2026-1'] };
const sent = [];
const get = async (url, body) => {
  sent.push(url + (body ? JSON.stringify(body) : ''));
  if (url.endsWith('/querybatch')) return { results: body.queries.map((q) => ({ vulns: (RECORDED[q.package.name + '@' + q.version] || []).map((id) => ({ id })) })) };
  if (url.includes('/vulns/MAL')) return { id: 'MAL-2026-1' };
  if (url.includes('/vulns/')) return vuln;
  if (url.includes('cisa')) return { vulnerabilities: [{ cveID: 'CVE-2026-0001' }] };
  return { data: [{ cve: 'CVE-2026-0001', epss: '0.91' }] };
};
const now = Date.parse('2026-01-10T00:00:00Z');
const cases = { vulnerable: ['web', '1.0.0', 'FAIL'], malicious: ['evil', '9.9.9', 'FAIL'], clean: ['fine', '1.0.0', planted ? 'FAIL' : 'PASS'] };
let shot;
for (const [name, [pkg, version, want]] of Object.entries(cases)) {
  const comps = [{ eco: 'npm', name: pkg, version }];
  shot = { fetchedAt: '2026-01-09T00:00:00Z', queried: comps.map(key), findings: await collect(comps, get) };
  const r = assess(shot, comps, now);
  ok(r.status === want, `${name}: ${r.status} (${r.why})`);
  if (name === 'vulnerable') { const t = line(r.findings[0]); ok(/GHSA-aaaa/.test(t) && /severity HIGH/.test(t) && /KEV YES/.test(t) && /EPSS 91\.0%/.test(t) && /fixed in 1\.2\.0/.test(t) && /https:\/\/osv\.dev\//.test(t), 'every field is shown: ' + t); }
}
ok(sent.every((s) => !/[\\/](src|home|Users)[\\/]|\.js\b/.test(s.replace(/https:[^{]*/, ''))), 'only names, versions and ids are sent');
const comps = [{ eco: 'npm', name: 'fine', version: '1.0.0' }];
ok(assess(shot, comps, now + 30 * 864e5).status === 'NOT_RUN', 'a snapshot older than the limit is NOT_RUN');
ok(assess(null, comps, now).status === 'NOT_RUN', 'no snapshot is NOT_RUN');
ok(assess(shot, [...comps, { eco: 'npm', name: 'added', version: '1.0.0' }], now).status === 'NOT_RUN', 'a package that was never checked is NOT_RUN');

// a blocked network: without --yes nothing is even attempted
const r = fixtureRepo();
const trap = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-net-'));
try {
  const mark = path.join(trap, 'tried');
  fs.writeFileSync(path.join(trap, 'block.mjs'), `import fs from 'node:fs';\nglobalThis.fetch = async () => { fs.writeFileSync(${JSON.stringify(mark)}, '1'); throw new Error('blocked'); };\n`);
  const env = { NODE_OPTIONS: '--import=' + pathToFileURL(path.join(trap, 'block.mjs')).href };
  r.put('package-lock.json', '{"packages":{"node_modules/fine":{"version":"1.0.0"}}}'); r.git('add', '-A'); r.git('commit', '-qm', 'chore: lock');
  const cli = (...x) => r.run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', ...x], env);
  let x = cli('intel');
  ok(/intel: NOT_RUN/.test(x.stdout) && !fs.existsSync(mark), 'intel without --yes makes no network call: ' + x.stdout + x.stderr);
  x = cli('intel', 'check', 'fine@1.0.0');
  ok(x.status === 1 && !fs.existsSync(mark), 'intel check without --yes makes no network call');
  x = cli('gate', '--fast');
  ok(/No malicious or exploited dependency[^\n]*NOT_RUN/.test(x.stdout) && !/PASS\] 2B No malicious/.test(x.stdout) && !fs.existsSync(mark), 'the gate says NOT_RUN and stays offline');
  x = cli('intel', '--yes');
  ok(x.status !== 0 && fs.existsSync(mark), 'with --yes the call is made, and a failure is not a pass');
  ok(/intel/.test(r.ns('egress', 'list').stdout), 'each call leaves an egress receipt');
} finally { r.remove(); fs.rmSync(trap, { recursive: true, force: true }); }
docs('Breach radar', '10-security-and-privacy');
done('breach-intel');
