#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// NiyamSutra installer / upgrader. Usage: node install.mjs [targetDir] [--tracker=jira|redmine|none] [--key=ABC] [--url=https://...]
//   [--all | --single] [--depth=N]  (a folder holding several projects: --all installs in each, --single treats the folder itself as the project)
//   [--owners=@a,@b] [--tools=claude,cursor,...] [--platform=github|gitlab|...] [--plan=...] [--ci=repo|central|none] [--docs=md|md+html] [--light] [--no-hooks] [--no-git-config] [--no-ci] [--quiet] [--force]
// Re-running upgrades: kit files are refreshed, files you edited are kept (new default is written as <file>.kit-new).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { snapshot, record } from './payload/scripts/uninstall.mjs';
import { isProject, findProjects, isKit } from './projects.mjs';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const PAY = path.join(KIT, 'payload');
const VALUE_FLAGS = ['tracker', 'key', 'url', 'owners', 'tools', 'profile', 'platform', 'plan', 'ci', 'docs', 'depth'];
const raw = process.argv.slice(2);
const a = {}, pos = [];
for (let i = 0; i < raw.length; i++) {
  const x = raw[i];
  if (!x.startsWith('--')) { pos.push(x); continue; }
  const [k, v] = x.slice(2).split(/=(.*)/s);
  if (v !== undefined) a[k] = v;
  else if (VALUE_FLAGS.includes(k) && raw[i + 1] && !raw[i + 1].startsWith('--')) a[k] = raw[++i];
  else a[k] = true;
}
const die = (m) => { console.error('NiyamSutra install: ' + m); process.exit(1); };
const KNOWN = [...VALUE_FLAGS, 'no-hooks', 'no-git-config', 'no-ci', 'quiet', 'force', 'all', 'single', 'light', 'small'];
for (const k of Object.keys(a)) if (!KNOWN.includes(k)) die(`unknown option --${k}. Valid: ${KNOWN.map((x) => '--' + x).join(' ')}`);
if (+process.versions.node.split('.')[0] < 22) die('Node 22+ required');
const target = path.resolve(pos[0] || process.cwd());
if (!fs.existsSync(target)) die('target not found: ' + target);
if (isKit(target)) die('that is the kit folder itself. Give YOUR project folder.');
for (const k of VALUE_FLAGS) if (a[k] === true) die(`--${k} needs a value (--${k}=value)`);
// A folder that holds SEVERAL projects (no .git / manifest of its own): never guess, never install into the wrong place.
{
  const depth = Math.min(4, Math.max(1, +a.depth || 2));
  const kids = a.single ? [] : isProject(target) && !a.all ? [] : findProjects(target, depth);
  if (a.all || (kids.length && !isProject(target))) {
    if (!kids.length) die('--all: no project found inside ' + target + ' (looked for .git or a manifest such as package.json, pom.xml, go.mod ... up to ' + depth + ' levels deep)');
    if (!a.all) {
      console.log('NiyamSutra install: ' + target + ' is not a project, it holds ' + kids.length + ' projects:\n  ' + kids.map((p) => path.relative(target, p).split(path.sep).join('/')).join('\n  ') +
        '\nChoose:\n  node install.mjs "' + target + '" --all [--tools=claude,cursor]   install in each project above\n  node install.mjs "<one project>" [--tools=...]            install in one project\n  node install.mjs "' + target + '" --single                  treat this folder itself as the project');
      process.exit(1);
    }
    const pass = raw.filter((x, i) => !['--all', '--single'].includes(x) && !/^--depth(=|$)/.test(x) && !(i > 0 && raw[i - 1] === '--depth') && x !== target && x !== pos[0]);
    const rows = [];
    for (const p of kids) {
      const r = spawnSync(process.execPath, [path.join(KIT, 'install.mjs'), p, ...pass, '--quiet'], { encoding: 'utf8' });
      const rel = path.relative(target, p).split(path.sep).join('/');
      rows.push({ rel, ok: r.status === 0, note: ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' | ') });
      console.log((r.status === 0 ? '  installed  ' : '  FAILED     ') + rel + (r.status === 0 ? '' : '  ' + rows[rows.length - 1].note));
    }
    const bad = rows.filter((x) => !x.ok).length;
    console.log('\nNiyamSutra install: ' + (rows.length - bad) + ' of ' + rows.length + ' projects done.' + (bad ? ' ' + bad + ' failed (see above); fix and re-run for those only.' : '') +
      '\nNext, in each project: node .niyamsutra/scripts/niyamsutra.mjs setup   then   project-review   then   gate\nScan all: node scan.mjs "' + target + '"');
    process.exit(bad ? 1 : 0);
  }
}
const { detectTools, toolIds } = await import(pathToFileURL(path.join(PAY, 'scripts/gen.mjs')).href);
const { TOOL_CALLS, callFor } = await import(pathToFileURL(path.join(PAY, 'scripts/toolcalls.mjs')).href);
if (a.tracker && !['jira', 'redmine', 'none'].includes(a.tracker)) die('--tracker must be jira, redmine or none');
if (a.ci && !['repo', 'central', 'none'].includes(a.ci)) die('--ci must be repo, central or none');
if (a.docs && !['md', 'md+html'].includes(a.docs)) die('--docs must be md or md+html');
if (a.profile && !['standard', 'strict'].includes(a.profile)) die('--profile must be standard or strict');
if (a.tools) { const t = toolIds(String(a.tools).split(',').filter(Boolean)); if (t.error) die(t.error); a.tools = t.ids.join(','); }

