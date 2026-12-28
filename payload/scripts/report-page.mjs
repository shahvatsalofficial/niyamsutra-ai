// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The one page shell of the HTML reports: verdict, counts, filters, phone cards, dark/light, print. One file, no network.
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// a long comma / dot / semicolon list is folded away
export function cell(text) {
  const parts = String(text ?? '').split(/(?:, | · |; )/);
  return parts.length > 10 ? `<details><summary>${parts.length} items</summary><ul>${parts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></details>` : esc(text);
}

const COLORS = 'light:--bg:#f6f7f9;--fg:#15171a;--card:#fff;--mut:#515a66;--line:#e3e6ea;--pass:#08672f;--fail:#b3231b;--warn:#854b00;--skip:#535b66;--unk:#5b3fae;--acc:#1f4bc0;--code:#eef1f5;--on:#fff';
const DARK = '--bg:#0f1115;--fg:#e8eaed;--card:#171a20;--mut:#a9b2bd;--line:#2b313a;--pass:#3ddc84;--fail:#ff7b72;--warn:#f5b041;--skip:#a9b2bd;--unk:#b9a2ff;--acc:#8fb0ff;--code:#1f242c;--on:#0f1115';
const CSS = `:root{${COLORS.slice(6)}}@media(prefers-color-scheme:dark){:root{${DARK}}}:root[data-theme=light]{${COLORS.slice(6)}}:root[data-theme=dark]{${DARK}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,"Segoe UI",sans-serif;overflow-wrap:anywhere}
main{max-width:1150px;margin:0 auto;padding:20px 16px 48px}h1{margin:0;font-size:1.5rem}h2{font-size:1.06rem;margin:0 0 8px}h3{font-size:1rem}a{color:var(--acc)}code{background:var(--code);border-radius:4px;padding:0 4px}
.sub,.d,small{color:var(--mut);font-size:.9rem;font-weight:400}
.verdict{border:2px solid var(--skip);border-radius:12px;background:var(--card);padding:12px 16px;margin:12px 0;font-size:1.15rem;font-weight:700}.verdict.pass{border-color:var(--pass)}.verdict.warn{border-color:var(--warn)}.verdict.fail{border-color:var(--fail)}
.tiles,.lvs{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}
.tile,.lv,.kpi,.card,.plat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px;min-width:0}.tile b,.kpi b{font-size:1.6rem;display:block}
.lv{border-left:6px solid var(--skip)}.lv.pass{border-left-color:var(--pass)}.lv.fail{border-left-color:var(--fail)}.lv.warn{border-left-color:var(--warn)}.card,.plat{margin:12px 0}
.tools{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;align-items:center}.tools button,.tools input{font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 12px;min-height:40px}.tools button[aria-pressed=true]{border-color:var(--acc);font-weight:700}.tools input{flex:1 1 180px}
table{width:100%;border-collapse:collapse;table-layout:fixed}td{padding:8px;border-top:1px solid var(--line);vertical-align:top}td.s{width:104px}
.b{display:inline-block;font:700 11px/1 ui-monospace,monospace;padding:4px 6px;border-radius:5px;color:var(--on);background:var(--skip)}.b.pass,.b.ok,.b.COMPLETED{background:var(--pass)}.b.fail,.b.bad,.b.REGRESSED{background:var(--fail)}.b.warn{background:var(--warn)}.b.unk{background:var(--unk)}.b.ev{background:var(--acc)}
svg.chart{width:100%;max-width:520px;height:auto;display:block}svg.chart text{fill:var(--fg);font:13px system-ui,sans-serif}
summary{cursor:pointer;color:var(--acc);min-height:28px}ul{padding-left:18px;margin:6px 0}pre{white-space:pre-wrap}[hidden]{display:none!important}
.layout>nav{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0}.layout>div{min-width:0}
@media(min-width:900px){.layout{display:grid;grid-template-columns:190px minmax(0,1fr);gap:20px}.layout>nav{display:block;position:sticky;top:12px;align-self:start}.layout>nav a{display:block;padding:4px 0}}
@media(max-width:640px){table,tbody,tr,td{display:block;width:100%!important}tr{border-top:1px solid var(--line);padding:8px 0}td{border:0;padding:2px 0}}
@media print{.tools,.layout>nav{display:none}.layout{display:block}body{background:#fff}.card{break-inside:avoid}}`;

// filters rows (tr[data-s]) by status and text; the theme button flips dark and light
const JS = `(()=>{const q=document.querySelector('#q'),root=document.documentElement;let s='all';
const run=()=>{const t=q.value.toLowerCase();for(const r of document.querySelectorAll('tr[data-s]'))r.hidden=(s!=='all'&&r.dataset.s!==s)||(t&&!r.textContent.toLowerCase().includes(t));for(const c of document.querySelectorAll('section.card'))c.hidden=!!c.querySelector('tr[data-s]')&&!c.querySelector('tr[data-s]:not([hidden])')};
for(const b of document.querySelectorAll('button[data-f]'))b.onclick=()=>{s=b.dataset.f;for(const x of document.querySelectorAll('button[data-f]'))x.setAttribute('aria-pressed',x===b);run()};q.oninput=run;
document.querySelector('#theme').onclick=()=>{const dark=root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;root.dataset.theme=dark?'light':'dark'};})();`;

export const counts = (statuses) => statuses.reduce((n, s) => ({ ...n, [s]: (n[s] || 0) + 1 }), { fail: 0, warn: 0, pass: 0 });
export const verdictOf = (n) => (n.fail ? ['fail', `FAIL: ${n.fail} check(s) block the merge`] : n.warn ? ['warn', `WARN: nothing blocks, ${n.warn} check(s) not yet proven`] : ['pass', 'PASS: every check is proven']);
const chart = (bars) => (bars.length ? `<svg class="chart" viewBox="0 0 520 ${bars.length * 24 + 4}" role="img" aria-label="${esc(bars.map((b) => `${b.label} ${b.pct}%`).join(', '))}">${bars.map((b, i) => `<text x="0" y="${i * 24 + 16}">${esc(b.label)}</text><rect x="130" y="${i * 24 + 6}" width="330" height="10" rx="5" fill="var(--line)"/><rect x="130" y="${i * 24 + 6}" width="${Math.round(3.3 * b.pct)}" height="10" rx="5" fill="var(--acc)"/><text x="470" y="${i * 24 + 16}">${b.pct}%</text>`).join('')}</svg>` : '');

// sections: [{ id, title, html }] ; filters: status values offered as buttons
export function page({ title, heading, sub, verdict, verdictText, tiles, bars = [], filters, lead = '', sections, footer }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>
<h1>${esc(heading)}</h1><p class="sub">${sub}</p>
<div class="verdict ${verdict}" role="status">${esc(verdictText)}</div>
<div class="tiles">${tiles.map(([n, label]) => `<div class="tile"><b>${esc(n)}</b>${esc(label)}</div>`).join('')}</div>
${chart(bars)}
<div class="tools">${['all', ...filters].map((f) => `<button type="button" data-f="${f}" aria-pressed="${f === 'all'}">${f}</button>`).join('')}<input id="q" type="search" placeholder="Search" aria-label="Search the checks"><button type="button" id="theme">Light / dark</button></div>
${lead}<div class="layout"><nav aria-label="Sections">${sections.filter((s) => s.id).map((s) => `<a href="#${s.id}">${esc(s.title)}</a>`).join('')}</nav><div>${sections.map((s) => s.html).join('\n')}</div></div>
<p class="d">${footer}</p></main><script>${JS}</script></body></html>`;
}
