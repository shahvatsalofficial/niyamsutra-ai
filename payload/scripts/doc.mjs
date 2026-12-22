// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Project documents (Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook, Onboarding).
// Never generated unasked: type, level and title must be chosen by the user. Output is Markdown; HTML (project theme) is optional.
//   doc types | doc new --type T --level 1|2|3 --title "..." [--audience ..] [--out path] [--html] | doc html <file.md> [--out f] | doc lint <file.md> | doc list
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { ROOT, SRC, config, read, write, parseFM, slug, today, rel, die } from './lib.mjs';
import { detectBrand } from './brand.mjs';

export const TYPES = {
  technical: ['Technical document', 'How a feature or component works inside', 'developers'],
  architecture: ['Architecture document', 'Context, building blocks, decisions, deployment', 'architects, developers, leads'],
  functional: ['Functional document', 'What the product does for its users: rules, screens, requirements', 'business, QA, developers'],
  flow: ['Flow document', 'One process or data flow with diagrams, steps and failure paths', 'developers, QA, business'],
  api: ['API document', 'Endpoints, schemas, errors, examples', 'integrators, developers'],
  'data-model': ['Data model document', 'Entities, relationships, constraints, lifecycle', 'developers, data teams'],
  'user-guide': ['User guide', 'Step-by-step help for end users', 'end users, support'],
  runbook: ['Runbook', 'Deploy, monitor, fix, roll back', 'operations, on-call'],
  onboarding: ['Onboarding guide', 'Set up and start contributing', 'new team members'],
  tutorial: ["Tutorial", "Learning by doing: one guided path from nothing to a working result", "newcomers"],
  howto: ["How-to guide", "Solve one specific problem, step by step", "practitioners"],
  reference: ["Reference", "Complete, dry facts: options, commands, fields, limits", "developers"],
  explanation: ["Explanation", "Why it is built this way: concepts, trade-offs, history", "developers, architects"],
  diagram: ["Diagram set", "Mermaid diagrams (flow, sequence, state, data) with a short reading guide", "everyone"],
};
export const LEVELS = { 1: ['Overview', '1-2 pages: the essentials'], 2: ['Standard', 'what most teams need'], 3: ['Detailed', 'complete reference'] };
const dir = () => path.join(SRC, 'doc-templates');

function questions(have = {}) {
  const t = Object.entries(TYPES).map(([k, v]) => `  ${k.padEnd(11)} ${v[0]} - ${v[1]}`).join('\n');
  const l = Object.entries(LEVELS).map(([k, v]) => `  ${k}  ${v[0]} - ${v[1]}`).join('\n');
  return `ASK THE USER before generating anything (do not choose for them):
1. Which document?${have.type ? ' (given: ' + have.type + ')' : ''}\n${t}
2. Which level of detail?${have.level ? ' (given: ' + have.level + ')' : ''}\n${l}
3. Title / subject (which feature, module or system)?${have.title ? ' (given: ' + have.title + ')' : ''}
4. Output: Markdown (default, standard). Also an HTML version? (it will use the project's logo and colours when found, else a neutral default)
Then run: node .niyamsutra/scripts/niyamsutra.mjs doc new --type <type> --level <1|2|3> --title "<subject>" [--html]`;
}

