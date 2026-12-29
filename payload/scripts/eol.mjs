// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// eol: runtimes, frameworks, databases and base images that are at or near end of life, from a dated copy of endoflife.date.
//   eol --yes     refresh the copy (only product names are sent) and report
//   eol           report from the saved copy; no copy or an old one is NOT_RUN
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, read, write, git, config } from './lib.mjs';
import { egress } from './egress.mjs';
import { inventory } from './inventory.mjs';

export const SNAPSHOT = () => path.join(ASD, 'reports', 'eol-snapshot.json');
const IMAGES = { node: 'nodejs', python: 'python', ruby: 'ruby', php: 'php', golang: 'go', postgres: 'postgresql', mysql: 'mysql', mariadb: 'mariadb', mongo: 'mongodb', redis: 'redis', nginx: 'nginx', ubuntu: 'ubuntu', debian: 'debian', alpine: 'alpine', 'eclipse-temurin': 'eclipse-temurin' };
const FRAMEWORKS = { 'npm:react': 'react', 'npm:vue': 'vue', 'npm:@angular/core': 'angular', 'npm:express': 'express', 'npm:next': 'nextjs', 'pypi:django': 'django', 'gem:rails': 'rails', 'composer:laravel/framework': 'laravel', 'maven:org.springframework.boot:spring-boot': 'spring-boot', 'maven:org.springframework.boot:spring-boot-starter': 'spring-boot' };
const version = (s) => /(\d+(\.\d+)*)/.exec(String(s ?? ''))?.[1] || '';

// -> [{ product, version, file }]; product '' = something we saw but have no data source for
export function detect(files, rd) {
  const out = [], add = (product, v, file) => { if (version(v)) out.push({ product, version: version(v), file }); };
  const own = files.filter((f) => !/(^|\/)(node_modules|vendor|\.niyamsutra|tests?|fixtures)\//.test(f));
  for (const f of own) {
    const base = f.split('/').pop();
    if (base === 'package.json') { try { add('nodejs', JSON.parse(rd(f)).engines?.node, f); } catch { /* reported elsewhere */ } }
    else if (base === '.nvmrc' || base === '.node-version') add('nodejs', rd(f), f);
    else if (base === '.python-version' || base === 'runtime.txt') add('python', rd(f), f);
    else if (base === '.ruby-version') add('ruby', rd(f), f);
    else if (base === 'go.mod') add('go', /^go\s+([\d.]+)/m.exec(rd(f))?.[1], f);
    else if (/\.(cs|fs|vb)proj$/.test(base)) add('dotnet', /<TargetFrameworks?>\s*net(\d+\.\d+)/.exec(rd(f))?.[1], f);
    else if (base === 'pom.xml') add('eclipse-temurin', /<(java\.version|maven\.compiler\.(release|source))>\s*([\d.]+)/.exec(rd(f))?.[3], f);
    else if (base === 'composer.json') { try { add('php', JSON.parse(rd(f)).require?.php, f); } catch { /* reported elsewhere */ } }
  }
  for (const c of inventory(files, rd).components) {
    if (c.eco === 'docker') { const image = c.name.split('/').pop(); if (IMAGES[image]) add(IMAGES[image], c.version, c.file); else out.push({ product: '', version: c.version, file: c.file, name: c.name }); }
    else if (FRAMEWORKS[`${c.eco}:${c.name.toLowerCase()}`]) add(FRAMEWORKS[`${c.eco}:${c.name.toLowerCase()}`], c.version, c.file);
  }
  return [...new Map(out.map((x) => [`${x.product || x.name}@${x.version}`, x])).values()];
}

// the release line that the version belongs to: the longest cycle that is a prefix of it
export const cycleOf = (cycles, v) => cycles.filter((c) => (v + '.').startsWith(String(c.cycle) + '.')).sort((a, b) => String(b.cycle).length - String(a.cycle).length)[0];

export function assess(snapshot, found, now, { warnDays = 180, maxAgeDays = 30, fail = true } = {}) {
  if (!found.length) return { status: 'NOT_APPLICABLE', rows: [], why: 'no runtime, framework or base image version found' };
  if (!snapshot?.fetchedAt) return { status: 'NOT_RUN', rows: [], why: 'no data yet: run `eol --yes`' };
  const rows = found.map((x) => {
    const c = x.product && snapshot.products[x.product] && cycleOf(snapshot.products[x.product], x.version);
    if (!c) return { ...x, state: 'NOT_COVERED' };
    const upgrade = snapshot.products[x.product][0]?.latest || '';
    if (c.eol === false) return { ...x, state: 'PASS', upgrade };
    if (c.eol === true) return { ...x, state: fail ? 'FAIL' : 'WARN', eol: 'ended', upgrade };
    const left = (Date.parse(c.eol) - now) / 864e5;
    return { ...x, state: left < 0 ? (fail ? 'FAIL' : 'WARN') : left <= warnDays ? 'WARN' : 'PASS', eol: c.eol, upgrade };
  });
  const age = (now - Date.parse(snapshot.fetchedAt)) / 864e5;
  const worst = ['FAIL', 'WARN'].find((s) => rows.some((r) => r.state === s));
  if (worst) return { status: worst, rows, why: `${rows.filter((r) => r.state === worst).length} at or near end of life` };
  if (!(age <= maxAgeDays)) return { status: 'NOT_RUN', rows, why: `data is ${Math.floor(age)} days old (limit ${maxAgeDays}): run \`eol --yes\`` };
  if (rows.every((r) => r.state === 'NOT_COVERED')) return { status: 'NOT_COVERED', rows, why: 'none of the products is covered' };
  return { status: 'PASS', rows, why: 'all covered versions are supported' };
}
export const line = (r) => `${r.state.padEnd(11)} ${r.product || r.name} ${r.version}${r.eol ? `  end of life ${r.eol}` : ''}${r.upgrade && r.state !== 'PASS' ? `  newest ${r.upgrade}` : ''}  (${r.file})`;

export const found = () => detect((git(['ls-files']) || '').split('\n').filter(Boolean), (f) => read(path.join(ROOT, f)));
export const judge = (list = found()) => { let s = null; try { s = JSON.parse(fs.readFileSync(SNAPSHOT(), 'utf8')); } catch { /* none yet */ } return assess(s, list, Date.now(), config().eol || {}); };

export async function run(a) {
  const list = found();
  if (a.yes) {
    const products = {};
    for (const p of [...new Set(list.map((x) => x.product).filter(Boolean))]) {
      const url = `https://endoflife.date/api/${p}.json`;
      egress({ kind: 'eol', target: url, bytes: 0, why: 'niyamsutra eol: product name' });
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (r.status === 404) continue;
      if (!r.ok) throw new Error('endoflife.date answered ' + r.status);
      products[p] = (await r.json()).map((c) => ({ cycle: c.cycle, eol: c.eol, latest: c.latest }));
    }
    write(SNAPSHOT(), JSON.stringify({ fetchedAt: new Date().toISOString(), products }, null, 1) + '\n');
  }
  const r = judge(list);
  console.log(`eol: ${r.status}: ${r.why}`);
  for (const row of r.rows) console.log('  ' + line(row));
  if (r.status === 'FAIL' || (a.strict && r.status !== 'PASS')) process.exitCode = 1;
}
