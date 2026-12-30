// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Small, measured commands (1.9.0) that make single skills stronger than advice:
//   deploy check [--strict]            is the deploy plan complete and safe enough to approve? (no deploy happens)
//   doc drift [--base ref]             code changed but docs did not; version missing from CHANGELOG; broken links between Markdown files
//   linkcheck --url U [--limit 40]     links on one page: same-origin ones are requested, broken ones listed
//   design contrast                    WCAG contrast of the colour pairs named in DESIGN.md (text on background)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ARTIFACTS, config, git, read, die, rel } from './lib.mjs';
import { scanText } from './redact.mjs';
import { netFetch } from './net.mjs';

// ---- deploy check -------------------------------------------------------------------------------------------------
export function deploycheck(a) {
  if ((a._[0] || 'check') !== 'check') die('usage: deploy check [--strict]');
  const d = config().deploy || {};
  const walk = (p) => (fs.existsSync(p) ? fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(p, e.name)) : [path.join(p, e.name)])) : []);
  const planFile = walk(ARTIFACTS).find((f) => /deploy-plan/i.test(path.basename(f)) && /\.(md|json)$/i.test(f));
  const plan = planFile ? read(planFile) : '';
  const filled = (re) => plan.split(/^##\s+/m).slice(1).some((s) => { const [head, ...body] = s.split('\n'); return re.test(head) && body.join('\n').replace(/<FILL[^>]*>|\bTBD\b/gi, '').trim().length > 10; });
  const ci = git(['ls-files']).split('\n').some((f) => /^\.github\/workflows\/.+\.ya?ml$|^\.gitlab-ci\.yml$|^azure-pipelines\.yml$|^Jenkinsfile$|^\.circleci\//.test(f));
  const rows = [
    ['deploy.command is set', !!d.command, 'niyamsutra config set deploy.command "<command>"'],
    ['deploy.command holds no secret value', !d.command || !scanText(String(d.command)).length, 'name the secret (FLY_API_TOKEN), never its value'],
    ['deploy.healthUrl is an https URL', /^https:\/\/[^\s/]+/i.test(String(d.healthUrl || '')), 'niyamsutra config set deploy.healthUrl https://...'],
    ['a deploy-plan document exists', !!plan, 'niyamsutra artifact new --type deploy-plan --title "Deploy plan"'],
    ['the plan has a rollback section that is filled in', filled(/roll\s?back/i), 'write the rollback command and when to use it'],
    ['the plan has an approver / on-call section that is filled in', filled(/approv|on.?call/i), 'name who approves and who is on call'],
    ['no <FILL> placeholder, TBD or "not run" is left in the plan', !!plan && !/<FILL|\bTBD\b|\bTODO\b|\bnot run\b/i.test(plan), 'run each step once and write the result, or remove the step'],
    ['a CI pipeline file exists', ci, 'add a workflow so the gate runs before a release'],
  ];
  console.log('Deploy plan check (nothing is deployed):');
  for (const [n, ok, fix] of rows) console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  -> ' + fix}`);
  const bad = rows.filter((r) => !r[1]).length;
  console.log(`\n${bad ? bad + ' item(s) open: a person should not approve this plan yet.' : 'Complete: a person can read and approve it.'}`);
  process.exitCode = bad && (a.strict || rows.slice(0, 4).some((r) => !r[1])) ? 1 : 0;
}

// ---- doc drift ----------------------------------------------------------------------------------------------------
export function drift(a) {
  const files = git(['ls-files']).split('\n').filter(Boolean);
  const mds = files.filter((f) => /\.md$/i.test(f) && !/(^|\/)(node_modules|vendor|\.niyamsutra)\//i.test(f));
  const base = a.base && a.base !== true ? String(a.base) : ['origin/main', 'main', 'origin/master', 'master'].find((b) => git(['rev-parse', '--verify', '--quiet', b]));
  const out = [];
  const range = base ? git(['merge-base', 'HEAD', base]) || base : '';
  const changed = (range ? git(['diff', '--name-only', range]) : '').split('\n').concat(git(['status', '--short']).split('\n').map((l) => l.slice(3))).map((x) => x.trim()).filter(Boolean);
  const isDoc = (f) => /\.(md|mdx|rst|adoc)$/i.test(f) || /(^|\/)(docs?|CHANGELOG)/i.test(f);
  const isCode = (f) => /\.(js|jsx|ts|tsx|mjs|cjs|py|java|kt|cs|go|rb|php|rs|swift|dart|vue|svelte)$/i.test(f) && !/(^|\/)(tests?|__tests__|spec|e2e|node_modules|\.niyamsutra)\/|\.(test|spec)\./i.test(f);
  const code = [...new Set(changed.filter(isCode))];
  if (code.length && !changed.some(isDoc)) out.push(`${code.length} source file(s) changed (${code.slice(0, 3).join(', ')}${code.length > 3 ? ', ...' : ''}) and no document changed. Say what changed in README, docs or CHANGELOG.`);
  const ver = read(path.join(ROOT, 'VERSION')).split(/\r?\n/)[0].trim() || (() => { try { return JSON.parse(read(path.join(ROOT, 'package.json'))).version || ''; } catch { return ''; } })();
  const log = read(path.join(ROOT, 'CHANGELOG.md'));
  if (ver && log && !log.includes(ver)) out.push(`version ${ver} is not in CHANGELOG.md.`);
  for (const f of mds) {
    const t = read(path.join(ROOT, f)).replace(/```[\s\S]*?```/g, '');
    for (const m of t.matchAll(/\[[^\]]*\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
      const l = m[1]; if (/^([a-z]+:|\/\/|mailto:)/i.test(l)) continue;
      if (!fs.existsSync(path.resolve(ROOT, path.dirname(f), decodeURIComponent(l)))) out.push(`${f}: link to ${l} points at nothing.`);
    }
  }
  console.log(`Doc drift check (${mds.length} Markdown file(s), compared with ${base || 'the working tree only'}):`);
  console.log(out.length ? out.slice(0, 25).map((x) => '  - ' + x).join('\n') : '  nothing drifted.');
  process.exitCode = out.length ? 1 : 0;
}

// ---- link check ---------------------------------------------------------------------------------------------------
export async function linkcheck(a) {
  const ops = await import('./ops.mjs');
  const url = ops.urlOf(a); ops.consent(a, url, 'linkcheck');
  const r = await netFetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'niyamsutra-ops/1' } }).catch((e) => die('could not load the page: ' + e.message));
  const html = await r.text(); const origin = new URL(url).origin;
  const hrefs = [...new Set([...html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)[^"']*["']/gi)].map((m) => { try { return new URL(m[1].trim(), url).href; } catch { return ''; } }).filter((h) => /^https?:/.test(h)))];
  const same = hrefs.filter((h) => new URL(h).origin === origin).slice(0, Math.min(200, +a.limit || 40));
  const ext = hrefs.length - hrefs.filter((h) => new URL(h).origin === origin).length;
  const bad = [];
  for (const h of same) { const x = await ops.hit(h); if (!x.ok || x.status >= 400) bad.push(`${x.ok ? x.status : x.error}  ${h}`); }
  console.log(`Link check ${url}: ${same.length} same-origin link(s) requested, ${bad.length} broken, ${ext} link(s) to other sites not requested.`);
  bad.forEach((b) => console.log('  BROKEN ' + b));
  process.exitCode = bad.length ? 1 : 0;
}

// ---- contrast -----------------------------------------------------------------------------------------------------
const lum = (hex) => { const n = parseInt(hex, 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0); };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function contrast(a) {
  const dm = ['DESIGN.md', 'design.md', 'docs/DESIGN.md'].map((f) => path.join(ROOT, f)).find((f) => fs.existsSync(f));
  if (!dm) die('no DESIGN.md. Create it with the skill niyamsutra-design-system.');
  const norm = (h) => { h = h.replace('#', '').toLowerCase(); return h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6); };
  const named = [...read(dm).matchAll(/([A-Za-z][\w -]{1,30}?)\s*[:|=-]+\s*`?#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map((m) => [m[1].trim().toLowerCase(), norm(m[2])]);
  const fg = named.filter(([n]) => /text|foreground|\bink\b|\bfg\b|body|heading|link|primary text/.test(n)), bg = named.filter(([n]) => /background|surface|\bbg\b|canvas|page|card|panel/.test(n));
  if (!fg.length || !bg.length) die('DESIGN.md must name at least one text colour and one background colour (for example "Text: #1a1a1a", "Background: #ffffff").');
  let bad = 0; console.log(`Contrast (WCAG 2.1 AA: 4.5 for body text) from ${rel(dm)}:`);
  for (const [fn, f] of fg) for (const [bn, b] of bg) { const r = ratio(f, b); const ok = r >= 4.5; if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${r.toFixed(2).padStart(5)}  ${fn} #${f} on ${bn} #${b}`); }
  console.log(bad ? `\n${bad} pair(s) are below 4.5. Darken the text or lighten the background.` : '\nEvery named pair passes AA for body text.');
  process.exitCode = bad ? 1 : 0;
}

// ---- contents list for the Word file ------------------------------------------------------------------------------
export function withToc(md) {
  const body = md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const hs = [...body.replace(/```[\s\S]*?```/g, '').matchAll(/^(#{2,3})\s+(.+?)\s*$/gm)];
  if (hs.length < 3) return md;
  const list = hs.map((h) => `${h[1].length === 2 ? '' : '  '}- ${h[2].replace(/[*_`]/g, '')}`).join('\n');
  const i = md.search(/^#\s.*$/m);
  const at = i < 0 ? 0 : md.indexOf('\n', i) + 1;
  return md.slice(0, at) + `\n## Contents\n\n${list}\n\n` + md.slice(at);
}
