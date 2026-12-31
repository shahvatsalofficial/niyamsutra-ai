// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// scanners: read the project's own files and propose the gate commands. Nothing is run, installed or downloaded.
//   scanners                    show the proposals for the checks that have no command
//   scanners --write --yes      write them into the config (person only)
import path from 'node:path';
import { ROOT, ASD, read, readJson, writeJson, git, config, humanOnly, die } from './lib.mjs';

const SKIP = /(^|\/)(node_modules|vendor|\.niyamsutra|fixtures)\//;

// -> [{ key, cmd, why }] ; one proposal per check, the first tool found wins
export function propose(files, rd) {
  const own = files.filter((f) => !SKIP.test(f));
  const at = (re) => own.find((f) => re.test(f));
  const out = new Map(), add = (key, cmd, why) => { if (!out.has(key)) out.set(key, { key, cmd, why }); };
  if (own.includes('package.json')) {
    let p = {};
    try { p = JSON.parse(rd('package.json')); } catch { /* reported by other checks */ }
    const deps = { ...p.dependencies, ...p.devDependencies }, s = p.scripts || {};
    const pm = at(/^pnpm-lock\.yaml$/) ? 'pnpm' : at(/^yarn\.lock$/) ? 'yarn' : 'npm';
    for (const [key, names] of [['build', ['build']], ['test', ['test']], ['lint', ['lint']], ['format', ['format:check', 'prettier:check']], ['static', ['typecheck', 'type-check', 'tsc']]]) {
      const n = names.find((x) => s[x] && !/no test specified/.test(s[x]));
      if (n) add(key, `${pm} run ${n}`, `package.json script "${n}"`);
    }
    if (deps.eslint) add('lint', 'npx --no-install eslint .', 'eslint in package.json');
    if (deps.prettier) add('format', 'npx --no-install prettier --check .', 'prettier in package.json');
    if (deps.typescript && at(/^tsconfig\.json$/)) add('static', 'npx --no-install tsc --noEmit', 'typescript and tsconfig.json');
    if (at(/^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/)) add('deps', `${pm} audit${pm === 'npm' ? ' --audit-level=high' : ''}`, 'lock file');
  }
  const py = at(/(^|\/)(pyproject\.toml|requirements[^/]*\.txt|setup\.py)$/);
  if (py) {
    const text = own.filter((f) => /(pyproject\.toml|requirements[^/]*\.txt|setup\.cfg|tox\.ini)$/.test(f)).map(rd).join('\n');
    const has = (n) => new RegExp('(^|["\'\\s\\[.])' + n + '([\\s"\'=<>~\\]\\[,;]|$)', 'im').test(text);
    if (has('pytest')) add('test', 'python -m pytest', 'pytest');
    if (has('ruff')) add('lint', 'ruff check .', 'ruff');
    else if (has('flake8')) add('lint', 'flake8', 'flake8');
    if (has('black')) add('format', 'black --check .', 'black');
    if (has('mypy')) add('static', 'mypy .', 'mypy');
    if (has('bandit')) add('sast', 'bandit -r . -ll', 'bandit');
    if (has('pip-audit')) add('deps', 'pip-audit', 'pip-audit');
  }
  if (at(/^go\.mod$/)) {
    add('build', 'go build ./...', 'go.mod'); add('test', 'go test ./...', 'go.mod'); add('static', 'go vet ./...', 'go.mod');
    if (at(/^\.golangci\.ya?ml$/)) add('lint', 'golangci-lint run', 'golangci config');
    if (/(^|\s)golang\.org\/x\/vuln[\s/]/m.test(rd('go.mod'))) add('deps', 'govulncheck ./...', 'govulncheck in go.mod');
  }
  if (at(/^pom\.xml$/)) {
    const mvn = at(/^mvnw$/) ? './mvnw' : 'mvn', pom = rd('pom.xml');
    add('build', `${mvn} -q compile`, 'pom.xml'); add('test', `${mvn} -q test`, 'pom.xml');
    if (/checkstyle/.test(pom)) add('lint', `${mvn} -q checkstyle:check`, 'checkstyle in pom.xml');
    if (/spotbugs/.test(pom)) add('sast', `${mvn} -q compile spotbugs:check`, 'spotbugs in pom.xml');
    if (/dependency-check/.test(pom)) add('deps', `${mvn} -q org.owasp:dependency-check-maven:check`, 'dependency-check in pom.xml');
  } else if (at(/^build\.gradle(\.kts)?$/)) {
    const g = at(/^gradlew$/) ? './gradlew' : 'gradle';
    add('build', `${g} assemble`, 'build.gradle'); add('test', `${g} test`, 'build.gradle');
  }
  const net = at(/\.sln$/) || at(/\.(cs|fs|vb)proj$/);
  if (net) {
    add('build', 'dotnet build', net); add('test', 'dotnet test', net); add('format', 'dotnet format --verify-no-changes', net);
    add('deps', 'dotnet list package --vulnerable --include-transitive', net);
  }
  if (at(/^\.semgrep(\.ya?ml|\/)/)) add('sast', 'semgrep scan --error --config .semgrep' + (at(/^\.semgrep\.yml$/) ? '.yml' : ''), 'semgrep rules in the repository');
  return [...out.values()];
}

// proposals for the checks that have no command yet
export function pending() {
  const have = config().commands || {};
  return propose((git(['ls-files']) || '').split('\n').filter(Boolean), (f) => read(path.join(ROOT, f))).filter((p) => ![].concat(have[p.key] || []).filter(Boolean).length);
}

export async function run(a) {
  const list = pending();
  if (!list.length) { console.log('scanners: nothing new to propose. Checks without a command stay NOT_RUN.'); return; }
  console.log('Proposed commands (nothing was run or installed):');
  for (const p of list) console.log(`  commands.${p.key.padEnd(8)} ${p.cmd}   (${p.why})`);
  if (!a.write) { console.log('\nTo use them: scanners --write --yes'); return; }
  if (!a.yes) die('--write changes what the gate runs. Add --yes to confirm.');
  humanOnly('scanners --write (it changes what the gate runs)');
  const file = path.join(ASD, 'niyamsutra.config.json'), cfg = readJson(file, {});
  cfg.commands = { ...cfg.commands };
  for (const p of list) cfg.commands[p.key] = p.cmd;
  writeJson(file, cfg);
  console.log(`written: ${list.length} command(s) to .niyamsutra/niyamsutra.config.json`);
}
