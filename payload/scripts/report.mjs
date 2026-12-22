// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Builds .niyamsutra/reports/niyamsutra-report.html (+ .json): status of 1A..3C with evidence.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { ASD, SRC, ROOT, config, read, walk, parseFM, readJson, readLedger, ledger, write, writeJson, commits, isAi, git, gitOk, currentBranch, rel } from './lib.mjs';
import { drift } from './gen.mjs';
import { CATEGORIES } from './review.mjs';
import { scan } from './quality.mjs';

export const TOPICS = [
  ['Architecture & design patterns', /^#+ .*architecture and design patterns/im], ['Coding standards & naming', /^#+ .*coding standards and naming/im],
  ['Project & folder structure', /^#+ .*project and folder structure/im], ['Approved technology choices', /^#+ .*approved technology/im],
  ['Security & secure coding', /^#+ .*secure coding/im], ['Testing standards', /^#+ .*testing standards/im],
  ['Error handling & logging', /^#+ .*error handling and logging/im], ['API & integration contracts', /^#+ .*api and integration contracts/im],
  ['Database & data access', /^#+ .*database and data-access/im], ['Performance guidelines', /^#+ .*performance guidelines/im],
  ['Documentation standards', /^#+ .*documentation standards/im], ['Code review guidelines', /^#+ .*code review/im], ['Branching, commits & PRs', /^#+ .*branching/im],
];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const worst = (cs) => (cs.some((c) => c.status === 'fail') ? 'fail' : cs.some((c) => c.status === 'warn') ? 'warn' : cs.every((c) => c.status === 'skip') ? 'skip' : 'pass');

export function collect() {
  const cfg = config();
  const gate = readJson(ledger('last-gate'), null);
  const g = (id) => gate?.results.find((r) => r.id === id) || { status: 'warn', detail: 'gate has not run yet: node .niyamsutra/scripts/niyamsutra.mjs gate' };
  const gc = (id, name) => ({ name, status: g(id).status, detail: g(id).detail });
  const A = [];
  // 1A
  const cons = walk(path.join(SRC, 'constitution')).map((f) => read(f)).join('\n');
  const missing = TOPICS.filter(([, r]) => !r.test(cons)).map(([n]) => n);
  const dr = drift(cfg);
  const filled = !/<FILL/.test(read(path.join(SRC, 'constitution', '00-project-context.md')));
  A.push({ id: '1A', title: 'Constitution adherence', checks: [
    { name: `Constitution covers all 13 topics`, status: missing.length ? 'fail' : 'pass', detail: missing.join(', ') || '13 / 13' },
    { name: 'Project context filled in (stack, commands)', status: filled ? 'pass' : 'warn', detail: filled ? 'filled' : 'edit .niyamsutra/src/constitution/00-project-context.md' },
    { name: 'Tool rule files in sync (Claude/Cursor/Kiro/Antigravity/Copilot/Windsurf)', status: dr.length ? 'fail' : 'pass', detail: dr.length ? `${dr.length} drifted: run gen` : 'in sync' },
    gc('branch', 'Branch naming'), gc('commits', 'Commit convention'),
  ] });
  // 1B
  const have = fs.existsSync(path.join(SRC, 'skills')) ? fs.readdirSync(path.join(SRC, 'skills')) : [];
  const need = cfg.required?.skills || [];
  const gone = need.filter((s) => !have.includes(s));
  A.push({ id: '1B', title: 'Standard prompt library usage', checks: [
    { name: `Required prompt/skill assets present (${need.length})`, status: gone.length ? 'fail' : 'pass', detail: gone.join(', ') || have.join(', ') },
    { name: 'Agent roles defined', status: walk(path.join(SRC, 'agents')).length >= 6 ? 'pass' : 'fail', detail: walk(path.join(SRC, 'agents')).length + ' roles' },
  ] });
  // 1C + 3A
  const arts = walk(path.join(ASD, 'artifacts')).filter((f) => f.endsWith('.md')).map((f) => ({ f, ...parseFM(read(f)) }));
  const byType = {}; for (const x of arts) byType[x.fm.type] = (byType[x.fm.type] || 0) + 1;
  const pushed = arts.filter((x) => x.fm.tracker_ref).length;
  A.push({ id: '1C', title: 'Standardized AI-generated work artifacts', checks: [
    { name: 'Artifacts follow templates', status: g('art-lint').status, detail: g('art-lint').detail },
    { name: 'Artifacts by type', status: arts.length ? 'pass' : 'warn', detail: Object.entries(byType).map(([k, v]) => `${k}: ${v}`).join(', ') || 'none yet' },
    { name: 'Logged in project management system', status: !arts.length ? 'skip' : pushed ? 'pass' : 'warn', detail: `${pushed} of ${arts.length} have a tracker_ref` },
  ] });
  // 2A
  const recent = commits(['-n', '60']).filter((c) => c.files.length);
  const code = (f) => /\.(js|jsx|ts|tsx|py|java|kt|cs|go|rb|php|rs|swift|vue)$/i.test(f) && !/^\.(niyamsutra|github|claude|cursor|kiro|agents)\//.test(f);
  const tst = (f) => /(^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.|_test\.|test_/i.test(f);
  const implC = recent.filter((c) => c.files.some((f) => code(f) && !tst(f)));
  const withT = implC.filter((c) => c.files.some(tst));
  A.push({ id: '2A', title: 'Test-with-implementation discipline', checks: [
    gc('tests', 'Current change ships tests with implementation'),
    { name: 'Last 60 commits: implementation commits that also changed tests', status: !implC.length ? 'skip' : withT.length / implC.length >= 0.8 ? 'pass' : 'warn', detail: `${withT.length} of ${implC.length}` },
  ] });
  // 2B
  const gateB = (gate?.results || []).filter((r) => r.area === '2B');
  A.push({ id: '2B', title: 'CI gate compliance', checks: gateB.length ? [...(gate.fast ? [{ name: 'Last gate run was --fast', status: 'warn', detail: 'build/test/lint/scan commands did not run; run the full gate' }] : []), ...gateB.map((r) => ({ name: r.name, status: r.status, detail: r.detail }))] : [{ name: 'Gate has not run', status: 'warn', detail: 'run: node .niyamsutra/scripts/niyamsutra.mjs gate' }] });
  // 2C
  const f = readLedger('review-findings');
  const cnt = (s) => f.filter((x) => x.status === s).length;
  A.push({ id: '2C', title: 'AI-assisted review disposition', checks: [
    { name: 'No open findings', status: cnt('open') ? 'fail' : 'pass', detail: `${cnt('open')} open` },
    { name: 'Disposition totals', status: 'pass', detail: `resolved ${cnt('resolved')} · rejected ${cnt('rejected')} (reasons kept) · deferred ${cnt('deferred')} (tickets kept)` },
    { name: 'Findings by category', status: 'pass', detail: CATEGORIES.map((c) => `${c}: ${f.filter((x) => x.category === c).length}`).join(' · ') },
  ] });
  // 3A
  const ap = readLedger('approvals');
  const roles = {}; for (const x of arts) { const r = x.fm.role || '?'; roles[r] = roles[r] || { a: 0, d: 0 }; x.fm.status === 'approved' ? roles[r].a++ : roles[r].d++; }
  A.push({ id: '3A', title: 'Agent-generated artifacts with HITL', checks: [
    gc('hitl-art', 'Branch artifacts approved by named human'),
    { name: 'Artifacts per agent role (approved / draft)', status: arts.length ? (arts.every((x) => x.fm.status === 'approved') ? 'pass' : 'warn') : 'skip', detail: Object.entries(roles).map(([k, v]) => `${k}: ${v.a}/${v.d}`).join(' · ') || 'none' },
    { name: 'Artifact approvals recorded', status: 'pass', detail: `${ap.filter((x) => x.kind === 'artifact').length}` },
  ] });
  // 3B
  const aiC = commits(['-n', '200']).filter(isAi);
  A.push({ id: '3B', title: 'Agent-generated code with HITL', checks: [
    gc('hitl-code', 'Branch agent code approved by named human'),
    { name: 'Agent-authored commits in last 200', status: 'pass', detail: String(aiC.length) },
    { name: 'Code approvals recorded', status: 'pass', detail: `${ap.filter((x) => x.kind === 'code' && x.status === 'approved').length} approved, ${ap.filter((x) => x.kind === 'code' && x.status === 'rejected').length} rejected` },
  ] });
  // 3C
  const q = scan(180);
  A.push({ id: '3C', title: 'Agent output quality', checks: [
    { name: `Agent commits (180 days)`, status: 'pass', detail: String(q.agentCommits) },
    ...q.rows.map((r) => ({ name: r.label, status: r.status, detail: `${r.count} (${r.per100} per 100 agent commits; limit ${q.maxPer100})` })),
  ] });
  for (const a of A) a.status = worst(a.checks);
  return { generatedAt: new Date().toISOString(), project: cfg.project?.name || path.basename(ROOT), branch: git(['rev-parse', '--abbrev-ref', 'HEAD']), areas: A };
}

const LEVELS = [['Level 1 - Standardise', ['1A', '1B', '1C']], ['Level 2 - Enforce', ['2A', '2B', '2C']], ['Level 3 - Agent-led with HITL', ['3A', '3B', '3C']]];
const ICON = { pass: 'PASS', fail: 'FAIL', warn: 'WARN', skip: 'SKIP' };

export function html(d) {
  const lv = LEVELS.map(([n, ids]) => { const as = d.areas.filter((a) => ids.includes(a.id)); return `<div class="lv ${worst(as)}"><h3>${n}</h3><p>${as.map((a) => `<b>${a.id}</b> ${ICON[a.status]}`).join(' &nbsp; ')}</p></div>`; }).join('');
  const cards = d.areas.map((a) => `<section class="card"><h2><span class="b ${a.status}">${ICON[a.status]}</span> ${a.id} · ${esc(a.title)}</h2><table>${a.checks.map((c) => `<tr><td class="s"><span class="b ${c.status}">${ICON[c.status]}</span></td><td>${esc(c.name)}</td><td class="d">${esc(c.detail)}</td></tr>`).join('')}</table></section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiyamSutra Report - ${esc(d.project)}</title><style>
:root{--bg:#f6f7f9;--fg:#15171a;--card:#fff;--mut:#5b6470;--line:#e3e6ea;--pass:#0a7d3b;--fail:#c4261d;--warn:#a15c00;--skip:#6b7280}
@media(prefers-color-scheme:dark){:root{--bg:#0f1115;--fg:#e8eaed;--card:#171a20;--mut:#9aa3af;--line:#262b33;--pass:#3ddc84;--fail:#ff6b61;--warn:#f5b041;--skip:#9aa3af}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,Segoe UI,sans-serif}main{max-width:1000px;margin:0 auto;padding:24px 16px}
h1{margin:0 0 4px}.sub{color:var(--mut);margin:0 0 20px}.lvs{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:20px}
.lv{background:var(--card);border:1px solid var(--line);border-left:6px solid var(--skip);border-radius:10px;padding:12px 16px}.lv h3{margin:0 0 6px}.lv p{margin:0}
.lv.pass{border-left-color:var(--pass)}.lv.fail{border-left-color:var(--fail)}.lv.warn{border-left-color:var(--warn)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin-bottom:14px}.card h2{font-size:17px;margin:0 0 8px}
table{width:100%;border-collapse:collapse}td{padding:6px 8px;border-top:1px solid var(--line);vertical-align:top}td.s{width:64px}td.d{color:var(--mut);word-break:break-word}
.b{display:inline-block;font:700 11px/1 ui-monospace,monospace;padding:4px 6px;border-radius:5px;color:#fff;background:var(--skip)}.b.pass{background:var(--pass)}.b.fail{background:var(--fail)}.b.warn{background:var(--warn)}
@media(prefers-color-scheme:dark){.b{color:#0f1115}}footer{color:var(--mut);font-size:13px;margin-top:20px}</style></head><body><main>
<h1>NiyamSutra report - ${esc(d.project)}</h1><p class="sub">Branch ${esc(d.branch)} · generated ${esc(d.generatedAt)} · regenerate: <code>node .niyamsutra/scripts/niyamsutra.mjs report</code></p>
<div class="lvs">${lv}</div>${cards}<footer>Evidence comes from the git history, .niyamsutra/data ledgers and the last gate run. WARN = not yet proven, FAIL = blocks merge.</footer></main></body></html>`;
}

const sig = (areas) => JSON.stringify(areas.map((a) => [a.id, a.status, a.checks.map((c) => [c.name, c.status])])); // details hold counts that move with every commit
// One report per branch under reports/branches/<branch>/ (two PRs never touch the same file); the latest is also copied to
// reports/niyamsutra-report.* for easy reading (git-ignored).
const branchSlug = () => { const b = currentBranch() || 'detached'; return (b.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60) || 'branch') + '-' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 6); };
const BR_DIR = () => path.join(ASD, 'reports', 'branches', branchSlug());
const JSON_F = () => path.join(BR_DIR(), 'niyamsutra-report.json');
const HTML_F = () => path.join(BR_DIR(), 'niyamsutra-report.html');

// Why a saved report no longer describes HEAD: only .niyamsutra/reports/ may change after it was made.
function staleness(j) {
  if (!j?.basedOn || !gitOk(['merge-base', '--is-ancestor', j.basedOn, 'HEAD'])) return ['report was not made on this history'];
  const ch = git(['diff', '--name-only', '--relative', j.basedOn, 'HEAD']).split('\n').filter((p) => p && !p.startsWith('.niyamsutra/reports/') && !p.startsWith('.niyamsutra/data/events/feedback/'));
  return ch.length ? [`stale: ${ch.length} file(s) changed after the report (${ch.slice(0, 3).join(', ')})`] : [];
}

// Used by pre-push, CI and the Claude Code push hook: no fresh, committed, clean report = no push.
export function verify() {
  const j = readJson(JSON_F(), null);
  if (!j) return [`no report for branch "${currentBranch()}" yet (${rel(JSON_F())}): run the gate`];
  const errs = [];
  if (!gitOk(['ls-files', '--error-unmatch', '--', rel(JSON_F())])) errs.push('report is not committed');
  else if (git(['status', '--porcelain', '--', rel(JSON_F()), rel(HTML_F())])) errs.push('report has uncommitted changes');
  if (j.fast) errs.push('report came from a --fast gate; run the full gate');
  errs.push(...staleness(j));
  const bad = j.areas.filter((a) => a.status === 'fail');
  if (bad.length) errs.push('report has FAIL in ' + bad.map((a) => a.id).join(', '));
  return errs;
}

// Rewrite only when the result changed or the saved report went stale (keeps git quiet, avoids commit loops).
export function writeReport() {
  const d = collect();
  const gate = readJson(ledger('last-gate'), null);
  d.fast = !!gate?.fast;
  d.basedOn = git(['rev-parse', 'HEAD']);
  const old = readJson(JSON_F(), null);
  if (old && sig(old.areas) === sig(d.areas) && old.fast === d.fast && !staleness(old).length) return 'Report unchanged: ' + rel(HTML_F());
  const page = html(d);
  write(HTML_F(), page); writeJson(JSON_F(), d);
  write(path.join(ASD, 'reports', 'niyamsutra-report.html'), page); writeJson(path.join(ASD, 'reports', 'niyamsutra-report.json'), d); // latest copy, git-ignored
  return `Report written: ${rel(HTML_F())} (commit it: it is required before push; latest copy: .niyamsutra/reports/niyamsutra-report.html)\n` + d.areas.map((a) => `  ${a.id} ${ICON[a.status]} ${a.title}`).join('\n');
}

export async function run(a) {
  if (a?.verify) {
    const errs = verify();
    console.log(errs.length ? 'REPORT NOT OK:\n- ' + errs.join('\n- ') : 'REPORT OK: committed, fresh, no FAIL.');
    process.exitCode = errs.length ? 1 : 0;
    return;
  }
  console.log(writeReport());
}
