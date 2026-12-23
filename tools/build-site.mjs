// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Builds the documentation site inside documents/ from the Markdown chapters and the code itself. documents/ is what GitHub
// Pages serves. Writes: three generated chapters (commands, tools, skills), one HTML page per chapter, the landing page,
// the samples index, copies of the shipped guides, llms.txt, llms-full.txt, sitemap.xml, robots.txt. No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { grouped } from './skill-groups.mjs';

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
const CSS = rd(KIT, 'tools/site/style.css');
await import('./build-diagrams.mjs');

// ---------------------------------------------------------------- generated chapters
const cell = (s) => String(s).replace(/\|/g, '/').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function generateChapters() {
  const help = spawnSync(process.execPath, [path.join(KIT, 'payload/scripts/niyamsutra.mjs'), 'help'], { encoding: 'utf8' }).stdout.replace(/\r\n/g, '\n');
  wr(path.join(MD, '07-cli-reference.md'), `# Command reference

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
`);

  wr(path.join(MD, '11-ai-tools.md'), `# AI tools and compatibility

Generated from the kit's tool table (version ${VERSION}). ${TOOL_ORDER.length} tools are built in. Any other tool can be described with \`customTools\` in the configuration.

## Support levels

| Level | Meaning |
|---|---|
${Object.entries(TIER_TEXT).map(([k, v]) => `| ${k} | ${cell(v)} |`).join('\n')}

## Tools

| Tool | Install flag | Level | Files written | Start a skill |
|---|---|---|---|---|
${TOOL_ORDER.map((t) => `| ${cell(TOOL_CALLS[t].label)} | \`--tools=${t}\` | ${TIER[t] || 'generated'} | ${cell(TOOL_CALLS[t].files)} | \`${cell(TOOL_CALLS[t].call.replace(/\{S_\}/g, 'niyamsutra_workflow').replace(/\{S\}/g, 'niyamsutra-workflow'))}\` |`).join('\n')}

Product names belong to their owners. No affiliation or endorsement is implied. Vendors change their file formats; if a command does not appear, ask the tool to read \`.niyamsutra/src/skills/<name>/SKILL.md\`.
`);

  const roles = fs.readdirSync(path.join(KIT, 'payload/src/agents')).map((f) => f.replace(/\.md$/, ''));
  const templates = fs.readdirSync(path.join(KIT, 'payload/src/templates')).map((f) => f.replace(/\.md$/, ''));
  const groups = grouped();
  wr(path.join(MD, '12-skills-and-roles.md'), `# Skills, roles and templates

Generated from the source (version ${VERSION}): ${groups.reduce((n, [, s]) => n + s.length, 0)} skills, ${roles.length} roles, ${templates.length} templates.

## Roles

${roles.map((r) => `- \`${r}\``).join('\n')}

## Skills

${groups.map(([g, skills]) => `### ${g}\n\n| Skill | What it does | Starts by itself |\n|---|---|---|\n${skills.map((s) => `| \`${s.name}\` | ${cell(s.desc)} | ${s.manual ? 'No, you type it' : 'Yes, where the tool allows'} |`).join('\n')}`).join('\n\n')}

## Artifact templates

${templates.map((t) => `- ${t}`).join('\n')}
`);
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

