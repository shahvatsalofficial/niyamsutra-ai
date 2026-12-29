// One lock file per ecosystem gives exactly these components; what cannot be read is NOT_COVERED; both SBOMs keep their shape.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';
import { inventory, cyclonedx, spdx } from '../../payload/scripts/inventory.mjs';

const CASES = {
  'package-lock.json': ['{"packages":{"":{},"node_modules/a":{"version":"1.0.0"},"node_modules/@s/b":{"version":"2.0.0","dev":true}}}', 'npm:a@1.0.0 npm:@s/b@2.0.0'],
  'p/pnpm-lock.yaml': ["lockfileVersion: '9.0'\n\npackages:\n\n  '@s/c@3.1.0':\n    resolution: {}\n\n  d@4.0.0(e@1.0.0):\n    resolution: {}\n\nsnapshots:\n\n  z@9.9.9: {}\n", 'npm:@s/c@3.1.0 npm:d@4.0.0'],
  'y/yarn.lock': ['"@s/f@^1.0.0", "@s/f@^1.2.0":\n  version "1.2.3"\n  resolved "x"\n\ng@^2:\n  version "2.5.0"\n', 'npm:@s/f@1.2.3 npm:g@2.5.0'],
  'requirements.txt': ['requests==2.31.0\nflask[async]==3.0.0\n# c\n', 'pypi:requests@2.31.0 pypi:flask@3.0.0'],
  'po/poetry.lock': ['[[package]]\nname = "idna"\nversion = "3.7"\n\n[metadata]\n', 'pypi:idna@3.7'],
  'uv/uv.lock': ['[[package]]\nname = "six"\nversion = "1.16.0"\n', 'pypi:six@1.16.0'],
  'pe/Pipfile.lock': ['{"default":{"urllib3":{"version":"==2.2.0"}},"develop":{}}', 'pypi:urllib3@2.2.0'],
  'pom.xml': ['<project><properties><v>2.17.1</v></properties><dependencies><dependency><groupId>org.apache.logging.log4j</groupId><artifactId>log4j-core</artifactId><version>${v}</version></dependency></dependencies></project>', 'maven:org.apache.logging.log4j:log4j-core@2.17.1'],
  'gr/gradle.lockfile': ['# c\ncom.google.guava:guava:33.0.0-jre=runtimeClasspath\nempty=\n', 'maven:com.google.guava:guava@33.0.0-jre'],
  'n/packages.lock.json': ['{"version":1,"dependencies":{"net8.0":{"Newtonsoft.Json":{"type":"Direct","resolved":"13.0.3"}}}}', 'nuget:Newtonsoft.Json@13.0.3'],
  'composer.lock': ['{"packages":[{"name":"monolog/monolog","version":"v3.5.0"}],"packages-dev":[]}', 'composer:monolog/monolog@3.5.0'],
  'Gemfile.lock': ['GEM\n  specs:\n    rack (3.0.9)\n      webrick (~> 1.0)\n    nokogiri (1.16.0-x86_64-linux)\n', 'gem:rack@3.0.9 gem:nokogiri@1.16.0'],
  'Cargo.lock': ['version = 3\n\n[[package]]\nname = "serde"\nversion = "1.0.200"\n', 'cargo:serde@1.0.200'],
  'pubspec.lock': ['packages:\n  http:\n    dependency: "direct main"\n    description:\n      name: http\n    source: hosted\n    version: "1.2.0"\n', 'pub:http@1.2.0'],
  'Package.resolved': ['{"version":2,"pins":[{"identity":"alamofire","location":"https://github.com/Alamofire/Alamofire.git","state":{"version":"5.9.0"}}]}', 'swift:github.com/Alamofire/Alamofire@5.9.0'],
  'Podfile.lock': ['PODS:\n  - AFNetworking (4.0.1):\n    - x\n  - "GoogleUtilities/Env (7.12.0)"\n\nDEPENDENCIES:\n  - AFNetworking (~> 4)\n', 'cocoapods:AFNetworking@4.0.1 cocoapods:GoogleUtilities/Env@7.12.0'],
  'go.sum': ['golang.org/x/text v0.14.0 h1:abc=\ngolang.org/x/text v0.14.0/go.mod h1:def=\n', 'golang:golang.org/x/text@v0.14.0'],
  'Dockerfile': ['FROM node:22.1.0 AS build\nFROM build\nFROM nginx\n', 'docker:node@22.1.0 docker:nginx@latest'],
};
const run = (files) => inventory(Object.keys(files), (f) => files[f]);
for (const [file, [text, want]] of Object.entries(CASES)) {
  const got = run({ [file]: text }).components.map((x) => `${x.eco}:${x.name}@${x.version}`).join(' ');
  ok(got === (planted && file === 'Cargo.lock' ? want + 'x' : want), `${file}: ${got || '(nothing)'}`);
  ok(run({ [file]: text.replace(/\n/g, '\r\n') }).components.length === want.split(' ').length, file + ': same with Windows line endings');
}
const nc = run({ 'a/package.json': '{}', 'b/pyproject.toml': '', 'App.csproj': '', 'mix.exs': '', 'build.gradle': '', 'composer.lock': '{bad' }).notCovered.map((x) => x.file);
ok(['a/package.json', 'b/pyproject.toml', 'App.csproj', 'mix.exs', 'build.gradle', 'composer.lock'].every((f) => nc.includes(f)), 'manifests without a reader are NOT_COVERED: ' + nc);
ok(!run({ 'package-lock.json': CASES['package-lock.json'][0], 'web/package.json': '{}' }).notCovered.length, 'a root lock file covers a workspace package');
const br = run({ 'package.json': '{"dependencies":{"react-native-ble":"1"}}', 'A.java': 'class A { static { System.loadLibrary("x"); } }', 'B.cs': '[DllImport("k")] static extern void F();' }).bridges.map((x) => x.what);
ok(br.includes('react-native-ble') && br.includes('JNI') && br.includes('P/Invoke'), 'bridges are listed: ' + br);

