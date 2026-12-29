// Each stack gets the expected proposals; nothing runs or downloads; a check without a command is NOT_RUN, never PASS.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { propose } from '../../payload/scripts/scanners.mjs';

const stacks = {
  node: [{ 'package.json': '{"scripts":{"test":"node --test"},"devDependencies":{"eslint":"9","typescript":"5"}}', 'tsconfig.json': '{}', 'package-lock.json': '{}' }, { test: 'npm run test', lint: 'npx --no-install eslint .', static: 'npx --no-install tsc --noEmit', deps: 'npm audit --audit-level=high' }],
  python: [{ 'requirements.txt': 'pytest==8\nruff\nmypy\nbandit\npip-audit\n' }, { test: 'python -m pytest', lint: 'ruff check .', static: 'mypy .', sast: 'bandit -r . -ll', deps: 'pip-audit' }],
  go: [{ 'go.mod': 'module a\ngo 1.24\n', '.golangci.yml': '' }, { build: 'go build ./...', test: 'go test ./...', static: 'go vet ./...', lint: 'golangci-lint run' }],
  java: [{ 'pom.xml': '<project><artifactId>spotbugs-maven-plugin</artifactId></project>', mvnw: '' }, { build: './mvnw -q compile', test: './mvnw -q test', sast: './mvnw -q compile spotbugs:check' }],
  dotnet: [{ 'App.sln': '' }, { build: 'dotnet build', test: 'dotnet test', format: 'dotnet format --verify-no-changes', deps: 'dotnet list package --vulnerable --include-transitive' }],
};
for (const [name, [files, want]] of Object.entries(stacks)) {
  const got = Object.fromEntries(propose(Object.keys(files), (f) => files[f] || '').map((p) => [p.key, p.cmd]));
  if (planted && name === 'go') delete got.test;
  ok(JSON.stringify(Object.entries(got).sort()) === JSON.stringify(Object.entries(want).sort()), name + ': ' + JSON.stringify(got));
}
ok(!propose(['README.md', 'node_modules/x/package.json'], () => '').length, 'no project files: no proposal');
const r = fixtureRepo();
try {
  const cfg = () => fs.readFileSync(path.join(r.dir, '.niyamsutra/niyamsutra.config.json'), 'utf8');
  r.put('go.mod', 'module a\ngo 1.24\n'); r.git('add', '-A'); r.git('commit', '-qm', 'chore: go');
  const before = cfg(), tree = r.git('status', '--porcelain').stdout;
  let x = r.ns('scanners');
  ok(/go test \.\/\.\.\./.test(x.stdout) && /nothing was run/.test(x.stdout), 'it shows the proposals: ' + x.stdout + x.stderr);
  ok(cfg() === before && r.git('status', '--porcelain').stdout === tree, 'showing changes nothing');
  ok(r.ns('scanners', '--write').status !== 0 && cfg() === before, '--write needs --yes');
  ok(r.run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', 'scanners', '--write', '--yes'], { CLAUDECODE: '1' }).status !== 0 && cfg() === before, 'an agent cannot write them');
  const g = r.ns('gate').stdout.split('\n').filter((l) => /Lint|SAST|Automated tests/.test(l));
  ok(g.length >= 2 && g.every((l) => !l.startsWith('[PASS]')) && g.some((l) => /NOT_RUN/.test(l)), 'a check without a command is NOT_RUN: ' + g.join(' / '));
  x = r.ns('setup', '--no-gh', '--docs=md');
  ok(/proposals: [^\n]*go test/.test(x.stdout), 'setup shows the proposals: ' + x.stdout.slice(-700));
  x = r.ns('scanners', '--write', '--yes');
  ok(x.status === 0 && JSON.parse(cfg()).commands.test.toString().includes('go test'), 'a person can write them: ' + x.stdout + x.stderr);
} finally { r.remove(); }
docs('Finding your scanners', '09-quality-gate-and-approvals');
done('auto-scanners');