function toHtml(md, faq = []) {
  const lines = md.split('\n');
  const out = [];
  const row = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  let open = false; // an open FAQ <details>
  let question = null;
  const close = () => {
    if (open) out.push('</details>');
    open = false;
    question = null;
  };
  let inQuestions = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim();
      const body = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
      out.push(lang === 'mermaid' ? diagram(body) : `<pre tabindex="0"><code>${esc(body.join('\n').replace(/&/g, '&amp;'))}</code></pre>`);
      continue;
    }
    const pic = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(l);
    if (pic) {
      out.push(`<figure tabindex="0"><a href="${link(pic[2])}"><img src="${link(pic[2])}" alt="${esc(pic[1])}" loading="lazy"></a><figcaption>${esc(pic[1])}</figcaption></figure>`);
      continue;
    }
    const h = /^(#{1,4}) (.*)$/.exec(l);
    if (h) {
      const level = h[1].length;
      if (level <= 3) close();
      if (level === 2) inQuestions = h[2] === 'Questions';
      if (level === 3 && inQuestions) {
        question = { q: h[2], a: [] };
        faq.push(question);
        open = true;
        out.push(`<details class="faq-item" id="${slug(h[2])}"><summary>${inline(h[2])}</summary>`);
      } else out.push(`<h${level} id="${slug(h[2])}">${inline(h[2])}</h${level}>`);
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
      if (question) question.a.push(para.join(' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, ''));
    }
  }
  close();
  return out.join('\n');
}

// ---------------------------------------------------------------- page shell
const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2314211f'/%3E%3Cpath d='M7 23V9l18 14V9' fill='none' stroke='%23f0933f' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";
function page({ file, title, description, body, ld }) {
  const rel = path.relative(path.dirname(file), DOCS).replace(/\\/g, '/');
  const up = rel ? rel + '/' : '';
  const url = SITE + path.relative(DOCS, file).replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1');
  wr(file, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="Vatsal Shah">
<link rel="canonical" href="${url}">
<link rel="icon" href="${icon}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="NiyamSutra AI">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${up}style.css">
<script>try{if(localStorage.theme==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
<a class="brand" href="${up}index.html">NiyamSutra AI</a>
<nav aria-label="Main"><ul>
<li><a href="${up}niyamsutra/html/00-start-here.html">Docs</a></li>
<li><a href="${up}niyamsutra/html/02-quick-start.html">Quick start</a></li>
<li><a href="${up}niyamsutra/html/17-scenarios.html">Scenarios</a></li>
<li><a href="${up}samples/index.html">Proof</a></li>
<li><a href="${REPO}">GitHub</a></li>
<li><a href="https://www.npmjs.com/package/niyamsutra">npm</a></li>
</ul></nav>
<button class="theme" type="button" onclick="const d=document.documentElement.dataset,n=d.theme==='dark'?'light':'dark';d.theme=n;try{localStorage.theme=n}catch{}">Light / dark</button>
</div></header>
<main id="main" class="wrap">
${body}
</main>
<footer><div class="wrap">
<p>NiyamSutra AI ${VERSION}. Apache-2.0. Created by <a href="https://shahvatsal.com">Vatsal Shah</a>.</p>
<p>Provided as is, without warranty. Not a certification or a security audit. Product names belong to their owners; no affiliation is implied.</p>
<p><a href="${REPO}/blob/main/LICENSE">Licence</a><a href="${REPO}/blob/main/DISCLAIMER.md">Disclaimer</a><a href="${REPO}/blob/main/PRIVACY.md">Privacy</a><a href="${REPO}/blob/main/SECURITY.md">Security</a><a href="${up}llms.txt">llms.txt</a></p>
</div></footer>
</body>
</html>
`);
  return url;
}

// ---------------------------------------------------------------- build
generateChapters();
wr(path.join(DOCS, 'style.css'), CSS);
wr(path.join(DOCS, '.nojekyll'), '');

const chapters = fs.readdirSync(MD).filter((f) => /^\d\d-.*\.md$/.test(f)).sort().map((f) => {
  const md = rd(MD, f);
  const title = /^# (.*)$/m.exec(md)[1];
  const first = md.split('\n\n').map((p) => p.trim()).find((p) => p && !/^(#|\||```|-|>|!)/.test(p)) || title;
  return { name: f.replace(/\.md$/, ''), title, md, description: first.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*\n]/g, ' ').slice(0, 155).trim() };
});
const GROUPS = [['Start', ['00', '01', '02', '17']], ['Use it', ['03', '09', '08', '13']], ['How it works', ['04', '06', '05', '11', '12', '07']], ['Trust and help', ['10', '14', '15', '16']]];
const order = GROUPS.flatMap(([, ids]) => ids);
const missing = chapters.filter((c) => !order.includes(c.name.slice(0, 2)));
if (missing.length) throw new Error('chapter not in a sidebar group: ' + missing.map((c) => c.name));
chapters.sort((a, b) => order.indexOf(a.name.slice(0, 2)) - order.indexOf(b.name.slice(0, 2)));
const urls = [];
chapters.forEach((c, i) => {
  const faq = [];
  const html = toHtml(c.md, faq);
  const nav = GROUPS.map(([g, ids]) => `<p>${g}</p><ul>${chapters.filter((x) => ids.includes(x.name.slice(0, 2))).map((x) => `<li><a href="${x.name}.html"${x === c ? ' aria-current="page"' : ''}>${esc(x.title)}</a></li>`).join('')}</ul>`).join('');
  const prev = chapters[i - 1];
  const next = chapters[i + 1];
  urls.push(page({
    file: path.join(MD, 'html', c.name + '.html'),
    title: `${c.title} | NiyamSutra AI`,
    description: c.description,
    ld: faq.length
      ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a.join(' ') } })) }
      : { '@context': 'https://schema.org', '@type': 'TechArticle', headline: c.title, author: { '@type': 'Person', name: 'Vatsal Shah' }, isPartOf: { '@type': 'WebSite', name: 'NiyamSutra AI', url: SITE } },
    body: `<div class="layout"><aside class="toc"><details><summary>Chapters</summary>${nav}</details><script>if(matchMedia('(min-width:60rem)').matches)document.currentScript.previousElementSibling.open=true</script></aside><article>${html}
<div class="pager">${prev ? `<a class="btn" href="${prev.name}.html">Previous: ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="btn" href="${next.name}.html">Next: ${esc(next.title)}</a>` : ''}</div></article></div>`,
  }));
});

