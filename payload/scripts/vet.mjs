// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// vet: look at a package before it is installed. What we cannot check is ASK, never OK.
//   vet "<install command>" [--yes]     DENY (malicious), ASK (look-alike, too new, install script, lost provenance, unknown) or OK
//   vet --defaults [--write]            a release cooldown and no install scripts in .npmrc
// Registry lookups need --yes here, or "installGuard": { "online": true } in the config for the agent hooks.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, die, config } from './lib.mjs';
import { egress } from './egress.mjs';
import { lex } from './guard.mjs';

export const POPULAR = {
  npm: 'react react-dom lodash express axios chalk commander debug typescript eslint prettier webpack vite jest mocha next vue angular moment dayjs uuid dotenv cors body-parser mongoose sequelize prisma zod yup rxjs redux tailwindcss postcss babel-core esbuild rollup nodemon ts-node cross-env rimraf glob minimist yargs inquirer ora semver ws socket.io jsonwebtoken bcrypt passport multer sharp puppeteer playwright cheerio node-fetch request bluebird async underscore classnames styled-components'.split(' '),
  pypi: 'requests numpy pandas django flask fastapi boto3 urllib3 setuptools pip wheel pytest scipy matplotlib pillow sqlalchemy pydantic click jinja2 pyyaml cryptography beautifulsoup4 selenium tensorflow torch transformers scikit-learn aiohttp httpx redis celery openai anthropic'.split(' '),
};
const distance = (a, b) => { let prev2 = [], row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) { next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], prev2[j - 2] + 1); } prev2 = row; row = next; } return row[b.length]; };
export function lookalike(eco, name) {
  const list = POPULAR[eco] || [], n = name.toLowerCase(), flat = (x) => x.replace(/[-_.]/g, '');
  if (list.includes(n)) return '';
  return list.find((p) => flat(p) === flat(n) || (p.length >= 4 && distance(n, p) === 1)) || '';
}

const INSTALLERS = [
  [/^(npm)$/, ['install', 'i', 'add', 'in'], 'npm'], [/^(pnpm|yarn|bun)$/, ['add', 'install', 'i'], 'npm'], [/^(pip|pip3)$/, ['install'], 'pypi'], [/^uv$/, ['add'], 'pypi'], [/^(poetry|pipenv)$/, ['add', 'install'], 'pypi'],
  [/^cargo$/, ['add', 'install'], 'cargo'], [/^gem$/, ['install'], 'gem'], [/^composer$/, ['require'], 'composer'], [/^go$/, ['get', 'install'], 'golang'], [/^dotnet$/, ['add'], 'nuget'], [/^(npx|bunx|pipx|uvx)$/, null, ''],
];
const TAKES_VALUE = /^(-r|--requirement|-c|--constraint|-e|--editable|--prefix|--registry|--index-url|-i|--extra-index-url|--target|-t|--version|-v|--filter|-w|--workspace|--features|-F|--path|--source)$/;
// -> [{ eco, name, version }] named on the command line; a plain `npm install` / `npm ci` names none
export function parseInstall(command) {
  const out = [];
  for (const seg of lex(command)) {
    let w = seg.words.map((x) => x.text);
    while (w.length && (/^\w+=/.test(w[0]) || /^(sudo|env|command|time|nohup)$/.test(w[0]))) w = w.slice(1);
    if (/^(python3?|py)$/.test(w[0]) && w[1] === '-m') w = w.slice(2);
    if (w[0] === 'uv' && w[1] === 'pip') w = w.slice(1);
    const tool = path.basename(w[0] || '').replace(/\.(cmd|exe)$/i, '');
    const found = INSTALLERS.find(([re]) => re.test(tool));
    if (!found) continue;
    let [, verbs, eco] = found, rest = w.slice(1), runner = false;
    if (!verbs) { runner = true; eco = /^(npx|bunx)$/.test(tool) ? 'npm' : 'pypi'; if (rest.includes('--no-install') || rest.includes('--no')) continue; }
    else {
      const at = rest.findIndex((x) => verbs.includes(x));
      if (at < 0) { if ((tool === 'pnpm' || tool === 'yarn') && rest[0] === 'dlx') { runner = true; rest = rest.slice(1); } else continue; }
      else rest = rest.slice(at + 1);
      if (tool === 'dotnet') { if (rest[0] !== 'package' && rest[1] !== 'package') continue; rest = rest.slice(rest.indexOf('package') + 1); }
    }
    for (let i = 0; i < rest.length; i++) {
      const x = rest[i];
      if (x.startsWith('-')) { if (TAKES_VALUE.test(x)) i++; continue; }
      if (/^(\.|\/|file:|[A-Za-z]:\\)/.test(x) || /\.(whl|tgz|tar\.gz)$/.test(x)) continue; // a local file
      let name = x, version = '';
      if (/^(git\+|https?:|github:)/.test(x)) { out.push({ eco, name: x, version: '', url: true }); if (runner) break; continue; }
      const m = eco === 'pypi' ? /^([A-Za-z0-9_.-]+)(?:\[[^\]]*\])?(?:(==|>=|~=|<=|>|<|!=|@)(.*))?$/.exec(x) : /^(@[^/]+\/[^@]+|[^@:]+)(?:[@:](.+))?$/.exec(x);
      if (m) { name = m[1]; version = (eco === 'pypi' ? (m[2] === '==' || m[2] === '@' ? m[3] : '') : m[2]) || ''; }
      if (runner && eco === 'npm' && fs.existsSync(path.join(ROOT, 'node_modules', name))) break; // already installed: nothing new arrives
      out.push({ eco, name, version });
      if (runner) break; // the rest are the tool's own arguments
    }
  }
  return out;
}

