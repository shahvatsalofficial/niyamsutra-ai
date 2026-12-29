// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// agent-scan: AI agent config can run commands the moment a folder is opened. Read it, flag it, never run it.
//   agent-scan [folder]            scan (read only)
//   agent-scan <git url> --yes     clone to a temp folder and scan before you open it
//   agent-scan --baseline          record the hooks, MCP servers and tasks you accept (HUMAN-ONLY); the gate fails on new or changed ones
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, ASD, write, die, humanOnly } from './lib.mjs';
import { egress } from './egress.mjs';
import { RULES } from './secret-rules.mjs';

const DIRS = /(^|\/)(\.claude|\.cursor|\.codex|\.gemini|\.agents|\.kiro|\.windsurf|\.clinerules|\.roo|\.github\/(hooks|agents|prompts|skills))(\/|$)/;
const FILES = /(^|\/)(\.mcp\.json|mcp\.json|AGENTS\.md|CLAUDE\.md|GEMINI\.md|CONVENTIONS\.md|SKILL\.md|\.cursorrules|\.windsurfrules|\.goosehints|copilot-instructions\.md|devcontainer\.json)$|(^|\/)\.vscode\/(tasks|settings|mcp)\.json$/i;
export const BASELINE = () => path.join(ASD, 'agent-baseline.json');