// samples
const samples = fs.existsSync(path.join(DOCS, 'samples/index.json')) ? JSON.parse(rd(DOCS, 'samples/index.json')) : [];
urls.push(page({
  file: path.join(DOCS, 'samples/index.html'),
  title: 'Proof: real command output | NiyamSutra AI',
  description: 'Real output of NiyamSutra AI commands on a demo project: scan, install, gate failures, secret blocking and refusal of AI self-approval.',
  body: `<h1>Proof, not promises</h1><p class="lead">Captured from real runs on a small demo project by <code>tools/build-samples.mjs</code>. Exit code 1 means a check stopped something.</p>
<p class="cta"><a class="btn" href="sample-maturity-report.html">Sample maturity report</a><a class="btn" href="sample-gate-report.html">Sample gate report</a></p>
${samples.map((s) => `<details class="faq-item" id="${slug(s.file)}"><summary>${esc(s.title)} (exit ${s.exit})</summary><pre tabindex="0"><code>${esc(rd(DOCS, 'samples', s.file).replace(/&/g, '&amp;'))}</code></pre></details>`).join('\n')}`,
}));

// shipped guides, with a phone layout added to the published copies; published pages are light by default
const light = (html) => html.replace(/@media\s*\(prefers-color-scheme:\s*dark\)/g, '@media not all');
for (const f of ['samples/sample-gate-report.html', 'samples/sample-maturity-report.html']) if (fs.existsSync(path.join(DOCS, f))) wr(path.join(DOCS, f), light(rd(DOCS, f)));
const PHONE = '@media (max-width:44rem){body{overflow-wrap:anywhere}main,body>div{max-width:100%}table{display:block!important;width:100%!important;max-width:100%!important;overflow-x:auto!important;overflow-wrap:normal}pre{overflow-x:auto;max-width:100%}img,svg{max-width:100%;height:auto}nav a,summary{display:inline-block;min-height:44px;padding:.65rem 0}}';
for (const f of fs.readdirSync(path.join(KIT, 'payload/docs')).filter((x) => x.endsWith('.html'))) {
  wr(path.join(DOCS, 'guides', f), light(rd(KIT, 'payload/docs', f)).replace('</head>', `<style>${PHONE}</style>\n</head>`));
  urls.push(SITE + 'guides/' + f);
}