// get(url) -> json; throws when unreachable. -> { level: 'DENY'|'ASK'|'OK', why: [] }
export async function vetPackage(p, { get, now = Date.now(), cooldownDays = 7, allow = [], malicious = [] } = {}) {
  if (allow.includes(p.name)) return { level: 'OK', why: ['on the allow list'] };
  if (p.url) return { level: 'ASK', why: ['installed from a URL: no registry has checked it'] };
  if (malicious.includes(`${p.eco}:${p.name}`)) return { level: 'DENY', why: ['recorded as malicious'] };
  const why = [], like = lookalike(p.eco, p.name);
  if (like) why.push(`the name looks like "${like}"`);
  if (!get) why.push('registry not checked (offline)');
  else try {
    if (p.eco === 'npm') {
      const d = await get(`https://registry.npmjs.org/${p.name.replace(/\//g, '%2F')}`);
      const version = d.versions?.[p.version] ? p.version : d['dist-tags']?.[p.version || 'latest'];
      const v = d.versions?.[version];
      if (!v) throw new Error('version not found');
      const osv = await get('https://api.osv.dev/v1/query', { package: { name: p.name, ecosystem: 'npm' }, version });
      if ((osv.vulns || []).some((x) => /^MAL-/.test(x.id))) return { level: 'DENY', why: ['recorded as malicious: ' + osv.vulns.find((x) => /^MAL-/.test(x.id)).id] };
      const age = (now - Date.parse(d.time?.[version])) / 864e5;
      if (!(age >= cooldownDays)) why.push(`version ${version} was published ${Math.max(0, Math.floor(age))} day(s) ago (cooldown ${cooldownDays})`);
      const older = Object.keys(d.versions).filter((x) => Date.parse(d.time?.[x]) < Date.parse(d.time?.[version])).sort((a, b) => Date.parse(d.time[b]) - Date.parse(d.time[a]))[0];
      const runs = (x) => ['preinstall', 'install', 'postinstall'].filter((k) => x?.scripts?.[k]);
      if (runs(v).length && !(older && runs(d.versions[older]).length)) why.push(`runs code at install time (${runs(v).join(', ')})${older ? ', which ' + older + ' did not' : ''}`);
      if (older && d.versions[older].dist?.attestations && !v.dist?.attestations) why.push(`lost the provenance that ${older} had`);
    } else if (p.eco === 'pypi') {
      const d = await get(`https://pypi.org/pypi/${encodeURIComponent(p.name)}/json`);
      const version = p.version || d.info?.version, file = d.releases?.[version]?.[0];
      if (!file) throw new Error('version not found');
      const osv = await get('https://api.osv.dev/v1/query', { package: { name: p.name, ecosystem: 'PyPI' }, version });
      if ((osv.vulns || []).some((x) => /^MAL-/.test(x.id))) return { level: 'DENY', why: ['recorded as malicious'] };
      const age = (now - Date.parse(file.upload_time_iso_8601)) / 864e5;
      if (!(age >= cooldownDays)) why.push(`version ${version} was published ${Math.max(0, Math.floor(age))} day(s) ago (cooldown ${cooldownDays})`);
    } else why.push(`no registry check for ${p.eco} packages yet`);
  } catch (e) { why.push('registry data unknown: ' + String(e.message).split('\n')[0]); }
  return { level: why.length ? 'ASK' : 'OK', why };
}

