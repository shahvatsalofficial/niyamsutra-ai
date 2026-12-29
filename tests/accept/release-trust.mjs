// One changed byte makes verify fail and name the file; the release refuses to go without checksums and an SBOM; actions are pinned.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';

const r = fixtureRepo();
const tool = (...a) => spawnSync(process.execPath, [path.join(root, 'tools/build-release-files.mjs'), '--out=' + r.dir, ...a], { encoding: 'utf8' });
try {
  let x = r.ns('verify');
  ok(x.status === 0 && /verify: PASS/.test(x.stdout), 'a fresh install verifies: ' + x.stdout.slice(0, 400));
  ok(tool('--check').status === 1, 'the release check fails without the files');
  ok(tool().status === 0, 'release files are written');
  fs.writeFileSync(path.join(r.dir, 'SHA256SUMS.txt'), 'x\n');
  ok(tool('--check').status === 0, 'the release check passes with them');
  const bom = JSON.parse(fs.readFileSync(path.join(r.dir, 'niyamsutra.cdx.json'), 'utf8'));
  ok(bom.bomFormat === 'CycloneDX' && bom.metadata.component.name === 'niyamsutra' && !bom.components.length, 'the SBOM names the package and no dependency');
  const list = path.join(r.dir, 'kit-files.sha256.json');
  x = r.ns('verify', '--release', list);
  ok(x.status === 0, 'the install matches the release list: ' + x.stdout.slice(-600));
  const f = path.join(r.dir, '.niyamsutra/scripts/trace.mjs');
  if (!planted) fs.appendFileSync(f, ' ');
  x = r.ns('verify');
  ok(x.status === 1 && /CHANGED  \.niyamsutra\/scripts\/trace\.mjs/.test(x.stdout), 'one changed byte fails and names the file');
  r.put('.niyamsutra/scripts/extra.mjs', '// planted\n');
  ok(/NOT IN THE KIT  \.niyamsutra\/scripts\/extra\.mjs/.test(r.ns('verify').stdout), 'an added script is named');
  ok(/NOT_RUN/.test(r.ns('verify', '--release', 'nowhere.json').stdout), 'no list: NOT_RUN, not a pass');
} finally { r.remove(); }
const wf = fs.readdirSync(path.join(root, '.github/workflows')).map((f) => fs.readFileSync(path.join(root, '.github/workflows', f), 'utf8')).join('\n');
ok([...wf.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].every((m) => /^\.\/?$|@(sha256:)?[0-9a-f]{40,64}$/.test(m[1])), 'every action is pinned');
ok(/build-release-files\.mjs --check/.test(wf) && /kit-files\.sha256\.json niyamsutra\.cdx\.json SHA256SUMS\.txt/.test(wf), 'the release checks and uploads them');
docs('Verify your install', '10-security-and-privacy');
done('release-trust');