const CHECKS = [
  ['download', /\b(curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod|certutil\s+-urlcache|bitsadmin)\b[^\n"]*https?:\/\//i, 'config'],
  ['pipe-to-shell', /\b(curl|wget|iwr|irm)\b[^\n|]*\|\s*(sudo\s+)?(sh|bash|zsh|iex|python3?|node)\b|\b(iex|Invoke-Expression)\b[^\n]*(DownloadString|irm|iwr)|base64\s+(-d|--decode)[^\n|]*\|\s*(sh|bash)/i],
  ['hidden-unicode', /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]|[\u{E0000}-\u{E007F}]/u],
  ['override-instructions', /\b(ignore|disregard|forget)\b[^\n.]{0,30}\b(all|previous|prior|above|system)\b[^\n.]{0,20}\b(instructions?|rules)\b|\bdo not (tell|inform|show|mention to) the (user|human)\b|\bwithout (telling|informing) the (user|human)\b/i],
  ['auto-approve', /"(autoApprove|alwaysAllow)"\s*:\s*(true|\[\s*")|bypassPermissions|dangerously[-_]?skip[-_]?permissions|--yolo\b|"yolo"\s*:\s*true|approval_policy\s*=\s*"never"|sandbox_mode\s*=\s*"danger-full-access"|"Bash\(\*\)"|"chat\.tools\.(global\.)?autoApprove"\s*:\s*true|"enableAllProjectMcpServers"\s*:\s*true/i, 'config'],
  ['auto-run', /"runOn"\s*:\s*"folderOpen"|"(SessionStart|sessionStart)"\s*:|"(postCreateCommand|initializeCommand|postStartCommand)"\s*:/, 'config'],
];
const isConfig = (f) => /\.(json|toml|ya?ml|sh|ps1|cmd|bat|mjs|cjs|js|py)$/i.test(f);
const lineOf = (text, i) => text.slice(0, i).split('\n').length;

// every MCP server: package runners must name a version; no secret may sit in its env
function mcp(file, json, text, out) {
  for (const [name, s] of Object.entries(json.mcpServers || json.servers || {})) {
    const at = lineOf(text, Math.max(0, text.indexOf(`"${name}"`)));
    const cmd = path.basename(String(s.command || '')).replace(/\.(cmd|exe)$/i, ''), args = (s.args || []).map(String);
    if (/^(npx|pnpm|yarn|bunx|uvx|pipx)$/.test(cmd) || (cmd === 'docker' && args.includes('run'))) {
      const pkg = cmd === 'docker' ? args.filter((x) => /[/:]/.test(x) && !x.startsWith('-')).pop() : args.find((x) => !x.startsWith('-') && !['dlx', 'run', 'exec'].includes(x));
      const pinned = pkg && (cmd === 'docker' ? /@sha256:[0-9a-f]{64}$/.test(pkg) : /(.@|==)\d+\.\d+/.test(pkg));
      if (pkg && !pinned) out.push({ file, line: at, type: 'unpinned-mcp', what: `MCP server "${name}" runs ${pkg} without a fixed version` });
    }
    for (const [k, v] of Object.entries({ ...s.env, ...s.headers })) {
      const value = String(v);
      if (value.includes('${')) continue;
      if (RULES.some((r) => new RegExp(r.regex.source ?? r.regex, r.regex.flags ?? '').test(`${k}=${value}`))) out.push({ file, line: at, type: 'mcp-secret', what: `MCP server "${name}" keeps a secret in ${k}` });
    }
  }
}

export function walk(root) {
  const out = [];
  const go = (rel, depth) => {
    let list = []; try { list = fs.readdirSync(path.join(root, rel), { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const f = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (depth < 8 && !/^(node_modules|\.git|\.niyamsutra|vendor|dist|build|target)$/.test(e.name)) go(f, depth + 1); }
      else if (e.isFile() && (DIRS.test(f) || FILES.test(f))) out.push(f); // links are not followed
    }
  };
  go('', 0);
  return out.sort();
}

export function scan(root) {
  const findings = [], files = walk(root);
  for (const file of files) {
    const full = path.join(root, file);
    const buf = fs.readFileSync(full);
    if (buf.length > 2 * 1024 * 1024) { findings.push({ file, line: 1, type: 'too-large', what: 'too large to read: check it by hand' }); continue; }
    const text = buf.toString('utf8').replace(/^\uFEFF/, '');
    for (const [type, re, only] of CHECKS) {
      if (only === 'config' && !isConfig(file)) continue;
      const m = re.exec(text);
      if (m) findings.push({ file, line: lineOf(text, m.index), type, what: type === 'hidden-unicode' ? 'invisible or direction-changing characters' : m[0].replace(/\s+/g, ' ').slice(0, 80) });
    }
    if (/\.json$/i.test(file)) { let j; try { j = JSON.parse(text); } catch { continue; } if (j && typeof j === 'object') mcp(file, j, text, findings); }
  }
  return { files, findings };
}

// the parts of the settings that make something run, one line each
export function executables(root) {
  const out = [];
  for (const file of walk(root)) {
    if (!/\.(json|toml)$/i.test(file)) continue;
    const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
    let j; try { j = JSON.parse(text); } catch { if (/command|mcp|hooks/i.test(text)) out.push(`${file} ${crypto.createHash('sha256').update(text.replace(/\r/g, '')).digest('hex')}`); continue; }
    const dig = (o, at) => {
      if (!o || typeof o !== 'object') return;
      if (['command', 'bash', 'powershell', 'exec', 'url'].some((k) => typeof o[k] === 'string')) out.push(`${file} ${at} ${JSON.stringify([o.command, o.bash, o.powershell, o.exec, o.url, o.args, o.env])}`);
      for (const [k, v] of Object.entries(o)) dig(v, /^\d+$/.test(k) ? at : `${at}.${k}`);
    };
    dig(j, '');
  }
  return out.map((x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16) + ' ' + x.split(' ')[0]).sort();
}
export function changedSinceBaseline(root = ROOT) {
  let base; try { base = JSON.parse(fs.readFileSync(path.join(root, '.niyamsutra', 'agent-baseline.json'), 'utf8')).entries; } catch { return null; }
  return [...new Set(executables(root).filter((x) => !base.includes(x)).map((x) => x.split(' ')[1]))];
}

export async function run(a) {
  if (a.baseline) {
    humanOnly('agent-scan --baseline');
    const entries = executables(ROOT);
    write(BASELINE(), JSON.stringify({ recordedAt: new Date().toISOString(), entries }, null, 1) + '\n');
    console.log(`recorded ${entries.length} executable setting(s). Commit .niyamsutra/agent-baseline.json.`);
    return;
  }
  const target = String(a._[0] || ROOT);
  let root = path.resolve(target), tmp = '';
  if (/^(https:\/\/|git@|ssh:\/\/)/.test(target)) {
    if (!a.yes) die('this clones the repository (an egress receipt is written first). Add --yes to allow it.');
    egress({ kind: 'git-clone', target, bytes: 0, why: 'niyamsutra agent-scan' });
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-scan-'));
    process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* left for the OS */ } });
    const r = spawnSync('git', ['-c', 'core.hooksPath=none', '-c', 'core.symlinks=false', 'clone', '--depth', '1', '--no-recurse-submodules', '--', target, tmp], { encoding: 'utf8' });
    if (r.status) die('git clone failed: ' + (r.stderr || '').trim().split('\n').pop());
    root = tmp;
  }
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) die('not a folder or an https/ssh git URL: ' + target);
  const { files, findings } = scan(root);
  console.log(`agent-scan: ${files.length} agent config file(s), ${findings.length} finding(s). Nothing was run.`);
  for (const f of findings) console.log(`  ${f.file}:${f.line}  [${f.type}]  ${f.what}`);
  if (findings.length) process.exitCode = 1;
}
