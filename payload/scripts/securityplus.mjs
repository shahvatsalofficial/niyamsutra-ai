// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Extra security checks for `security` (1.8.0): CI workflow hardening, Dockerfiles, lock-file supply chain, secrets in git HISTORY,
// a CycloneDX software bill of materials (SBOM), a map of every finding to OWASP Top 10 (2021) and STRIDE, and a trend against the last run.
// All of it reads files and git only: no network, no service. Heuristics find candidates, not proof.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, ASD, write } from './lib.mjs';
import { scanText } from './redact.mjs';
import { stateDir } from './guard.mjs';

const rd = (f) => { try { const abs = path.join(ROOT, f); return fs.statSync(abs).size > 2 * 1024 * 1024 ? '' : fs.readFileSync(abs, 'utf8'); } catch { return ''; } };

// extra code patterns (the first column is the finding name, the map below links it to OWASP)
export const RISKY_PLUS = [
  ['request made to a URL taken from input (SSRF)', /\b(fetch|axios(\.\w+)?|got|requests\.(get|post)|urlopen|http\.get)\s*\(\s*(req|request|ctx)\.(query|body|params)/, /\.(js|ts|mjs|py)$/],
  ['file path built from request input (path traversal)', /\b(readFile(Sync)?|createReadStream|sendFile|open|path\.join|path\.resolve)\s*\([^)]*\b(req|request|ctx)\.(query|body|params)/, /\.(js|ts|mjs|py)$/],
  ['errors swallowed by an empty catch', /catch\s*(\([^)]*\))?\s*\{\s*\}/, /\.(js|ts|mjs|java|cs|php)$/],
  ['password written in code', /\b(password|passwd|pwd)\s*[:=]\s*["'][^"'\s]{6,}["']/i, /\.(js|ts|py|java|cs|go|rb|php|ya?ml|json)$/],
  ['download piped into a shell', /\b(curl|wget)\b[^|\n]*\|\s*(sudo\s+)?(ba|z)?sh\b/, /\.(sh|ya?ml|js|ts|py|Dockerfile|md)$|Dockerfile$/],
];

// area -> [OWASP Top 10 2021 category, STRIDE letters]
const MAP = [
  [/^Secret files committed|^Secrets in code|^Secrets in git history/, 'A02 Cryptographic Failures', 'I'],
  [/^Personal data/, 'A02 Cryptographic Failures', 'I'],
  [/^Dependency (vulnerabilities|ranges|inventory)|^Install scripts|^Lock file$|^Automatic dependency|^Licence/, 'A06 Vulnerable and Outdated Components', 'T'],
  [/^Static analysis/, 'A03 Injection', 'T E'],
  [/^Lock file integrity|^Workflow|^Software bill/, 'A08 Software and Data Integrity Failures', 'T E'],
  [/^Pattern: (eval|shell|raw HTML|SQL)/, 'A03 Injection', 'T E'],
  [/^Pattern: request made/, 'A10 Server-Side Request Forgery', 'I E'],
  [/^Pattern: file path/, 'A01 Broken Access Control', 'I E'],
  [/^Pattern: errors swallowed/, 'A09 Security Logging and Monitoring Failures', 'R'],
  [/^Pattern: (certificate|weak hash|plain http|password written)/, 'A02 Cryptographic Failures', 'S I'],
  [/^Pattern: wildcard CORS|^Pattern: world-writable|^Dockerfile|^\.env ignored/, 'A05 Security Misconfiguration', 'E'],
  [/^Pattern: download piped/, 'A08 Software and Data Integrity Failures', 'T E'],
  [/^Threat model/, 'A04 Insecure Design', 'all'],
  [/^Site: Cookie|^Site: Technology|^Site: Clickjacking|^Site: Content-Security|^Site: X-Content|^Site: Referrer|^Site: Permissions/, 'A05 Security Misconfiguration', 'T I'],
  [/^Site: (Strict-Transport|Transport|Redirect)/, 'A02 Cryptographic Failures', 'I'],
  [/^Vulnerability reporting|^Code owners/, 'A04 Insecure Design', 'R'],
];
export const mapArea = (area) => { const m = MAP.find(([re]) => re.test(area)); return m ? [m[1], m[2]] : ['-', '-']; };
const OWASP = ['A01 Broken Access Control', 'A02 Cryptographic Failures', 'A03 Injection', 'A04 Insecure Design', 'A05 Security Misconfiguration', 'A06 Vulnerable and Outdated Components', 'A07 Identification and Authentication Failures', 'A08 Software and Data Integrity Failures', 'A09 Security Logging and Monitoring Failures', 'A10 Server-Side Request Forgery'];
export const coverage = (rows) => {
  const by = Object.fromEntries(OWASP.map((o) => [o, 0]));
  for (const [area] of rows) { const [o] = mapArea(area); if (by[o] !== undefined) by[o]++; }
  const sites = rows.some((r) => /^Site: Cookie/.test(r[0]));
  const lines = OWASP.map((o) => `| ${o} | ${by[o] || (o.startsWith('A07') && sites ? 1 : 0) ? 'checked by ' + (by[o] || 1) + ' check(s)' : 'NOT covered by an automated check: use the skill niyamsutra-security-audit with a person'} |`);
  return ['', '## OWASP Top 10 (2021) coverage', '', '| Category | Automated coverage |', '|---|---|', ...lines, '', '_"Checked" means a heuristic looks for the common mistakes. It is not a clean bill of health: access control, authentication flows and business logic need a person._'].join('\n');
};

