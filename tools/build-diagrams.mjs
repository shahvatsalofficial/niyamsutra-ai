// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Draws the documentation diagrams and charts as plain SVG files in documents/img/, so they show the same on GitHub and on
// the site with no script and no CDN. Chart numbers are read from the captured samples and the skill list, never typed in.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grouped } from './skill-groups.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(KIT, 'documents');

const C = { ink: '#16213a', soft: '#4d5a73', line: '#cdd4e1', paper: '#ffffff', tint: '#f3f5fa', thread: '#c2570c', threadTint: '#fdf0e6', blue: '#2a5bd7', blueTint: '#e9effd', pass: '#0f7a4f', passTint: '#e5f5ee', fail: '#b3261e', failTint: '#fdecea', mute: '#aab3c5' };
const KIND = { plain: [C.paper, C.line], tint: [C.tint, C.line], thread: [C.threadTint, C.thread], blue: [C.blueTint, C.blue], pass: [C.passTint, C.pass], fail: [C.failTint, C.fail] };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const text = (x, y, s, { size = 15, fill = C.ink, weight = 400, anchor = 'middle' } = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
// a box with a bold title and up to three smaller lines, all centred
function box(x, y, w, h, title, lines = [], kind = 'plain') {
  const [fill, stroke] = KIND[kind];
  const top = y + h / 2 - (lines.length * 18) / 2 + 5;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>${text(x + w / 2, top, title, { weight: 700 })}${lines.map((l, i) => text(x + w / 2, top + 19 + i * 18, l, { size: 13, fill: C.soft })).join('')}`;
}
const arrow = (points, { color = C.thread, dashed = false } = {}) => `<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" ${dashed ? 'stroke-dasharray="6 5" ' : ''}marker-end="url(#a-${color.slice(1)})"/>`;

function svg(name, w, h, title, body) {
  const heads = [C.thread, C.fail, C.pass, C.soft].map((c) => `<marker id="a-${c.slice(1)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('');
  fs.mkdirSync(path.join(DOCS, 'img'), { recursive: true });
  fs.writeFileSync(path.join(DOCS, 'img', name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
<title>${esc(title)}</title>
<defs>${heads}</defs>
<rect width="${w}" height="${h}" rx="14" fill="${C.paper}"/>
${body}
</svg>
`);
}

// ---- 1. the journey of one change
{
  const steps = [['You ask', ['"Add a discount rule"'], 'plain'], ['The AI tool writes', ['It reads your team rules first'], 'blue'], ['Gate on your laptop', ['Tests, secrets, size, findings'], 'thread'], ['A named person approves', ['Tied to this exact code'], 'pass'], ['Gate again in CI', ['Same checks, clean machine'], 'thread'], ['Merge, with evidence', ['Report and approval are kept'], 'pass']];
  let b = '';
  steps.forEach(([t, l, k], i) => {
    const y = 24 + i * 96;
    b += box(60, y, 320, 68, t, l, k);
    if (i < steps.length - 1) b += arrow([[220, y + 68], [220, y + 94]]);
  });
  b += box(470, 216, 210, 68, 'A check fails', ['The change stops here'], 'fail');
  b += arrow([[380, 250], [468, 250]], { color: C.fail });
  b += arrow([[575, 216], [575, 154], [382, 154]], { color: C.fail, dashed: true }) + text(478, 144, 'fix and run again', { size: 13, fill: C.fail });
  b += arrow([[380, 442], [470, 442], [575, 442], [575, 286]], { color: C.fail, dashed: true });
  svg('journey', 720, 612, 'The journey of one change: request, AI writes, gate on the laptop, a named person approves, gate again in CI, merge with evidence. A failed check sends the change back.', b);
}

// ---- 2. one source, many tools
{
  const tools = ['Claude Code', 'Cursor', 'GitHub Copilot', 'Codex (AGENTS.md)', 'Gemini CLI', 'Kiro', 'Windsurf', '16 more'];
  let b = box(20, 168, 200, 96, 'One source', ['rules, skills,', 'roles, templates'], 'thread') + box(286, 182, 130, 68, 'generate', ['one command'], 'tint') + arrow([[220, 216], [284, 216]]);
  tools.forEach((t, i) => {
    const y = 20 + i * 52;
    b += `<path d="M416 216 C 455 216 455 ${y + 20} 494 ${y + 20}" fill="none" stroke="${C.thread}" stroke-width="2"/>`;
    b += box(496, y, 200, 40, t, [], 'blue');
  });
  svg('one-source', 720, 440, 'One source of rules is generated into the files each AI tool reads: Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI, Kiro, Windsurf and 16 more.', b);
}

// ---- 3. five layers
{
  const layers = [['1. Written rules the AI reads', 'asks', 'blue'], ['2. Tool hooks, where the tool has them', 'blocks some actions', 'blue'], ['3. git hooks on the machine', 'blocks commit and push', 'blue'], ['4. CI gate on the pull request', 'fails the build', 'pass'], ['5. Branch protection and required reviews', 'blocks the merge', 'pass']];
  let b = '';
  layers.forEach(([t, s, k], i) => {
    const w = 640 - i * 56;
    const y = 20 + i * 78;
    b += box(40 + i * 28, y, w, 60, t, [s], k);
  });
  b += text(360, 424, 'Blue layers help, but a determined person can skip them. Green layers are the real controls.', { size: 13, fill: C.soft });
  svg('layers', 720, 444, 'Five layers of protection. Layers 1 to 3 can be skipped by a determined person; the CI gate and branch protection are the real controls.', b);
}

// ---- 4. who does what on one ticket
{
  const lanes = ['Developer', 'AI agent', 'Gate / CI', 'Reviewer'];
  let b = '';
  lanes.forEach((n, i) => {
    b += `<rect x="${10 + i * 176}" y="10" width="170" height="540" rx="10" fill="${i % 2 ? C.paper : C.tint}" stroke="${C.line}"/>` + text(95 + i * 176, 36, n, { weight: 700, size: 16 });
  });
  const steps = [[0, 'Create branch', 'plain'], [1, 'Story and tests', 'blue'], [1, 'Code', 'blue'], [2, 'Run checks', 'thread'], [1, 'Fix findings', 'blue'], [3, 'Read and approve', 'pass'], [0, 'Commit and push', 'plain'], [2, 'Run checks again', 'thread'], [3, 'Merge', 'pass']];
  steps.forEach(([lane, t, k], i) => {
    const y = 54 + i * 54;
    const x = 20 + lane * 176;
    b += box(x, y, 150, 38, t, [], k);
    const next = steps[i + 1];
    if (next) {
      const nx = 20 + next[0] * 176;
      b += next[0] === lane ? arrow([[x + 75, y + 38], [x + 75, y + 53]]) : arrow([[next[0] > lane ? x + 150 : x, y + 19], [nx + 75, y + 19], [nx + 75, y + 53]]);
    }
  });
  svg('ticket', 720, 560, 'Who does what on one ticket. The developer branches and pushes, the AI agent writes and fixes, the gate checks on the laptop and in CI, and a reviewer approves and merges.', b);
}

// ---- 5. three levels
{
  let b = box(20, 190, 210, 110, 'Level 1: Standardise', ['Same rules, prompts', 'and templates'], 'blue') + box(255, 115, 210, 185, 'Level 2: Enforce', ['Tests with code,', 'CI gate, findings', 'all answered'], 'thread') + box(490, 40, 210, 260, 'Level 3: Agents lead', ['A named person', 'approves; quality', 'is tracked after merge'], 'pass');
  b += arrow([[20, 326], [700, 326]], { color: C.soft }) + text(360, 348, 'Adopt one step at a time. A level counts as reached at 80% of its checks.', { size: 13, fill: C.soft });
  svg('levels', 720, 368, 'Three maturity levels climbing like stairs: standardise, enforce, then agent-led work with human approval.', b);
}

// ---- 6. an approval goes stale
{
  let b = box(20, 40, 190, 76, 'Code is ready', ['Gate is green'], 'tint') + box(265, 40, 190, 76, 'Approved', ['by Asha Patel,', 'for this exact code'], 'pass') + box(510, 40, 190, 76, 'Can push', ['Report is fresh'], 'pass');
  b += arrow([[210, 78], [263, 78]]) + arrow([[455, 78], [508, 78]]);
  b += box(265, 186, 190, 76, 'Code edited', ['even one line'], 'thread') + box(20, 186, 190, 76, 'Approval is stale', ['Push is refused'], 'fail');
  b += arrow([[360, 116], [360, 184]]) + arrow([[265, 224], [212, 224]], { color: C.fail }) + arrow([[115, 186], [115, 150], [320, 150], [320, 118]], { color: C.fail, dashed: true }) + text(150, 142, 'approve again', { size: 13, fill: C.fail });
  svg('approval', 720, 282, 'An approval is tied to the exact code. If the code changes, the approval goes stale and a person must approve again.', b);
}

// ---- 7. chart: maturity before and after install, from the captured scans
{
  const read = (f) => {
    const m = /L1 (\d+)%\s+L2 (\d+)%\s+L3 (\d+)%/.exec(fs.readFileSync(path.join(DOCS, 'samples', f), 'utf8'));
    if (!m) throw new Error('no maturity line in ' + f);
    return m.slice(1).map(Number);
  };
  const before = read('01-scan-before.txt');
  const after = read('09-scan-after.txt');
  const y = (v) => 330 - v * 2.5;
  const bar = (x, v, fill) => (v ? `<path d="M${x} 330V${y(v) + 4}q0-4 4-4h52q4 0 4 4V330z" fill="${fill}"/>` : '') + text(x + 30, y(v) - 8, v + '%', { weight: 700 });
  let b = `<rect x="24" y="18" width="14" height="14" rx="3" fill="${C.mute}"/>${text(46, 30, 'Before install', { anchor: 'start', size: 14 })}<rect x="170" y="18" width="14" height="14" rx="3" fill="${C.blue}"/>${text(192, 30, 'Right after install', { anchor: 'start', size: 14 })}`;
  for (const v of [0, 50, 100]) b += `<line x1="60" x2="700" y1="${y(v)}" y2="${y(v)}" stroke="${C.line}"/>` + text(48, y(v) + 4, v + '%', { size: 12, fill: C.soft, anchor: 'end' });
  b += `<line x1="60" x2="700" y1="${y(80)}" y2="${y(80)}" stroke="${C.thread}" stroke-dasharray="6 5"/>` + text(64, y(80) - 6, '80%: level reached', { size: 12, fill: C.thread, anchor: 'start' });
  ['Level 1: Standardise', 'Level 2: Enforce', 'Level 3: Agent-led'].forEach((n, i) => {
    const x = 110 + i * 210;
    b += bar(x, before[i], C.mute) + bar(x + 62, after[i], C.blue) + text(x + 61, 354, n, { size: 14 });
  });
  svg('maturity', 720, 372, `Maturity scan of the demo project. Before install: level 1 ${before[0]}%, level 2 ${before[1]}%, level 3 ${before[2]}%. Right after install: ${after[0]}%, ${after[1]}%, ${after[2]}%.`, b);
}

// ---- 8. chart: skills by stage of work, from the skill list
{
  const groups = grouped().map(([g, s]) => [g, s.length]);
  const max = Math.max(...groups.map((g) => g[1]));
  let b = '';
  groups.forEach(([g, n], i) => {
    const y = 20 + i * 40;
    const w = Math.round((n / max) * 420);
    b += text(236, y + 18, g, { anchor: 'end', size: 14 }) + `<path d="M250 ${y}h${w - 4}q4 0 4 4v18q0 4-4 4h-${w - 4}z" fill="${C.blue}"/>` + text(258 + w, y + 18, n, { anchor: 'start', weight: 700 });
  });
  svg('skills', 720, 20 + groups.length * 40 + 6, 'Skills by stage of work: ' + groups.map(([g, n]) => `${g} ${n}`).join(', ') + '.', b);
}

console.log('diagrams written: documents/img');
