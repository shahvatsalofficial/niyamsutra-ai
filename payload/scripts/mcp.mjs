// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// mcp: a stdio MCP server so any agent can ask before it acts. Every tool only READS: nothing is written, run, sent or approved.
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { ROOT, ASD, config, read, ledger } from './lib.mjs';
import { SECRETS, judgeCommand } from './gate.mjs';
import { tag } from './messages.mjs';
import { parseInstall, vetPackage } from './vet.mjs';
import { RULES as ACCESS } from './rules/access.mjs';
import { RULES as AI } from './rules/ai.mjs';
import { RULES as BRIDGE } from './rules/bridge.mjs';
import { RULES as CLOUD } from './rules/cloud.mjs';
import { RULES as DB } from './rules/db.mjs';

const PROTOCOLS = ['2024-11-05', '2025-03-26', '2025-06-18'];
const MAX = 200_000;

// the secret part of every rule hit, looked for per line and per word (some rules are anchored to a line end)
function secretsIn(text) {
  const found = [];
  const s = String(text);
  for (const part of [...s.split(/\r?\n/), ...s.split(/\s+/)]) {
    for (const [, re, , r] of SECRETS) {
      for (const m of part.matchAll(new RegExp(re.source, re.flags.replace('g', '') + 'g'))) {
        const v = (r.provider === 'Any' && m.slice(1).filter(Boolean).pop()) || m[0];
        if (v.length >= 4) found.push(v);
      }
    }
  }
  return found;
}
const hide = (s, known) => [...new Set([...known, ...secretsIn(s)])].sort((a, b) => b.length - a.length).reduce((t, v) => t.split(v).join(v.slice(0, 4) + '****'), s);
export const mask = (value, known = []) =>
  typeof value === 'string' ? hide(value, known)
    : Array.isArray(value) ? value.map((v) => mask(v, known))
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mask(v, known)])) : value;

async function checkCommand({ command }) {
  const v = await judgeCommand(command);
  // the guard quotes part of a delete command; a cut-off secret would slip past the mask, so drop the quote
  return { decision: v ? v.level : 'allow', reason: v ? tag(v.why.replace(/(recursive delete): [\s\S]*/, '$1')) : 'the guard has nothing to say about this command' };
}

async function checkPackage({ command }) {
  const c = config().installGuard || {};
  let malicious = [];
  try { malicious = JSON.parse(read(path.join(ASD, 'reports', 'intel-snapshot.json'))).findings.filter((f) => f.malicious).map((f) => f.package.replace(/@[^@]*$/, '')); } catch { /* no snapshot yet */ }
  const packages = [];
  // no `get`: vetPackage cannot reach a registry, so nothing is ever sent
  for (const p of parseInstall(command).slice(0, 20)) packages.push({ ecosystem: p.eco, name: p.name, version: p.version, ...(await vetPackage(p, { cooldownDays: c.cooldownDays ?? 7, allow: c.allow || [], malicious })) });
  return { offline: true, packages, ...(packages.length ? {} : { note: 'no package is named in that command' }) };
}

function scanText({ text }) {
  const findings = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const [name, re, ok, r] of SECRETS) {
      const m = re.exec(line);
      if (m && (!ok || ok(m, line))) findings.push({ line: i + 1, rule: r.id, name, severity: r.severity, sample: ((r.provider === 'Any' && m.slice(1).filter(Boolean).pop()) || m[0]).slice(0, 4) + '****', rotate: r.rotate || undefined });
    }
  });
  return { clean: !findings.length, findings: findings.slice(0, 100), total: findings.length };
}

