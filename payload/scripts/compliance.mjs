// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// compliance cra [--now <ISO time>]: EU Cyber Resilience Act readiness pack in .niyamsutra/reports/cra/. No network.
// An aid for the people responsible, not legal advice, and it certifies nothing.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, config, read, readJson, write, writeJson, die, git } from './lib.mjs';
import { inventory, cyclonedx, purl } from './inventory.mjs';
import { assess, snapshot, key } from './intel.mjs';

const NOTICE = 'This pack is an aid. It is not legal advice and does not certify compliance with the Cyber Resilience Act (Regulation (EU) 2024/2847).';
const MARK = 'DRAFT-TODO';
const HOUR = 36e5;
const PRODUCT = ['manufacturer', 'product', 'version', 'contact', 'supportUntil'];
// filled in by a person in the draft report; each empty one is a gap
const HUMAN = ['summary', 'affectedProductVersions', 'memberStates', 'correctiveMeasure', 'correctiveAvailableAt', 'earlyWarningSentAt', 'notificationSentAt', 'finalReportSentAt'];

const SECURITY_MD = `# Security policy

<!-- ${MARK}: review this draft, fill every TODO, then delete this line. -->

## Reporting a vulnerability

Report it privately to: TODO contact address. Do not open a public issue.
We acknowledge a report within TODO days and agree a disclosure date with you.

## Supported versions

Security updates are provided until: TODO end of the support period.
`;

// a file that exists but does not parse stops the command: it may hold a person's edits
const existing = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null);

