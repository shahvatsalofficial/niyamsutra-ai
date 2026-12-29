// Writes kit-files.sha256.json and niyamsutra.cdx.json for a release; --check fails when one is missing or empty.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWNED, sha } from '../payload/scripts/verify.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv.find((x) => x.startsWith('--out='))?.slice(6) || root);
const version = fs.readFileSync(path.join(root, 'payload/VERSION'), 'utf8').trim();
const FILES = ['kit-files.sha256.json', 'niyamsutra.cdx.json'];
if (process.argv.includes('--check')) {
  for (const f of [...FILES, 'SHA256SUMS.txt']) if (!fs.existsSync(path.join(out, f)) || !fs.statSync(path.join(out, f)).size) { console.error('release file missing: ' + f); process.exit(1); }
  console.log('release files present');
} else {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const pay = path.join(root, 'payload');
  const files = Object.fromEntries(walk(pay).map((f) => [path.relative(pay, f).split(path.sep).join('/'), f]).filter(([r]) => OWNED.test(r)).sort().map(([r, f]) => [r, sha(Buffer.from(fs.readFileSync(f, 'latin1').replace(/\r\n/g, '\n'), 'latin1'))]));
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  fs.writeFileSync(path.join(out, FILES[0]), JSON.stringify({ version, files }, null, 2) + '\n');
  fs.writeFileSync(path.join(out, FILES[1]), JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, metadata: { component: { type: 'application', name: pkg.name, version, purl: `pkg:npm/${pkg.name}@${version}`, licenses: [{ license: { id: pkg.license } }] } }, components: Object.entries(pkg.dependencies || {}).map(([name, v]) => ({ type: 'library', name, version: v, purl: `pkg:npm/${name}@${v}` })) }, null, 2) + '\n');
  console.log(`${Object.keys(files).length} kit file hashes and an SBOM written for ${version}`);
}
