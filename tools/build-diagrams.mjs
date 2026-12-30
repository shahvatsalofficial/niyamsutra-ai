// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Draws the documentation diagrams and charts as plain SVG files in documents/img/, so they show the same on GitHub and on
// the site with no script and no CDN. Each one is 400 units wide so it is readable on a phone without sideways scrolling,
// and each has a light and a "-dark" copy. Chart numbers are read from the captured samples and the skill list, never typed in.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grouped } from './skill-groups.mjs';
import { diagram } from './site/tokens.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(KIT, 'documents');
const W = 400;

const THEMES = { '': diagram.light, '-dark': diagram.dark };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let C; // the theme being drawn
const text = (x, y, s, { size = 15, fill = C.ink, weight = 400, anchor = 'middle' } = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
const KIND = () => ({ plain: [C.paper, C.line], tint: [C.tint, C.line], thread: [C.threadTint, C.thread], blue: [C.blueTint, C.blue], pass: [C.passTint, C.pass], fail: [C.failTint, C.fail] });
// a box with a bold title and smaller lines, all centred
function box(x, y, w, h, title, lines = [], kind = 'plain', size = 15) {
  const [fill, stroke] = KIND()[kind];
  const top = y + h / 2 - (lines.length * 17) / 2 + 5;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>${text(x + w / 2, top, title, { weight: 700, size })}${lines.map((l, i) => text(x + w / 2, top + 18 + i * 17, l, { size: 13, fill: C.soft })).join('')}`;
}
const arrow = (points, { color = C.thread, dashed = false } = {}) => `<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" ${dashed ? 'stroke-dasharray="6 5" ' : ''}marker-end="url(#a-${color.slice(1)})"/>`;

function svg(name, h, title, draw, desc) {
  fs.mkdirSync(path.join(DOCS, 'img'), { recursive: true });
  for (const [suffix, theme] of Object.entries(THEMES)) {
    C = theme;
    const heads = [C.thread, C.fail, C.soft].map((c) => `<marker id="a-${c.slice(1)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('');
    fs.writeFileSync(path.join(DOCS, 'img', name + suffix + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(title)}" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
<title>${esc(title)}</title>${desc ? `\n<desc>${esc(desc)}</desc>` : ''}
<defs>${heads}</defs>
<rect width="${W}" height="${h}" rx="14" fill="${C.paper}"/>
${draw()}
</svg>
`);
  }
}

// ---- 1. the journey of one change
svg('journey', 572, 'The journey of one change: request, AI writes, gate on the laptop, a named person approves, gate again in CI, merge with evidence. A failed check sends the change back.', () => {
  const steps = [['You ask', '"Add a discount rule"', 'plain'], ['The AI tool writes', 'It reads your team rules first', 'blue'], ['Gate on your laptop', 'Tests, secrets, size, findings', 'thread'], ['A named person approves', 'Tied to this exact code', 'pass'], ['Gate again in CI', 'Same checks, clean machine', 'thread'], ['Merge, with evidence', 'Report and approval are kept', 'pass']];
  let b = '';
  steps.forEach(([t, l, k], i) => {
    const y = 16 + i * 92;
    b += box(16, y, 260, 64, t, [l], k);
    if (i < steps.length - 1) b += arrow([[146, y + 64], [146, y + 90]]);
  });
  // both gates feed one "stop" box; the dashed line goes back to the writing step
  b += box(296, 200, 92, 64, 'Fails', ['it stops'], 'fail');
  b += arrow([[276, 232], [294, 232]], { color: C.fail });
  b += arrow([[276, 416], [342, 416], [342, 266]], { color: C.fail, dashed: true });
  b += arrow([[342, 200], [342, 140], [278, 140]], { color: C.fail, dashed: true }) + text(342, 130, 'fix, rerun', { size: 12, fill: C.fail });
  return b;
}, 'Six steps from top to bottom. A failed gate stops the change and sends it back to the writing step.');

// ---- 2. one source, many tools
svg('one-source', 362, 'One source of rules is generated into the files each AI tool reads: Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI, Kiro, Windsurf and 16 more.', () => {
  const tools = ['Claude Code', 'Cursor', 'GitHub Copilot', 'Codex (AGENTS.md)', 'Gemini CLI', 'Kiro', 'Windsurf', '16 more'];
  let b = box(70, 16, 260, 62, 'One source', ['rules, skills, roles, templates'], 'thread') + arrow([[200, 78], [200, 104]]) + box(130, 106, 140, 42, 'generate', [], 'tint');
  b += `<path d="M200 148V326M104 172H296" fill="none" stroke="${C.thread}" stroke-width="2"/>`;
  tools.forEach((t, i) => {
    const x = i % 2 ? 210 : 16;
    const y = 180 + Math.floor(i / 2) * 44;
    b += box(x, y, 174, 36, t, [], 'blue', 14);
  });
  return b;
}, 'One box of rules feeds a generate step, which writes a file for each tool listed below it.');

// ---- 3. five layers
svg('layers', 414, 'Five layers of protection. Layers 1 to 3 can be skipped by a determined person; the CI gate and branch protection are the real controls.', () => {
  const layers = [['1. Written rules', 'the AI reads them: asks', 'blue'], ['2. Tool hooks', 'where the tool has them: blocks some', 'blue'], ['3. git hooks', 'blocks commit and push', 'blue'], ['4. CI gate', 'fails the build', 'pass'], ['5. Branch protection', 'blocks the merge', 'pass']];
  let b = '';
  layers.forEach(([t, s, k], i) => { b += box(16 + i * 10, 16 + i * 70, 368 - i * 20, 58, t, [s], k); });
  return b + text(200, 382, 'Blue layers help, but a person can skip them.', { size: 13, fill: C.soft }) + text(200, 400, 'Green layers are the real controls.', { size: 13, fill: C.soft });
}, 'Five stacked boxes: written rules, tool hooks, git hooks, CI gate, branch protection.');

// ---- architecture page: boxes from top to bottom, joined by arrows
function column(name, title, desc, steps) {
  const heights = steps.map(([, lines]) => 36 + lines.length * 17);
  const h = 16 + heights.reduce((a, b) => a + b + 26, 0) - 10;
  svg(name, h, title, () => {
    let y = 16, b = '';
    steps.forEach(([t, lines, kind], i) => {
      b += box(30, y, 340, heights[i], t, lines, kind);
      if (i < steps.length - 1) b += arrow([[200, y + heights[i]], [200, y + heights[i] + 24]]);
      y += heights[i] + 26;
    });
    return b;
  }, desc);
}
column('arch-context', 'System context', 'A developer asks an AI tool. The tool works in the repository, which holds the kit. The repository is pushed to a git host that runs CI. Other services are reached only when asked.', [
  ['Developer', ['asks, reviews, approves'], 'plain'],
  ['AI tool', ['outside the kit'], 'blue'],
  ['Your repository', ['rules, hooks, gate, records', 'all plain files'], 'thread'],
  ['Git host and CI', ['gate runs again, merge rules'], 'pass'],
  ['Other services', ['tracker, registries, a URL', 'only when asked'], 'tint'],
]);
column('arch-install', 'Install and generate', 'Install copies the kit into .niyamsutra, writes git hooks and CI files, then generates the rule files for the chosen AI tools from .niyamsutra/src.', [
  ['Run the installer', ['npx niyamsutra init'], 'plain'],
  ['Copy the kit', ['into .niyamsutra/'], 'thread'],
  ['Write hooks and CI files', ['.githooks/, .github/'], 'thread'],
  ['Generate tool files', ['from .niyamsutra/src/', 'for the tools you chose'], 'blue'],
  ['Review and commit', ['your edits are kept'], 'pass'],
]);
column('arch-gate', 'Hook and gate sequence', 'The tool hook allows, asks or refuses an agent command. A commit runs quick checks. A push runs the full gate and needs a fresh report. CI runs the gate again. A person approves and merges.', [
  ['Agent wants to act', ['run a command or edit a file'], 'blue'],
  ['Tool hook, if any', ['allow, ask or refuse'], 'blue'],
  ['git commit', ['quick checks on staged files'], 'thread'],
  ['git push', ['full gate, report must be fresh'], 'thread'],
  ['CI', ['the gate on a clean machine'], 'pass'],
  ['Person approves and merges', ['platform rules decide'], 'pass'],
]);
column('arch-ci', 'CI flow for a pull request', 'CI checks out the pull request, checks rule files are in sync, takes the gate scripts and settings from the base branch, verifies the report and runs the gate. Other scans run as separate jobs.', [
  ['Pull request', ['check out its latest commit'], 'plain'],
  ['Rule files in sync', ["the pull request's own generator"], 'blue'],
  ['Swap in the base branch', ['gate scripts and settings'], 'thread'],
  ['Verify report, run gate', ['gate --ci'], 'thread'],
  ['Separate jobs', ['secrets, code and dependency scans'], 'tint'],
  ['Branch protection', ['must require these checks'], 'pass'],
]);
svg('arch-data', 440, 'Data flow and what leaves the machine', () => {
  let b = box(30, 16, 340, 104, 'Stays on your machine', ['code, records, reports,', 'send receipts'], 'pass');
  b += arrow([[200, 120], [200, 168]]) + text(212, 148, 'only when asked', { anchor: 'start', size: 13, fill: C.soft });
  b += box(30, 170, 340, 138, 'The kit can send to', ['your tracker and git host', 'vulnerability and package lists', 'a URL or git server you give', 'a second AI tool you name'], 'thread');
  return b + box(30, 326, 340, 98, 'Not controlled by the kit', ['your AI tool and its maker,', 'your build and test commands'], 'fail');
}, 'Code, records, reports and receipts stay local. The kit sends to your tracker, git host, vulnerability and package lists, a URL you give or a second AI tool only when asked. Your AI tool and your own commands send data the kit does not control.');

// ---- 4. who does what on one ticket
svg('ticket', 494, 'Who does what on one ticket. The developer branches and pushes, the AI agent writes and fixes, the gate checks on the laptop and in CI, and a reviewer approves and merges.', () => {
  const kinds = { Developer: 'plain', 'AI agent': 'blue', 'Gate / CI': 'thread', Reviewer: 'pass' };
  const steps = [['Developer', 'Creates the branch'], ['AI agent', 'Writes story and tests'], ['AI agent', 'Writes the code'], ['Gate / CI', 'Runs the checks'], ['AI agent', 'Fixes the findings'], ['Reviewer', 'Reads and approves'], ['Developer', 'Commits and pushes'], ['Gate / CI', 'Runs the checks again'], ['Reviewer', 'Merges']];
  let b = '';
  steps.forEach(([who, what], i) => {
    const y = 16 + i * 53;
    b += box(16, y, 116, 40, who, [], kinds[who], 14) + text(152, y + 25, what, { anchor: 'start' });
    if (i < steps.length - 1) b += arrow([[74, y + 40], [74, y + 52]]);
  });
  return b;
});

// ---- 5. three levels
svg('levels', 332, 'Three maturity levels climbing like stairs: standardise, enforce, then agent-led work with human approval.', () => {
  let b = box(16, 222, 250, 78, 'Level 1: Standardise', ['Same rules, prompts, templates'], 'blue') + box(75, 122, 250, 88, 'Level 2: Enforce', ['Tests with code, CI gate,', 'every finding answered'], 'thread') + box(134, 16, 250, 94, 'Level 3: Agents lead', ['A named person approves;', 'quality tracked after merge'], 'pass');
  return b + text(200, 320, 'A level is reached at 80% of its checks.', { size: 13, fill: C.soft });
});

// ---- 6. an approval goes stale
svg('approval', 440, 'An approval is tied to the exact code. If the code changes, the approval goes stale and a person must approve again.', () => {
  let b = box(70, 16, 220, 56, 'Code is ready', ['Gate is green'], 'tint') + arrow([[180, 72], [180, 98]]);
  b += box(70, 100, 220, 70, 'Approved', ['by Asha Patel,', 'for this exact code'], 'pass');
  b += arrow([[180, 170], [180, 196]]) + box(70, 198, 220, 56, 'Code edited', ['even one line'], 'thread');
  b += arrow([[180, 254], [180, 280]], { color: C.fail }) + box(70, 282, 220, 56, 'Approval is stale', ['Push is refused'], 'fail');
  b += arrow([[290, 310], [340, 310], [340, 135], [292, 135]], { color: C.fail, dashed: true }) + text(340, 330, 'approve again', { size: 12, fill: C.fail });
  b += box(70, 366, 220, 56, 'No edit? Push', ['The report is fresh'], 'pass') + arrow([[70, 135], [36, 135], [36, 394], [68, 394]]);
  return b;
});

// ---- 7. chart: maturity before and after install, from the captured scans
{
  const read = (f) => {
    const m = /L1 (\d+)%\s+L2 (\d+)%\s+L3 (\d+)%/.exec(fs.readFileSync(path.join(DOCS, 'samples', f), 'utf8'));
    if (!m) throw new Error('no maturity line in ' + f);
    return m.slice(1).map(Number);
  };
  const before = read('01-scan-before.txt');
  const after = read('09-scan-after.txt');
  svg('maturity', 318, `Maturity scan of the demo project. Before install: level 1 ${before[0]}%, level 2 ${before[1]}%, level 3 ${before[2]}%. Right after install: ${after[0]}%, ${after[1]}%, ${after[2]}%.`, () => {
    const y = (v) => 270 - v * 2;
    const bar = (x, v, fill) => (v ? `<path d="M${x} 270V${y(v) + 4}q0-4 4-4h34q4 0 4 4V270z" fill="${fill}"/>` : '') + text(x + 21, y(v) - 8, v + '%', { weight: 700, size: 14 }).replace('<text ', '<text paint-order="stroke" stroke="' + C.paper + '" stroke-width="6" ');
    let b = `<rect x="16" y="16" width="14" height="14" rx="3" fill="${C.mute}"/>${text(36, 28, 'Before install', { anchor: 'start', size: 13 })}<rect x="150" y="16" width="14" height="14" rx="3" fill="${C.blue}"/>${text(170, 28, 'Right after install', { anchor: 'start', size: 13 })}`;
    for (const v of [0, 50, 100]) b += `<line x1="44" x2="388" y1="${y(v)}" y2="${y(v)}" stroke="${C.line}"/>` + text(36, y(v) + 4, v + '%', { size: 12, fill: C.soft, anchor: 'end' });
    b += `<line x1="44" x2="388" y1="${y(80)}" y2="${y(80)}" stroke="${C.thread}" stroke-dasharray="6 5"/>` + text(48, y(80) - 6, '80%: reached', { size: 12, fill: C.thread, anchor: 'start' });
    ['1: Standardise', '2: Enforce', '3: Agent-led'].forEach((n, i) => {
      const x = 56 + i * 114;
      b += bar(x, before[i], C.mute) + bar(x + 44, after[i], C.blue) + text(x + 43, 292, n, { size: 13 });
    });
    return b + text(216, 310, 'Level', { size: 12, fill: C.soft });
  });
}

// ---- 8. chart: skills by stage of work, from the skill list
{
  const groups = grouped().map(([g, s]) => [g, s.length]);
  const max = Math.max(...groups.map((g) => g[1]));
  svg('skills', 16 + groups.length * 46, 'Skills by stage of work: ' + groups.map(([g, n]) => `${g} ${n}`).join(', ') + '.', () => groups.map(([g, n], i) => {
    const y = 16 + i * 46;
    const w = Math.round((n / max) * 330);
    return text(16, y + 13, g, { anchor: 'start', size: 14 }) + `<path d="M16 ${y + 20}h${w - 4}q4 0 4 4v8q0 4-4 4h-${w - 4}z" fill="${C.blue}"/>` + text(24 + w, y + 34, n, { anchor: 'start', weight: 700, size: 14 });
  }).join(''));
}

console.log('diagrams written: documents/img');