// 1. CI workflows, Dockerfiles and pipe-to-shell
export function ciAndDocker(tracked, add) {
  const wf = tracked.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(f));
  const inject = [], unpinned = [], noPerm = [], prt = [], fork = [];
  for (const f of wf) {
    const t = rd(f); const lines = t.split(/\r?\n/);
    if (!/^permissions:/m.test(t)) noPerm.push(f);
    if (/^\s*pull_request_target\b|^\s*-\s*pull_request_target\b|pull_request_target\s*:/m.test(t)) { /actions\/checkout[\s\S]{0,200}ref:\s*\$\{\{\s*github\.(event\.pull_request\.head|head_ref)/.test(t) ? fork.push(f) : prt.push(f); }
    let runIndent = -1;
    lines.forEach((l, i) => {
      const ind = l.search(/\S|$/);
      if (runIndent >= 0 && l.trim() && ind <= runIndent) runIndent = -1;
      if (/^\s*(-\s*)?run:\s*[|>]?[-+]?\s*(\S.*)?$/.test(l)) { runIndent = ind; if (/\$\{\{\s*github\.(event\.(issue|pull_request|comment|review|head_commit|pages|commits)|head_ref)[^}]*(title|body|message|name|ref|label|email|login)[^}]*\}\}/i.test(l)) inject.push(`${f}:${i + 1}`); }
      else if (runIndent >= 0 && /\$\{\{\s*github\.(event\.(issue|pull_request|comment|review|head_commit|pages|commits)|head_ref)[^}]*(title|body|message|name|ref|label|email|login)[^}]*\}\}/i.test(l)) inject.push(`${f}:${i + 1}`);
      const u = /^\s*-?\s*uses:\s*([^\s#]+)@([^\s#]+)/.exec(l);
      if (u && !u[1].startsWith('./') && !/^[0-9a-f]{40}$/.test(u[2])) unpinned.push(`${f}:${i + 1} ${u[1]}@${u[2]}`);
    });
  }
  if (!wf.length) { add('Workflow files', 'INFO', 'no GitHub workflow files in this repository'); }
  else {
    add('Workflow: pull request from a fork runs with secrets', fork.length ? 'FAIL' : prt.length ? 'WARN' : 'PASS', fork.length ? `pull_request_target checks out the fork's code in ${fork.join(', ')}: a stranger's code can read your secrets` : prt.length ? `pull_request_target used in ${prt.join(', ')} (safe only if it never runs fork code)` : 'no pull_request_target');
    add('Workflow: script injection', inject.length ? 'FAIL' : 'PASS', inject.length ? `untrusted text (title, body, branch name) is pasted into a shell step: ${inject.slice(0, 4).join(', ')}. Pass it through env: instead` : 'no untrusted event text is pasted into a run step');
    add('Workflow: actions pinned to a commit', unpinned.length ? 'WARN' : 'PASS', unpinned.length ? `${unpinned.length} action(s) use a tag or branch that can change under you, e.g. ${unpinned.slice(0, 2).join('; ')}` : 'every action is pinned to a full commit');
    add('Workflow: least privilege token', noPerm.length ? 'WARN' : 'PASS', noPerm.length ? `no top-level permissions: in ${noPerm.slice(0, 4).join(', ')} (the token may get write access by default)` : 'every workflow sets permissions');
  }
  const dk = tracked.filter((f) => /(^|\/)Dockerfile(\.[\w.-]+)?$|\.dockerfile$/i.test(f));
  const probs = [];
  for (const f of dk) {
    const t = rd(f); const ls = t.split(/\r?\n/);
    if (!/^\s*USER\s+(?!root\b)\S+/im.test(t)) probs.push(`${f}: no non-root USER (the container runs as root)`);
    ls.forEach((l, i) => {
      const from = /^\s*FROM\s+(\S+)/i.exec(l);
      if (from && !/\$\{?\w|scratch|@sha256:/.test(from[1]) && (!/:/.test(from[1].replace(/^[^/]*\//, '')) || /:latest$/.test(from[1]))) probs.push(`${f}:${i + 1} image "${from[1]}" is untagged or :latest`);
      if (/^\s*ADD\s+https?:/i.test(l)) probs.push(`${f}:${i + 1} ADD from a URL (use COPY plus a checksum)`);
      if (/^\s*(ENV|ARG)\s+\w*(PASSWORD|SECRET|TOKEN|API_?KEY|PRIVATE)\w*\s*=\s*\S{4,}/i.test(l)) probs.push(`${f}:${i + 1} a secret is baked into the image (ENV/ARG)`);
    });
  }
  if (dk.length) add('Dockerfile', probs.length ? 'WARN' : 'PASS', probs.length ? probs.slice(0, 5).join('; ') + (probs.length > 5 ? ` ... +${probs.length - 5}` : '') : `${dk.length} Dockerfile(s): non-root user, pinned images, no secrets`);
}

// 2. lock files: supply chain facts and the SBOM
export function supplyChain(tracked, add, a) {
  const comps = [], bad = [], noInt = [], scripts = [], loose = [];
  const lockFiles = tracked.filter((f) => /(^|\/)package-lock\.json$/.test(f));
  for (const f of lockFiles) {
    let j; try { j = JSON.parse(rd(f)); } catch { add('Lock file integrity', 'WARN', f + ' is not valid JSON'); continue; }
    for (const [k, v] of Object.entries(j.packages || {})) {
      if (!k || !v || !v.version) continue; const name = v.name || k.replace(/^.*node_modules\//, '');
      comps.push({ type: 'library', 'bom-ref': `npm:${name}@${v.version}`, name, version: v.version, purl: `pkg:npm/${name.replace(/^@/, '%40')}@${v.version}`, ...(v.integrity ? { hashes: [{ alg: /^sha512/.test(v.integrity) ? 'SHA-512' : 'SHA-1', content: Buffer.from(v.integrity.replace(/^sha\d+-/, ''), 'base64').toString('hex') }] } : {}), ...(v.license ? { licenses: [{ license: { id: String(v.license).slice(0, 60) } }] } : {}), scope: v.dev ? 'excluded' : 'required' });
      if (v.resolved && /^http:\/\//.test(v.resolved)) bad.push(`${name} over plain http`);
      else if (v.resolved && /^git\+|^github:/.test(v.resolved)) bad.push(`${name} from a git URL`);
      if (v.resolved && !v.integrity && !/^file:/.test(v.resolved)) noInt.push(name);
      if (v.hasInstallScript) scripts.push(name);
    }
  }
  const pk = tracked.filter((f) => /(^|\/)package\.json$/.test(f) && !/node_modules/.test(f));
  for (const f of pk) { let j; try { j = JSON.parse(rd(f)); } catch { continue; } for (const sec of ['dependencies', 'devDependencies', 'optionalDependencies']) for (const [n, v] of Object.entries(j[sec] || {})) if (/^(\*|latest|x|)$/.test(String(v).trim()) || /^(git|https?):|^github:/.test(String(v))) loose.push(`${f}: ${n}@${v || '*'}`); }
  for (const f of tracked.filter((x) => /(^|\/)requirements[^/]*\.txt$/.test(x))) for (const l of rd(f).split(/\r?\n/)) { const m = /^([A-Za-z0-9_.-]+)\s*==\s*([\w.]+)/.exec(l.trim()); if (m) comps.push({ type: 'library', 'bom-ref': `pypi:${m[1]}@${m[2]}`, name: m[1], version: m[2], purl: `pkg:pypi/${m[1].toLowerCase()}@${m[2]}`, scope: 'required' }); else if (/^[A-Za-z0-9_.-]+\s*($|[<>~!]=?|>)/.test(l.trim()) && !/^-/.test(l.trim())) loose.push(`${f}: ${l.trim().slice(0, 40)} is not pinned with ==`); }
  for (const f of tracked.filter((x) => /(^|\/)go\.sum$/.test(x))) { const seen = new Set(); for (const l of rd(f).split(/\r?\n/)) { const m = /^(\S+)\s+(v[^\s/]+)(\/go\.mod)?\s+h1:/.exec(l); if (m && !m[3] && !seen.has(m[1] + m[2])) { seen.add(m[1] + m[2]); comps.push({ type: 'library', 'bom-ref': `golang:${m[1]}@${m[2]}`, name: m[1], version: m[2], purl: `pkg:golang/${m[1]}@${m[2]}`, scope: 'required' }); } } }
  if (!lockFiles.length) add('Lock file integrity', 'INFO', 'no package-lock.json to inspect');
  else add('Lock file integrity', bad.length ? 'FAIL' : noInt.length ? 'WARN' : 'PASS', bad.length ? `${bad.length} package(s) fetched insecurely: ${bad.slice(0, 3).join(', ')}` : noInt.length ? `${noInt.length} package(s) have no integrity hash, e.g. ${noInt.slice(0, 3).join(', ')}` : `${comps.length} locked package(s), all with integrity hashes over https`);
  add('Dependency ranges', loose.length ? 'WARN' : 'PASS', loose.length ? `${loose.length} dependency(ies) are not pinned or come from a URL: ${loose.slice(0, 3).join('; ')}` : 'no wildcard, latest or URL dependencies');
  if (scripts.length) add('Install scripts', 'INFO', `${scripts.length} locked package(s) run code at install time (${scripts.slice(0, 5).join(', ')}): review them or install with --ignore-scripts`);
  add('Dependency inventory', 'INFO', comps.length ? `${comps.length} component(s) known from lock files` + (a.sbom ? '' : '; run with --sbom to write a CycloneDX bill of materials') : 'no supported lock file (package-lock.json, requirements.txt with ==, go.sum)');
  if (a.sbom && comps.length) {
    const seen = new Set(), list = comps.filter((c) => !seen.has(c['bom-ref']) && seen.add(c['bom-ref']));
    const sbom = { bomFormat: 'CycloneDX', specVersion: '1.5', version: 1, metadata: { timestamp: new Date().toISOString(), tools: [{ name: 'niyamsutra security', version: '1.8' }], component: { type: 'application', name: path.basename(ROOT) } }, components: list };
    const out = path.join(ASD, 'reports', 'sbom.cdx.json'); write(out, JSON.stringify(sbom, null, 2) + '\n');
    add('Software bill of materials', 'PASS', `${list.length} component(s) written to ${path.relative(ROOT, out).split(path.sep).join('/')} (CycloneDX 1.5)`);
  }
}

// 3. secrets that were committed once and removed later are still in the history
export function history(add, n) {
  const r = spawnSync('git', ['log', '-p', '-U0', '--no-color', '--no-ext-diff', '--diff-filter=AM', '-n', String(n), '--format=@@%h'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) { add('Secrets in git history', 'WARN', 'could not read git history'); return; }
  const hits = []; let commit = '', file = '', buf = [];
  const SK = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|[^/]*\.lock|[^/]*\.min\.(js|css)|node_modules|dist|build)(\/|$)/;
  const flush = () => { if (buf.length && file && !SK.test(file)) for (const h of scanText(buf.join('\n'), file)) if (/^Secret:/.test(h.kind)) hits.push(`${commit} ${file} ${h.kind}`); buf = []; };
  for (const l of r.stdout.split('\n')) {
    if (l.startsWith('@@') && !l.startsWith('@@ ')) { flush(); commit = l.slice(2).trim(); file = ''; }
    else if (l.startsWith('+++ b/')) { flush(); file = l.slice(6); }
    else if (l.startsWith('+') && !l.startsWith('+++')) { if (buf.length < 4000) buf.push(l.slice(1)); }
  }
  flush();
  const uniq = [...new Set(hits)];
  add('Secrets in git history', uniq.length ? 'FAIL' : 'PASS', uniq.length ? `${uniq.length} secret-like value(s) in the last ${n} commits: ${uniq.slice(0, 5).join('; ')}. Removing the line does not remove it from history: rotate the key first, then clean the history` : `none found in the last ${n} commits`);
}

// 4. the threat model is a document a person must write
export function threatModel(tracked, add) {
  const has = tracked.some((f) => /threat-?model/i.test(f) && !/^\.niyamsutra\/(src|scripts|docs)\//.test(f)); // the kit's own template does not count
  add('Threat model', has ? 'PASS' : 'WARN', has ? 'a threat-model document exists' : 'none: run `artifact new threat-model` and let the skill niyamsutra-security-audit walk through STRIDE with a person');
}

// 5. what changed since the last run (kept per clone, not committed)
export function trend(rows) {
  const f = path.join(stateDir(), 'security.last.json');
  const now = Object.fromEntries(rows.filter((r) => r[1] === 'FAIL' || r[1] === 'WARN').map((r) => [r[0], r[1]]));
  let prev = null; try { prev = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* first run */ }
  try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(now)); } catch { /* read-only */ }
  if (!prev) return '';
  const nw = Object.keys(now).filter((k) => !prev[k]), fixed = Object.keys(prev).filter((k) => !now[k]);
  return `\n**Since the last run:** ${nw.length} new (${nw.slice(0, 5).join(', ') || 'none'}), ${fixed.length} fixed (${fixed.slice(0, 5).join(', ') || 'none'}).\n`;
}