// shape of both documents, against the required fields kept in tests/schemas (not the full official schemas)
const inv = run(Object.fromEntries(Object.entries(CASES).map(([f, [t]]) => [f, t])));
const check = (schema, v, at = '$') => {
  const kind = Array.isArray(v) ? 'array' : typeof v;
  if (schema.type && kind !== schema.type) return [at + ' is not ' + schema.type];
  if (schema.const !== undefined && v !== schema.const) return [at + ' is not ' + schema.const];
  if (schema.pattern && !new RegExp(schema.pattern).test(v)) return [at + ' does not match ' + schema.pattern];
  return [...(schema.required || []).filter((k) => v[k] === undefined).map((k) => at + '.' + k + ' is missing'),
    ...Object.entries(schema.properties || {}).flatMap(([k, s]) => (v[k] === undefined ? [] : check(s, v[k], at + '.' + k))),
    ...(schema.items ? v.flatMap((x, i) => check(schema.items, x, at + '[' + i + ']')) : [])];
};
for (const [name, doc] of [['cyclonedx-1.6', cyclonedx(inv, 'demo', '2026-01-01T00:00:00.000Z')], ['spdx-2.3', spdx(inv, 'demo', '2026-01-01T00:00:00.000Z')]]) {
  const bad = check(JSON.parse(fs.readFileSync(path.join(root, 'tests/schemas', name + '.required.json'), 'utf8')), doc);
  ok(!bad.length, name + ': ' + bad.slice(0, 3).join('; '));
}
const r = fixtureRepo();
try {
  r.put('package.json', '{"name":"a"}'); r.put('Cargo.lock', CASES['Cargo.lock'][0]); r.git('add', '-A'); r.git('commit', '-qm', 'chore: deps');
  const out = r.ns('security', '--fast', '--sbom').stdout;
  ok(/\| Dependency coverage \| NOT_SCANNED \|[^\n]*package\.json/.test(out), 'the security report says NOT_COVERED, not PASS');
  ok(fs.existsSync(path.join(r.dir, '.niyamsutra/reports/sbom.cdx.json')) && fs.existsSync(path.join(r.dir, '.niyamsutra/reports/sbom.spdx.json')), 'both bills of materials are written');
} finally { r.remove(); }
docs('Dependency coverage', '10-security-and-privacy');
done('ecosystems');
