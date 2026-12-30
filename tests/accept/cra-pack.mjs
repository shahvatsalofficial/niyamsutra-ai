// compliance cra: SBOM and VEX match the stored subset schemas, a KEV finding drafts a report with deadlines, missing fields are gaps.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';

// only the keywords the stored required-members subset schemas use
const valid = (v, s) => (s.const === undefined || v === s.const)
  && (!s.type || (s.type === 'array' ? Array.isArray(v) : s.type === 'object' ? !!v && typeof v === 'object' : typeof v === s.type))
  && (!s.pattern || new RegExp(s.pattern).test(v))
  && (s.required || []).every((k) => v[k] !== undefined)
  && Object.entries(s.properties || {}).every(([k, p]) => v[k] === undefined || valid(v[k], p))
  && (!s.items || v.every((x) => valid(x, s.items)));
const schema = (n) => JSON.parse(fs.readFileSync(path.join(root, 'tests/schemas', n), 'utf8'));
const r = fixtureRepo();
const at = (f) => path.join(r.dir, f);
const text = (f) => fs.readFileSync(at('.niyamsutra/reports/cra/' + f), 'utf8');
const json = (f) => JSON.parse(text(f));
const url = pathToFileURL(path.join(root, 'payload/scripts/compliance.mjs')).href;
const cra = (now) => r.run(process.execPath, ['--input-type=module', '-e', `await (await import(${JSON.stringify(url)})).run({ _: ['cra'], now: ${JSON.stringify(now)} })`], { NIYAMSUTRA_ROOT: r.dir, NIYAMSUTRA_HOME: at('.niyamsutra') });
try {
  r.put('package-lock.json', '{"packages":{"node_modules/web":{"version":"1.0.0"}}}'); r.git('add', '-A'); r.git('commit', '-qm', 'chore: lock');
  fs.rmSync(at('SECURITY.md'), { force: true });
  r.put('.niyamsutra/reports/intel-snapshot.json', JSON.stringify({ fetchedAt: '2026-09-12T00:00:00Z', queried: ['npm:web@1.0.0'], findings: [{ package: 'npm:web@1.0.0', id: 'GHSA-aaaa', cve: 'CVE-2026-0001', severity: 'HIGH', kev: !planted, epss: 0.9, malicious: false, fixed: '1.2.0', link: 'https://osv.dev/vulnerability/GHSA-aaaa' }] }));
  let x = cra('2026-09-12T08:00:00Z');
  ok(x.status === 1 && /compliance cra: FAIL/.test(x.stdout), 'a KEV finding is not PASS: ' + x.stdout + x.stderr);
  ok(valid(json('sbom.cdx.json'), schema('cyclonedx-1.6.required.json')) && json('sbom.cdx.json').components.length === 1, 'SBOM matches the stored schema');
  const vex = json('vex.cdx.json');
  ok(valid(vex, schema('cyclonedx-vex-1.6.required.json')) && vex.vulnerabilities[0].id === 'CVE-2026-0001', 'VEX matches the stored schema');
  const list = text('reporting-checklist.md');
  ok(/Early warning due: 2026-09-13T08:00:00\.000Z/.test(list) && /Notification due: 2026-09-15T08:00:00\.000Z/.test(list), '24h and 72h deadlines come from the injected time');
  const sum = text('summary.md');
  ok(/CRA readiness: FAIL/.test(sum) && /"manufacturer" is missing/.test(sum) && /"supportUntil" is missing/.test(sum) && /"summary" is missing/.test(sum) && /SECURITY\.md is still a draft/.test(sum), 'missing fields are gaps');
  ok(/not legal advice and does not certify/.test(sum), 'the notice is stated');

  // a second run keeps what a person wrote and does not move the clock
  r.put('SECURITY.md', 'mine\n');
  vex.vulnerabilities[0].analysis = { state: 'not_affected' };
  r.put('.niyamsutra/reports/cra/vex.cdx.json', JSON.stringify(vex));
  x = cra('2026-09-14T00:00:00Z');
  ok(fs.readFileSync(at('SECURITY.md'), 'utf8') === 'mine\n', 'SECURITY.md is never overwritten');
  ok(json('vex.cdx.json').vulnerabilities[0].analysis.state === 'not_affected', 'the VEX analysis is kept');
  ok(/Aware: 2026-09-12T08:00:00\.000Z/.test(text('reporting-checklist.md')), 'the awareness time is kept');
  ok(r.git('status', '--porcelain', '--', '.niyamsutra/reports/cra').stdout === '', 'the pack is kept out of git');

  // an upgrade does not drop the open draft; without it and with no data the result is still not PASS
  r.put('package-lock.json', '{"packages":{"node_modules/web":{"version":"1.2.0"}}}');
  x = cra('2026-09-14T00:00:00Z');
  ok(/compliance cra: INCOMPLETE/.test(x.stdout) && /1 draft report/.test(x.stdout) && /never checked/.test(x.stdout), 'after an upgrade: ' + x.stdout);
} catch (e) { ok(false, e.message); } finally { r.remove(); }
docs('CRA readiness pack', '10-security-and-privacy');
done('cra-pack');
