// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// intel: are the exact versions this project locks known to be vulnerable, actively exploited or malicious?
//   intel --yes                 ask OSV.dev, CISA KEV and FIRST EPSS (package names and versions only), keep a dated snapshot
//   intel [--offline]           judge the project against the snapshot; missing or old data is NOT_RUN, never PASS
//   intel check <pkg>@<version> [--eco npm] --yes
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, read, write, die, git, config } from './lib.mjs';
import { egress } from './egress.mjs';
import { inventory } from './inventory.mjs';

export const OSV_ECOSYSTEM = { npm: 'npm', pypi: 'PyPI', maven: 'Maven', nuget: 'NuGet', composer: 'Packagist', gem: 'RubyGems', cargo: 'crates.io', pub: 'Pub', swift: 'SwiftURL', golang: 'Go' };
export const SNAPSHOT = () => path.join(ASD, 'reports', 'intel-snapshot.json');
export const key = (c) => `${c.eco}:${c.name}@${c.version}`;
const URLS = { osv: 'https://api.osv.dev/v1', kev: 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', epss: 'https://api.first.org/data/v1/epss' };

const num = (v) => String(v).replace(/^v/, '').split(/[.+-]/).map((x) => (/^\d+$/.test(x) ? +x : -1));
const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export function fixedFor(vuln, c) {
  const all = (vuln.affected || []).filter((a) => !a.package || a.package.name.toLowerCase() === c.name.toLowerCase()).flatMap((a) => (a.ranges || []).filter((r) => r.type !== 'GIT').flatMap((r) => (r.events || []).map((e) => e.fixed).filter(Boolean)));
  return all.filter((v) => newer(v, c.version)).sort((a, b) => (newer(a, b) ? 1 : -1))[0] || '';
}

// get(url, body?) -> parsed JSON. Only names and versions are ever in a body or URL.
export async function collect(components, get) {
  const asked = components.filter((c) => OSV_ECOSYSTEM[c.eco]);
  const hits = [];
  for (let i = 0; i < asked.length; i += 500) {
    const part = asked.slice(i, i + 500);
    const r = await get(URLS.osv + '/querybatch', { queries: part.map((c) => ({ package: { name: c.name, ecosystem: OSV_ECOSYSTEM[c.eco] }, version: c.eco === 'golang' ? c.version.replace(/^v/, '') : c.version })) });
    if (!Array.isArray(r?.results) || r.results.length !== part.length) throw new Error('unexpected answer from OSV');
    r.results.forEach((x, k) => { for (const v of x.vulns || []) hits.push({ c: part[k], id: v.id }); });
  }
  const detail = new Map();
  for (const id of new Set(hits.map((h) => h.id))) detail.set(id, await get(`${URLS.osv}/vulns/${encodeURIComponent(id)}`));
  const cves = (v) => [v.id, ...(v.aliases || [])].filter((x) => /^CVE-/.test(x));
  const allCves = [...new Set([...detail.values()].flatMap(cves))];
  const kev = new Set(allCves.length ? ((await get(URLS.kev)).vulnerabilities || []).map((k) => k.cveID) : []);
  const epss = new Map();
  for (let i = 0; i < allCves.length; i += 80) for (const e of (await get(`${URLS.epss}?cve=${allCves.slice(i, i + 80).join(',')}`)).data || []) epss.set(e.cve, +e.epss);
  return hits.map(({ c, id }) => {
    const v = detail.get(id), mine = cves(v);
    return { package: key(c), id, cve: mine[0] || '', severity: String(v.database_specific?.severity || (v.severity || [])[0]?.score || 'unknown'), kev: mine.some((x) => kev.has(x)), epss: mine.length && mine.some((x) => epss.has(x)) ? Math.max(...mine.map((x) => epss.get(x) || 0)) : null, malicious: /^MAL-/.test(id) || (v.aliases || []).some((a) => /^MAL-/.test(a)), fixed: fixedFor(v, c), link: `https://osv.dev/vulnerability/${id}` };
  });
}

// pure: snapshot + what is locked now + the date -> PASS | WARN | FAIL | NOT_RUN
export function assess(snapshot, components, now, maxAgeDays = 7) {
  const asked = components.filter((c) => OSV_ECOSYSTEM[c.eco]), uncovered = components.filter((c) => !OSV_ECOSYSTEM[c.eco]).map(key);
  const none = (why) => ({ status: 'NOT_RUN', why, findings: [], uncovered });
  if (!asked.length) return none('no locked package that OSV covers');
  if (!snapshot?.fetchedAt) return none('no data yet: run `intel --yes`');
  const age = (now - Date.parse(snapshot.fetchedAt)) / 864e5;
  const findings = snapshot.findings.filter((f) => asked.some((c) => key(c) === f.package)).sort((a, b) => (b.malicious - a.malicious) || (b.kev - a.kev) || ((b.epss || 0) - (a.epss || 0)));
  if (findings.some((f) => f.malicious || f.kev)) return { status: 'FAIL', why: 'a malicious or actively exploited package is locked', findings, uncovered };
  const unasked = asked.filter((c) => !snapshot.queried.includes(key(c)));
  if (!(age <= maxAgeDays)) return { ...none(`data is ${Math.floor(age)} days old (limit ${maxAgeDays}): run \`intel --yes\``), findings };
  if (unasked.length) return { ...none(`${unasked.length} locked package(s) were never checked, e.g. ${key(unasked[0])}: run \`intel --yes\``), findings };
  return { status: findings.length ? 'WARN' : 'PASS', why: findings.length ? `${findings.length} known vulnerability(ies)` : `${asked.length} locked package(s) checked, no known vulnerability`, findings, uncovered };
}

export const line = (f) => `${f.package}  ${f.id}${f.cve && f.cve !== f.id ? ' ' + f.cve : ''}  severity ${f.severity}  KEV ${f.kev ? 'YES' : 'no'}  EPSS ${f.epss === null ? 'n/a' : (100 * f.epss).toFixed(1) + '%'}${f.malicious ? '  MALICIOUS: remove it and rotate the secrets of any machine that installed it' : ''}  ${f.fixed ? 'fixed in ' + f.fixed : 'no fixed version listed'}  ${f.link}`;

const getter = async (url, body) => {
  const data = body ? JSON.stringify(body) : undefined;
  egress({ kind: 'intel', target: url.split('?')[0], bytes: data ? data.length : 0, why: 'niyamsutra intel: package names, versions and CVE ids' });
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: data, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
};

export const locked = () => inventory((git(['ls-files']) || '').split('\n').filter(Boolean), (f) => read(path.join(ROOT, f))).components;
export const snapshot = () => { try { return JSON.parse(fs.readFileSync(SNAPSHOT(), 'utf8')); } catch { return null; } };
export const judge = (components = locked()) => assess(snapshot(), components, Date.now(), config().intel?.maxAgeDays ?? 7);

export async function run(a) {
  if (a.json || a.sarif) { const v = judge(); (await import('./sarif.mjs')).emit(a, 'intel', [{ id: 'intel', name: 'Malicious or exploited dependency', status: { FAIL: 'fail', WARN: 'warn', PASS: 'pass' }[v.status] || 'skip', detail: v.why || '' }]); }
  if (a._[0] === 'check') {
    const spec = String(a._[1] || ''), at = spec.lastIndexOf('@'), eco = String(a.eco && a.eco !== true ? a.eco : 'npm');
    if (at < 1 || !OSV_ECOSYSTEM[eco]) die('usage: intel check <package>@<version> [--eco ' + Object.keys(OSV_ECOSYSTEM).join('|') + '] --yes');
    if (!a.yes) die('this sends the package name and version to api.osv.dev. Add --yes to allow it.');
    const found = await collect([{ eco, name: spec.slice(0, at), version: spec.slice(at + 1) }], getter);
    console.log(found.length ? found.map(line).join('\n') : `${spec}: no known vulnerability at OSV today`);
    if (found.length) process.exitCode = 1;
    return;
  }
  const components = locked();
  if (a.yes && !a.offline) {
    const asked = components.filter((c) => OSV_ECOSYSTEM[c.eco]);
    if (asked.length) {
      const findings = await collect(asked, getter);
      write(SNAPSHOT(), JSON.stringify({ fetchedAt: new Date().toISOString(), queried: asked.map(key), findings }, null, 1) + '\n');
    }
  }
  const r = judge(components);
  console.log(`intel: ${r.status}: ${r.why}`);
  for (const f of r.findings) console.log('  ' + line(f));
  if (r.uncovered.length) console.log(`  NOT_COVERED by OSV: ${r.uncovered.length} item(s), e.g. ${r.uncovered.slice(0, 3).join(', ')}`);
  if (r.status === 'FAIL' || (r.status !== 'PASS' && a.strict)) process.exitCode = 1;
}