const getter = async (url, body) => {
  egress({ kind: 'vet', target: url, bytes: body ? JSON.stringify(body).length : 0, why: 'niyamsutra vet: package name and version' });
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
};

async function vetAll(command, online) {
  const asked = parseInstall(command);
  if (!asked.length) return [];
  let c = {}; try { c = config().installGuard || {}; } catch { /* broken config: defaults */ }
  if (c.enabled === false) return [];
  let malicious = [];
  try { malicious = JSON.parse(fs.readFileSync(path.join(ROOT, '.niyamsutra/reports/intel-snapshot.json'), 'utf8')).findings.filter((f) => f.malicious).map((f) => f.package.replace(/@[^@]*$/, '')); } catch { /* no snapshot yet */ }
  const get = online ?? c.online ? getter : null;
  const out = [];
  for (const p of asked.slice(0, 20)) out.push({ ...p, ...(await vetPackage(p, { get, cooldownDays: c.cooldownDays ?? 7, allow: c.allow || [], malicious })) });
  return out;
}
const say = (r) => `${r.name}${r.version ? '@' + r.version : ''}: ${r.why.join('; ')}`;
// for the agent hooks: -> null | { level: 'deny'|'ask', why }
export async function vetCommand(command) {
  const res = await vetAll(command);
  for (const level of ['DENY', 'ASK']) { const hit = res.filter((r) => r.level === level); if (hit.length) return { level: level.toLowerCase(), why: 'install guard: ' + hit.map(say).join(' | ') }; }
  return null;
}

export async function run(a) {
  if (a.defaults) {
    const f = path.join(ROOT, '.npmrc');
    let have = '';
    try { have = fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const add = [['ignore-scripts', 'true'], ['min-release-age', '7']].filter(([k]) => !new RegExp(`^\\s*${k}\\s*=`, 'm').test(have)).map((x) => x.join('='));
    if (!add.length) return console.log('.npmrc already has both settings');
    if (!a.write) return console.log('would add to .npmrc (run with --write): ' + add.join(', '));
    fs.writeFileSync(f, have + (have && !have.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n');
    return console.log('added to .npmrc: ' + add.join(', ') + '. min-release-age needs a recent npm; ignore-scripts may need `npm rebuild` for native packages.');
  }
  const command = a._.join(' ');
  if (!command) die('usage: vet "npm install <package>" [--yes]  |  vet --defaults [--write]');
  const res = await vetAll(command, !!a.yes);
  if (!res.length) return console.log('no package is named in that command');
  for (const r of res) console.log(`${r.level.padEnd(4)} ${say(r) || r.name}`);
  if (res.some((r) => r.level !== 'OK')) process.exitCode = 1;
}
