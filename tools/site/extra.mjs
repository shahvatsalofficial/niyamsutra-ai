// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The benchmark page (from benchmarks/results.json) and the answers page (from documents/questions.json).
// build-site.mjs writes them; tests/accept compares them with the same functions.
import fs from 'node:fs';

const json = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
export const RESULTS = () => json('../../benchmarks/results.json');
export const QUESTIONS = () => json('../../documents/questions.json');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cell = (s) => String(s).replace(/\|/g, '/').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---- benchmark
export const BENCH = /<!-- bench:start -->[\s\S]*<!-- bench:end -->/;
const COLS = [['cases', 'Cases'], ['caught', 'Caught'], ['missed', 'Missed'], ['wrongly_blocked', 'Wrongly blocked'], ['passed', 'Passed'], ['not_run', 'Not run']];
export const missed = (r) => r.cases.filter((c) => c.result === 'missed');
const note = (r) => `Run dated ${r.date}, NiyamSutra AI ${r.tools.niyamsutra}, on ${r.os}, commit ${r.commit.slice(0, 7)}. ${r.total.passed} harmless cases passed and ${r.total.not_run} cases did not run.`;
const headline = (t) => [['Caught', t.caught], ['Missed', t.missed], ['Wrongly blocked', t.wrongly_blocked]];

export const benchMarkdown = (r = RESULTS()) => `<!-- bench:start -->
## Three numbers

Of ${r.total.cases} cases:

${headline(r.total).map(([l, n]) => `- **${l}:** ${n}`).join('\n')}

${note(r)}

## By category

| Category | ${COLS.map(([, l]) => l).join(' | ')} |
|---|${COLS.map(() => '---').join('|')}|
${Object.entries(r.categories).map(([name, c]) => `| ${cell(name)} | ${COLS.map(([k]) => c[k]).join(' | ')} |`).join('\n')}

## What we missed

${missed(r).map((c) => `- ${c.id}, ${cell(c.category)}: ${cell(c.name)}`).join('\n')}
<!-- bench:end -->`;

const PARTS = [['caught', 'caught'], ['missed', 'missed'], ['wrongly_blocked', 'wrongly blocked'], ['passed', 'passed'], ['not_run', 'not run']];
const STYLE = `<style>.b-nums{display:flex;flex-wrap:wrap;gap:.8rem;list-style:none;padding:0}.b-nums li{flex:1 1 9rem;margin:0;padding:.8rem 1rem;border:1px solid var(--line);border-radius:12px;background:var(--card)}.b-nums strong{display:block;font-size:2.2rem}
.b-chart{list-style:none;padding:0}.b-bar{display:flex;height:.9rem;border:1px solid var(--ink-soft);border-radius:4px;overflow:hidden}.b-bar i{display:block}.b-caught{background:var(--link)}.b-missed{background:repeating-linear-gradient(45deg,var(--ink) 0 3px,transparent 3px 6px)}.b-wrongly_blocked{background:var(--ink)}.b-passed{background:var(--line)}.b-not_run{background:var(--card)}
@media (max-width:44rem){.b-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.b-table table,.b-table tbody,.b-table tr{display:block}.b-table tr{padding:.4rem 0;border-bottom:1px solid var(--line)}.b-table th,.b-table td{display:flex;justify-content:space-between;gap:1rem;border:0;padding:.15rem .7rem}.b-table td::before{content:attr(data-label)}}</style>`;

export function benchHtml(r = RESULTS()) {
  const bars = Object.entries(r.categories).map(([name, c]) => `<li><strong>${esc(name)}</strong>: ${PARTS.filter(([k]) => c[k]).map(([k, l]) => `${c[k]} ${l}`).join(', ')}<span class="b-bar" aria-hidden="true">${PARTS.filter(([k]) => c[k]).map(([k]) => `<i class="b-${k}" style="width:${(100 * c[k]) / c.cases}%"></i>`).join('')}</span></li>`).join('\n');
  return `${STYLE}
<h2 id="three-numbers">Three numbers</h2>
<p>Of ${r.total.cases} cases:</p>
<ul class="b-nums">${headline(r.total).map(([l, n]) => `<li><strong>${n}</strong>${l}</li>`).join('')}</ul>
<p>${esc(note(r))}</p>
<h2 id="by-category">By category</h2>
<p>Solid bar: caught. Striped bar: missed. Pale bar: harmless and passed. The table below has the same numbers.</p>
<ul class="b-chart">
${bars}
</ul>
<div class="table b-table" tabindex="0"><table><thead><tr><th scope="col">Category</th>${COLS.map(([, l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${Object.entries(r.categories).map(([name, c]) => `<tr><th scope="row">${esc(name)}</th>${COLS.map(([k, l]) => `<td data-label="${l}">${c[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<h2 id="what-we-missed">What we missed</h2>
<ul>${missed(r).map((c) => `<li>${esc(c.id)}, ${esc(c.category)}: ${esc(c.name)}</li>`).join('')}</ul>`;
}

// ---- answers: one section per question; the JSON-LD is made from the same strings as the visible text
export const answersLd = (q = QUESTIONS()) => [
  { '@type': 'FAQPage', mainEntity: q.map((x) => ({ '@type': 'Question', name: x.question, acceptedAnswer: { '@type': 'Answer', text: x.answer } })) },
  ...q.map((x) => ({ '@type': 'HowTo', name: x.question, step: x.steps.map((s) => ({ '@type': 'HowToStep', text: s.command ? `${s.text} ${s.command}` : s.text })) })),
];
export const answersHtml = (codeBlock, q = QUESTIONS()) => `<h1>Answers</h1><p class="lead">Short answers first, then the steps and where to check them.</p>
<ul>${q.map((x) => `<li><a href="#${x.id}">${esc(x.question)}</a></li>`).join('')}</ul>
${q.map((x) => `<section><h2 id="${x.id}">${esc(x.question)}</h2>
<p>${esc(x.answer)}</p>
<ol>${x.steps.map((s) => `<li><p>${esc(s.text)}</p>${s.command ? codeBlock(esc(s.command)) : ''}</li>`).join('')}</ol>
<p>Check it: ${x.proof.map((p) => `<a href="${p.href}">${esc(p.label)}</a>`).join(', ')}</p></section>`).join('\n')}`;
export const answersMarkdown = (q = QUESTIONS()) => `# Answers\n\n${q.map((x) => `## ${x.question}\n\n${x.answer}\n\n${x.steps.map((s, i) => `${i + 1}. ${s.text}${s.command ? ` \`${s.command}\`` : ''}`).join('\n')}\n\nCheck it: ${x.proof.map((p) => `[${p.label}](${p.href})`).join(', ')}`).join('\n\n')}\n`;