// keep the sections of the chosen level; "{L2}" / "{L3}" in a heading marks the first level that includes it
function build(type, level, title) {
  const tpl = parseFM(read(path.join(dir(), type + '.md'))).body;
  const parts = tpl.split(/^## /m);
  const head = parts.shift().replace('{{title}}', () => title);
  const keep = parts.filter((p) => { const m = p.split('\n')[0].match(/\{L(\d)\}\s*$/); return !m || +m[1] <= level; });
  const heads = keep.map((p) => p.split('\n')[0].replace(/\s*\{L\d\}\s*$/, '').trim());
  return { text: head + keep.map((p) => '## ' + p.replace(/^(.*?)\s*\{L\d\}\s*$/m, '$1')).join(''), heads };
}
function docsDir() {
  const c = config().docs?.dir;
  if (c) return c;
  for (const d of ['docs', 'doc', 'documentation', 'Documentation', 'Docs']) if (fs.existsSync(path.join(ROOT, d))) return d;
  return 'docs';
}

// ---- Markdown -> HTML (small, dependency free: headings, lists, tables, code, mermaid, quotes, links, images)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// only http(s), mailto, anchors and relative links survive; javascript:, data: (except images) and the like become '#'
const safeUrl = (u, img) => { const d = u.replace(/&amp;/g, '&'); return /^\s*[a-z][a-z0-9+.-]*:/i.test(d) && !/^(https?:|mailto:)/i.test(d) && !(img && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(d)) ? '#' : u; };
const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, u) => `<img alt="${alt}" src="${safeUrl(u, true)}">`).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${safeUrl(u)}" rel="noopener">${t}</a>`).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
export function mdToHtml(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = [], toc = [];
  let i = 0, para = [], list = null;
  const flushP = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } };
  const flushL = () => { if (list) { out.push(`</${list}>`); list = null; } };
  while (i < lines.length) {
    const l = lines[i];
    const fence = l.match(/^```(\w*)/);
    if (fence) {
      flushP(); flushL();
      const body = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]);
      i++;
      out.push(fence[1] === 'mermaid' ? `<pre class="mermaid">${esc(body.join('\n'))}</pre>` : `<pre><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (h) { flushP(); flushL(); const id = slug(h[2]) || 'h-' + (toc.length + out.length); if (h[1].length <= 3 && h[1].length >= 2) toc.push([h[1].length, id, h[2]]); out.push(`<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { flushP(); flushL(); out.push('<hr>'); i++; continue; }
    if (/^\|.*\|\s*$/.test(l) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      flushP(); flushL();
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const hd = cells(l); i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<table><thead><tr>' + hd.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
      continue;
    }
    const li = l.match(/^\s*([-*]|\d+\.)\s+(.*)$/);
    if (li) { flushP(); const kind = /\d/.test(li[1]) ? 'ol' : 'ul'; if (list !== kind) { flushL(); out.push(`<${kind}>`); list = kind; } out.push(`<li>${inline(li[2])}</li>`); i++; continue; }
    if (/^>\s?/.test(l)) { flushP(); flushL(); const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); out.push('<blockquote>' + inline(q.join(' ')) + '</blockquote>'); continue; }
    if (!l.trim()) { flushP(); flushL(); i++; continue; }
    flushL(); para.push(l.trim()); i++;
  }
  flushP(); flushL();
  return { html: out.join('\n'), toc };
}
const lum = (hex) => { const h = hex.replace('#', ''); const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h; const [r, g, b] = [0, 2, 4].map((k) => parseInt(f.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const onColor = (hex) => (lum(hex) > 0.4 ? '#111111' : '#ffffff');

export function renderHtml(mdText, { title, meta = '', brand }) {
  const { fm, body } = parseFM(mdText);
  const { html, toc } = mdToHtml(body);
  const c = brand.colors;
  const toc2 = toc.map(([lv, id, t]) => `<a class="l${lv}" href="#${id}">${esc(t)}</a>`).join('');
  const hasMermaid = /class="mermaid"/.test(html);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
:root{--p:${c.primary};--a:${c.accent};--onp:${onColor(c.primary)};--bg:${c.bg};--fg:${c.fg};--mut:#5b6470;--line:#e3e6ea;--code:#f1f3f6}
@media(prefers-color-scheme:dark){:root{--bg:#10131a;--fg:#e8eaed;--mut:#9aa3af;--line:#2a303a;--code:#1b2029}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 system-ui,Segoe UI,sans-serif}
header{background:var(--p);color:var(--onp);padding:18px 24px;display:flex;align-items:center;gap:16px}header img{max-height:44px;max-width:160px;background:#fff;border-radius:6px;padding:4px}header h1{margin:0;font-size:22px}header .m{opacity:.85;font-size:13px}
.wrap{display:grid;grid-template-columns:240px 1fr;max-width:1200px;margin:0 auto}nav{position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;padding:20px 12px;border-right:1px solid var(--line);font-size:14px}nav a{display:block;color:var(--fg);text-decoration:none;padding:3px 8px;border-radius:6px}nav a:hover{background:var(--code)}nav a.l3{padding-left:20px;color:var(--mut)}
main{padding:24px 32px 80px;min-width:0}h1,h2,h3{line-height:1.25}h2{border-bottom:2px solid var(--p);padding-bottom:4px;margin-top:36px}h3{color:var(--a)}a{color:var(--p)}
code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.9em}pre{background:var(--code);padding:12px;border-radius:8px;overflow:auto}pre code{background:none;padding:0}
table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}th,td{border:1px solid var(--line);padding:6px 10px;text-align:left}th{background:var(--p);color:var(--onp)}blockquote{margin:12px 0;padding:6px 14px;border-left:4px solid var(--a);background:var(--code)}
pre.mermaid{background:transparent;text-align:center}footer{max-width:1200px;margin:0 auto;padding:14px 32px;color:var(--mut);font-size:13px;border-top:1px solid var(--line)}
@media(max-width:800px){.wrap{display:block}nav{position:static;max-height:none;border:0}main{padding:16px}}@media print{nav{display:none}.wrap{display:block}header{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><header>${brand.logoData ? `<img src="${brand.logoData}" alt="logo">` : brand.logo ? `<img src="${esc(path.relative(ROOT, path.resolve(ROOT, brand.logo)).split(path.sep).join('/'))}" alt="logo">` : ''}<div><h1>${esc(title)}</h1><div class="m">${esc(meta || [fm.type, fm.level && 'level ' + fm.level, fm.date].filter(Boolean).join(' · '))}</div></div></header>
<div class="wrap"><nav>${toc2}</nav><main>${html}</main></div><footer>${esc(brand.name || '')} · generated from the Markdown source with the project's ${brand.themed ? 'own theme (' + esc(brand.sources.join('; ')) + ')' : 'default theme (no project logo/colours found)'}</footer>
${hasMermaid ? `<script type="module">try{const m=await import('https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.esm.min.mjs');m.default.initialize({startOnLoad:false,theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'default'});await m.default.run({querySelector:'pre.mermaid'});}catch(e){/* offline: the diagram source stays visible */}</script>` : ''}</body></html>`;
}

export function lint(file) {
  const text = read(file);
  const { fm, body } = parseFM(text);
  const errs = [];
  if (!TYPES[fm.type]) return ['front matter "type" is not a known document type'];
  if (/<FILL/.test(text)) errs.push('unfilled <FILL ...> placeholders remain');
  if ((body.match(/^```/gm) || []).length % 2) errs.push('a ``` code/diagram fence is not closed');
  const want = build(fm.type, +fm.level || 2, 'x').heads;
  const have = (body.match(/^## .+$/gm) || []).map((s) => s.slice(3).trim());
  for (const h of want) if (!have.includes(h)) errs.push(`missing section "${h}" for level ${fm.level}`);
  const parts = body.split(/^## /m).slice(1);
  for (const p of parts) { const t = p.split('\n').slice(1).join('\n').trim(); if (t.length < 15) errs.push(`section "${p.split('\n')[0].trim()}" is empty or too short`); }
  return errs;
}

// output must stay inside the project (real path, so symlinks cannot escape) and never touch .git or .niyamsutra
function outOk(abs) {
  let d = path.dirname(abs);
  while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d);
  const real = fs.realpathSync.native(d), root = fs.realpathSync.native(ROOT);
  const relp = path.relative(root, path.join(real, path.relative(d, abs)));
  if (relp.startsWith('..') || path.isAbsolute(relp) || /(^|[\\/])(\.git|\.niyamsutra)([\\/]|$)/.test(relp)) die('output must be inside the project and not in .git or .niyamsutra: ' + abs);
}

export async function run(a) {
  const sub = a._[0];
  if (sub === 'types' || !sub) {
    console.log('Document types:\n' + Object.entries(TYPES).map(([k, v]) => `  ${k.padEnd(11)} ${v[0]} - ${v[1]} (for ${v[2]})`).join('\n') + '\nLevels:\n' + Object.entries(LEVELS).map(([k, v]) => `  ${k}  ${v[0]} - ${v[1]}`).join('\n') + '\n\n' + questions());
    return;
  }
  if (sub === 'new') {
    const type = a.type, level = +a.level, title = a.title === true ? '' : a.title;
    if (!a.html && config().docs?.format === 'md+html') a.html = true; // the team chose Markdown + HTML in setup
    if (!TYPES[type] || ![1, 2, 3].includes(level) || !title || String(title).length < 3) {
      console.log(questions({ type: TYPES[type] ? type : '', level: [1, 2, 3].includes(level) ? level : '', title: title || '' }));
      process.exitCode = 1;
      return;
    }
    const b = build(type, level, String(title));
    const fmOut = `---\ntype: ${type}\ntitle: ${String(title).replace(/[\r\n]+/g, ' ')}\nlevel: ${level}\naudience: ${a.audience || TYPES[type][2]}\nstatus: draft\nformat: ${a.html ? 'md+html' : 'md'}\ndate: ${today()}\ngenerated_by: ${a.by || 'ai-tool'}\n---\n`;
    const file = path.resolve(ROOT, a.out || path.join(docsDir(), `${slug(title) || 'doc-' + crypto.createHash('sha1').update(String(title)).digest('hex').slice(0, 8)}-${type}.md`));
    outOk(file);
    if (fs.existsSync(file) && !a.force) die(`exists: ${rel(file)} (use --force to replace, or pick another --out)`);
    write(file, fmOut + b.text.replace(/^# (.*)$/m, `# $1\n\n> ${LEVELS[level][0]} ${TYPES[type][0].toLowerCase()} · audience: ${a.audience || TYPES[type][2]} · status: draft`));
    console.log(`Created ${rel(file)} (${TYPES[type][0]}, level ${level} ${LEVELS[level][0]}, ${b.heads.length} sections).\nNext: the AI reads the code and fills every <FILL ...> section (facts only; unknown = say so). Then: doc lint ${rel(file)}${a.html ? `\nThen the HTML version: node .niyamsutra/scripts/niyamsutra.mjs doc html ${rel(file)}` : '\nHTML version on request: doc html ' + rel(file)}`);
    return;
  }
  if (sub === 'lint') {
    const f = a._[1] || a.file;
    if (!f || !fs.existsSync(f)) die('usage: doc lint <file.md>');
    const e = lint(f);
    console.log(e.length ? 'INVALID:\n- ' + e.join('\n- ') : 'document is complete');
    process.exitCode = e.length ? 1 : 0;
    return;
  }
  if (sub === 'html') {
    const f = a._[1] || a.file;
    if (!f || !fs.existsSync(f)) die('usage: doc html <file.md> [--out file.html] [--primary #hex] [--accent #hex] [--no-logo]');
    const text = read(f);
    const e = lint(f);
    if (e.length && !a.force) die('document is not finished (doc lint):\n- ' + e.join('\n- ') + '\nfinish it, or pass --force for a draft preview');
    const brand = detectBrand();
    const th = config().docs?.theme || {};
    for (const k of ['primary', 'accent']) { const v = a[k] || th[k]; if (/^#[0-9a-f]{3,6}$/i.test(v || '')) { brand.colors[k] = v; brand.themed = true; brand.sources.push(`${k} ${v} from ${a[k] ? 'option' : 'config docs.theme'}`); } }
    if (a['no-logo']) { brand.logo = null; brand.logoData = ''; }
    const { fm } = parseFM(text);
    const out = path.resolve(a.out || f.replace(/\.md$/i, '') + '.html');
    outOk(out);
    write(out, renderHtml(text, { title: fm.title || path.basename(f), brand }));
    console.log(`HTML written: ${rel(out)} (${brand.themed ? 'project theme: ' + brand.sources.join('; ') : 'default theme: no project logo/colours found'})`);
    return;
  }
  if (sub === 'pdf') { // PDF through the Chrome / Edge already on the machine: no extra software
    const f = a._[1] || a.file;
    if (!f || !fs.existsSync(f)) die('usage: doc pdf <file.md|file.html> [--out file.pdf] [--force]');
    const out = path.resolve(a.out && a.out !== true ? a.out : f.replace(/\.(md|html?)$/i, '') + '.pdf');
    outOk(out); // check the target BEFORE anything temporary is written
    let html = path.resolve(f), tmp = '';
    if (/\.md$/i.test(f)) { tmp = path.resolve(f.replace(/\.md$/i, '') + '.pdf-tmp.html'); process.on('exit', () => { try { fs.rmSync(tmp, { force: true }); } catch { /* gone */ } }); await run({ ...a, _: ['html', f], out: tmp }); html = tmp; } // the exit hook also covers die()
    try { await (await import('./browse.mjs')).htmlToPdf(html, out); } finally { if (tmp) fs.rmSync(tmp, { force: true }); }
    console.log(`PDF written: ${rel(out)}`);
    return;
  }
  if (sub === 'drift') return (await import('./levelup.mjs')).drift(a);
  if (sub === 'docx') { // Word file with no extra software (hand-written zip)
    const f = a._[1] || a.file;
    if (!f || !/\.md$/i.test(f) || !fs.existsSync(f)) die('usage: doc docx <file.md> [--out file.docx] [--force]');
    const e = lint(f);
    if (e.length && !a.force) die('document is not finished (doc lint):\n- ' + e.join('\n- ') + '\nfinish it, or pass --force for a draft');
    const out = path.resolve(a.out && a.out !== true ? a.out : f.replace(/\.md$/i, '') + '.docx');
    outOk(out);
    const { fm } = parseFM(read(f));
    const lv = await import('./levelup.mjs'); fs.writeFileSync(out, (await import('./docx.mjs')).mdToDocx(a.toc ? lv.withToc(read(f)) : read(f), fm.title || ''));
    console.log(`Word file written: ${rel(out)}`);
    return;
  }
  if (sub === 'list') {
    const d = path.join(ROOT, docsDir());
    const rows = fs.existsSync(d) ? fs.readdirSync(d, { recursive: false }).filter((x) => x.endsWith('.md')).map((x) => { const { fm } = parseFM(read(path.join(d, x))); return TYPES[fm.type] ? `${fm.status || '?'}\t${fm.type}\tlevel ${fm.level}\t${path.join(docsDir(), x)}` : null; }).filter(Boolean) : [];
    console.log(rows.join('\n') || 'no generated documents yet');
    return;
  }
  die('usage: doc types | doc new --type T --level 1|2|3 --title "..." [--html] | doc html <file> | doc pdf <file> | doc docx <file.md> | doc lint <file> | doc list');
}