function gateStatus() {
  const f = ledger('last-gate');
  if (!fs.existsSync(f)) return { recorded: false, note: 'the gate has not run yet: node .niyamsutra/scripts/niyamsutra.mjs gate' };
  let g;
  try { g = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { throw new Error('the last gate record is not valid JSON'); }
  const results = (g.results || []).map((r) => ({ id: r.id, name: r.name, status: r.status, detail: String(r.detail || '').split('\n')[0] }));
  return { recorded: true, at: g.at, branch: g.branch, scope: g.scope, fast: !!g.fast, passed: !results.some((r) => r.status === 'fail'), results, note: 'last recorded run; files changed since then are not checked' };
}

const allRules = () => [
  ...SECRETS.map(([name, , , r]) => ({ id: r.id, pack: 'secrets', name, severity: r.severity, fix: 'remove the value from the code and rotate it', link: r.rotate || undefined })),
  ...[['cloud', CLOUD], ['database', DB], ['ai', AI], ['bridge', BRIDGE], ['access', ACCESS]].flatMap(([pack, list]) => list.map((r) => ({ id: r.id, pack, engine: r.engine, severity: r.severity, fix: r.fix, link: r.link }))),
];
function explainRule({ id }) {
  const rules = allRules();
  if (!id) return { rules: rules.map((r) => r.id) };
  const hit = rules.filter((r) => r.id === id);
  if (!hit.length) throw new Error('no rule has that id; call explain_rule with no id to list them');
  return { rules: hit };
}

const str = (description) => ({ type: 'string', description });
const TOOLS = [
  ['check_command', 'Ask before running a shell command: allow, ask (get the person to agree first) or deny. Nothing is run.', checkCommand, { command: str('the full shell command') }, ['command']],
  ['check_package', 'Ask before installing a package. Offline: no registry is contacted, so an unknown package is ASK, never OK.', checkPackage, { command: str('the install command, e.g. npm install left-pad') }, ['command']],
  ['scan_text', 'Find secrets in a piece of text. Values come back masked.', scanText, { text: str('the text to scan') }, ['text']],
  ['gate_status', 'The last recorded quality gate result. Does not run the gate.', gateStatus, {}, []],
  ['explain_rule', 'What a secret, cloud or database rule means and how to fix it. With no id: list the ids.', explainRule, { id: str('rule id') }, []],
];

async function callTool(name, args) {
  const tool = TOOLS.find((t) => t[0] === name);
  if (!tool) return null;
  const [, , fn, props, required] = tool;
  const known = Object.values(args).filter((v) => typeof v === 'string').flatMap(secretsIn);
  const out = (body, isError = false) => ({ content: [{ type: 'text', text: JSON.stringify(mask(body, known)) }], isError });
  const bad = required.find((k) => typeof args[k] !== 'string' || !args[k].trim())
    || Object.keys(props).find((k) => args[k] !== undefined && (typeof args[k] !== 'string' || args[k].length > MAX));
  if (bad) return out({ error: `"${bad}" must be a non-empty string of at most ${MAX} characters` }, true);
  try { return out(await fn(args)); } catch (e) { return out({ error: String(e.message).split('\n')[0] }, true); }
}

// -> the response object, or null for a notification
export async function handle(line) {
  const fail = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
  let m;
  try { m = JSON.parse(line); } catch { return fail(null, -32700, 'parse error'); }
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.method !== 'string') return fail(m?.id ?? null, -32600, 'invalid request');
  if (m.id === undefined) return null;
  const done = (result) => ({ jsonrpc: '2.0', id: m.id, result });
  const p = m.params || {};
  if (m.method === 'ping') return done({});
  if (m.method === 'initialize') return done({ protocolVersion: PROTOCOLS.includes(p.protocolVersion) ? p.protocolVersion : PROTOCOLS.at(-1), capabilities: { tools: {} }, serverInfo: { name: 'niyamsutra', version: read(path.join(ASD, 'VERSION')).trim() || 'unknown' } });
  if (m.method === 'tools/list') return done({ tools: TOOLS.map(([name, description, , properties, required]) => ({ name, description, inputSchema: { type: 'object', properties, required }, annotations: { readOnlyHint: true } })) });
  if (m.method === 'tools/call') {
    const r = await callTool(p.name, p.arguments && typeof p.arguments === 'object' ? p.arguments : {});
    return r ? done(r) : fail(m.id, -32602, 'unknown tool');
  }
  return fail(m.id, -32601, 'method not found');
}

export async function run() {
  process.env.NIYAMSUTRA_OFFLINE = '1'; // whatever the config says, this process sends nothing
  process.env.GIT_OPTIONAL_LOCKS = '0'; // and git does not even refresh its index
  process.chdir(ROOT);
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    const res = await handle(line);
    if (res) process.stdout.write(JSON.stringify(res) + '\n');
  }
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) await run();
