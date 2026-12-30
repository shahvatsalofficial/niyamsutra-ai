// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Pre-tool hooks for other agents: read that tool's payload, ask the one rule engine, answer in that tool's words.
// A payload that cannot be read is refused. What the tool does when the hook process itself dies is the tool's own choice (see onCrash).
import fs from 'node:fs';
import path from 'node:path';

import { tag } from './messages.mjs';
const CMD = 'node .niyamsutra/scripts/niyamsutra.mjs hook agent ';
const json = (o) => ({ stdout: JSON.stringify(o), code: 0 });
const decision = (level, why) => json({ decision: level, reason: 'NiyamSutra: ' + why });
const patched = (patch) => [...String(patch).matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)].map((m) => m[1].trim());

export const ADAPTERS = {
  cursor: {
    name: 'Cursor', install: ['cursor'], file: '.cursor/hooks.json', onCrash: 'blocks (failClosed)', docs: 'docs.grok.com/build/agents-window/hooks (cursor.com redirects there), read 2026-12-29',
    config: () => ({ version: 1, hooks: { beforeShellExecution: [{ command: CMD + 'cursor', failClosed: true }], preToolUse: [{ matcher: 'Write|Delete', command: CMD + 'cursor', failClosed: true }] } }),
    shell: (j) => j.hook_event_name === 'beforeShellExecution', write: (j) => j.hook_event_name === 'preToolUse' && /^(Write|Delete)$/.test(j.tool_name), args: (j) => j.tool_input || j,
    allow: () => json({ permission: 'allow' }), ask: (why) => json({ permission: 'ask', user_message: 'NiyamSutra ' + why, agent_message: 'NiyamSutra ' + why }),
    deny: (why) => json({ permission: 'deny', user_message: 'NiyamSutra: ' + why, agent_message: 'NiyamSutra: ' + why }),
  },
  codex: {
    name: 'Codex', install: ['agents'], file: '.codex/hooks.json', onCrash: 'continues', docs: 'developers.openai.com/codex/hooks, read 2026-12-29 (summary only); trust the hook once with /hooks',
    config: () => ({ hooks: { PreToolUse: [{ matcher: 'Bash|apply_patch|Edit|Write', hooks: [{ type: 'command', command: CMD + 'codex', timeout: 30 }] }] } }),
    shell: (j) => j.tool_name === 'Bash', write: (j) => j.tool_name === 'apply_patch', args: (j) => j.tool_input, files: (args) => patched(args.command),
    allow: () => ({ stdout: '', code: 0 }), deny: (why) => ({ stdout: '', stderr: 'NiyamSutra: ' + why, code: 2 }),
  },
  gemini: {
    name: 'Gemini CLI', install: ['gemini'], file: '.gemini/settings.json', onCrash: 'continues', docs: 'geminicli.com/docs/hooks/reference, dated 2026-12-09',
    config: () => ({ hooks: { BeforeTool: [{ matcher: 'run_shell_command|write_file|replace', hooks: [{ name: 'niyamsutra', type: 'command', command: CMD + 'gemini', timeout: 30000 }] }] } }),
    shell: (j) => j.tool_name === 'run_shell_command', write: (j) => /^(write_file|replace)$/.test(j.tool_name), args: (j) => j.tool_input,
    allow: () => json({ decision: 'allow' }), deny: (why) => decision('deny', why),
  },
  copilot: {
    name: 'GitHub Copilot', install: ['copilot'], file: '.github/hooks/niyamsutra.json', onCrash: 'blocks; a timeout continues', docs: 'docs.github.com/en/copilot/reference/hooks-configuration, read 2026-12-29',
    config: () => ({ version: 1, hooks: { preToolUse: [{ type: 'command', bash: CMD + 'copilot', powershell: CMD + 'copilot', timeoutSec: 30 }] } }),
    shell: (j) => /^(bash|powershell|shell)$/i.test(j.toolName ?? j.tool_name), write: (j) => /^(create|edit|write)$/i.test(j.toolName ?? j.tool_name),
    args: (j) => { const x = j.toolArgs ?? j.tool_input; return typeof x === 'string' ? JSON.parse(x) : x; },
    allow: () => ({ stdout: '', code: 0 }), deny: (why) => json({ permissionDecision: 'deny', permissionDecisionReason: 'NiyamSutra: ' + why }),
  },
  antigravity: {
    name: 'Antigravity', install: ['antigravity'], file: '.agents/hooks.json', onCrash: 'continues', docs: 'antigravity.google/docs/hooks, read 2026-12-29',
    config: () => ({ niyamsutra: { PreToolUse: [{ matcher: 'run_command|write_file|edit_file', hooks: [{ type: 'command', command: CMD + 'antigravity', timeout: 30 }] }] } }),
    shell: (j) => j.toolCall?.name === 'run_command', write: (j) => /^(write_file|edit_file)$/.test(j.toolCall?.name), args: (j) => j.toolCall.args,
    allow: () => json({}), ask: (why) => decision('ask', why), deny: (why) => decision('deny', why),
  },
};

