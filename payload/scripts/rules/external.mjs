// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Optional adapter: security.iacScanner = "trivy" | "checkov". Reads files only, no cloud credentials.
import { spawnSync } from 'node:child_process';

export const SCANNERS = {
  trivy: {
    args: ['config', '--format', 'json', '--quiet', '--skip-check-update', '.'],
    parse: (j) => (j.Results || []).flatMap((r) => (r.Misconfigurations || []).map((m) => ({ rule: m.ID, severity: /CRITICAL|HIGH/.test(m.Severity) ? 'high' : 'medium', file: r.Target, line: m.CauseMetadata?.StartLine || 1, fix: m.Resolution || m.Title, link: m.PrimaryURL || '' }))),
  },
  checkov: {
    args: ['-d', '.', '-o', 'json', '--quiet', '--compact', '--skip-download'],
    parse: (j) => [j].flat().flatMap((x) => x.results?.failed_checks || []).map((c) => ({ rule: c.check_id, severity: /LOW|MEDIUM/.test(c.severity || '') ? 'medium' : 'high', file: String(c.file_path || '').replace(/^[\\/]/, ''), line: c.file_line_range?.[0] || 1, fix: c.check_name, link: c.guideline || '' })),
  },
};
// fixed command names and arguments only, so the Windows shell (needed for .cmd shims) sees no user input
const exec = (bin, args, cwd) => spawnSync(bin, args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20, timeout: 300000, shell: process.platform === 'win32' });

// -> { findings, notRun } — a scanner that did not run is never a pass
export function external(name, cwd, run = exec) {
  const s = SCANNERS[name];
  if (!s) return { findings: [], notRun: [`unknown iacScanner "${name}" (use ${Object.keys(SCANNERS).join(' or ')})`] };
  const r = run(name, s.args, cwd);
  try {
    return { findings: s.parse(JSON.parse(r.stdout)).map((f) => ({ ...f, engine: name })), notRun: [] };
  } catch {
    return { findings: [], notRun: [`${name} gave no report: install it or remove security.iacScanner`] };
  }
}