const T = (p) => path.join(target, p);
const exists = (p) => fs.existsSync(T(p));
const readT = (p) => fs.readFileSync(T(p), 'utf8');
const walkAll = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walkAll(p, o) : o.push(p); } return o; };
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const put = (p, s, { overwrite = false } = {}) => { if (exists(p) && !overwrite && !a.force) return false; fs.mkdirSync(path.dirname(T(p)), { recursive: true }); fs.writeFileSync(T(p), s); return true; };
const sh = (cmd, argv) => spawnSync(cmd, argv, { cwd: target, encoding: 'utf8' });
const log = (...x) => { if (!a.quiet) console.log(...x); };
const notes = [];
const VERSION = fs.readFileSync(path.join(PAY, 'VERSION'), 'utf8').trim();

// ---------- 1. detect stack and gate commands (any technology; a step may hold several commands for monorepos) ----------
const SKIPDIR = /^(?:node_modules|dist|build|out|target|vendor|coverage|__pycache__|bin|obj|ready|venv|Pods)$|^\./;
function limitedFiles(dir, depth = 3, cap = 6000, out = []) { // never descends into node_modules & co
  if (depth < 0 || out.length > cap) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIPDIR.test(e.name)) limitedFiles(path.join(dir, e.name), depth - 1, cap, out); } else out.push(path.relative(target, path.join(dir, e.name)));
  }
  return out;
}
const subdirs = fs.readdirSync(target, { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIPDIR.test(e.name)).map((e) => e.name);
const dirsWith = (file) => ['', ...subdirs].filter((d) => exists(path.join(d, file)));
const cd = (d, c) => (d ? `cd "${d}" && ${c}` : c);
const pyHas = (f, re) => exists(f) && re.test(readT(f));

function detect() {
  const c = { build: [], test: [], coverage: [], lint: [], format: [], static: [], deps: [], sast: [], license: [] };
  const push = (k, v) => v && c[k].push(v);
  const stack = [], keys = new Set(), nodeDirs = [];

  for (const d of dirsWith('package.json')) { // Node (npm/pnpm/yarn/bun): root and every sub-folder with real scripts
    let s;
    try { s = JSON.parse(readT(path.join(d, 'package.json'))).scripts || {}; } catch { continue; }
    if (!['test', 'build', 'lint'].some((k) => s[k] && !/no test specified/.test(s[k]))) continue;
    const pm = exists(path.join(d, 'pnpm-lock.yaml')) ? 'pnpm' : exists(path.join(d, 'yarn.lock')) ? 'yarn' : exists(path.join(d, 'bun.lockb')) || exists(path.join(d, 'bun.lock')) ? 'bun' : 'npm';
    nodeDirs.push({ d, pm, lock: exists(path.join(d, 'package-lock.json')) });
    keys.add('node');
    const run = (n) => (s[n] ? cd(d, `${pm} run ${n}`) : '');
    stack.push(`- Node.js / JavaScript-TypeScript (${pm}${d ? ', ' + d + '/' : ''})`);
    push('build', run('build'));
    if (s.test && !/no test specified/.test(s.test)) push('test', cd(d, `${pm} test`));
    push('coverage', run('coverage') || run('test:coverage'));
    push('lint', run('lint'));
    push('format', run('format:check') || run('format'));
    push('static', run('typecheck') || run('type-check') || run('tsc'));
    const npmLock = exists(path.join(d, 'package-lock.json')) || exists(path.join(d, 'npm-shrinkwrap.json'));
    push('deps', pm === 'pnpm' ? cd(d, 'pnpm audit --audit-level high') : pm === 'yarn' ? cd(d, 'yarn audit --level high') : npmLock ? cd(d, 'npm audit --audit-level=high') : ''); // npm audit fails without a lock file
  }
  if (exists('deno.json') || exists('deno.jsonc')) { keys.add('deno'); stack.push('- Deno'); push('test', 'deno test'); push('lint', 'deno lint'); push('format', 'deno fmt --check'); }

  if (['pyproject.toml', 'requirements.txt', 'setup.py', 'Pipfile'].some(exists)) { // Python: only tools the project actually configures
    keys.add('python'); stack.push('- Python');
    const ruff = exists('ruff.toml') || exists('.ruff.toml') || pyHas('pyproject.toml', /\[tool\.ruff/);
    const mypy = exists('mypy.ini') || pyHas('pyproject.toml', /\[tool\.mypy/) || pyHas('setup.cfg', /\[mypy/);
    const pytest = exists('pytest.ini') || pyHas('pyproject.toml', /\[tool\.pytest/) || pyHas('requirements.txt', /pytest/i) || exists('tests');
    push('test', pytest ? 'pytest' : 'python -m unittest discover');
    if (pytest) push('coverage', 'pytest --cov --cov-report=xml --cov-fail-under=80');
    if (ruff) { push('lint', 'ruff check .'); push('format', 'ruff format --check .'); }
    if (mypy) push('static', 'mypy .');
    if (exists('requirements.txt')) push('deps', 'pip-audit -r requirements.txt');
  }
  const dn = limitedFiles(target).some((f) => /\.(sln|csproj|fsproj)$/.test(f));
  if (dn) { keys.add('dotnet'); stack.push('- .NET'); push('build', 'dotnet build -warnaserror'); push('test', 'dotnet test'); push('coverage', 'dotnet test --collect:"XPlat Code Coverage"'); push('format', 'dotnet format --verify-no-changes'); push('deps', 'dotnet list package --vulnerable --include-transitive'); }
  if (exists('pom.xml')) { const mvn = exists('mvnw') ? './mvnw' : 'mvn'; keys.add('java'); stack.push('- Java (Maven)'); push('build', `${mvn} -B -q -DskipTests package`); push('test', `${mvn} -B -q test`); push('coverage', `${mvn} -B -q verify`); }
  if (['build.gradle', 'build.gradle.kts'].some(exists)) { const g = exists('gradlew') ? './gradlew' : 'gradle'; keys.add('java'); stack.push('- Java / Kotlin / Android (Gradle)'); push('build', `${g} build -x test`); push('test', `${g} test`); }
  if (exists('go.mod')) { keys.add('go'); stack.push('- Go'); push('build', 'go build ./...'); push('test', 'go test ./...'); push('coverage', 'go test -coverprofile=c.out ./...'); push('static', 'go vet ./...'); if (exists('.golangci.yml') || exists('.golangci.yaml')) push('lint', 'golangci-lint run'); }
  if (exists('Cargo.toml')) { keys.add('rust'); stack.push('- Rust'); push('build', 'cargo build --locked'); push('test', 'cargo test'); push('lint', 'cargo clippy -- -D warnings'); push('format', 'cargo fmt --check'); }
  if (exists('composer.json')) { keys.add('php'); stack.push('- PHP'); push('test', exists('vendor/bin/phpunit') ? 'vendor/bin/phpunit' : 'composer test'); push('static', 'composer validate --strict'); push('deps', 'composer audit'); }
  if (exists('Gemfile')) { keys.add('ruby'); stack.push('- Ruby'); push('test', exists('spec') ? 'bundle exec rspec' : 'bundle exec rake test'); if (exists('.rubocop.yml')) push('lint', 'bundle exec rubocop'); }
  if (exists('pubspec.yaml')) { const fl = /^\s*flutter:/m.test(readT('pubspec.yaml')); keys.add(fl ? 'flutter' : 'dart'); stack.push(fl ? '- Flutter / Dart' : '- Dart'); push('test', fl ? 'flutter test' : 'dart test'); push('lint', fl ? 'flutter analyze' : 'dart analyze'); push('format', 'dart format --set-exit-if-changed .'); }
  if (exists('Package.swift')) { keys.add('swift'); stack.push('- Swift (SwiftPM)'); push('build', 'swift build'); push('test', 'swift test'); }
  if (exists('mix.exs')) { keys.add('elixir'); stack.push('- Elixir'); push('test', 'mix test'); push('format', 'mix format --check-formatted'); }
  if (limitedFiles(target).some((f) => f.endsWith('.tf'))) { keys.add('terraform'); stack.push('- Terraform / IaC'); push('static', 'terraform validate'); push('format', 'terraform fmt -check -recursive'); }
  // sast / deps for other stacks run as separate CI jobs (Semgrep, OSV); not forced into the gate

  const out = {};
  for (const [k, v] of Object.entries(c)) out[k] = v.length > 1 ? v : v[0] || '';
  return { c: out, stack: stack.length ? stack.join('\n') : '- <FILL approved languages, frameworks, libraries, database, hosting>', keys, nodeDirs };
}

// ---------- 2. where is the git repo? (sub-folder installs need care) ----------
const real = (p) => { try { return fs.realpathSync.native(p).replace(/\\/g, '/').toLowerCase(); } catch { return path.resolve(p).replace(/\\/g, '/').toLowerCase(); } };
const top = sh('git', ['rev-parse', '--show-toplevel']).stdout.trim();
const inSub = !!top && real(top) !== real(target);
const natv = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const relSub = inSub ? path.relative(natv(top), natv(target)).split(path.sep).join('/') : '';

// what the project looked like before, so that `uninstall` can put it back
const before = snapshot(target);
let hooksSet = '';

// ---------- 3. copy payload with a manifest (safe upgrades) ----------
const { c: cmds, stack, keys, nodeDirs } = detect();
const cfgPath = '.niyamsutra/niyamsutra.config.json';
// standard = adoptable defaults; strict = every control on (see CHANGELOG 1.1.0)
function applyProfile(cfg) {
  cfg.hitl ||= {};
  if (a.profile === 'strict') {
    cfg.strict = true; cfg.profile = 'strict';
    const people = new Set(sh('git', ['shortlog', '-sne', 'HEAD']).stdout.split('\n').map((l) => (l.match(/<([^>]+)>/) || [])[1]).filter((e) => e && !/\[bot\]|noreply\.github\.com/i.test(e)).map((e) => e.toLowerCase())).size;
    if (people <= 1) { cfg.hitl.requirePlatformReview = 'off'; cfg.hitl.independentReviewer = false; notes.push('strict profile: only one contributor found, so "a different person must review" is switched OFF (hitl.requirePlatformReview=off, independentReviewer=false). When a second reviewer joins set requirePlatformReview to "agent" and independentReviewer to true in .niyamsutra/niyamsutra.config.json'); }
    else { cfg.hitl.independentReviewer = true; if (cfg.hitl.requirePlatformReview === 'off') cfg.hitl.requirePlatformReview = 'agent'; notes.push(`strict profile: ${people} contributors found - the reviewer must differ from the commit authors and CI requires a GitHub review on every PR`); }
  } else { cfg.strict = false; cfg.profile = 'standard'; }
  return true;
}
const freshCfg = !exists(cfgPath);
const prevVersion = exists('.niyamsutra/VERSION') ? readT('.niyamsutra/VERSION').trim() : '';
let manifest = { files: {} };
try { manifest = JSON.parse(readT('.niyamsutra/.kit-manifest.json')); } catch { /* first install */ }
const stats = { added: 0, refreshed: 0, kept: [] };
// small = no engine copy: a stub runs the cached engine. A small project stays small on the next install.
const small = !!a.small || (exists('.niyamsutra/scripts/niyamsutra.mjs') && !exists('.niyamsutra/scripts/lib.mjs'));
if (small) {
  fs.cpSync(PAY, path.join(process.env.NIYAMSUTRA_ENGINES || path.join(os.homedir(), '.niyamsutra', 'engines'), VERSION), { recursive: true });
  put('.niyamsutra/scripts/niyamsutra.mjs', fs.readFileSync(path.join(PAY, 'loader.mjs')), { overwrite: true });
  manifest.files['scripts/niyamsutra.mjs'] = sha(fs.readFileSync(path.join(PAY, 'loader.mjs')));
  if (!a['no-ci']) notes.push(`--small CI downloads niyamsutra@${VERSION} from npm; it fails until a published version has the "engine" command.`);
}
for (const f of walkAll(PAY)) {
  const r = path.relative(PAY, f).split(path.sep).join('/');
  if (r === 'niyamsutra.config.json') continue; // merged below
  if (small && r !== 'VERSION' && !r.startsWith('src/constitution/')) continue;
  const kitOwned = /^(scripts|docs|ci|githooks)\//.test(r) || /^(niyamsutra\.(sh|cmd)|VERSION|CHANGELOG\.md)$/.test(r);
  let content = fs.readFileSync(f);
  if (r === 'src/constitution/00-project-context.md') {
    const show = Object.entries(cmds).filter(([, v]) => v && v.length).map(([k, v]) => `- ${k}: ${[].concat(v).map((x) => '`' + x + '`').join(' ; ')}`).join('\n');
    content = Buffer.from(content.toString().replace('{{PROJECT}}', path.basename(target)).replace('{{STACK}}', stack).replace('{{COMMANDS}}', show || '- <FILL build / test / lint commands>'));
  }
  const dest = '.niyamsutra/' + r;
  const h = sha(content);
  if (!exists(dest) || kitOwned || a.force) {
    if (!exists(dest)) stats.added++; else if (sha(fs.readFileSync(T(dest))) !== h) stats.refreshed++;
    fs.mkdirSync(path.dirname(T(dest)), { recursive: true }); fs.writeFileSync(T(dest), content); manifest.files[r] = h; continue;
  }
  const cur = sha(fs.readFileSync(T(dest)));
  if (cur === h) { manifest.files[r] = h; continue; }
  if (r === 'src/constitution/00-project-context.md') continue; // yours after the first install
  if (manifest.files[r] === cur) { fs.writeFileSync(T(dest), content); manifest.files[r] = h; stats.refreshed++; continue; } // you never edited it: upgrade
  if (manifest.files[r] === h) continue; // the kit did not change this file since your last install: nothing to offer
  fs.writeFileSync(T(dest + '.kit-new'), content); stats.kept.push(r); // you edited it: keep yours, offer the new default
}
fs.mkdirSync(T('.niyamsutra/data'), { recursive: true });
fs.mkdirSync(T('.niyamsutra/artifacts'), { recursive: true });
for (const d of ['data', 'artifacts']) put(`.niyamsutra/${d}/.gitkeep`, '');
manifest.version = VERSION;

// ---------- 4. config: create, or add keys that new kit versions introduced (never overwrite yours) ----------
const payCfg = JSON.parse(fs.readFileSync(path.join(PAY, 'niyamsutra.config.json'), 'utf8'));
const deepAdd = (dst, src) => { let n = 0; for (const [k, v] of Object.entries(src)) { if (!(k in dst)) { dst[k] = v; n++; } else if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) n += deepAdd(dst[k], v); } return n; };
if (freshCfg || a.force) {
  const cfg = payCfg;
  cfg.project.name = path.basename(target);
  Object.assign(cfg.commands, cmds);
  if (a.tracker) {
    Object.assign(cfg.tracker, { kind: a.tracker, baseUrl: a.url || '', projectKey: a.key || '' });
    if (a.tracker === 'redmine') {
      cfg.tracker.ticketPattern = '[0-9]+';
      cfg.branches.pattern = '^(feature|bugfix|hotfix|chore|docs|refactor|test|release)/[0-9]+-[a-z0-9][a-z0-9-]*$';
    }
  }
  cfg.tools = a.tools ? String(a.tools).split(',') : detectTools(target); // only the IDEs/AI tools in use; none found = shared AGENTS.md
  if (!cfg.tools.length) { cfg.tools = ['agents']; notes.push('no AI tool detected: only the shared AGENTS.md was generated. Tell the kit which tools you use: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor,... [--prune]'); }
  cfg.platform = { ...(cfg.platform || {}), ...(a.platform ? { kind: a.platform } : {}), ...(a.plan ? { plan: a.plan } : {}), ...(a.ci ? { ciLocation: a.ci } : {}) };
  if (a.docs) cfg.docs = { ...(cfg.docs || {}), format: a.docs };
  if (a.profile) applyProfile(cfg);
  if (a.light) cfg.skillSet = 'core';
  if (small) cfg.skillSet = 'small';
  // New installs only; the test suite, which has no terminal, sets the variable.
  if (!process.env.NIYAMSUTRA_INSTALL_NO_TERMINAL) cfg.hitl = { ...(cfg.hitl || {}), requireTerminal: true };
  fs.writeFileSync(T(cfgPath), JSON.stringify(cfg, null, 2) + '\n');
} else {
  const cfg = JSON.parse(readT(cfgPath));
  let toolsFixed = false;
  if (!Array.isArray(cfg.tools) || !cfg.tools.length) { cfg.tools = detectTools(target); if (!cfg.tools.length) cfg.tools = ['agents']; toolsFixed = true; notes.push('config had no usable "tools" list: set to [' + cfg.tools.join(', ') + '] (detected). Change it with: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=...'); }
  const added = deepAdd(cfg, payCfg);
  const prof = a.profile ? applyProfile(cfg) : false;
  if (added || prof || toolsFixed) { fs.writeFileSync(T(cfgPath), JSON.stringify(cfg, null, 2) + '\n'); notes.push(`config: ${added} new setting(s) from kit ${VERSION} added with defaults (your values untouched)`); }
  if (a.light) notes.push('--light was NOT applied to the existing config (use: node .niyamsutra/scripts/niyamsutra.mjs config set skillSet core, then gen --prune)');
  if (a.tracker || a.tools || a.key || a.url || a.platform || a.plan || a.ci || a.docs) notes.push('config already exists: --tracker/--key/--url/--tools/--platform/--plan/--ci/--docs were NOT applied (use: node .niyamsutra/scripts/niyamsutra.mjs setup ...) (or use --force)');
  if ((cfg.tools || []).length > 8) notes.push('config lists ' + cfg.tools.length + ' AI tools: if the team uses fewer, run: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=<yours> --prune');
  if (a.profile) notes.push(`profile "${a.profile}" applied to the existing config`);
}
const tools = JSON.parse(readT(cfgPath)).tools;

// ---------- 5. CI, PR template, CODEOWNERS, Dependabot ----------
// files the kit maintains but you may edit (CI, dependabot, PR template): upgrade if untouched, else keep yours + offer *.kit-new
function managed(destRel, buf) {
  const key = '@' + destRel, h = sha(buf);
  if (!exists(destRel)) { fs.mkdirSync(path.dirname(T(destRel)), { recursive: true }); fs.writeFileSync(T(destRel), buf); manifest.files[key] = h; stats.added++; return; }
  const cur = sha(fs.readFileSync(T(destRel)));
  if (cur === h) { manifest.files[key] = h; return; }
  if (a.force) { fs.writeFileSync(T(destRel), buf); manifest.files[key] = h; return; }
  if (manifest.files[key] === cur) { fs.writeFileSync(T(destRel), buf); manifest.files[key] = h; stats.refreshed++; notes.push(`${destRel} upgraded to kit ${VERSION}`); return; }
  if (manifest.files[key] === h) return; // the kit did not change it
  fs.writeFileSync(T(destRel + '.kit-new'), buf);
  notes.push(`${destRel}: the kit has a newer version but you changed yours - compare with ${destRel}.kit-new and merge`);
}
function toolchain() {
  const w = (uses, withs) => `      - uses: ${uses}${withs ? `\n        with: ${withs}` : ''}`;
  const L = [];
  const text = JSON.stringify(cmds);
  if (keys.has('python')) { L.push(w('actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0', "{ python-version: '3.x' }")); const tl = ['pytest', 'ruff', 'mypy', 'pip-audit'].filter((t) => text.includes(t)).concat(text.includes('--cov') ? ['pytest-cov'] : []); if (exists('requirements.txt')) L.push('      - run: pip install -r requirements.txt'); if (tl.length) L.push(`      - run: pip install ${[...new Set(tl)].join(' ')}`); }
  if (keys.has('go')) L.push(w('actions/setup-go@d8cbb8045d7f43706b9177cceb36c1f91a6644d5 # v7.1.0', '{ go-version-file: go.mod }'));
  if (keys.has('java')) L.push(w('actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0', "{ distribution: temurin, java-version: '21' }"));
  if (keys.has('dotnet')) L.push(w('actions/setup-dotnet@0f4a354dd5547a28c70b7853dbd95d5b67886e73 # v6.1.0', "{ dotnet-version: '8.0.x' }"));
  if (keys.has('ruby')) L.push(w('ruby/setup-ruby@34b365e1e32b15356c6b9ac5c747c8bcfc9ffd5b # v1.353.0', '{ bundler-cache: true }'));
  if (keys.has('php')) { L.push(w('shivammathur/setup-php@c91f2a269170e088f7ac26baf75b2ed61772ce8a # 2.41.0', "{ php-version: '8.3' }")); L.push('      - run: composer install --no-interaction --prefer-dist'); }
  if (keys.has('rust')) L.push(w('dtolnay/rust-toolchain@d915a31d3cb64096b97269d1c7dd6373c82e7d31 # v1', "{ toolchain: stable, components: 'clippy, rustfmt' }"));
  if (keys.has('dart')) L.push(w('dart-lang/setup-dart@cee4e449d4fea02e63936d7de06aebedcd436e91 # v1.9.0'));
  if (keys.has('flutter')) L.push(w('subosito/flutter-action@65e5822761c45b7f5db6a348c78e39e77e3ff2dc # v2.24.0', '{ channel: stable }'));
  if (keys.has('deno')) L.push(w('denoland/setup-deno@22d081ff2d3a40755e97629de92e3bcbfa7cf2ed # v2.0.5', '{ deno-version: v2.x }'));
  if (keys.has('elixir')) L.push(w('erlef/setup-beam@54075bcc5e249e4758d363f27d099f55d843f124 # v1.24.1', "{ otp-version: '27', elixir-version: '1.17' }"));
  if (keys.has('terraform')) L.push(w('hashicorp/setup-terraform@dfe3c3f87815947d99a8997f908cb6525fc44e9e # v4.0.1'));
  if (keys.has('swift')) L.push('      # Swift needs a macOS runner: set runs-on: macos-latest on the gate job (macOS minutes cost 10x on GitHub Free private repos).');
  return L.join('\n') || '      # (no extra toolchain detected)';
}
function nodeInstall() {
  if (!nodeDirs.length) return null;
  const L = [];
  for (const { d, pm, lock } of nodeDirs) {
    const c = pm === 'pnpm' ? 'corepack enable && pnpm install --frozen-lockfile' : pm === 'yarn' ? 'corepack enable && (yarn install --immutable || yarn install --frozen-lockfile)' : pm === 'bun' ? 'npm install -g bun && bun install' : lock ? 'npm ci' : 'npm install';
    L.push('          ' + (d ? `(cd "${d}" && ${c})` : c));
  }
  return L.join('\n');
}
function workflow() {
  let y = fs.readFileSync(path.join(PAY, 'ci/github-niyamsutra.yml'), 'utf8');
  y = y.replace(/ *# NIYAMSUTRA:TOOLCHAIN[^\n]*/, () => toolchain());
  const ni = nodeInstall();
  if (ni) y = y.replace(/        run: \|\n          if \[ -f package-lock\.json \]; then npm ci\n          elif \[ -f package\.json \]; then npm install\n          fi/, () => `        run: |\n${ni}`);
  return small ? withEngine(y.replace(/\r\n/g, '\n')) : y;
}
// A small project has no engine in it: every job fetches the pinned one first. npx runs from a temp folder, so that
// nothing inside the repository (a local "niyamsutra" package, an .npmrc) can stand in for the published engine.
function withEngine(y) {
  const step = [
    '      - name: NiyamSutra engine (the version this project pins)',
    '        shell: bash',
    '        run: |',
    "          v=$(tr -d '[:space:]' < .niyamsutra/VERSION)",
    "          echo \"$v\" | grep -Eqx '[0-9]+\\.[0-9]+\\.[0-9]+' && cd \"$RUNNER_TEMP\" && npx --yes \"niyamsutra@$v\" engine",
    '',
  ].join('\n');
  // before the first engine call of each job; twice in the gate, because a PR is judged with the base branch's version
  for (const at of ['      - name: Rule files in sync', '      - name: Report must be committed', '      - run: node .niyamsutra/scripts/niyamsutra.mjs quality scan', '      - name: Check locked packages']) {
    if (!y.includes(at)) die('workflow template changed: no place for the engine step before "' + at.trim() + '"');
    y = y.replace(at, () => step + at);
  }
  return y.replace('-- .niyamsutra/scripts ', () => '-- .niyamsutra/scripts .niyamsutra/VERSION ');
}
function dependabot() {
  const E = [['package.json', 'npm'], ['requirements.txt', 'pip'], ['pyproject.toml', 'pip'], ['Pipfile', 'pip'], ['go.mod', 'gomod'], ['Cargo.toml', 'cargo'], ['composer.json', 'composer'], ['Gemfile', 'bundler'], ['pom.xml', 'maven'], ['build.gradle', 'gradle'], ['build.gradle.kts', 'gradle'], ['pubspec.yaml', 'pub'], ['mix.exs', 'mix'], ['Package.swift', 'swift'], ['Dockerfile', 'docker']];
  const seen = new Set();
  const msg = '    commit-message:\n      prefix: "build(deps)"\n'; // conventional commits, so bot PRs pass the commit-message check
  let y = 'version: 2\nupdates:\n  - package-ecosystem: github-actions\n    directory: /\n    schedule: { interval: weekly }\n' + msg;
  for (const [file, eco] of E) for (const d of dirsWith(file)) {
    const k = eco + d; if (seen.has(k)) continue; seen.add(k);
    y += `  - package-ecosystem: ${eco}\n    directory: /${d}\n    schedule: { interval: weekly }\n    open-pull-requests-limit: 5\n${msg}`;
  }
  return y;
}
if (!a['no-ci']) {
  if (inSub) notes.push(`CI NOT installed: this project is in the sub-folder "${relSub}" of a bigger git repo, and GitHub only reads .github/ at the repo root (${top}). Copy .niyamsutra/ci/github-niyamsutra.yml there as .github/workflows/niyamsutra.yml and add "working-directory: ${relSub}" / "cd ${relSub}" to its steps.`);
  else {
    managed('.github/dependabot.yml', Buffer.from(dependabot()));
    managed('.github/workflows/niyamsutra-main-watch.yml', fs.readFileSync(path.join(PAY, 'ci/github-niyamsutra-main-watch.yml')));
    managed('.github/workflows/niyamsutra.yml', Buffer.from(workflow()));
    managed('.github/pull_request_template.md', fs.readFileSync(path.join(PAY, 'ci/pull_request_template.md')));
    const owners = a.owners ? String(a.owners).split(',').join(' ') : '';
    put('.github/CODEOWNERS', owners ? `* ${owners}\n` : '# Set real owners, then required reviewers can work:\n# * @your-org/reviewers\n');
  }
}

// ---------- 6. git hooks ----------
let hooks = 'skipped';
if (!a['no-hooks']) {
  for (const h of ['commit-msg', 'pre-commit', 'pre-push', 'prepare-commit-msg']) {
    put('.githooks/' + h, fs.readFileSync(path.join(PAY, 'githooks', h)), { overwrite: true });
    try { fs.chmodSync(T('.githooks/' + h), 0o755); } catch { /* windows */ }
  }
  hooks = 'files written to .githooks';
  const hp = (inSub ? relSub + '/' : '') + '.githooks';
  if (!a['no-git-config']) {
    if (top) {
      const cur = sh('git', ['config', 'core.hooksPath']).stdout.trim();
      if (!cur || cur === hp) { sh('git', ['config', 'core.hooksPath', hp]); if (!cur) hooksSet = hp; hooks = `active (core.hooksPath=${hp})`; }
      else hooks = `NOT set: core.hooksPath is already "${cur}" - call ${hp}/* from it`;
    } else hooks = `files written; run "git init" then "git config core.hooksPath ${hp}"`;
  } else hooks += ` (run: git config core.hooksPath ${hp})`;
}

// ---------- 7. Claude Code guard (merged into existing settings, never silently replaced) ----------
const parseLoose = (t) => { try { return JSON.parse(t); } catch { /* try JSONC */ } try { return JSON.parse(t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')); } catch { return null; } };
if (tools.includes('claude')) {
  const sp = '.claude/settings.json';
  let s = {}, ok = true;
  if (exists(sp)) {
    const txt = readT(sp);
    const strictJson = (() => { try { JSON.parse(txt); return true; } catch { return false; } })();
    s = parseLoose(txt);
    if (s === null) { ok = false; notes.push('.claude/settings.json could not be parsed (left untouched). Add the NiyamSutra hook by hand: PreToolUse, matcher "Bash", command: node "$CLAUDE_PROJECT_DIR/.niyamsutra/scripts/niyamsutra.mjs" hook claude-bash'); }
    else if (!strictJson) { fs.writeFileSync(T(sp + '.bak'), txt); notes.push('.claude/settings.json had comments/trailing commas: backup saved as settings.json.bak (comments are not kept)'); }
  }
  if (ok) {
    s.hooks ||= {};
    s.hooks.PreToolUse ||= [];
    const has = (k) => JSON.stringify(s.hooks.PreToolUse).includes(k);
    let changed = false;
    if (!has('claude-bash')) { s.hooks.PreToolUse.push({ matcher: 'Bash', hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.niyamsutra/scripts/niyamsutra.mjs" hook claude-bash' }] }); changed = true; }
    if (!has('claude-edit')) { s.hooks.PreToolUse.push({ matcher: 'Write|Edit|MultiEdit|NotebookEdit', hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.niyamsutra/scripts/niyamsutra.mjs" hook claude-edit' }] }); changed = true; }
    if (changed) {
      if (exists(sp) && !exists(sp + '.bak')) fs.writeFileSync(T(sp + '.bak'), readT(sp));
      put(sp, JSON.stringify(s, null, 2) + '\n', { overwrite: true });
    }
  }
}
{
  const { writeHooks } = await import(pathToFileURL(path.join(PAY, 'scripts/adapters.mjs')).href);
  writeHooks(target, tools, (n) => notes.push(n));
}
if (tools.includes('aider')) { if (!put('.aider.conf.yml', 'read: [CONVENTIONS.md]\n') && !/CONVENTIONS\.md/.test(readT('.aider.conf.yml'))) notes.push('.aider.conf.yml exists without CONVENTIONS.md: add "read: [CONVENTIONS.md]" or start aider with --read CONVENTIONS.md'); }

// ---------- 7b. 1.1 -> 1.2+ migration: the top-level report is no longer committed (one report per branch) ----------
if (top) for (const f of ['.niyamsutra/reports/niyamsutra-report.html', '.niyamsutra/reports/niyamsutra-report.json']) {
  if (sh('git', ['ls-files', '--error-unmatch', '--', f]).status === 0) { sh('git', ['rm', '--cached', '-q', '--', f]); notes.push(`${f} is no longer committed (reports are per branch now): removed it from the git index, the file stays on disk. Commit that deletion.`); }
}

// ---------- 8. .gitignore / .gitattributes (append only) ----------
{
  const gi = exists('.gitignore') ? readT('.gitignore') : '';
  const want = ['.niyamsutra/data/last-gate.json', '.niyamsutra/reports/niyamsutra-report.html', '.niyamsutra/reports/niyamsutra-report.json'].filter((l) => !gi.split(/\r?\n/).includes(l));
  if (want.length) fs.writeFileSync(T('.gitignore'), gi.replace(/\s*$/, gi ? '\n' : '') + '# NiyamSutra volatile output (the per-branch reports under .niyamsutra/reports/branches/ ARE committed)\n' + want.join('\n') + '\n');
}
const ga = exists('.gitattributes') ? readT('.gitattributes') : '';
{
  const dirs = ['.claude', '.cursor', '.kiro', '.agents', '.windsurf', '.clinerules', '.roo', '.continue', '.amazonq', '.augment', '.trae', '.junie', '.grok', '.opencode', '.gemini', '.goose', 'niyamsutra-crew', '.factory'];
  const want = ['.niyamsutra/** text eol=lf', '.githooks/* text eol=lf', '*.sh text eol=lf', ...dirs.map((d) => `${d}/** text eol=lf`), '/CLAUDE.md text eol=lf', '/AGENTS.md text eol=lf', '/GEMINI.md text eol=lf', '/CONVENTIONS.md text eol=lf', '/.rules text eol=lf', '/.goosehints text eol=lf', '.github/copilot-instructions.md text eol=lf', '.github/prompts/** text eol=lf', '.github/agents/** text eol=lf', '.github/skills/** text eol=lf'];
  const have = new Set(ga.split(/\r?\n/).map((l) => l.trim()));
  const add = want.filter((l) => !have.has(l));
  if (add.length || !ga.includes('# NiyamSutra:')) fs.writeFileSync(T('.gitattributes'), ga.replace(/\s*$/, ga ? '\n' : '') + (ga.includes('# NiyamSutra:') ? '' : '# NiyamSutra: LF line endings so generated files and hooks do not "drift" on Windows (autocrlf)\n') + add.join('\n') + '\n');
}

fs.writeFileSync(T('.niyamsutra/.kit-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

// ---------- 9. generate tool files + first docs refresh ----------
const g = spawnSync(process.execPath, [T('.niyamsutra/scripts/niyamsutra.mjs'), 'docs'], { encoding: 'utf8' });
log((g.stdout || g.stderr || '').trim());
record(target, before, hooksSet);
if (a.quiet && notes.length) console.log('NiyamSutra NOTES:\n  - ' + notes.join('\n  - '));
log(`
NiyamSutra kit ${VERSION} ${prevVersion && prevVersion !== VERSION ? `(upgraded from ${prevVersion})` : prevVersion ? '(re-installed)' : 'installed'} in ${target}${inSub ? `  [sub-folder "${relSub}" of repo ${top}]` : ''}
  files added: ${stats.added}, refreshed: ${stats.refreshed}, kept (you edited): ${stats.kept.length}   git hooks: ${hooks}
  tools: ${tools.join(', ')}
  stack detected: ${stack.split('\n').join(' | ')}${stats.kept.length ? `\n  kept your versions of: ${stats.kept.slice(0, 6).join(', ')}${stats.kept.length > 6 ? ' ...' : ''} (new defaults are next to them as *.kit-new)` : ''}${notes.length ? '\nNOTES:\n  - ' + notes.join('\n  - ') : ''}
Next:
  1. Check commands in .niyamsutra/niyamsutra.config.json (auto-detected = a first guess) and .niyamsutra/src/constitution/00-project-context.md
  2. node .niyamsutra/scripts/niyamsutra.mjs setup   (where the code is hosted: GitHub Free/Enterprise, GitLab...; which IDEs; documents) then project-review
  3. node .niyamsutra/scripts/niyamsutra.mjs gate   (then commit .niyamsutra/reports - a fresh report is required to push)
  4. Read .niyamsutra/docs/getting-started.html
  5. Start a ticket in your tool(s): ${tools.filter((t) => TOOL_CALLS[t]).map((t) => TOOL_CALLS[t].label + ' ' + callFor(t, 'niyamsutra-workflow') + ' ABC-123').join(' | ')}`);