export async function respond(tool, text) {
  const t = ADAPTERS[tool];
  if (!t) return { stdout: '', stderr: 'NiyamSutra: unknown agent ' + tool, code: 2 };
  try {
    const j = JSON.parse(String(text).replace(/^\uFEFF/, ''));
    if (!j || typeof j !== 'object' || !(j.tool_name || j.toolName || j.toolCall || j.hook_event_name)) throw new Error('not a tool call');
    const shell = t.shell(j), write = t.write(j);
    if (!shell && !write) return t.allow();
    const args = t.args(j);
    const { judgeCommand, judgeWrite } = await import('./gate.mjs');
    let v = null;
    if (shell) {
      const cmd = args.command ?? args.CommandLine ?? j.command;
      if (typeof cmd !== 'string') throw new Error('no command in the payload');
      v = await judgeCommand(cmd);
    } else {
      const files = t.files ? t.files(args) : [args.file_path ?? args.path ?? args.Path ?? args.filePath];
      if (!files.length || files.some((f) => typeof f !== 'string' || !f)) throw new Error('no file path in the payload');
      for (const f of files) v ||= await judgeWrite(f);
    }
    if (!v) return t.allow();
    return v.level === 'ask' && t.ask ? t.ask(tag(v.why)) : t.deny(tag(v.why));
  } catch (e) { return t.deny(tag('the hook could not check this call, so it is refused (' + String(e.message).split('\n')[0] + ')')); }
}

export async function handle(tool) {
  let text = '';
  try { text = fs.readFileSync(0, 'utf8'); } catch { /* no stdin: refused below */ }
  const r = await respond(tool, text);
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr + '\n');
  process.exitCode = r.code;
}

// write (or merge into) the hook file of every selected tool; the user's own hooks stay
const merge = (have, add) => {
  if (Array.isArray(add)) { const h = Array.isArray(have) ? have : []; return h.concat(add.filter((x) => !JSON.stringify(h).includes('niyamsutra.mjs hook agent') && !h.some((y) => JSON.stringify(y) === JSON.stringify(x)))); }
  if (add && typeof add === 'object') { const o = { ...(have || {}) }; for (const [k, v] of Object.entries(add)) o[k] = merge(o[k], v); return o; }
  return have ?? add;
};
export function writeHooks(root, tools, note = () => {}) {
  const done = [];
  for (const t of Object.values(ADAPTERS).filter((x) => x.install.some((i) => tools.includes(i)))) {
    const file = path.join(root, t.file);
    let have = {}, before = null;
    try { before = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (before !== null) { try { have = JSON.parse(before); } catch { note(t.file + ' is not plain JSON: left untouched. Add the NiyamSutra hook by hand: ' + JSON.stringify(t.config())); continue; } }
    const next = JSON.stringify(merge(have, t.config()), null, 2) + '\n';
    if (before !== null && JSON.stringify(have) === JSON.stringify(JSON.parse(next))) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, next);
    done.push(t.file);
  }
  return done;
}

// prune: take only our entries out of the hook files of tools that are no longer selected
const ours = (x) => JSON.stringify(x).includes('niyamsutra.mjs hook agent');
const strip = (v) => {
  if (Array.isArray(v)) return v.filter((x) => !ours(x));
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, strip(x)]).filter(([k, x]) => !(ours(v[k]) && x && typeof x === 'object' && !Object.keys(x).length)));
};
export function removeHooks(root, tools) {
  const removed = [];
  for (const t of Object.values(ADAPTERS).filter((x) => !x.install.some((i) => tools.includes(i)))) {
    const file = path.join(root, t.file);
    let have;
    try { have = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; } // missing, or the user's own format: left alone
    if (!ours(have)) continue;
    const left = strip(have);
    if (Object.keys(left).every((k) => k === 'version')) {
      fs.rmSync(file);
      for (let d = path.dirname(file); d !== path.resolve(root); d = path.dirname(d)) { try { fs.rmdirSync(d); } catch { break; } }
    } else fs.writeFileSync(file, JSON.stringify(left, null, 2) + '\n');
    removed.push(t.file);
  }
  return removed;
}