// landing page
const figure = (name, alt) => `<figure tabindex="0"><a href="img/${name}.svg"><img src="img/${name}.svg" alt="${esc(alt)}" loading="lazy"></a></figure>`;
// The landing page terminal shows lines of ONE captured run, never a mix of runs.
const gate = fs.existsSync(path.join(DOCS, 'samples/03-gate-missing-test.txt')) ? rd(DOCS, 'samples/03-gate-missing-test.txt') : '';
const terminal = ['$ npx niyamsutra gate', ...gate.split('\n').filter((l) => /^\[(PASS|FAIL)\] (1A Branch|1A Commit|2C AI|2B Secret|2B Automated|2A)|^GATE /.test(l))]
  .map((l) => esc(l.length > 74 ? l.slice(0, 71) + '...' : l).replace('[PASS]', '<span class="p">[PASS]</span>').replace('[FAIL]', '<span class="f">[FAIL]</span>'))
  .join('\n');
const questions = [
  ['What is NiyamSutra AI?', 'A free, open-source agentic SDLC governance kit. It gives AI coding tools one set of rules and skills, checks changes with one gate on laptops and in CI, records named human approvals and writes evidence reports.'],
  ['Which AI coding tools does it work with?', `${TOOL_ORDER.length} built in, including Claude Code, Cursor, GitHub Copilot, Codex and other AGENTS.md tools, Gemini CLI, Kiro, Windsurf, Cline and Aider. Support levels differ; some layouts are experimental.`],
  ['Does it send my code anywhere?', 'No. There is no telemetry, account or server. Data leaves your machine only through commands you run with an explicit yes.'],
  ['What does it need?', 'Node.js 22 or newer and git. It has no npm dependencies.'],
  ['Does it certify that my software is secure?', 'No. It is not a certification or a security audit. It enforces the checks you configure and records who accepted the result.'],
];
urls.unshift(page({
  file: path.join(DOCS, 'index.html'),
  title: 'NiyamSutra AI: agentic SDLC governance for AI coding agents',
  description: 'One rulebook for Claude Code, Cursor, Copilot, Codex and more: shared rules and skills, a CI quality gate, human approvals and evidence. Free, zero dependencies.',
  ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'SoftwareApplication', name: 'NiyamSutra AI', alternateName: 'niyamsutra', applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows, macOS, Linux', softwareVersion: VERSION, url: SITE, downloadUrl: 'https://www.npmjs.com/package/niyamsutra', codeRepository: REPO, license: 'https://www.apache.org/licenses/LICENSE-2.0', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, author: { '@type': 'Person', name: 'Vatsal Shah', url: 'https://shahvatsal.com' } },
    { '@type': 'FAQPage', mainEntity: questions.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] },
  body: `<section class="hero">
<div>
<h1>One rulebook for every AI coding agent</h1>
<p class="lead">NiyamSutra AI is an open-source agentic SDLC kit. Your tools follow the same rules, one gate checks the result, and a named person approves it.</p>
<div class="cta"><a class="btn primary" href="niyamsutra/html/02-quick-start.html">Start in five minutes</a><a class="btn" href="${REPO}">View on GitHub</a></div>
<pre tabindex="0"><code>npx niyamsutra scan</code></pre>
</div>
<pre class="term" tabindex="0" aria-label="Real gate output"><code>${terminal}</code></pre>
</section>

<h2 id="problem">AI writes faster than teams can check</h2>
<p>Each tool reads its own rule file. Tests get skipped, secrets slip in, review comments are ignored and nobody can say who accepted the change. A rules file only asks. NiyamSutra also checks.</p>
<ul class="rows">
<li><strong>Same rules everywhere</strong><span>One source of rules, ${grouped().reduce((n, [, s]) => n + s.length, 0)} skills and 6 roles, written into the format each tool reads.</span></li>
<li><strong>One gate, two places</strong><span>Tests with code, secrets, size, review findings and your own build and lint commands, on the laptop and again in CI.</span></li>
<li><strong>People decide</strong><span>Approval and rejection commands refuse to run for an AI agent. An approval expires when the code changes.</span></li>
<li><strong>Evidence you can show</strong><span>A report per branch and append-only ledgers of findings and approvals.</span></li>
<li><strong>Find out where you stand</strong><span>A read-only maturity scan, three levels, concrete next steps. No install needed.</span></li>
</ul>

<h2 id="journey">What happens to one change</h2>
<p>You keep working the way you do today. The checkpoints sit between your AI tool and your main branch.</p>
${figure('journey', 'The journey of one change from request to merge')}

<h2 id="source">Write a rule once</h2>
${figure('one-source', 'One source of rules becomes files for every tool')}

<h2 id="stories">Sound familiar?</h2>
<ul class="rows">
${[['friday-evening-no-test', 'Friday evening, no test', 'The gate fails in seconds, not in production on Monday.'], ['a-token-slips-into-a-file', 'A token slips into a file', 'The secret scan names the file and line.'], ['the-agent-tries-to-approve-its-own-work', 'The agent approves itself', 'Refused. Only a person can approve.'], ['one-small-change-after-approval', 'One line changes after approval', 'The approval goes stale.']].map(([id, t, d]) => `<li><strong><a href="niyamsutra/html/17-scenarios.html#${id}">${t}</a></strong><span>${d}</span></li>`).join('\n')}
</ul>

<h2 id="how">Three levels, adopted at your pace</h2>
${figure('levels', 'Three maturity levels climbing like stairs')}
<h3>Before and right after install, on the demo project</h3>
${figure('maturity', 'Maturity before and after install')}

<h2 id="tools">Works with the tools you already use</h2>
<ul class="chips">${TOOL_ORDER.map((t) => `<li>${esc(TOOL_CALLS[t].label)}</li>`).join('')}</ul>
<p><a href="niyamsutra/html/11-ai-tools.html">See what each tool supports</a>, including which layouts are still experimental.</p>

<h2 id="proof">Check it yourself</h2>
<p>Read the <a href="samples/index.html">real command output</a>, the <a href="niyamsutra/html/14-testing-and-proof.html">test results</a>, the <a href="guides/audit-report.html">AI-assisted review report</a> with what is still open, and the <a href="niyamsutra/html/16-limits-and-glossary.html">limits</a>.</p>

<h2 id="faq">Questions</h2>
${questions.map(([q, a]) => `<details class="faq-item" id="${slug(q)}"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}`,
}));

// machine-readable index for search engines and language models
const about = `# NiyamSutra AI

> Open-source (Apache-2.0) agentic SDLC governance kit for AI coding agents: shared rules and skills for ${TOOL_ORDER.length} tools including Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI and Kiro; one quality gate for laptop and CI; named human approvals; evidence reports; maturity scan. Node.js 22+, git, zero npm dependencies, no telemetry. Version ${VERSION}. Created by Vatsal Shah.

Install: \`npx niyamsutra init\`. Scan without installing: \`npx niyamsutra scan\`. Source: ${REPO}
It is not a certification, not a sandbox and not a third-party security audit.
`;
wr(path.join(DOCS, 'llms.txt'), `${about}
## Documentation

${chapters.map((c) => `- [${c.title}](${SITE}niyamsutra/html/${c.name}.html): ${c.description}`).join('\n')}

## Optional

- [Full text of all chapters](${SITE}llms-full.txt)
- [Real command output](${SITE}samples/)
- [Complete guide](${SITE}guides/complete-guide.html)
`);
wr(path.join(DOCS, 'llms-full.txt'), about + '\n' + chapters.map((c) => c.md.trim()).join('\n\n---\n\n') + '\n');
wr(path.join(KIT, 'llms.txt'), rd(DOCS, 'llms.txt'));
wr(path.join(DOCS, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
wr(path.join(DOCS, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
page({ file: path.join(DOCS, '404.html'), title: 'Page not found | NiyamSutra AI', description: 'Page not found.', body: `<h1>Page not found</h1><p><a href="${SITE}">Go to the start page</a></p>` });
// GitHub serves 404.html at any depth, so its relative links must be absolute.
wr(path.join(DOCS, '404.html'), rd(DOCS, '404.html').replace(/href="(?!https?:|data:|#)([^"]*)"/g, `href="${SITE}$1"`));
console.log(`site built: ${chapters.length} chapters, ${urls.length} URLs`);
