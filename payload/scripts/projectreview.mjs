// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// niyamsutra project-review: how does THIS project do documents, conventions and branding? Reads the repository (read-only except the
// report + one auto-updated block in the project-context file) and writes .niyamsutra/reports/project-review.md / .json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, SRC, ASD, config, read, write, writeJson, git, commits, rel } from './lib.mjs';
import { detectBrand } from './brand.mjs';
import { generate } from './gen.mjs';

const SKIP = /^(\.niyamsutra|node_modules|\.git|dist|build|out|target|vendor|coverage|\.next|Pods|venv|\.venv|__pycache__|ready)$/;
// breadth-first with a cap per folder, so one huge folder cannot hide docs/ or .github/ (shortcut: 300 entries per folder, 20000 in total)
function tree() {
  const out = [], q = [ROOT];
  while (q.length && out.length < 20000) {
    const dir = q.shift();
    let es;
    try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    es.sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
    let n = 0;
    for (const e of es) {
      if (SKIP.test(e.name) || e.isSymbolicLink()) continue;
      if (++n > 300) break;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { out.push(rel(p) + '/'); if (rel(p).split('/').length <= 6) q.push(p); } else out.push(rel(p));
    }
  }
  return out;
}

export function review() {
  let all = tree();
  // files the kit itself installed are not the project's own documentation
  const kitOwn = (f) => /^\.github\/workflows\/niyamsutra/.test(f) || /^\.github\/dependabot\.ya?ml$/.test(f) || (f === '.github/pull_request_template.md' && (() => { try { const m = JSON.parse(read(path.join(ASD, '.kit-manifest.json'))); return m.files?.['@' + f] === crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex'); } catch { return false; } })());
  all = all.filter((f) => !kitOwn(f));
  const files = all.filter((f) => !f.endsWith('/'));
  const has = (re) => all.filter((f) => re.test(f));
  const lower = (a) => a.map((x) => x.toLowerCase());
  const L = lower(all);
  const find = (re) => all.filter((f) => re.test(f.toLowerCase()));
  const readme = files.find((f) => /^readme(\.\w+)?$/i.test(f));
  const readmeText = readme ? read(path.join(ROOT, readme)) : '';

  const items = [
    ['README', readme ? [readme] : [], readme ? `${readmeText.split('\n').length} lines` : ''],
    ['Contributing guide', find(/(^|\/)contributing(\.\w+)?$/), ''],
    ['Security policy', find(/(^|\/)security\.md$/), ''],
    ['Changelog', find(/(^|\/)(changelog|history|releases?)(\.\w+)?$/), ''],
    ['License', find(/(^|\/)licen[cs]e(\.\w+)?$/), ''],
    ['Docs folder', all.filter((f) => /^(docs?|documentation)\/$/i.test(f)), ''],
    ['Architecture decisions (ADR)', find(/(^|\/)(adr|adrs|decisions)\/|architecture\/decisions/), ''],
    ['Architecture / design documents', find(/(architecture|design|c4|system-overview)[^/]*\.(md|mdx|rst|adoc|docx|pdf|html)$/).concat(find(/(workspace\.dsl|\.puml$|\.drawio$|\.excalidraw$|\.plantuml$)/)), ''],
    ['API specification', find(/(^|\/)(openapi|swagger)[^/]*\.(ya?ml|json)$|\.proto$|schema\.graphql$|\.postman_collection\.json$/), ''],
    ['Data model / schema', find(/schema\.prisma$|(^|\/)(erd|data-?model)[^/]*|(^|\/)migrations?\/|\.dbml$/).slice(0, 5), ''],
    ['Runbook / operations', find(/(runbook|playbook|on-?call|operations)[^/]*\.(md|mdx|rst|adoc)$/), ''],
    ['Onboarding / getting started', find(/(onboarding|getting-?started|quick-?start)[^/]*\.(md|mdx|rst|adoc)$/), ''],
    ['User guide / manual', find(/(user-?guide|manual|handbook|help)[^/]*\.(md|mdx|rst|adoc|html)$/), ''],
    ['Issue / PR templates', find(/(^|\/)(issue_template|pull_request_template|merge_request_templates)/), ''],
  ];
  const tools = [
    ['MkDocs', find(/(^|\/)mkdocs\.ya?ml$/)], ['Docusaurus', find(/(^|\/)docusaurus\.config\.\w+$/)], ['Sphinx', find(/(^|\/)conf\.py$/).filter((f) => /doc/i.test(f))], ['TypeDoc', find(/(^|\/)typedoc\.json$/)],
    ['Storybook', find(/(^|\/)\.storybook\//)], ['Antora', find(/(^|\/)antora\.ya?ml$/)], ['VuePress/VitePress', find(/(^|\/)\.(vuepress|vitepress)\//)], ['Read the Docs', find(/(^|\/)\.readthedocs\.ya?ml$/)], ['Javadoc/Doxygen', find(/(^|\/)doxyfile$/).concat(find(/(^|\/)javadoc/))],
    ['Wiki or external docs (links in README)', /(wiki|confluence|notion\.so|sharepoint|gitbook)/i.test(readmeText) ? [readme] : []],
  ].filter(([, v]) => v.length);
  const fmt = {};
  for (const f of files.filter((x) => /(^|\/)(docs?|documentation)\//i.test(x) || /^[A-Z_-]+\.(md|rst|adoc)$/.test(x))) { const e = path.extname(f).toLowerCase(); if (['.md', '.mdx', '.rst', '.adoc', '.html', '.docx', '.pdf', '.txt'].includes(e)) fmt[e] = (fmt[e] || 0) + 1; }
  const primaryFmt = Object.entries(fmt).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  const mermaid = files.filter((f) => /\.(md|mdx)$/.test(f)).reduce((n, f) => n + (read(path.join(ROOT, f)).match(/^```mermaid/gm) || []).length, 0);
  const ext = {};
  for (const f of files) { const e = path.extname(f).toLowerCase(); if (e) ext[e] = (ext[e] || 0) + 1; }
  const langs = Object.entries(ext).filter(([e]) => /^\.(js|jsx|ts|tsx|py|java|kt|cs|go|rb|php|rs|swift|dart|vue|svelte|c|cpp|scala|ex|sql)$/.test(e)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([e, n]) => `${e} (${n})`);

  // conventions actually used in the history
  const cm = commits(['-n', '200', '--no-merges']);
  const conv = cm.filter((c) => /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]*\))?!?: /.test(c.subject)).length;
  const tick = cm.filter((c) => /^\[?[A-Z][A-Z0-9]+-\d+\]?[: ]/.test(c.subject) || /\b[A-Z][A-Z0-9]+-\d+\b/.test(c.subject)).length;
  const hash = cm.filter((c) => /#\d+/.test(c.subject)).length;
  const branches = git(['branch', '-a', '--format=%(refname:short)']).split('\n').filter(Boolean).map((b) => b.replace(/^origin\//, '')).filter((b) => !/^(HEAD|main|master|develop)$/.test(b));
  const prefix = {};
  for (const b of branches) { const m = b.match(/^([a-z]+)\//i); if (m) prefix[m[1]] = (prefix[m[1]] || 0) + 1; }
  const btick = branches.filter((b) => /[A-Z][A-Z0-9]+-\d+/.test(b)).length;
  const cfg = config();
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
  const sug = [];
  if (cm.length >= 10) {
    if (pct(conv, cm.length) < 50 && pct(tick, cm.length) >= 50) sug.push(`Your history mostly starts with a ticket id (${pct(tick, cm.length)}%), not "type(scope): summary" (${pct(conv, cm.length)}%). The kit's commit check expects Conventional Commits. Either adopt "feat(scope): summary [ABC-1]" from now on (recommended), or set commits.pattern in .niyamsutra/niyamsutra.config.json to your own style.`);
    else if (pct(conv, cm.length) < 50) sug.push(`Only ${pct(conv, cm.length)}% of the last ${cm.length} commits follow "type(scope): summary". The commit check will fail old-style messages on new work: agree on the style with the team, or relax commits.pattern.`);
  }
  if (branches.length >= 3 && btick / branches.length < 0.5) sug.push(`Only ${pct(btick, branches.length)}% of branches carry a ticket id (the kit expects type/ABC-123-name). Adjust branches.pattern or start naming branches with the ticket.`);

  const brand = detectBrand();
  return {
    at: new Date().toISOString().slice(0, 16).replace('T', ' ') + 'Z', root: path.basename(ROOT), languages: langs, docs: items.map(([label, paths, note]) => ({ label, found: paths.length > 0, paths: [...new Set(paths)].slice(0, 4), note })), docTools: tools.map(([l, p]) => ({ label: l, paths: p.slice(0, 2) })),
    docFormat: primaryFmt || 'none found', docFormatCounts: fmt, mermaidDiagrams: mermaid, brand: { name: brand.name, logo: brand.logo, colors: brand.colors, themed: brand.themed, sources: brand.sources },
    conventions: { commitsChecked: cm.length, conventionalPct: pct(conv, cm.length), ticketInSubjectPct: pct(tick, cm.length), hashRefPct: pct(hash, cm.length), branchPrefixes: prefix, branchesChecked: branches.length, ticketInBranchPct: pct(btick, branches.length), kitCommitPattern: cfg.commits?.pattern || '', kitBranchPattern: cfg.branches?.pattern || '' }, suggestions: sug,
  };
}

function markdown(r) {
  const yes = (b) => (b ? 'found' : 'not found');
  return `# Project review - ${r.root}
_Generated ${r.at} by \`niyamsutra project-review\`. Read-only scan; heuristics (file names and folders). Confirm with the team._

## Languages
${r.languages.join(', ') || 'none detected'}

## How this project documents things
| Item | Status | Where |
|---|---|---|
${r.docs.map((d) => `| ${d.label} | ${yes(d.found)} | ${d.paths.map((p) => '\`' + p + '\`').join(', ') || '-'}${d.note ? ' (' + d.note + ')' : ''} |`).join('\n')}

- Main document format: **${r.docFormat}** ${Object.keys(r.docFormatCounts).length ? '(' + Object.entries(r.docFormatCounts).map(([k, v]) => `${k} ${v}`).join(', ') + ')' : ''}
- Documentation tooling: ${r.docTools.map((t) => `${t.label} (\`${t.paths.join('`, `')}\`)`).join('; ') || 'none found'}
- Mermaid diagrams in Markdown: ${r.mermaidDiagrams}

## Look and feel (used for generated HTML documents)
- Name: ${r.brand.name}; logo: ${r.brand.logo || 'none found'}; colours: primary ${r.brand.colors.primary}, accent ${r.brand.colors.accent}
- ${r.brand.themed ? 'Project theme found: ' + r.brand.sources.join('; ') : 'No project theme found: a neutral default is used'}

## Conventions seen in git history
- Last ${r.conventions.commitsChecked} commits: ${r.conventions.conventionalPct}% "type(scope): summary", ${r.conventions.ticketInSubjectPct}% mention a ticket id, ${r.conventions.hashRefPct}% mention #number
- ${r.conventions.branchesChecked} branches: prefixes ${Object.entries(r.conventions.branchPrefixes).map(([k, v]) => `${k}/ ${v}`).join(', ') || 'none'}; ${r.conventions.ticketInBranchPct}% carry a ticket id
- Kit patterns now: commits \`${r.conventions.kitCommitPattern}\`, branches \`${r.conventions.kitBranchPattern}\`
${r.suggestions.length ? '\n## Suggestions\n' + r.suggestions.map((s) => '- ' + s).join('\n') : ''}
`;
}

const BEGIN = '<!-- NiyamSutra:REVIEW:BEGIN auto-updated by `niyamsutra project-review`; edit around it, not inside -->';
const END = '<!-- NiyamSutra:REVIEW:END -->';
const safe = (x) => String(x).replace(/[^\w./ ()#;:,+-]/g, '?').slice(0, 80); // file-derived text goes into AI rule files: keep it plain
function contextBlock(r) {
  const found = r.docs.filter((d) => d.found).map((d) => d.label);
  const miss = r.docs.filter((d) => !d.found).map((d) => d.label);
  return `${BEGIN}
- Documents here are **${r.docFormat}**${r.docTools.length ? ', built with ' + r.docTools.map((t) => t.label).join(', ') : ''}. Existing: ${found.join(', ') || 'none'}. Not found: ${miss.join(', ') || 'none'}. Follow the existing places and format; ask before creating a new kind of document.
- Look and feel for HTML documents: ${r.brand.themed ? 'project theme (' + r.brand.sources.map(safe).join('; ') + ')' : 'neutral default (no logo/colours found)'}.
- Commit style seen: ${r.conventions.conventionalPct}% "type(scope): summary", ${r.conventions.ticketInSubjectPct}% ticket id in subject; ticket id in ${r.conventions.ticketInBranchPct}% of branches.
${END}`;
}

export async function run(a) {
  const r = review();
  write(path.join(ASD, 'reports', 'project-review.md'), markdown(r));
  writeJson(path.join(ASD, 'reports', 'project-review.json'), r);
  const f = path.join(SRC, 'constitution', '00-project-context.md');
  let t = read(f);
  if (t && !a['no-context']) {
    const block = contextBlock(r);
    const re = /<!-- NiyamSutra:REVIEW:BEGIN[\s\S]*?<!-- NiyamSutra:REVIEW:END -->/;
    t = re.test(t) ? t.replace(re, () => block) : t.replace(/\s*$/, '\n\n## Project review (auto-detected, re-run: `niyamsutra project-review`)\n') + block + '\n';
    write(f, t);
    try { generate(config()); } catch { /* tools not configured yet */ }
  }
  console.log(`Project review written: .niyamsutra/reports/project-review.md\n  documents: ${r.docs.filter((d) => d.found).length}/${r.docs.length} kinds found; format ${r.docFormat}; theme ${r.brand.themed ? 'found' : 'default'}\n  commits ${r.conventions.conventionalPct}% conventional, ${r.conventions.ticketInSubjectPct}% with ticket id${r.suggestions.length ? '\n  SUGGESTIONS:\n   - ' + r.suggestions.join('\n   - ') : ''}\nThe project-context file now has a "Project review" block, so every AI tool follows how this project documents things.`);
}
