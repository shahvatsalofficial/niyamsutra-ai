// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Builds the documentation site inside documents/ from the Markdown chapters and the code itself. documents/ is what GitHub
// Pages serves. Writes: three generated chapters (commands, tools, skills), one HTML page per chapter, the landing page,
// the samples index, copies of the shipped guides, pages from the root Markdown files, the docs hub, llms.txt, llms-full.txt, sitemap.xml,
// robots.txt. No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { grouped } from './skill-groups.mjs';
import * as faq from './build-faq.mjs';
import * as tokens from './site/tokens.mjs';
import { describe } from './site/descriptions.mjs';
import * as more from './site/extra.mjs';
import { link as glossaryLinks, terms, GLOSSARY } from './check-docs.mjs';
import { KEY } from './site/indexnow.mjs';
import { decodePng, encodePng } from '../payload/scripts/png.mjs';
import { card } from './site/card.mjs';
import * as flows from '../scripts/build-flows.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(KIT, 'documents');
const MD = path.join(DOCS, 'niyamsutra');
const SITE = 'https://shahvatsalofficial.github.io/niyamsutra-ai/';
const REPO = 'https://github.com/shahvatsalofficial/niyamsutra-ai';
const rd = (...p) => fs.readFileSync(path.join(...p), 'utf8').replace(/\r\n/g, '\n');
const wr = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const VERSION = rd(KIT, 'payload/VERSION').trim();
const { TOOL_CALLS, TOOL_ORDER, TIER, TIER_TEXT } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/toolcalls.mjs')).href);
const { light: LIGHT, dark: DARK, status, vars } = tokens;
const CSS = rd(KIT, 'tools/site/style.css').replace(':root {', () => `:root { ${vars({ ...LIGHT, ...tokens.fixed })}\n`).replace(':root[data-theme="dark"] {', () => `:root[data-theme="dark"] { ${vars(DARK)}`);
await import('./build-diagrams.mjs');

// ---------------------------------------------------------------- FAQ copies, all from documents/faq.json
const FAQ_CHAPTER = '15-troubleshooting-faq';
for (const [file, text] of [[path.join(KIT, 'README.md'), faq.readme()], [path.join(MD, FAQ_CHAPTER + '.md'), faq.chapter()]]) wr(file, faq.setBlock(rd(file), text));

// the benchmark numbers, from benchmarks/results.json
const BENCH_CHAPTER = '18-benchmarks';
const benchFile = path.join(MD, BENCH_CHAPTER + '.md');
wr(benchFile, rd(benchFile).replace(more.BENCH, () => more.benchMarkdown()));

// ---------------------------------------------------------------- generated chapters
const cell = (s) => String(s).replace(/\|/g, '/').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function generateChapters() {
  const { hookTable } = await import('./hook-support.mjs');
  const hooks = await hookTable();
  const { RULES: cloudRules } = await import('../payload/scripts/rules/cloud.mjs');
  const sec = path.join(MD, '10-security-and-privacy.md');
  wr(sec, rd(sec).replace(/\r\n/g, '\n').replace(/(<!-- cloud-rules:start -->\n)[\s\S]*?(<!-- cloud-rules:end -->)/, (_, a, b) => a + ['| Rule | Cloud or tool | Safer form |', '|---|---|---|', ...cloudRules.map((r) => `| ${r.id} | ${r.engine} | ${cell(r.fix)} |`)].join('\n') + '\n' + b));
  const help = spawnSync(process.execPath, [path.join(KIT, 'payload/scripts/niyamsutra.mjs'), 'help'], { encoding: 'utf8' }).stdout.replace(/\r\n/g, '\n');
  const words = terms(rd(MD, GLOSSARY));
  const gloss = (text) => glossaryLinks(text, words);
  wr(path.join(MD, '07-cli-reference.md'), gloss(`# Command reference

**In short:** Every command of the kit, taken from its own help text.

Generated from the command-line help of version ${VERSION}. Do not edit by hand.

## From npm, in any folder

| Command | Purpose |
|---|---|
| \`npx niyamsutra scan [folder]\` | Maturity report, nothing installed |
| \`npx niyamsutra init [folder]\` | Install the kit |
| \`npx niyamsutra one-click [folder]\` | Guided setup |
| \`npx niyamsutra upgrade [folder]\` | Upgrade an installed project |
| \`npx niyamsutra commands\` | The list below |

## Inside an installed project

Run as \`npx niyamsutra <command>\` or \`node .niyamsutra/scripts/niyamsutra.mjs <command>\`.

\`\`\`text
${help.trimEnd()}
\`\`\`

## Try it

\`\`\`bash runnable
npx niyamsutra config get profile
\`\`\`

You will see:

\`\`\`text output
standard
\`\`\`
`));

  wr(path.join(MD, '11-ai-tools.md'), gloss(`# AI tools and compatibility

**In short:** Which AI tools the kit supports, how far, and which files it writes for each.

Generated from the kit's tool table (version ${VERSION}). ${TOOL_ORDER.length} tools are built in. Any other tool can be described with \`customTools\` in the configuration.

## Support levels

| Level | Meaning |
|---|---|
${Object.entries(TIER_TEXT).map(([k, v]) => `| ${k} | ${cell(v)} |`).join('\n')}

## Tools

| Tool | Install flag | Level | Files written | Start a skill |
|---|---|---|---|---|
${TOOL_ORDER.map((t) => `| ${cell(TOOL_CALLS[t].label)} | \`--tools=${t}\` | ${TIER[t] || 'generated'} | ${cell(TOOL_CALLS[t].files)} | \`${cell(TOOL_CALLS[t].call.replace(/\{S_\}/g, 'niyamsutra_workflow').replace(/\{S\}/g, 'niyamsutra-workflow'))}\` |`).join('\n')}

## Blocking hooks

\`init\` writes the hook file of each tool you select and keeps your own hooks. Each result below comes from running the adapter on a recorded payload, not inside the vendor's app. Codex runs a project hook only after you trust it with \`/hooks\`. Where a tool continues after a hook crash, the git hooks and CI are what still stop the change.

`) + `${hooks}

Product names belong to their owners. No affiliation or endorsement is implied. Vendors change their file formats; if a command does not appear, ask the tool to read \`.niyamsutra/src/skills/<name>/SKILL.md\`.

## Try it

\`\`\`bash runnable
npx niyamsutra gen --check
\`\`\`

You will see:

\`\`\`text output
NiyamSutra generated files are in sync.
\`\`\`
`);

  const roles = fs.readdirSync(path.join(KIT, 'payload/src/agents')).map((f) => f.replace(/\.md$/, ''));
  const templates = fs.readdirSync(path.join(KIT, 'payload/src/templates')).map((f) => f.replace(/\.md$/, ''));
  const groups = grouped();
  wr(path.join(MD, '12-skills-and-roles.md'), gloss(`# Skills, roles and templates

**In short:** The skills, roles and document templates that come with the kit.

Generated from the source (version ${VERSION}): ${groups.reduce((n, [, s]) => n + s.length, 0)} skills, ${roles.length} roles, ${templates.length} templates.

## Roles

${roles.map((r) => `- \`${r}\``).join('\n')}

