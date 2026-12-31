// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// security [--url <https://site>] [--yes] [--history N] [--sbom] [--ledger] [--out file.md]: a security audit report from facts, not opinions.
// It collects what the project already knows (secret and personal-data scan, your configured dependency / SAST / licence commands, repository
// hygiene, risky code patterns) and, if you give a URL, the HTTP security headers and cookie flags of that site. The skill niyamsutra-security-audit
// then turns the report into a STRIDE / OWASP review with a person. Exit 1 when anything FAILS.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, ASD, config, git, write, today, die, safeOut, readCapped } from './lib.mjs';
import { scanFile } from './redact.mjs';
import { RISKY_PLUS, ciAndDocker, supplyChain, history, threatModel, trend, mapArea, coverage } from './securityplus.mjs';
import { netFetch } from './net.mjs';

const SKIP = /(^|\/)\.niyamsutra\/\.kit-manifest\.json$|(^|\/)(node_modules|\.git|\.niyamsutra\/(data|reports|exports|scripts|src|docs|ci)|tests?\/fixtures?)\/|(.*\.(png|jpe?g|gif|ico|pdf|zip|gz|woff2?|ttf|mp4))$/i;
const RISKY = [
  ['eval / new Function on strings', /\b(eval\s*\(|new\s+Function\s*\()/, /\.(js|jsx|ts|tsx|mjs|cjs|py|php|rb)$/],
  ['shell command built from strings', /\b(child_process\.exec|execSync|os\.system|subprocess\.(call|run|Popen)\([^)]*shell\s*=\s*True|shell_exec|Runtime\.getRuntime\(\)\.exec)\b/, /\.(js|ts|mjs|cjs|py|php|java)$/],
  ['raw HTML injection', /(innerHTML\s*=|dangerouslySetInnerHTML|document\.write\(|v-html)/, /\.(js|jsx|ts|tsx|vue|svelte|html)$/],
  ['SQL built by joining strings', /["'`]\s*(SELECT|INSERT|UPDATE|DELETE)\b[^"'`]*["'`]\s*(\+|\.\s*\$|%\s*\()|f["']\s*(SELECT|INSERT|UPDATE|DELETE)\b[^"']*\{/i, /\.(js|ts|py|php|rb|java|cs|go)$/],
  ['certificate checks switched off', /(rejectUnauthorized\s*:\s*false|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0|CURLOPT_SSL_VERIFYPEER\s*,\s*(false|0))/, /\.(js|ts|py|go|php|java|cs|rb|sh|env)$/],
  ['weak hash for passwords', /\b(md5|sha1)\s*\(|createHash\(['"](md5|sha1)['"]\)|hashlib\.(md5|sha1)\(/i, /\.(js|ts|py|php|java|cs|rb|go)$/],
  ['world-writable permissions', /chmod\s+(-R\s+)?0?777|0o?777\b/, /\.(sh|js|ts|py|yml|yaml|Dockerfile)$|Dockerfile$/],
  ['plain http:// to a real host', /["'](http:\/\/(?!localhost|127\.|0\.0\.0\.0|\[::1\]|example\.|schemas?\.|www\.w3\.org|xmlns)[a-z0-9.-]+\.[a-z]{2,}[^"']*)["']/i, /\.(js|ts|py|java|cs|go|rb|php|json|ya?ml|env)$/],
  ['wildcard CORS', /(Access-Control-Allow-Origin['"]?\s*[:,]\s*['"]\*|origin\s*:\s*['"]\*['"]|cors\(\s*\))/i, /\.(js|ts|py|go|java|cs|rb|php)$/],
];
const HEADERS = [
  ['content-security-policy', 'Content-Security-Policy', 'FAIL', 'limits what scripts and frames can load: the main defence against injected script'],
  ['strict-transport-security', 'Strict-Transport-Security', 'WARN', 'forces https on repeat visits', true],
  ['x-content-type-options', 'X-Content-Type-Options', 'WARN', 'stops the browser guessing file types (should be nosniff)'],
  ['referrer-policy', 'Referrer-Policy', 'WARN', 'limits what the next site learns about where the visitor came from'],
  ['permissions-policy', 'Permissions-Policy', 'WARN', 'switches off browser features the site does not use (camera, microphone, location)'],
];

async function headers(url, a) {
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) die('--url must be http(s) without credentials');
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
  if (!local) { if (!a.yes) die(`this sends a request to ${u.origin}. Add --yes to allow it (an egress receipt is written first).`); }
  const r = await netFetch(u.href, { redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'niyamsutra-security/1' } }, { kind: 'http-probe', why: 'security headers' });
  const rows = [];
  for (const [h, name, sev, why, httpsOnly] of HEADERS) {
    if (httpsOnly && u.protocol !== 'https:') { rows.push([name, 'N/A', 'only meaningful over https']); continue; }
    const v = r.headers.get(h);
    if (!v) { rows.push([name, sev, 'missing: ' + why]); continue; }
    if (h === 'x-content-type-options' && !/nosniff/i.test(v)) rows.push([name, 'WARN', `is "${v}", should be nosniff`]);
    else if (h === 'content-security-policy' && /unsafe-inline|unsafe-eval|\*\s*(;|$)/.test(v)) rows.push([name, 'WARN', 'present but allows unsafe-inline / unsafe-eval / wildcard sources']);
    else rows.push([name, 'PASS', v.slice(0, 80)]);
  }
  if (!r.headers.get('x-frame-options') && !/frame-ancestors/i.test(r.headers.get('content-security-policy') || '')) rows.push(['Clickjacking protection', 'WARN', 'neither X-Frame-Options nor CSP frame-ancestors']);
  const sv = r.headers.get('server') || '', xp = r.headers.get('x-powered-by') || '';
  if (/\d/.test(sv) || xp) rows.push(['Technology disclosure', 'WARN', `${sv ? 'Server: ' + sv : ''} ${xp ? 'X-Powered-By: ' + xp : ''}`.trim() + ' (tells attackers what to try)']);
  const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : (r.headers.get('set-cookie') ? [r.headers.get('set-cookie')] : []);
  for (const c of cookies) { const n = c.split('=')[0]; const miss = [!/;\s*secure/i.test(c) && u.protocol === 'https:' ? 'Secure' : '', !/;\s*httponly/i.test(c) ? 'HttpOnly' : '', !/;\s*samesite/i.test(c) ? 'SameSite' : ''].filter(Boolean); rows.push([`Cookie ${n}`, miss.length ? 'WARN' : 'PASS', miss.length ? 'missing ' + miss.join(', ') : 'Secure, HttpOnly, SameSite set']); }
  if (r.status >= 300 && r.status < 400) rows.push(['Redirect', 'INFO', `${r.status} to ${r.headers.get('location')} (not followed)`]);
  if (u.protocol === 'http:' && !local) rows.push(['Transport', 'FAIL', 'the site answers on plain http. Use https and redirect http to https']);
  return { status: r.status, rows };
}

async function iac(tracked, add) {
  const { dbScan } = await import('./rules/db.mjs'), { cloudScan } = await import('./rules/cloud.mjs'), { say } = await import('./rules/pack.mjs');
  const rd = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { return ''; } };
  const show = (name, r, extra = '') => add(name, !r.applicable ? 'INFO' : r.findings.some((f) => f.severity === 'high') ? 'FAIL' : r.findings.length || extra ? 'WARN' : 'PASS', !r.applicable ? 'NOT_APPLICABLE: no such files' : [r.findings.slice(0, 8).map(say).join('; '), r.findings.length > 8 ? `+${r.findings.length - 8} more` : '', extra].filter(Boolean).join('; ') || 'no finding');
  show('Database safety', dbScan(tracked, rd, config().database?.engines));
  const c = cloudScan(tracked, rd);
  const name = config().security?.iacScanner;
  if (name && c.applicable) {
    const { external } = await import('./rules/external.mjs'), x = external(name, ROOT);
    c.findings.push(...x.findings); c.notRun.push(...x.notRun);
  }
  show('Cloud and infrastructure', c, c.notRun.length ? 'NOT_RUN: ' + c.notRun.slice(0, 3).join(', ') : '');
  const { aiScan, NOTE } = await import('./rules/ai.mjs'), { bridgeScan } = await import('./rules/bridge.mjs');
  // the kit's own files and test fixtures are not the application
  const app = tracked.filter((f) => !/(^|\/)(\.niyamsutra|node_modules|tests?|fixtures|__tests__)\//.test(f));
  const ai = aiScan(app, rd);
  show('AI application checks', ai);
  if (ai.applicable) add('AI application checks (limit)', 'INFO', NOTE);
  show('Native bridge checks', bridgeScan(app, rd));
  const { accessScan, NOTE: LIMIT } = await import('./rules/access.mjs');
  const ac = accessScan(app, rd);
  if (!ac.applicable) add('Web route checks', 'INFO', 'NOT_APPLICABLE: no web routes found, so access control, authentication and logging were not checked');
  else for (const [name, code] of [['Access control checks', 'A01'], ['Authentication checks', 'A07'], ['Logging checks', 'A09'], ['Server request checks', 'A10']]) show(name, { applicable: ac.applicable, findings: ac.findings.filter((f) => String(f.owasp).startsWith(code)) });
  if (ac.applicable) add('Access control checks (limit)', 'INFO', `${LIMIT} Checked: ${ac.checked.frameworks.join(', ')}. Not checked: ${ac.notChecked.categories.join(', ')}.`);
}

export async function run(a) {
  const cfg = config();
  const rows = []; // [area, result, detail]
  const add = (area, res, detail) => rows.push([area, res, detail]);
  const tracked = git(['ls-files']).split('\n').filter(Boolean);
  // 1. committed secret-ish files
  const bad = tracked.filter((f) => /(^|\/)(\.env(\..*)?|id_rsa|id_dsa|id_ecdsa|id_ed25519|.*\.(pem|p12|pfx|jks|keystore))$/i.test(f) && !/\.(example|sample|template)$/i.test(f));
  add('Secret files committed', bad.length ? 'FAIL' : 'PASS', bad.length ? bad.slice(0, 8).join(', ') : 'no .env / private key / keystore files are tracked');
  // 2. scan contents
  const sec = [], pii = [], risky = {};
  const skipped = [];
  let scanned = 0;
  for (const f of tracked) {
    if (SKIP.test(f)) { skipped.push({ file: f, reason: 'ignored path' }); continue; }
    const r = scanFile(path.join(ROOT, f), f);
    for (const h of r.findings) (/^Secret:/.test(h.kind) ? sec : /^Email|^Phone/.test(h.kind) ? [] : pii).push(`${f}:${h.line} ${h.kind}`);
    if (r.skipped) { skipped.push(r.skipped); continue; }
    scanned++;
    const t = readCapped(path.join(ROOT, f), 512 * 1024);
    if (t === null) continue; // the risky-code heuristics stay on source-sized files
    const lines = t.split(/\r?\n/);
    for (const [name, re, ext] of RISKY.concat(RISKY_PLUS)) if (ext.test(f) || (ext.source.includes('Dockerfile') && /Dockerfile/.test(f))) lines.forEach((l, i) => { if (l.length < 600 && re.test(l) && !/^\s*(\/\/|#|\*)/.test(l)) (risky[name] ||= []).push(`${f}:${i + 1}`); });
  }
  const notRead = skipped.filter((k) => k.matters);
  add('Secrets in code', sec.length ? 'FAIL' : notRead.length ? 'NOT_SCANNED' : 'PASS', sec.length ? sec.slice(0, 10).join('; ') + (sec.length > 10 ? ` ... +${sec.length - 10}` : '') : notRead.length ? `${notRead.length} file(s) could not be read` : 'no secret patterns found in the files read');
  add('Files read by the scan', notRead.length ? 'NOT_SCANNED' : 'PASS', `${scanned} read, ${skipped.length} skipped${skipped.length ? ': ' + [...notRead, ...skipped.filter((k) => !k.matters)].slice(0, 30).map((k) => `${k.file} (${k.reason})`).join('; ') + (skipped.length > 30 ? ` ... +${skipped.length - 30}` : '') : ''}`);
  add('Personal data in code', pii.length ? 'WARN' : 'PASS', pii.length ? pii.slice(0, 8).join('; ') : 'no card, national id, IBAN found (emails and phones are not checked here)');
  // 3. your own scanners
  const cmds = cfg.commands || {};
  for (const [k, label] of [['deps', 'Dependency vulnerabilities'], ['sast', 'Static analysis (SAST)'], ['license', 'Licence check']]) {
    const list = (Array.isArray(cmds[k]) ? cmds[k] : [cmds[k]]).filter((x) => typeof x === 'string' && x.trim());
    if (!list.length) { add(label, 'WARN', `not configured (commands.${k} is empty): nothing checks this`); continue; }
    if (a.fast) { add(label, 'SKIP', '--fast'); continue; }
    let ok = true, tail = '';
    for (const c of list) { const r = spawnSync(c, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 10 * 60000, maxBuffer: 20 * 1024 * 1024 }); if (r.status !== 0) { ok = false; tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' | ').slice(0, 200); break; } }
    add(label, ok ? 'PASS' : 'FAIL', ok ? `${list.join(' ; ').slice(0, 80)} passed` : tail || 'command failed');
  }
  // 4. hygiene
  const has = (re) => tracked.some((f) => re.test(f));
  add('Vulnerability reporting policy', has(/(^|\/)SECURITY\.md$/i) ? 'PASS' : 'WARN', has(/(^|\/)SECURITY\.md$/i) ? 'SECURITY.md exists' : 'no SECURITY.md: say how to report a problem');
  add('Code owners', has(/(^|\/)CODEOWNERS$/) ? 'PASS' : 'WARN', has(/(^|\/)CODEOWNERS$/) ? 'CODEOWNERS exists' : 'no CODEOWNERS');
  add('Automatic dependency updates', has(/(^|\/)(dependabot\.ya?ml|renovate\.json5?|\.renovaterc)/) ? 'PASS' : 'WARN', has(/(^|\/)(dependabot\.ya?ml|renovate\.json5?|\.renovaterc)/) ? 'configured' : 'no dependabot / renovate config');
  add('Lock file', has(/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Pipfile\.lock|Cargo\.lock|go\.sum|composer\.lock|Gemfile\.lock)$/) ? 'PASS' : 'WARN', 'a lock file makes builds repeatable and auditable');
  let gi = ''; try { gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'); } catch { /* none */ }
  add('.env ignored', /(^|\n)\s*\.env/.test(gi) ? 'PASS' : 'WARN', /(^|\n)\s*\.env/.test(gi) ? '.gitignore covers .env files' : '.gitignore does not mention .env');
  for (const [name, hits] of Object.entries(risky)) add('Pattern: ' + name, 'WARN', `${hits.length} place(s), for example ${hits.slice(0, 4).join(', ')} (heuristic: look, do not assume)`);
  if (!Object.keys(risky).length) add('Risky code patterns', 'PASS', 'none of the heuristics matched');
  // 4b. CI workflows, Dockerfiles, lock files, history, threat model (1.8.0)
  ciAndDocker(tracked, add); supplyChain(tracked, add, a); await iac(tracked, add); threatModel(tracked, add);
  if (a.history !== false) history(add, Math.min(5000, Math.max(1, a.history === true || !a.history ? 300 : +a.history || 300)));
  // 5. the running site
  let site = null;
  if (a.url && a.url !== true) { try { site = await headers(String(a.url), a); for (const r of site.rows) add('Site: ' + r[0], r[1], r[2]); } catch (e) { add('Site', 'FAIL', 'could not check ' + a.url + ': ' + e.message.slice(0, 100)); } }
  const n = (r) => rows.filter((x) => x[1] === r).length;
  const md = [`# Security report ${today()}`, '', `${n('FAIL')} fail, ${n('WARN')} warn, ${n('PASS')} pass${n('NOT_SCANNED') ? `, ${n('NOT_SCANNED')} not scanned` : ''}${a.url ? `; site ${a.url}` : ''}. Facts only: the skill \`niyamsutra-security-audit\` turns this into a threat review with a person.`, '', '| Area | Result | OWASP 2021 | STRIDE | Detail |', '|---|---|---|---|---|', ...rows.map((r) => { const [o, st] = mapArea(r[0]); return `| ${r[0]} | ${r[1]} | ${o} | ${st} | ${String(r[2]).replace(/\|/g, '/')} |`; }), trend(rows), coverage(rows), '', '_Heuristics find candidates, not proof. A PASS means "nothing found by these checks", not "secure"._', ''].join('\n');
  const out = a.out && a.out !== true ? safeOut(a.out) : path.join(ASD, 'reports', `security-${today()}.md`);
  write(out, md);
  if (a.ledger) { // every FAIL / WARN becomes an open review finding a person must resolve, reject or defer
    const { load, addOne } = await import('./review.mjs'); const { currentBranch } = await import('./lib.mjs');
    const list = load(), br = currentBranch(); let added = 0;
    for (const r of rows.filter((x) => x[1] === 'FAIL' || x[1] === 'WARN')) {
      if (list.some((x) => x.status === 'open' && x.source === 'security-report' && x.summary.startsWith(`security: ${r[0]} -`))) continue;
      addOne(list, { category: 'security', severity: r[1] === 'FAIL' ? 'high' : 'low', summary: `security: ${r[0]} - ${String(r[2]).slice(0, 160)}`, source: 'security-report' }, br); added++;
    }
    console.log(`${added} finding(s) added to the review ledger (open until a person resolves, rejects or defers them)`);
  }
  if (a.json || a.sarif) (await import('./sarif.mjs')).emit(a, 'security', rows.map(([name, r, detail]) => ({ name, status: r === 'FAIL' ? 'fail' : r === 'WARN' ? 'warn' : r === 'PASS' ? 'pass' : 'skip', detail })));
  console.log(md + `\nsaved: ${path.relative(ROOT, out).split(path.sep).join('/')}`);
  process.exitCode = n('FAIL') ? 1 : 0;
}
