// End of life with an injected date: supported PASS, ending soon WARN, ended FAIL, unknown NOT_COVERED; no data is NOT_RUN.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';
import { detect, assess } from '../../payload/scripts/eol.mjs';

const now = Date.parse('2026-06-01T00:00:00Z');
const snap = { fetchedAt: '2026-05-20T00:00:00Z', products: { nodejs: [{ cycle: '24', eol: '2028-04-30', latest: '24.1.0' }, { cycle: '22', eol: '2026-08-01' }, { cycle: '18', eol: '2025-04-30' }] } };
const one = (v, product = 'nodejs') => assess(snap, [{ product, version: v, file: 'x' }], now);
ok(one('24.1.0').status === 'PASS', 'supported: PASS');
ok(one('22').status === (planted ? 'PASS' : 'WARN'), 'ending soon: WARN');
ok(one('18.20.1').status === 'FAIL' && one('18').rows[0].upgrade === '24.1.0', 'ended: FAIL with the upgrade target');
ok(assess(snap, [{ product: 'nodejs', version: '18', file: 'x' }], now, { fail: false }).status === 'WARN', 'ended can be set to WARN');
ok(one('1.0', 'cobol').rows[0].state === 'NOT_COVERED', 'unknown product: NOT_COVERED');
ok(assess(null, [{ product: 'nodejs', version: '24', file: 'x' }], now).status === 'NOT_RUN', 'no data: NOT_RUN');
ok(assess(snap, [{ product: 'nodejs', version: '24', file: 'x' }], now + 60 * 864e5).status === 'NOT_RUN', 'old data: NOT_RUN');
const files = { 'package.json': '{"engines":{"node":">=22.1"}}', '.python-version': '3.9\n', 'go.mod': 'module a\ngo 1.22\n', 'a.csproj': '<TargetFramework>net8.0</TargetFramework>', Dockerfile: 'FROM postgres:13-alpine\n', 'requirements.txt': 'Django==4.2.1\n' };
const got = detect(Object.keys(files), (f) => files[f]).map((x) => x.product + '@' + x.version).sort().join(' ');
ok(got === 'django@4.2.1 dotnet@8.0 go@1.22 nodejs@22.1 postgresql@13 python@3.9', 'versions are read from manifests and images: ' + got);
const wf = fs.readFileSync(path.join(root, 'payload/ci/github-niyamsutra.yml'), 'utf8');
ok(/eol --yes/.test(wf.split('updates:')[1]) && !/eol --yes/.test(wf.split('updates:')[0]), 'the refresh runs only in the scheduled job');
const r = fixtureRepo();
try {
  r.put('.nvmrc', '18\n'); r.git('add', '-A'); r.git('commit', '-qm', 'chore: node');
  ok(/eol: NOT_RUN/.test(r.ns('eol').stdout), 'without --yes there is no data and no call');
  ok(!/eol/.test(r.ns('egress', 'list').stdout.replace('nothing has left', '')), 'nothing was sent');
} finally { r.remove(); }
docs('End of life', '10-security-and-privacy');
done('eol-radar');