## Skills

${groups.map(([g, skills]) => `### ${g}\n\n| Skill | What it does | Starts by itself |\n|---|---|---|\n${skills.map((s) => `| \`${s.name}\` | ${cell(s.desc)} | ${s.manual ? 'No, you type it' : 'Yes, where the tool allows'} |`).join('\n')}`).join('\n\n')}

## Artifact templates

${templates.map((t) => `- ${t}`).join('\n')}

## Try it

\`\`\`bash runnable
npx niyamsutra gen --check
\`\`\`

You will see:

\`\`\`text output
NiyamSutra generated files are in sync.
\`\`\`
`));
}

// ---------------------------------------------------------------- Markdown to HTML (the subset the chapters use)
const esc = (s) => String(s).replace(/&(?!(amp|lt|gt|quot);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const link = (href) => href.replace(/^\.\.\/img\//, '../../img/').replace(/^\.\.\/samples\/README\.md$/, '../../samples/index.html').replace(/^([0-9]{2}[a-z0-9-]*)\.md(#.*)?$/, '$1.html$2');
function inline(text) {
  const codes = [];
  let t = String(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  t = esc(t)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${link(href)}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
}

function diagram(lines) {
  const names = new Map();
  const edges = [];
  for (const line of lines.slice(1)) {
    const nodes = [...line.matchAll(/([A-Za-z0-9]+)(?:\[([^\]]+)\])?/g)];
    if (!line.includes('-->') || nodes.length < 2) continue;
    for (const [, id, label] of nodes) if (label) names.set(id, label);
    edges.push([nodes[0][1], nodes[nodes.length - 1][1]]);
  }
  const name = (id) => esc(names.get(id) || id);
  const chain = edges.every((e, i) => i === 0 || e[0] === edges[i - 1][1]);
  if (chain && edges.length) return `<ol class="flow" aria-label="Flow diagram">${[edges[0][0], ...edges.map((e) => e[1])].map((id) => `<li>${name(id)}</li>`).join('')}</ol>`;
  return `<ul class="edges" aria-label="Relationship diagram">${edges.map(([a, b]) => `<li><span>${name(a)}</span><b aria-label="leads to">&rarr;</b><span>${name(b)}</span></li>`).join('')}</ul>`;
}

const picture = (src, alt, caption = '') => `<figure><a href="${src}"><img class="lt" src="${src}" alt="${esc(alt)}" loading="lazy">${src.endsWith('.svg') && fs.existsSync(path.join(DOCS, 'img', path.basename(src, '.svg') + '-dark.svg')) ? `<img class="dk" src="${src.replace(/\.svg$/, '-dark.svg')}" alt="${esc(alt)}" loading="lazy">` : ''}</a>${caption}</figure>`;
const codeBlock = (html) => `<div class="code"><pre tabindex="0"><code>${html}</code></pre><button class="copy" type="button">Copy</button></div>`;

function toHtml(md) {
  const lines = md.split('\n');
  const out = [];
  const row = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('<!--') && l.endsWith('-->')) continue; // generator markers are not page text
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim();
      const body = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
      out.push(lang === 'mermaid' ? diagram(body) : codeBlock(esc(body.join('\n').replace(/&/g, '&amp;'))));
      continue;
    }
    const pic = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(l);
    if (pic) {
      out.push(picture(link(pic[2]), pic[1], `<figcaption>${esc(pic[1])}</figcaption>`));
      continue;
    }
    const h = /^(#{1,4}) (.*)$/.exec(l);
    if (h) {
      out.push(`<h${h[1].length} id="${slug(h[2])}">${inline(h[2])}</h${h[1].length}>`);
      continue;
    }
    if (l.startsWith('|') && /^\|[\s:|-]+\|$/.test(lines[i + 1] || '')) {
      const head = row(l);
      const body = [];
      for (i += 2; i < lines.length && lines[i].startsWith('|'); i++) body.push(row(lines[i]));
      i--;
      out.push(`<div class="table" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    const li = /^(\s*)([-*]|\d+\.) (.*)$/.exec(l);
    if (li) {
      const tag = /\d/.test(li[2]) ? 'ol' : 'ul';
      const items = [];
      for (; i < lines.length; i++) {
        const m = /^(\s*)([-*]|\d+\.) (.*)$/.exec(lines[i]);
        if (!m) break;
        items.push(`<li>${inline(m[3])}</li>`);
      }
      i--;
      out.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }
    if (l.startsWith('>')) {
      out.push(`<blockquote><p>${inline(l.replace(/^>\s?/, ''))}</p></blockquote>`);
      continue;
    }
    if (l.trim()) {
      const para = [l];
      while (lines[i + 1] && lines[i + 1].trim() && !/^(#|\||```|>|\s*([-*]|\d+\.) )/.test(lines[i + 1])) para.push(lines[++i]);
      out.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- page shell
const svgIcon = (d, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const brand = (up, base = 'index.html') => `<a class="brand ns-brand" href="${up}${base}"><img src="${up}favicon-mark.svg" alt="" width="30" height="30">NiyamSutra AI</a>`;
const CARD_ALT = 'NiyamSutra AI: one rulebook for every AI coding agent';
// favicon, app icons, manifest, share card and theme colour: the same block on every published page
const iconLinks = (up) => `<link rel="icon" href="${up}favicon.ico" sizes="48x48">
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}apple-touch-icon.png">
<link rel="manifest" href="${up}site.webmanifest">
<meta name="theme-color" content="${LIGHT.paper}">`;
// one share card per page: the home page keeps og.png, the others get the logo plus their title
const OG = fs.readFileSync(path.join(DOCS, 'og.png'));
function shareCard(rel, title) {
  const name = rel === 'index.html' ? '' : `cards/${rel.replace(/\.html$/, '').replace(/\//g, '-')}.png`;
  const text = title.replace(/ \| NiyamSutra AI$/, '');
  if (name) { fs.mkdirSync(path.join(DOCS, 'cards'), { recursive: true }); fs.writeFileSync(path.join(DOCS, name), card(OG, text, DARK.ink)); }
  const image = SITE + (name || 'og.png'), alt = esc(name ? `NiyamSutra AI: ${text}` : CARD_ALT);
  return `<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">`;
}
// plain links to the share forms: no script, no tracking parameter
function shareLinks(url, title) {
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  return `<p class="share">Share this page: <a href="https://news.ycombinator.com/submitlink?u=${u}&amp;t=${t}">Hacker News</a> <a href="https://www.reddit.com/submit?url=${u}&amp;title=${t}">Reddit</a> <a href="https://www.linkedin.com/sharing/share-offsite/?url=${u}">LinkedIn</a></p>`;
}
// runs before first paint: light unless the reader chose dark
const BOOT = `<script>try{if(localStorage.theme==='dark'){document.documentElement.dataset.theme='dark';document.querySelector('meta[name="theme-color"]').content='${DARK.paper}'}}catch{}</script>`;
const TOGGLE = `const d=document.documentElement.dataset,t=document.querySelector('meta[name="theme-color"]'),set=n=>{d.theme=n;t.content=n==='dark'?'${DARK.paper}':'${LIGHT.paper}';try{localStorage.theme=n}catch{}};`;
const SCRIPT = `<script>
${TOGGLE}
document.querySelector('.theme').addEventListener('click',()=>set(d.theme==='dark'?'light':'dark'));
const m=document.querySelector('.menu'),wide=matchMedia('(min-width:56rem)'),fit=()=>{m.open=wide.matches};fit();wide.addEventListener('change',fit);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!wide.matches)m.open=false});
for(const b of document.querySelectorAll('.copy'))b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.previousElementSibling.innerText);b.textContent='Copied'}catch{b.textContent='Select and copy'}setTimeout(()=>{b.textContent='Copy'},1800)});
</script>`;

const urlOf = (file) => SITE + path.relative(DOCS, file).replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1');
const HUB = 'docs.html';
const PERSON = { '@type': 'Person', name: 'Vatsal Shah' };
// TechArticle and breadcrumbs for a documentation page
const docLd = (url, title, description) => [
  { '@type': 'TechArticle', headline: title, description, url, author: PERSON, isPartOf: { '@type': 'WebSite', name: 'NiyamSutra AI', url: SITE } },
  { '@type': 'BreadcrumbList', itemListElement: [['NiyamSutra AI', SITE], ['All docs', SITE + HUB], [title, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
];
const ldScript = (ld) => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
const social = (url, title, description, type) => `<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="NiyamSutra AI">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">`;

function page({ file, title, description, body, ld, home = false }) {
  const rel = path.relative(path.dirname(file), DOCS).replace(/\\/g, '/');
  const up = rel ? rel + '/' : '';
  const url = urlOf(file);
  const col = (name, links) => `<div><p>${name}</p><ul>${links.map(([l, h]) => `<li><a href="${/^https:/.test(h) ? h : up + h}">${l}</a></li>`).join('')}</ul></div>`;
  wr(file, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="Vatsal Shah">
${social(url, title, description, ld && !home ? 'article' : 'website')}
${iconLinks(up)}
${shareCard(path.relative(DOCS, file).replace(/\\/g, '/'), title)}
<link rel="alternate" type="application/rss+xml" title="NiyamSutra AI releases" href="${up}releases.xml">
<link rel="stylesheet" href="${up}style.css">
${BOOT}
${ld ? ldScript(ld) : ''}
</head>
<body${home ? ' class="home"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
${brand(up)}
<button class="icon-btn theme" type="button" aria-label="Switch light or dark theme">${svgIcon('<path d="M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10z"/>', 'moon')}${svgIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>', 'sun')}</button>
<details class="menu"><summary class="icon-btn" aria-label="Menu">${svgIcon('<path d="M4 7h16M4 12h16M4 17h16"/>')}</summary><nav aria-label="Main"><ul>
<li><a href="${up}${HUB}">All docs</a></li>
<li><a href="${up}niyamsutra/html/02-quick-start.html">Quick start</a></li>
<li><a href="${up}niyamsutra/html/17-scenarios.html">Scenarios</a></li>
<li><a href="${up}samples/index.html">Proof</a></li>
<li><a href="${REPO}">GitHub</a></li>
<li><a href="https://www.npmjs.com/package/niyamsutra">npm</a></li>
</ul></nav></details>
</div></header>
<main id="main"${home ? '' : ' class="wrap"'}>
${body}
</main>
<footer><div class="wrap">
${shareLinks(url, title)}
${brand(up)}
<div class="cols">
${col('Learn', [['All docs', HUB], ['Start here', 'niyamsutra/html/00-start-here.html'], ['Quick start', 'niyamsutra/html/02-quick-start.html'], ['Scenarios', 'niyamsutra/html/17-scenarios.html'], ['Answers', 'answers.html'], ['FAQ', 'niyamsutra/html/15-troubleshooting-faq.html']])}
${col('Check', [['Real output', 'samples/index.html'], ['Test results', 'niyamsutra/html/14-testing-and-proof.html'], ['Benchmark', 'niyamsutra/html/18-benchmarks.html'], ['Limits', 'niyamsutra/html/16-limits-and-glossary.html'], ['Brand', 'brand/index.html'], ['Gaps and flows', 'gaps.html'], ['llms.txt', 'llms.txt']])}
${col('Project', [['GitHub', REPO], ['npm', 'https://www.npmjs.com/package/niyamsutra'], ['Releases', REPO + '/releases'], ["What's new", 'whats-new.html'], ['Release feed', 'releases.xml'], ['Contribute', 'contribute.html'], ['Report a problem', REPO + '/issues/new/choose']])}
${col('Legal', [['Licence', REPO + '/blob/main/LICENSE'], ['Disclaimer', REPO + '/blob/main/DISCLAIMER.md'], ['Privacy', 'privacy.html'], ['Security', 'security.html']])}
</div>
<p class="legal">NiyamSutra AI ${VERSION}. Apache-2.0. Created by <a href="https://shahvatsal.com">Vatsal Shah</a>. Provided as is, without warranty. Not a certification or a security audit. Product names belong to their owners; no affiliation is implied.</p>
</div></footer>
${SCRIPT}
</body>
</html>
`);
  return url;
}

// a plain Markdown copy beside a page, for readers that prefer text
const mdCopy = (rel, text) => wr(path.join(DOCS, rel), text.trim() + '\n');

// ---------------------------------------------------------------- build
await generateChapters();
wr(path.join(DOCS, 'style.css'), CSS);
wr(path.join(DOCS, '.nojekyll'), '');

// icons come from documents/brand; a browser asks for them at the site root
for (const [from, to] of [['logo-mark.svg', 'favicon-mark.svg'], ['favicon.svg', 'favicon.svg'], ['favicon.ico', 'favicon.ico'], ['apple-touch-icon-180x180.png', 'apple-touch-icon.png'], ['logo-mark-192x192.png', 'icon-192.png']]) fs.copyFileSync(path.join(DOCS, 'brand', from), path.join(DOCS, to));
{ // maskable: the mark on a full square of its own tile gradient, so a round mask never cuts into transparency
  const { w, h, data } = decodePng(fs.readFileSync(path.join(DOCS, 'brand/logo-mark-512x512.png')));
  const [a, b] = [tokens.colors['niyam-navy'], tokens.colors['thread-navy']].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const out = Buffer.from(data);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4, alpha = data[p + 3] / 255;
    for (let k = 0; k < 3; k++) out[p + k] = Math.round(data[p + k] * alpha + (a[k] + (b[k] - a[k]) * (x + y) / (w + h - 2)) * (1 - alpha));
    out[p + 3] = 255;
  }
  fs.writeFileSync(path.join(DOCS, 'icon-512-maskable.png'), encodePng(w, h, out));
}
wr(path.join(DOCS, 'site.webmanifest'), JSON.stringify({ name: 'NiyamSutra AI', short_name: 'NiyamSutra', start_url: './', display: 'browser', background_color: LIGHT.paper, theme_color: LIGHT.paper, icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2) + '\n');

const chapters = fs.readdirSync(MD).filter((f) => /^\d\d-.*\.md$/.test(f)).sort().map((f) => {
  const md = rd(MD, f);
  const title = /^# (.*)$/m.exec(md)[1];
  const first = md.split('\n\n').map((p) => p.trim()).find((p) => p && !/^(#|\||```|-|>|!)/.test(p)) || title;
  const name = f.replace(/\.md$/, '');
  return { name, title, md, description: describe(name, title, first) };
});
const GROUPS = [['Start', ['00', '01', '02', '17']], ['Use it', ['03', '09', '08', '13', '20']], ['How it works', ['04', '06', '05', '11', '12', '07']], ['Trust and help', ['10', '14', '15', '18', '16']]];
const order = GROUPS.flatMap(([, ids]) => ids);
// a new chapter is published at once, under More, until someone gives it a group above
const extra = chapters.map((c) => c.name.slice(0, 2)).filter((id) => !order.includes(id));
if (extra.length) { GROUPS.push(['More', extra]); order.push(...extra); }
chapters.sort((a, b) => order.indexOf(a.name.slice(0, 2)) - order.indexOf(b.name.slice(0, 2)));
const urls = [];
chapters.forEach((c, i) => {
  const isFaq = c.name === FAQ_CHAPTER;
  const html = isFaq ? toHtml(faq.setBlock(c.md, '@@faq@@')).replace('<p>@@faq@@</p>', () => faq.page())
    : c.name === BENCH_CHAPTER ? toHtml(c.md.replace(more.BENCH, '@@bench@@')).replace('<p>@@bench@@</p>', () => more.benchHtml())
      : toHtml(c.md);
  // the copy sits one folder deeper than its source
  mdCopy(`niyamsutra/html/${c.name}.md`, c.md.replace(/\]\(\.\.\//g, '](../../'));
  const nav = GROUPS.map(([g, ids]) => `<p>${g}</p><ul>${chapters.filter((x) => ids.includes(x.name.slice(0, 2))).map((x) => `<li><a href="${x.name}.html"${x === c ? ' aria-current="page"' : ''}>${esc(x.title)}</a></li>`).join('')}</ul>`).join('');
  const prev = chapters[i - 1];
  const next = chapters[i + 1];
  const sections = [...html.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)];
  const onPage = sections.length > 1 ? `<nav class="onpage" aria-label="On this page"><p>On this page</p><ul>${sections.map(([, id, label]) => `<li><a href="#${id}">${label.split(/<[^<>]*>/).join('')}</a></li>`).join('')}</ul></nav>` : '';
  const turn = (x, cls, word) => (x ? `<a class="${cls}" href="${x.name}.html"><small>${word}</small><strong>${esc(x.title)}</strong></a>` : '<span></span>');
  urls.push(page({
    file: path.join(MD, 'html', c.name + '.html'),
    title: `${c.title} | NiyamSutra AI`,
    description: c.description,
    ld: { '@context': 'https://schema.org', '@graph': [...(isFaq ? [faq.ld(faq.FAQ)] : []), ...docLd(urlOf(path.join(MD, 'html', c.name + '.html')), c.title, c.description)] },
    body: `<div class="layout"><aside class="toc"><details><summary>Chapters</summary>${nav}</details><script>if(matchMedia('(min-width:60rem)').matches)document.currentScript.previousElementSibling.open=true</script></aside><article>${html}
<div class="pager">${turn(prev, 'prev', 'Previous')}${turn(next, 'next', 'Next')}</div></article>${onPage}</div>`,
  }));
});

// samples
const samples = fs.existsSync(path.join(DOCS, 'samples/index.json')) ? JSON.parse(rd(DOCS, 'samples/index.json')) : [];
urls.push(page({
  file: path.join(DOCS, 'samples/index.html'),
  title: 'Proof: real command output | NiyamSutra AI',
  description: 'Real output of NiyamSutra AI commands on a demo project: scan, install, gate failures, secret blocking and refusal of AI self-approval.',
  ld: { '@context': 'https://schema.org', '@graph': docLd(SITE + 'samples/', 'Proof: real command output', 'Real output of NiyamSutra AI commands on a demo project.') },
  body: `<h1>Proof, not promises</h1><p class="lead">Captured from real runs on a small demo project by <code>tools/build-samples.mjs</code>. Exit code 1 means a check stopped something.</p>
<p class="cta"><a class="btn primary" href="sample-maturity-report.html">Sample maturity report</a><a class="btn" href="sample-gate-report.html">Sample gate report</a></p>
${samples.map((s) => `<details class="faq-item" id="${slug(s.file)}"><summary>${esc(s.title)} (exit ${s.exit})</summary>${codeBlock(esc(rd(DOCS, 'samples', s.file).replace(/&/g, '&amp;')))}</details>`).join('\n')}`,
}));

const samplesAbout = 'Real output of NiyamSutra AI commands on a demo project.';
mdCopy('samples/index.md', `# Proof: real command output\n\n${samplesAbout}\n\n${samples.map((s) => `## ${s.title} (exit ${s.exit})\n\n\`\`\`text\n${rd(DOCS, 'samples', s.file).trimEnd()}\n\`\`\``).join('\n\n')}`);

// shipped guides, with a phone layout added to the published copies; published pages are light by default
const light = (html) => html.replace(/@media\s*\(prefers-color-scheme:\s*dark\)/g, '@media not all');
// Guides and sample reports keep their own layout; they get the same icons, logo, colours and theme choice.
const palette = (t, s) => vars({ bg: t.surface, fg: t.ink, card: t.card, mut: t['ink-soft'], line: t.line, acc: t.link, code: t.surface, on: t.paper, ...s });
const COPY_CSS = `:root{${palette(LIGHT, status.light)}}:root[data-theme=dark]{color-scheme:dark;${palette(DARK, status.dark)}}
.ns-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:1150px;margin:0 auto;padding:8px 16px}.ns-bar .ns-brand{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:0;padding:0;border:0;background:none;color:var(--fg);font-weight:750;text-decoration:none}.ns-bar img{width:30px;height:30px}.ns-bar{flex-wrap:wrap}.ns-bar a:not(.ns-brand){display:inline-flex;align-items:center;min-height:44px;color:var(--fg)}
.ns-bar button{min-height:44px;padding:0 12px;font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:8px;cursor:pointer}
.step:before,.tabs button[aria-pressed=true],.filters button[aria-pressed=true]{color:var(--on)!important}:root[data-theme=dark] :is(.t,.tag){color:var(--on)}.t.High{background:var(--bad)}@media print{.ns-bar button{display:none}.ns-bar img{filter:grayscale(1)}}`;
const reports = [];
function brandCopy(html, up, rel) {
  const own = html.includes('class="ns-head"'); // a report from report-page.mjs carries the mark itself
  const part = (s) => `<!--ns-->${s}<!--/ns-->`;
  const url = SITE + rel, name = path.basename(rel);
  const title = /<title>([^<]*)<\/title>/.exec(html)[1];
  const description = describe(name, title);
  reports.push({ rel, title, description });
  const meta = `<meta name="description" content="${esc(description)}">\n${social(url, title, description, 'article')}\n${ldScript({ '@context': 'https://schema.org', '@graph': docLd(url, title, description) })}`;
  const hub = `<a href="${up}${HUB}">All docs</a>`;
  return light(html.replace(/<!--ns-->[\s\S]*?<!--\/ns-->\n?/g, ''))
    // wide tables and code scroll sideways, so the keyboard must reach them
    .replace(/<(pre|table)(?=[\s>])(?![^<>]*tabindex)/g, '<$1 tabindex=0')
    .replace('<html lang="en">', '<html lang="en" data-theme="light">')
    .replace('</head>', () => part(`${iconLinks(up)}\n${shareCard(rel, title)}\n${meta}\n<style>${COPY_CSS}</style>\n${BOOT}`) + '\n</head>')
    .replace(/<body[^<>]*>/, (b) => b + (own ? '' : '\n' + part(`<header class="ns-bar">${brand(up)}${hub}<button type="button" class="ns-theme">Light / dark</button></header>`)))
    .replace('</body>', () => part(`<div class="ns-bar">${shareLinks(url, title)}</div>${own ? `<nav class="ns-bar" aria-label="Website">${hub}</nav>` : `<footer class="ns-bar">${brand(up)}</footer>`}<script>(()=>{${TOGGLE}document.querySelector('.ns-theme')?.addEventListener('click',()=>set(d.theme==='dark'?'light':'dark'));document.querySelector('#theme')?.addEventListener('click',()=>set(d.theme))})()</script>`) + '\n</body>');
}
for (const f of ['samples/sample-gate-report.html', 'samples/sample-maturity-report.html']) if (fs.existsSync(path.join(DOCS, f))) wr(path.join(DOCS, f), brandCopy(rd(DOCS, f), '../', f));
const PHONE = '@media (max-width:44rem){body{overflow-wrap:anywhere}main,body>div{max-width:100%}table{display:block!important;width:100%!important;max-width:100%!important;overflow-x:auto!important;overflow-wrap:normal}pre{overflow-x:auto;max-width:100%}img,svg{max-width:100%;height:auto}nav a,summary{display:inline-block;min-height:44px;padding:.65rem 0}}';
for (const f of fs.readdirSync(path.join(KIT, 'payload/docs')).filter((x) => x.endsWith('.html'))) {
  wr(path.join(DOCS, 'guides', f), brandCopy(rd(KIT, 'payload/docs', f).replace('</head>', `<style>${PHONE}</style>\n</head>`), '../', 'guides/' + f));
}

urls.push(...reports.map((r) => SITE + r.rel));

// project pages, each from one root Markdown file
const PROJECT = [['whats-new', "What's new", 'CHANGELOG.md'], ['contribute', 'Contribute', 'CONTRIBUTING.md'], ['security', 'Security reporting', 'SECURITY.md'], ['privacy', 'Privacy', 'PRIVACY.md']];
for (const [name, title, source] of PROJECT) {
  const seen = {};
  mdCopy(name + '.md', rd(KIT, source).replace(/\]\((?![a-z]+:|#)(?:\.\/)?([^)]*)\)/g, (_, h) => `](${REPO}/blob/main/${h})`));
  const html = toHtml(rd(KIT, source))
    // links written for the repository: chapters stay on the site, other files open on GitHub
    .replace(/href="(?![a-z]+:|#)([^"]*)"/g, (_, h) => `href="${/^documents\/niyamsutra\/.*\.md/.test(h) ? h.replace('documents/niyamsutra/', 'niyamsutra/html/').replace('.md', '.html') : `${REPO}/blob/main/${h.replace(/^\.\//, '')}`}"`)
    // the changelog repeats headings such as "Added"
    .replace(/ id="([^"]*)"/g, (_, id) => ` id="${seen[id] ? `${id}-${++seen[id]}` : (seen[id] = 1, id)}"`)
    .replace(/<h1 [^>]*>.*?<\/h1>/, () => `<h1>${esc(title)}</h1>`);
  const file = path.join(DOCS, name + '.html');
  urls.push(page({ file, title: `${title} | NiyamSutra AI`, description: describe(name, title), ld: { '@context': 'https://schema.org', '@graph': docLd(urlOf(file), title, describe(name, title)) }, body: `<article>${html}</article>` }));
}

// landing page
const figure = (name, alt) => picture(`img/${name}.svg`, alt);
// The landing page terminal shows lines of ONE captured run, never a mix of runs.
const gate = fs.existsSync(path.join(DOCS, 'samples/03-gate-missing-test.txt')) ? rd(DOCS, 'samples/03-gate-missing-test.txt') : '';
const terminal = ['$ npx niyamsutra gate', ...gate.split('\n').filter((l) => /^\[(PASS|FAIL)\] (1A Branch|1A Commit|2C AI|2B Secret|2B Automated|2A)|^GATE /.test(l))]
  .map((l) => esc(l.length > 74 ? l.slice(0, 71) + '...' : l).replace('[PASS]', '<span class="p">[PASS]</span>').replace('[FAIL]', '<span class="f">[FAIL]</span>'))
  .join('\n');
urls.unshift(page({
  file: path.join(DOCS, 'index.html'),
  home: true,
  title: 'NiyamSutra AI: agentic SDLC governance for AI coding agents',
  description: 'One rulebook for Claude Code, Cursor, Copilot, Codex and more: shared rules and skills, a CI quality gate, human approvals and evidence. Free, zero dependencies.',
  ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'SoftwareApplication', name: 'NiyamSutra AI', alternateName: 'niyamsutra', applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows, Linux', softwareVersion: VERSION, url: SITE, downloadUrl: 'https://www.npmjs.com/package/niyamsutra', codeRepository: REPO, license: 'https://www.apache.org/licenses/LICENSE-2.0', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, author: { '@type': 'Person', name: 'Vatsal Shah', url: 'https://shahvatsal.com' } },
    faq.ld(faq.FAQ.filter((f) => f.top)),
  ] },
  body: `<section class="hero"><div class="wrap">
<div>
<h1>One rulebook for every AI coding agent</h1>
<p class="lead">NiyamSutra AI is an open-source agentic SDLC kit. Your tools follow the same rules, one gate checks the result, and a named person approves it.</p>
<div class="cta"><a class="btn primary" href="niyamsutra/html/02-quick-start.html">Start in five minutes</a><a class="btn" href="${REPO}">View on GitHub</a></div>
${codeBlock('npx niyamsutra scan')}
</div>
<div class="window"><p aria-hidden="true"><i></i><i></i><i></i></p><pre class="term" tabindex="0" aria-label="Real gate output"><code>${terminal}</code></pre></div>
</div></section>

<div class="wrap">
<ol class="thread" aria-label="The path of one change">
<li><strong>The agent writes</strong><span>It reads your team's rules first.</span></li>
<li><strong>The gate checks</strong><span>Tests, secrets, size and review findings.</span></li>
<li><strong>A person approves</strong><span>Tied to the exact code they read.</span></li>
<li><strong>You merge</strong><span>With the report and the approval kept.</span></li>
</ol>
<ul class="stats">
${[[grouped().reduce((n, [, s]) => n + s.length, 0), 'skills'], [fs.readdirSync(path.join(KIT, 'payload/src/agents')).length, 'agent roles'], [TOOL_ORDER.length, 'AI tools built in'], [Object.keys(JSON.parse(rd(KIT, 'package.json')).dependencies || {}).length, 'npm dependencies']].map(([n, l]) => `<li><strong>${n}</strong><span>${l}</span></li>`).join('')}
</ul>

<section class="section">
<h2 id="problem">AI writes faster than teams can check</h2>
<p>Each tool reads its own rule file. Tests get skipped, secrets slip in, review comments are ignored and nobody can say who accepted the change. A rules file only asks. NiyamSutra also checks.</p>
<ul class="cards">
${[
  ['<path d="M5 4h11l3 3v13H5zM9 9h6M9 13h6M9 17h4"/>', 'Same rules everywhere', 'One source of rules and skills, written into the format each tool reads.'],
  ['<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.500-1 8-4 8-9V6zM8.5 12l2.5 2.5 4.500-5"/>', 'One gate, two places', 'The same checks and your own build and lint commands, on the laptop and again in CI.'],
  ['<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>', 'People decide', 'Approval commands refuse to run for an AI agent. An approval expires when the code changes.'],
  ['<path d="M4 20V4M4 20h16M8 16v-4M13 16V8M18 16v-6"/>', 'Know where you stand', 'A maturity scan that leaves your code alone, three levels, concrete next steps. No install needed.'],
  ['<path d="M6 3h12v18l-6-4-6 4z"/>', 'Evidence you can show', 'A report per branch and append-only ledgers of findings and approvals.'],
  ['<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z"/>', 'Stays on your machine', 'No telemetry, account or server. Sending anything needs an explicit yes.'],
].map(([d, h, p]) => `<li>${svgIcon(d)}<strong>${h}</strong><span>${p}</span></li>`).join('\n')}
</ul>
</section>
</div>

<div class="tint"><div class="wrap">
<section class="section split">
<div><h2 id="journey">What happens to one change</h2><p class="intro">You keep working the way you do today. The checkpoints sit between your AI tool and your main branch. A failed check sends the change back, with the file and the reason.</p><div class="cta"><a class="btn" href="niyamsutra/html/09-quality-gate-and-approvals.html">How the gate works</a></div></div>
${figure('journey', 'The journey of one change from request to merge')}
</section>
</div></div>

<div class="wrap">
<section class="section split flip">
<div><h2 id="source">Write a rule once</h2><p class="intro">Keep one set of rules in your repository. NiyamSutra writes it into the files Claude Code, Cursor, Copilot, Codex, Gemini CLI, Kiro and the others already read.</p><div class="cta"><a class="btn" href="niyamsutra/html/11-ai-tools.html">What each tool supports</a></div></div>
${figure('one-source', 'One source of rules becomes files for every tool')}
</section>

<section class="section">
<h2 id="stories">Sound familiar?</h2>
<ul class="cards stories">
${[['friday-evening-no-test', 'Friday evening, no test', 'The gate fails in seconds, not in production on Monday.'], ['a-token-slips-into-a-file', 'A token slips into a file', 'The secret scan names the file and line.'], ['the-agent-tries-to-approve-its-own-work', 'The agent approves itself', 'Refused when an AI tool shell is detected.'], ['one-small-change-after-approval', 'One line changes after approval', 'The approval goes stale.']].map(([id, h, p]) => `<li><strong><a href="niyamsutra/html/17-scenarios.html#${id}">${h}</a></strong><span>${p}</span></li>`).join('\n')}
</ul>
</section>
</div>

<div class="tint"><div class="wrap">
<section class="section split">
<div><h2 id="how">Three levels, adopted at your pace</h2><p class="intro">Start by sharing the rules. Enforce them when the team is ready. Let agents lead only with a named person approving.</p></div>
${figure('levels', 'Three maturity levels climbing like stairs')}
</section>
<section class="section split flip">
<div><h2 id="scan">See your score before you install</h2><p class="intro">These are the real numbers from the demo project, before install and right after it.</p>${codeBlock('npx niyamsutra scan')}</div>
${figure('maturity', 'Maturity before and after install')}
</section>
</div></div>

<div class="wrap">
<section class="section">
<h2 id="tools">Works with the tools you already use</h2>
<ul class="chips">${TOOL_ORDER.map((t) => `<li>${esc(TOOL_CALLS[t].label)}</li>`).join('')}</ul>
<p><a href="niyamsutra/html/11-ai-tools.html">See what each tool supports</a>, including which layouts are still experimental. Short <a href="answers.html">answers to common how-to questions</a> are on one page.</p>
<h2 id="proof">Check it yourself</h2>
<p>Read the <a href="samples/index.html">real command output</a>, the <a href="niyamsutra/html/14-testing-and-proof.html">test results</a>, the <a href="niyamsutra/html/18-benchmarks.html">benchmark with its misses</a>, the <a href="niyamsutra/html/06-architecture.html">architecture</a>, the <a href="guides/audit-report.html">AI-assisted review report</a> with what is still open, and the <a href="niyamsutra/html/16-limits-and-glossary.html">limits</a>.</p>
</section>
<section class="section split">
<div><h2 id="faq">Questions</h2></div>
${faq.home()}
</section>
</div>

<div class="band"><div class="wrap">
<h2>Try it on your project</h2>
<p>The scan writes only its own report. Run it in any folder and see what is missing.</p>
<div class="cta"><a class="btn primary" href="niyamsutra/html/02-quick-start.html">Start in five minutes</a><a class="btn" href="${REPO}">View on GitHub</a></div>
</div></div>`,
}));

// brand page: the logo files and colours, for anyone who writes about the project
const files = fs.readdirSync(path.join(DOCS, 'brand')).filter((f) => /\.(svg|png|ico|css|json)$/.test(f)).sort();
urls.push(page({
  file: path.join(DOCS, 'brand/index.html'),
  title: 'Brand: logo and colours | NiyamSutra AI',
  description: 'NiyamSutra AI logo files, colour tokens and the rules for using them.',
  body: `<h1>Brand</h1><p class="lead">The logo and colours of NiyamSutra AI. Niyam means rule, Sutra means thread.</p>
<p class="marks"><img class="lt" src="logo-horizontal-light.svg" alt="NiyamSutra AI" width="320"><img class="dk" src="logo-horizontal-dark.svg" alt="NiyamSutra AI" width="320"></p>
<h2 id="rules">Rules</h2>
<ul><li>Keep clear space of one quarter of the mark height on every side.</li><li>Smallest size: mark 16 px, wide logo 120 px.</li><li>Do not stretch, rotate or recolour; no shadows or added outlines.</li><li>Alt text: "NiyamSutra AI".</li><li>Use the name and logo only to refer to this project. The Apache-2.0 licence covers the code, not the name or logo.</li></ul>
<h2 id="colours">Colours</h2>
<ul class="swatches">${Object.entries(tokens.colors).map(([n, c]) => `<li><span style="background:${c}"></span><strong>${n}</strong> <code>${c}</code></li>`).join('')}</ul>
<h2 id="downloads">Downloads</h2>
<ul>${files.map((f) => `<li><a href="${f}" download>${f}</a></li>`).join('')}</ul>`,
}));

// answers: one section per question in documents/questions.json
urls.push(page({
  file: path.join(DOCS, 'answers.html'),
  title: 'Answers: AI coding agent questions | NiyamSutra AI',
  description: describe('answers'),
  ld: { '@context': 'https://schema.org', '@graph': [...more.answersLd(), ...docLd(SITE + 'answers.html', 'Answers', describe('answers'))] },
  body: `<article>${more.answersHtml(codeBlock)}</article>`,
}));
mdCopy('answers.md', more.answersMarkdown());
mdCopy('brand/index.md', `# Brand\n\nThe logo and colours of NiyamSutra AI.\n\n${Object.entries(tokens.colors).map(([n, c]) => `- ${n}: ${c}`).join('\n')}`);

// gaps and flows, from data/gaps.json and flows/*.mmd
flows.build(KIT);
const gaps = JSON.parse(rd(KIT, 'data/gaps.json'));
const flowList = flows.FLOWS.map((name) => ({ name, ...flows.parse(rd(KIT, 'flows', name + '.mmd')) }));
const gapsUrl = SITE + 'gaps.html';
urls.push(page({
  file: path.join(DOCS, 'gaps.html'),
  title: 'Known gaps and flows | NiyamSutra AI',
  description: describe('gaps'),
  ld: { '@context': 'https://schema.org', '@graph': docLd(gapsUrl, 'Known gaps and flows', describe('gaps')) },
  body: `<article><h1>Known gaps and flows</h1><p class="lead">What the kit does not do, and how the main steps go.</p>
<h2 id="gaps">Gaps</h2>
${gaps.map((g) => `<h3 id="${g.id}">${esc(g.missing)}</h3><p>${inline(g.why)} Workaround: ${inline(g.workaround)} Planned: ${g.planned ? 'yes' : 'no'}.</p>`).join('\n')}
<h2 id="flows">Flows</h2>
${flowList.map((f) => `<h3 id="${f.name}">${esc(f.title)}</h3><figure><img src="flows/${f.name}.svg" alt="${esc(f.desc)}" loading="lazy"></figure><details><summary>Text version</summary><ol>${f.steps.map((s) => `<li>${esc(s.label)}${s.next.length ? ` (${esc(s.next.join('; '))})` : ''}</li>`).join('')}</ol></details>`).join('\n')}</article>`,
}));
mdCopy('gaps.md', `# Known gaps and flows\n\n${gaps.map((g) => `- ${g.missing}. ${g.why} Workaround: ${g.workaround} Planned: ${g.planned ? 'yes' : 'no'}.`).join('\n')}\n\n${flowList.map((f) => `\`\`\`text\n${flows.textOf(f).trim()}\n\`\`\``).join('\n\n')}`);

// RSS feed of releases, from CHANGELOG.md
const releases = [...rd(KIT, 'CHANGELOG.md').matchAll(/^## \[(\d[^\]]*)\] - (\d{4}-\d\d-\d\d)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)];
wr(path.join(DOCS, 'releases.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>NiyamSutra AI releases</title><link>${SITE}whats-new.html</link><description>Releases of NiyamSutra AI, from its changelog.</description>
${releases.map(([, v, date, text]) => `<item><title>NiyamSutra AI ${v}</title><link>${SITE}whats-new.html</link><guid isPermaLink="false">niyamsutra-${v}</guid><pubDate>${new Date(date + 'T00:00:00Z').toUTCString()}</pubDate><description>${esc(text.trim())}</description></item>`).join('\n')}
</channel></rss>
`);

// docs hub: every page, listed from what was built
const list = (heading, items) => `<h2 id="${slug(heading)}">${heading}</h2>\n<ul>${items.map(([href, label, note]) => `<li><a href="${href}">${esc(label)}</a>: ${esc(note)}</li>`).join('')}</ul>`;
const chapterItem = (c) => [`niyamsutra/html/${c.name}.html`, c.title, c.description];
urls.push(page({
  file: path.join(DOCS, HUB),
  title: 'All docs | NiyamSutra AI',
  description: describe('docs'),
  ld: { '@context': 'https://schema.org', '@graph': docLd(SITE + HUB, 'All docs', describe('docs')) },
  body: `<article><h1>All docs</h1><p class="lead">Every page on this website.</p>
${GROUPS.map(([g, ids]) => list(g, chapters.filter((c) => ids.includes(c.name.slice(0, 2))).map(chapterItem))).join('\n')}
${list('Project', [['index.html', 'Home', 'What NiyamSutra AI is, in one page.'], ['answers.html', 'Answers', describe('answers')], ...PROJECT.map(([n, t]) => [`${n}.html`, t, describe(n, t)]), ['gaps.html', 'Known gaps and flows', describe('gaps')], ['brand/index.html', 'Brand', 'Logo files and colours.']])}
${list('Guides and real output', [['samples/index.html', 'Proof', 'Real command output from a demo project.'], ...reports.map((r) => [r.rel, r.title, r.description])])}</article>`,
}));

// machine-readable index for search engines and language models
const WHAT = `Open-source (Apache-2.0) agentic SDLC governance kit for AI coding agents: shared rules and skills for ${TOOL_ORDER.length} tools including Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI and Kiro; one quality gate for laptop and CI; named human approvals; evidence reports; maturity scan.`;
const about = `# NiyamSutra AI

> ${WHAT} Node.js 22+, git, zero npm dependencies, no telemetry. Version ${VERSION}. Created by Vatsal Shah.

Install: \`npx niyamsutra init\`. Scan without installing: \`npx niyamsutra scan\`. Source: ${REPO}
It is not a certification, not a sandbox and not a third-party security audit.
`;
wr(path.join(DOCS, 'llms.txt'), `${about}
## Documentation

${chapters.map((c) => `- [${c.title}](${SITE}niyamsutra/html/${c.name}.html): ${c.description}`).join('\n')}

${faq.llms(faq.FAQ, SITE)}
## Project

- [All docs](${SITE}${HUB}): ${describe('docs')}
${PROJECT.map(([n, t]) => `- [${t}](${SITE}${n}.html): ${describe(n, t)}`).join('\n')}

## Optional

- [Answers](${SITE}answers.html): ${describe('answers')}
- [Known gaps and flows](${SITE}gaps.html): ${describe('gaps')}
- [Facts](${SITE}facts.json): Name, version, tool count, install command and licence in one JSON file.
- [Full text of all chapters](${SITE}llms-full.txt): Every chapter of the documentation in one text file.
- [Real command output](${SITE}samples/): ${samplesAbout}
- [Complete guide](${SITE}guides/complete-guide.html): ${describe('complete-guide.html')}

Most pages have a Markdown copy at the same address ending in .md. The shipped guides and sample reports do not.
`);
wr(path.join(DOCS, 'facts.json'), JSON.stringify({
  name: 'NiyamSutra AI',
  whatItIs: WHAT,
  whatItIsNot: ['not a certification', 'not a sandbox', 'not a third-party security audit'],
  version: VERSION,
  aiToolsBuiltIn: TOOL_ORDER.length,
  skills: grouped().reduce((n, [, s]) => n + s.length, 0),
  agentRoles: fs.readdirSync(path.join(KIT, 'payload/src/agents')).length,
  npmDependencies: Object.keys(JSON.parse(rd(KIT, 'package.json')).dependencies || {}).length,
  requires: 'Node.js 22 or newer and git',
  installCommand: 'npx niyamsutra init',
  scanCommand: 'npx niyamsutra scan',
  licence: 'Apache-2.0',
  website: SITE,
  repository: REPO,
}, null, 2) + '\n');
mdCopy('index.md', `# NiyamSutra AI\n\n${WHAT}\n\nInstall: \`npx niyamsutra init\`. Scan without installing: \`npx niyamsutra scan\`.\n\n- [All docs](docs.md)\n- [Answers](answers.md)\n- [Quick start](niyamsutra/html/02-quick-start.md)`);
mdCopy('docs.md', `# All docs\n\n${chapters.map((c) => `- [${c.title}](niyamsutra/html/${c.name}.md): ${c.description}`).join('\n')}\n${PROJECT.map(([n, t]) => `- [${t}](${n}.md): ${describe(n, t)}`).join('\n')}\n- [Answers](answers.md): ${describe('answers')}\n- [Proof](samples/index.md): ${samplesAbout}\n- [Brand](brand/index.md): Logo files and colours.`);
wr(path.join(DOCS, 'llms-full.txt'), about + '\n' + chapters.map((c) => c.md.trim()).join('\n\n---\n\n') + '\n');
wr(path.join(KIT, 'llms.txt'), rd(DOCS, 'llms.txt'));
// lastmod: a page keeps its date until its HTML changes, so a rebuild in CI (shallow clone, any day) writes the same file.
// A page seen for the first time takes the date of the last commit of its source; a changed page takes today.
const SITEMAP = path.join(DOCS, 'sitemap.xml');
const before = new Map([...(fs.existsSync(SITEMAP) ? rd(SITEMAP) : '').matchAll(/<loc>(.*?)<\/loc><lastmod>(.*?)<\/lastmod><\/url><!--(.*?)-->/g)].map((m) => [m[1], { date: m[2], hash: m[3] }]));
const today = process.env.NIYAMSUTRA_DATE || new Date().toISOString().slice(0, 10);
function sourceOf(rel) {
  const chapter = /^niyamsutra\/html\/(.*)\.html$/.exec(rel), project = PROJECT.find(([n]) => rel === n + '.html');
  if (chapter) return `documents/niyamsutra/${chapter[1]}.md`;
  if (project) return project[2];
  if (rel === 'gaps.html') return 'data/gaps.json';
  if (rel === 'answers.html') return 'documents/questions.json';
  return rel.startsWith('guides/') ? 'payload/docs/' + path.basename(rel) : 'tools/build-site.mjs';
}
const committed = (rel) => spawnSync('git', ['log', '-1', '--format=%cs', '--', sourceOf(rel)], { cwd: KIT, encoding: 'utf8' }).stdout?.trim();
wr(SITEMAP, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => {
  const rel = u.slice(SITE.length).replace(/(^|\/)$/, '$1index.html');
  const hash = createHash('sha256').update(rd(DOCS, rel)).digest('hex').slice(0, 12);
  const old = before.get(u);
  const date = old ? (old.hash === hash ? old.date : today) : committed(rel) || today;
  return `<url><loc>${u}</loc><lastmod>${date}</lastmod></url><!--${hash}-->`;
}).join('\n')}\n</urlset>\n`);
wr(path.join(DOCS, 'robots.txt'), `# Crawlers read robots.txt only at the host root, so they do not read this file under /niyamsutra-ai/.
# Submit sitemap.xml in Search Console. Root rules belong in the shahvatsalofficial.github.io repository.
User-agent: *
Allow: /
Sitemap: ${SITE}sitemap.xml
`);
wr(path.join(DOCS, `${KEY}.txt`), KEY + '\n');
page({ file: path.join(DOCS, '404.html'), title: 'Page not found | NiyamSutra AI', description: 'Page not found.', body: `<h1>Page not found</h1><p><a href="${SITE}">Go to the start page</a></p>` });
// GitHub serves 404.html at any depth, so its relative links must be absolute.
wr(path.join(DOCS, '404.html'), rd(DOCS, '404.html').replace(/(href|src)="(?!https?:|data:|#)([^"]*)"/g, `$1="${SITE}$2"`));
console.log(`site built: ${chapters.length} chapters, ${urls.length} URLs`);