export async function run(a) {
  if (a._[0] !== 'cra') die('usage: compliance cra [--now <ISO time>]');
  const now = a.now === undefined ? Date.now() : Date.parse(a.now);
  if (Number.isNaN(now)) die('--now must be an ISO time, e.g. 2026-09-12T08:00:00Z');
  const iso = new Date(now).toISOString();
  const dir = path.join(ASD, 'reports', 'cra'), gaps = [];
  // drafts describe undisclosed vulnerabilities: keep the pack out of git
  write(path.join(dir, '.gitignore'), '*\n');

  const pkg = readJson(path.join(ROOT, 'package.json'), {});
  const cra = { version: pkg.version, ...config().cra };
  for (const f of PRODUCT) if (!cra[f]) gaps.push(`product: "${f}" is missing (set cra.${f} in .niyamsutra/niyamsutra.config.json)`);
  if (cra.supportUntil && !(Date.parse(cra.supportUntil) > now)) gaps.push('support period: cra.supportUntil is not a date in the future');

  const inv = inventory((git(['ls-files']) || '').split('\n').filter(Boolean), (f) => read(path.join(ROOT, f)));
  if (!inv.components.length) gaps.push('SBOM: no locked component found');
  for (const x of inv.notCovered) gaps.push(`SBOM: ${x.file} not covered (${x.why})`);
  writeJson(path.join(dir, 'sbom.cdx.json'), cyclonedx(inv, cra.product || path.basename(ROOT), iso));

  const intel = assess(snapshot(), inv.components, now, config().intel?.maxAgeDays ?? 7);
  if (intel.status === 'NOT_RUN') gaps.push(`vulnerability data: ${intel.why}`);
  if (intel.uncovered.length) gaps.push(`vulnerability data: ${intel.uncovered.length} component(s) not covered by OSV`);

  const vexFile = path.join(dir, 'vex.cdx.json');
  const before = existing(vexFile)?.vulnerabilities || [];
  const refOf = new Map(inv.components.map((c) => [key(c), purl(c)]));
  const found = intel.findings.map((f) => {
    const id = f.cve || f.id, ref = refOf.get(f.package);
    const old = before.find((v) => v.id === id && v.affects[0].ref === ref);
    return { id, source: { name: 'OSV', url: f.link }, affects: [{ ref }], analysis: old?.analysis || { state: 'in_triage' } };
  });
  // statements for findings that are gone stay: a person's analysis is evidence
  const vulnerabilities = [...found, ...before.filter((v) => !found.some((x) => x.id === v.id && x.affects[0].ref === v.affects[0].ref))];
  writeJson(vexFile, { bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, metadata: { timestamp: iso }, vulnerabilities });
  for (const v of vulnerabilities) if (v.analysis.state === 'in_triage') gaps.push(`VEX: ${v.id} on ${v.affects[0].ref} is still in_triage`);

  const policy = ['SECURITY.md', '.github/SECURITY.md', 'docs/SECURITY.md'].find((f) => fs.existsSync(path.join(ROOT, f)));
  if (!policy) fs.writeFileSync(path.join(ROOT, 'SECURITY.md'), SECURITY_MD, { flag: 'wx' });
  if (read(path.join(ROOT, policy || 'SECURITY.md')).includes(MARK)) gaps.push(`disclosure: ${policy || 'SECURITY.md'} is still a draft`);

  // the first run that sees a finding starts its clock; later runs never move it
  const kev = intel.findings.filter((f) => f.kev);
  for (const f of kev) {
    const file = path.join(dir, `report-${`${f.package}-${f.cve || f.id}`.replace(/[^A-Za-z0-9.-]+/g, '_')}.json`);
    if (fs.existsSync(file)) continue;
    writeJson(file, { status: 'DRAFT', notice: NOTICE, vulnerability: f.cve || f.id, package: f.package, link: f.link, fixedIn: f.fixed || null, awareAt: iso, ...Object.fromEntries(HUMAN.map((k) => [k, null])) });
  }
  // every draft on disk, also for a package since upgraded: the duty does not end with the upgrade
  const reports = fs.readdirSync(dir).filter((f) => /^report-.*\.json$/.test(f)).sort().map((f) => {
    const r = existing(path.join(dir, f)), aware = Date.parse(r.awareAt);
    if (Number.isNaN(aware)) die(`${f}: awareAt is not a time`);
    for (const k of HUMAN) if (!r[k]) gaps.push(`${f}: "${k}" is missing`);
    const at = (ms) => new Date(ms).toISOString();
    const fixed = Date.parse(r.correctiveAvailableAt);
    return { file: f, ...r, earlyWarningDue: at(aware + 24 * HOUR), notificationDue: at(aware + 72 * HOUR), finalReportDue: Number.isNaN(fixed) ? '14 days after a corrective measure is available' : at(fixed + 14 * 24 * HOUR) };
  });

  const status = kev.length ? 'FAIL' : gaps.length ? 'INCOMPLETE' : 'PASS';
  write(path.join(dir, 'reporting-checklist.md'), `# CRA reporting checklist

${NOTICE}

Reporting duties apply from 11 September 2026. For an actively exploited vulnerability or a severe incident, report through the ENISA single reporting platform to your coordinator CSIRT:

- [ ] Early warning within 24 hours of becoming aware
- [ ] Notification within 72 hours of becoming aware
- [ ] Final report: exploited vulnerability, within 14 days after a corrective measure is available; severe incident, within one month after the notification
- [ ] Inform affected users and what they can do

This command drafts reports for known exploited vulnerabilities only, not for incidents. Check that each one really affects your product.

${reports.map((r) => `## ${r.vulnerability} in ${r.package}\n\nDraft: ${r.file}\n\n- Aware: ${r.awareAt}\n- Early warning due: ${r.earlyWarningDue}\n- Notification due: ${r.notificationDue}\n- Final report due: ${r.finalReportDue}`).join('\n\n') || 'No draft report.'}
`);
  write(path.join(dir, 'summary.md'), `# CRA readiness: ${status}\n\n${NOTICE}\n\nGenerated ${iso}. Support period ends: ${cra.supportUntil || 'not set'} (the Act generally expects at least 5 years).\n\n## Gaps\n\n${gaps.map((g) => '- ' + g).join('\n') || 'None found by this command.'}\n`);
  console.log(`compliance cra: ${status}: ${gaps.length} gap(s), ${reports.length} draft report(s). Pack in .niyamsutra/reports/cra/`);
  for (const g of gaps) console.log('  GAP ' + g);
  for (const r of reports) console.log(`  REPORT ${r.vulnerability} ${r.package}: 24h ${r.earlyWarningDue}, 72h ${r.notificationDue}`);
  console.log(NOTICE);
  if (status !== 'PASS') process.exitCode = 1;
}
