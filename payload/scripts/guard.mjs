// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// careful / freeze / guard: stop an agent (or a tired person) from doing the irreversible thing.
//   guard status                      what is on
//   guard careful [on|off]            ask before destructive commands (off = HUMAN-ONLY; the setting is in niyamsutra.config.json, reviewed in a PR)
//   guard freeze <dir> [--also a,b]   edits only inside <dir> (and --also paths) until unfreeze. Anyone may freeze; CHANGING a freeze is HUMAN-ONLY.
//   guard unfreeze                    HUMAN-ONLY
//   guard on <dir>                    careful on + freeze <dir>
//   guard check "<command>"           what would the guard say about this command? (nothing is run)
// Where it is enforced: Claude Code hooks (Bash + Write/Edit) and the git pre-commit hook for freeze. Other AI tools only get the rules text
// (advisory). The CI gate and the approvals are the controls that cannot be skipped. THIS IS A SEAT BELT: a shell command can always be
// disguised (a script file, an interpreter, a variable), so the checks below read the command the way a shell does (quotes, newlines, ;, &&,
// |, &, subshells, bash -c / powershell -Command / cmd /c / eval) but cannot see inside scripts or computed strings.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, config, read, write, git, die, humanOnly, me, writeJson, readCapped } from './lib.mjs';
import { tag } from './messages.mjs';

// ---- where per-clone state lives: inside .git (shared by worktrees, never committed), else .niyamsutra/data/session ----
export function stateDir() {
  const g = git(['rev-parse', '--git-common-dir']);
  return g ? path.join(path.resolve(ROOT, g), 'niyamsutra') : path.join(ASD, 'data', 'session');
}
const freezeFile = () => path.join(stateDir(), 'freeze.json');
export function freezeState() {
  try { const j = JSON.parse(fs.readFileSync(freezeFile(), 'utf8')); return j && j.dir ? j : null; } catch { return null; }
}
const ci = process.platform === 'win32' || process.platform === 'darwin';
const norm = (p) => (ci ? p.toLowerCase() : p);
const inside = (root, p) => { const r = path.relative(norm(root), norm(p)); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
// follow symlinks / junctions of the nearest existing ancestor, keep the not-yet-existing tail
function real(p) {
  let d = p; const tail = [];
  while (!fs.existsSync(d)) { const n = path.dirname(d); if (n === d) break; tail.unshift(path.basename(d)); d = n; }
  try { return path.join(fs.realpathSync.native(d), ...tail); } catch { return p; }
}

// null = allowed, otherwise the reason
export function checkEditPath(p, st = freezeState()) {
  if (!st) return null;
  const abs = real(path.resolve(ROOT, p));
  const allowed = [st.dir, ...(st.also || [])].map((d) => real(path.resolve(ROOT, d)));
  return allowed.some((d) => inside(d, abs)) ? null : `frozen: edits are limited to ${[st.dir, ...(st.also || [])].join(', ')} (set by ${st.by} at ${st.at}). Ask the human to run: node .niyamsutra/scripts/niyamsutra.mjs guard unfreeze`;
}

// ---- controls an agent may read but never change (one list for the edit hook and the shell hook) ----
const PROTECTED = /(^|\/)(\.niyamsutra\/(niyamsutra\.config\.json|data|scripts|budget\.json|agent-baseline\.json|\.kit-manifest\.json)|\.git\/niyamsutra|\.githooks|\.claude\/settings(\.local)?\.json|\.cursor\/hooks(\.json)?|\.codex\/(config\.toml|hooks(\.json)?)|\.gemini\/settings\.json|\.agents\/hooks\.json|\.github\/hooks|\.github\/codeowners)(\/|$)/;
export const isProtected = (p) => PROTECTED.test(path.posix.normalize(String(p).replace(/\\/g, '/')).toLowerCase());

// ---- a small shell lexer: segments of words, with quotes removed ----
const unheredoc = (s) => s.replace(/<<-?[ \t]*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n[ \t]*\2(?=\n|$)/g, '');
const SEP_WORDS = new Set(['then', 'do', 'else', 'elif', 'fi', 'done', '{', '}']);
export function lex(input) {
  const s = unheredoc(String(input || '')).replace(/\r/g, '');
  const segs = [];
  let words = [], cur = '', inWord = false, q = null, quotedWord = false, rawStart = 0, piped = false;
  const endWord = () => { if (inWord) { words.push({ text: cur, quoted: quotedWord }); } cur = ''; inWord = false; quotedWord = false; };
  const endSeg = (i) => { endWord(); if (words.length) { segs.push({ words, raw: s.slice(rawStart, i), piped }); piped = false; } words = []; rawStart = i + 1; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === q) { q = null; continue; }
      if (q === '"' && c === '\\' && /["\\$`]/.test(s[i + 1] || '')) { cur += s[++i]; continue; }
      cur += c; continue;
    }
    if (c === '\\' && /['"\\ ;&|()<>$`\n]/.test(s[i + 1] || '')) { if (s[i + 1] === '\n') { i++; continue; } cur += s[++i]; inWord = true; continue; } // line continuation / escaped char
    if (c === "'" || c === '"') { q = c; inWord = true; quotedWord = true; continue; }
    if (c === '#' && !inWord) { while (i < s.length && s[i] !== '\n') i++; endSeg(i); continue; }
    if (c === '\n' || c === ';' || c === '|' || c === '&' || c === '(' || c === ')' || c === '`') { const two = (c === '&' || c === '|') && s[i + 1] === c; if (two) i++; endSeg(i); if (c === '|' && !two) piped = true; continue; }
    if (c === ' ' || c === '\t') { endWord(); if (words.length && words[words.length - 1] && SEP_WORDS.has(words[words.length - 1].text) && !words[words.length - 1].quoted) { words.pop(); endSeg(i); } continue; }
    cur += c; inWord = true;
  }
  endSeg(s.length);
  return segs.map((sg) => ({ ...sg, words: sg.words.filter((w) => !(SEP_WORDS.has(w.text) && !w.quoted)) })).filter((sg) => sg.words.length);
}
// text of one segment with prose (quoted strings that contain spaces) blanked; single quoted tokens are kept as the word
const masked = (sg) => sg.words.map((w) => (w.quoted && /\s/.test(w.text) ? '""' : w.text)).join(' ');

const WRAP = new Set(['sudo', 'doas', 'env', 'time', 'nice', 'ionice', 'nohup', 'command', 'builtin', 'exec', 'stdbuf', 'setsid', 'timeout', 'xargs', 'start', 'call']);
const base = (w) => String(w || '').replace(/\\/g, '/').split('/').pop().replace(/\.(exe|cmd|bat|com)$/i, '').toLowerCase();
function head(words) { // -> { cmd, args:[text], viaXargs }
  let i = 0, xargs = false;
  while (i < words.length) {
    const w = words[i].text;
    if (/^[A-Za-z_]\w*=/.test(w)) { i++; continue; }
    const b = base(w);
    if (WRAP.has(b)) { if (b === 'xargs') xargs = true; i++; while (i < words.length && (/^-/.test(words[i].text) || /^\d+[smhd]?$/.test(words[i].text))) i++; continue; }
    break;
  }
  let cmd = base((words[i] || {}).text), args = words.slice(i + 1).map((x) => x.text);
  if (/^(npx|pnpx|bunx)$/.test(cmd) || (/^(pnpm|yarn|bundle|poetry|uv|pipenv)$/.test(cmd) && /^(exec|dlx|run)$/.test(args[0] || ''))) {
    let k = /^(npx|pnpx|bunx)$/.test(cmd) ? 0 : 1; while (k < args.length && args[k].startsWith('-')) k++;
    if (args[k]) { cmd = base(args[k]).replace(/(?<=.)@[\w.^~-]+$/, ''); args = args.slice(k + 1); }
  }
  return { cmd, args, xargs };
}
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'fish', 'ash']);
const innerOf = (cmd, args) => {
  if (SHELLS.has(cmd)) { const i = args.findIndex((a) => /^-[a-zA-Z]*c[a-zA-Z]*$/.test(a)); return i >= 0 ? args[i + 1] || '' : ''; }
  if (cmd === 'eval') return args.join(' ');
  if (cmd === 'powershell' || cmd === 'pwsh') { const i = args.findIndex((a) => /^-(c|command)$/i.test(a)); return i >= 0 ? args.slice(i + 1).join(' ') : ''; }
  if (cmd === 'cmd') { const i = args.findIndex((a) => /^\/[ck]$/i.test(a)); return i >= 0 ? args.slice(i + 1).join(' ') : ''; }
  if (/^(python|python3|py|node|deno|bun|ruby|perl|php)$/.test(cmd)) { const i = args.findIndex((a) => /^-(c|e|r|-eval|-print|p)$/.test(a)); return i >= 0 ? args.slice(i + 1).join(' ') : ''; }
  return '';
};
// every command string to judge: the segments of the text and, recursively, the inner strings of wrappers (bash -c "...", cmd /c ...)
function expand(cmdText, depth = 0) {
  const out = [];
  for (const sg of lex(cmdText)) {
    out.push(sg);
    if (depth < 3) {
      const h = head(sg.words); const inner = innerOf(h.cmd, h.args);
      if (inner && /^(python|python3|py|node|deno|bun|ruby|perl|php)$/.test(h.cmd)) out.push({ words: [], raw: inner, interp: true }); // a script string, not shell
      else if (inner) out.push(...expand(inner, depth + 1));
    }
  }
  return out;
}
export const maskedSegments = (cmd) => expand(cmd).map(masked);

// the protected path a shell command would write, delete or move; null when it only reads
export function protectedWrite(cmdText) {
  let cwd = '';
  const hit = (p) => { const t = String(p || '').replace(/^["']|["']$/g, ''); return t && (isProtected(t) || (cwd && !path.isAbsolute(t) && isProtected(`${cwd}/${t}`))) ? t : null; };
  for (const sg of expand(cmdText)) {
    if (sg.interp) { if (/(writeFile|appendFile|unlink|rename|rmSync|open\s*\([^)]*["'][wa]|write_text|os\.remove|shutil|File\.write|file_put_contents)/.test(sg.raw)) { const m = sg.raw.match(/["'`]([^"'`]*(\.niyamsutra|\.githooks|\.claude|\.cursor|\.codex|\.gemini|codeowners)[^"'`]*)["'`]/i); if (m && hit(m[1])) return m[1]; } continue; }
    for (let i = 0; i < sg.words.length; i++) {
      const w = sg.words[i];
      if (w.quoted) continue;
      const m = w.text.match(/>>?\|?(.*)$/);
      if (m && hit(m[1] || sg.words[i + 1]?.text)) return m[1] || sg.words[i + 1].text;
    }
    const { cmd, args } = head(sg.words);
    const plain = args.filter((a) => !a.startsWith('-'));
    if (/^(cd|pushd|set-location|sl)$/.test(cmd)) { cwd = plain[0] || ''; continue; }
    let targets = [];
    if (/^(rm|rmdir|rd|del|erase|unlink|shred|truncate|tee|touch|chmod|chown|mv|move|ren|rename|move-item|mi|remove-item|ri|rename-item|rni|set-content|sc|add-content|ac|clear-content|out-file|new-item|ni|tee-object)$/.test(cmd)) targets = args;
    else if (/^(cp|copy|ln|install|copy-item|cpi|rsync|scp|xcopy|robocopy)$/.test(cmd)) { const d = args.findIndex((a) => /^-destination$/i.test(a)); targets = [d >= 0 ? args[d + 1] : plain[plain.length - 1]]; }
    else if (cmd === 'sed' && args.some((a) => /^(-[a-zA-Z]*i|--in-place)/.test(a))) targets = args;
    else if (/^(perl|ruby)$/.test(cmd) && args.some((a) => /^-[a-zA-Z]*i/.test(a))) targets = args;
    else if (cmd === 'dd') targets = args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3));
    else if (cmd === 'git' && /^(checkout|restore|rm|mv|clean)$/.test(plain[0] || '')) targets = plain.slice(1);
    else if ((cmd === 'curl' || cmd === 'wget') ) targets = args.filter((a, i) => /^(-o|--output|-O|--output-document)$/.test(args[i - 1] || ''));
    const found = targets.map(hit).find(Boolean);
    if (found) return found;
  }
  return null;
}

// ---- rules ----
const GIT_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env', '--attr-source']);
const MORE = [
  [/^prisma (migrate reset|db push\b.*--(force-reset|accept-data-loss))/, 'resets the database'],
  [/^(python[\d.]*|py|django-admin)\b.*(manage\.py )?\b(flush|reset_db|sqlflush)\b/, 'wipes the Django database'],
  [/^(rails|rake) .*\bdb:(drop|reset|schema:load|purge)\b/, 'drops or reloads the database'],
  [/^(sequelize|sequelize-cli) db:(drop|migrate:undo:all)/, 'drops the database or undoes every migration'],
  [/^knex migrate:rollback .*--all/, 'rolls back every migration'], [/^alembic downgrade base/, 'rolls back every migration'],
  [/^(flyway\b.*\bclean|liquibase\b.*\bdrop-?all)\b/i, 'drops every database object'],
  [/^(php )?artisan (migrate:(fresh|reset|refresh)|db:wipe)/, 'wipes the database'], [/^php .*artisan (migrate:(fresh|reset|refresh)|db:wipe)/, 'wipes the database'],
  [/^supabase db reset/, 'resets the database'],
  [/^gsutil\b.* (rm\b.* -r\b|rm -r|rb\b)/, 'deletes cloud storage'], [/^gsutil\b.* rsync\b.* -d\b/, 'sync that deletes cloud files'],
  [/^gcloud storage (rm|buckets delete)\b/, 'deletes cloud storage'],
  [/^azcopy (rm|remove)\b/, 'deletes cloud storage'], [/^rclone (purge|delete|deletefile)\b/, 'deletes cloud storage'],
  [/^(cdk|serverless|sls) (destroy|remove)\b/, 'deletes live infrastructure'], [/^cdk deploy\b.*--require-approval[ =]never/, 'changes live infrastructure without review'],
  [/^pulumi (up\b.*(--yes|-y\b)|destroy)/, 'changes live infrastructure'],
  [/^gh (secret|variable) (set|delete|remove)\b/, 'changes repository secrets'], [/^gh auth token\b/, 'prints your access token'],
];
function sqlJudge(text) {
  if (/\bDROP\s+(DATABASE|SCHEMA)\b/i.test(text)) return { level: 'deny', why: 'DROP DATABASE / SCHEMA is never run by an agent: ask a human' };
  if (/\b(DROP\s+(TABLE|VIEW|INDEX)|TRUNCATE\s+(TABLE\s+)?\w)/i.test(text)) return { level: 'ask', why: 'drops or empties a table' };
  for (const st of text.split(';')) {
    if (/\bDELETE\s+FROM\s+\S+/i.test(st) && !/\bWHERE\b/i.test(st)) return { level: 'ask', why: 'DELETE without WHERE' };
    if (/\bUPDATE\s+\S+\s+SET\b/i.test(st) && !/\bWHERE\b/i.test(st)) return { level: 'ask', why: 'UPDATE without WHERE' };
  }
  return null;
}
// SQL files handed to a client: -f x, --file=x, -i x, < x, .read x
function sqlFiles(cmd, args) {
  const out = [];
  args.forEach((a, i) => {
    const next = args[i + 1];
    let m;
    if ((a === '-f' && cmd !== 'mysql' && cmd !== 'mariadb') || a === '--file' || (a === '-i' && cmd === 'sqlcmd') || a === '<') { if (next) out.push(next); }
    else if ((m = a.match(/^(?:--file=|<)(.+)$/))) out.push(m[1]);
    else if ((m = a.match(/^\.read\s+(\S+)/))) out.push(m[1]);
  });
  return out;
}
function sqlFile(f) {
  const buf = readCapped(path.resolve(ROOT, f), 256 * 1024, null);
  if (buf === null || buf.includes(0)) return { level: 'ask', why: `runs a SQL file the guard cannot read (missing, binary or over 256 KB): ${f}` };
  return sqlJudge(buf.toString('utf8').replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' '));
}
const SECRET_FILE = /(^|[\\/=@])(\.env(?!\.(example|sample|template|dist)\b)(\.[\w-]+)*|id_(rsa|ed25519|ecdsa|dsa)|\.npmrc|\.pypirc|\.netrc|\.git-credentials|credentials\.json|\.aws[\\/]credentials|\.kube[\\/]config|[\w.-]*\.(key|p12|pfx)|[\w.-]*(key|private)[\w.-]*\.pem)$/i;
const READERS = /^(cat|type|less|more|head|tail|bat|xxd|od|strings|base64|get-content|gc|grep|egrep|rg|findstr|select-string|sed|awk|nl|sort)$/;
const NET = /^(curl|wget|http|https|xh|scp|sftp|rsync|ftp|nc|ncat|netcat|invoke-webrequest|iwr|invoke-restmethod|irm)$/;
function exfil(cmd, args, raw) {
  if (cmd === 'printenv' || (cmd === 'export' && args[0] === '-p') || (cmd === 'set' && !args.length) || /^(get-childitem|gci|ls|dir|get-item|gi)$/.test(cmd) && args.some((a) => /^env:/i.test(a)) || /GetEnvironmentVariables\s*\(/.test(raw))
    return { level: 'ask', why: 'prints every environment variable, secrets included' };
  // a key used to authenticate is not a key being sent
  const rest = args.filter((a, i) => !/^(-i|-E|--key|--cert|--cacert|--identity-file|--env-file)$/.test(args[i - 1] || ''));
  const found = rest.find((a) => SECRET_FILE.test(a));
  if (!found) return null;
  if (NET.test(cmd)) return { level: 'deny', why: `sends a secret file over the network: ${found}` };
  if (READERS.test(cmd)) {
    const files = /grep|rg|findstr|select-string|sed|awk/.test(cmd) ? args.filter((a) => !a.startsWith('-')).slice(1) : rest;
    if (files.some((a) => SECRET_FILE.test(a))) return { level: 'ask', why: `reads a secret file into the chat: ${found}` };
  }
  return null;
}
// what one side of a pipe does to the other
function judgePipe(chain) {
  const sink = head(chain[chain.length - 1].words);
  const before = chain.slice(0, -1).map((sg) => ({ sg, ...head(sg.words) }));
  const bare = !sink.args.some((a) => !a.startsWith('-') && a !== '-');
  if ((SHELLS.has(sink.cmd) || /^(iex|invoke-expression|python[\d.]*|node|perl|ruby|php)$/.test(sink.cmd)) && bare && before.some((b) => /^(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)$/.test(b.cmd)))
    return { level: 'ask', why: 'runs a downloaded script without anyone reading it' };
  if (NET.test(sink.cmd) && before.some((b) => b.args.some((a) => SECRET_FILE.test(a)))) return { level: 'deny', why: 'sends a secret file over the network' };
  if (SQL_CLIENTS.test(sink.cmd)) {
    let found = null;
    for (const b of before) {
      found = sev(found, sqlJudge(b.sg.raw));
      if (/^(cat|type|get-content|gc)$/.test(b.cmd)) for (const f of b.args.filter((a) => !a.startsWith('-'))) found = sev(found, sqlFile(f));
    }
    return found;
  }
  return null;
}
const SAFE_CLEAN = /^(node_modules|dist|build|out|\.next|\.nuxt|target|coverage|__pycache__|\.pytest_cache|\.cache|tmp|\.tmp|bin|obj|\.gradle|\.turbo)(\/|$)/;
const DANGER = /^(\/|\/\*|~|~\/|~\/\*|\$home|\$\{home\}|\$home\/\*?|\/home|\/home\/[^/]+|\/users|\/users\/[^/]+|\/mnt\/[a-z]|\/c\/users(\/[^/]+)?|[a-z]:|[a-z]:\/\*?|%userprofile%\S*|\/(etc|usr|bin|sbin|var|opt|boot|lib|lib64|dev|proc|sys|root|srv)(\/\*?)?|\.\.|\.\.\/\.\.(\/.*)?|\.\*)$/i;
const normTarget = (t) => { let x = String(t).replace(/\\/g, '/'); if (/^[A-Za-z]:\/?$/.test(x)) return x.replace(/\/$/, '') + '/'; x = path.posix.normalize(x || '.'); return x.length > 1 ? x.replace(/\/+$/, '') : x; };
const SQL_CLIENTS = /^(psql|mysql|mariadb|sqlite3|sqlcmd|mongosh|mongo|redis-cli|cockroach|clickhouse-client|sqlplus|duckdb|bq|isql|usql)$/;
const SQL_START = /^\s*(DROP|TRUNCATE|DELETE|UPDATE)\b/i;
const sev = (a, b) => (!a ? b : !b ? a : a.level === 'deny' ? a : b.level === 'deny' ? b : a);

function judgeSegment(sg) {
  const { cmd, args, xargs } = head(sg.words);
  if (!cmd) return sg.words.length && base(sg.words[0].text) === 'env' ? { level: 'ask', why: 'prints every environment variable, secrets included' } : null;
  const raw = sg.raw;
  // ---- deletes ----
  const isRm = cmd === 'rm' || cmd === 'rmdir' || cmd === 'rd' || cmd === 'del' || cmd === 'erase' || cmd === 'remove-item' || cmd === 'ri' || cmd === 'unlink';
  if (isRm) {
    let recursive = false;
    if (cmd === 'rm') recursive = args.some((a) => /^-[a-zA-Z]*[rR][a-zA-Z]*$/.test(a) || a === '--recursive');
    else if (cmd === 'remove-item' || cmd === 'ri') recursive = args.some((a) => /^-recurse$/i.test(a));
    else if (cmd === 'rd' || cmd === 'rmdir' || cmd === 'del' || cmd === 'erase') recursive = args.some((a) => /^\/s$/i.test(a));
    const targets = args.filter((a) => !/^-/.test(a) && !/^\/[a-z]$/i.test(a)).map(normTarget);
    if (recursive) {
      if (targets.some((t) => DANGER.test(t))) return { level: 'deny', why: 'recursive delete of a root, home, system or parent folder is never allowed' };
      if (xargs && !targets.length) return { level: 'ask', why: 'xargs feeding a recursive delete: the targets are not visible' };
      if (!targets.length || !targets.every((t) => SAFE_CLEAN.test(t))) return { level: 'ask', why: 'recursive delete: ' + masked(sg).slice(0, 80) };
    }
    return null;
  }
  if (/^mkfs/.test(cmd) || (cmd === 'format' && args.some((a) => /^[A-Za-z]:$/.test(a)))) return { level: 'deny', why: 'disk-destroying command' };
  if (cmd === 'dd' && args.some((a) => /^of=\/dev\//.test(a))) return { level: 'deny', why: 'dd onto a device' };
  if (cmd === 'diskpart') return { level: 'deny', why: 'diskpart is never run by an agent' };
  if ((cmd === 'chmod' || cmd === 'chown') && args.some((a) => /^-[a-zA-Z]*R/.test(a)) && args.some((a) => a === '/' || a === '/*')) return { level: 'deny', why: 'recursive permission change on /' };
  if (cmd === 'shred' || cmd === 'wipe' || cmd === 'srm') return { level: 'ask', why: 'destroys file contents for good' };
  if (cmd === 'find' && (args.includes('-delete') || args.some((a, i) => a === '-exec' && /^(rm|rmdir|shred)$/.test(base(args[i + 1]))))) return { level: 'ask', why: 'find that deletes files' };
  // ---- secrets and the environment ----
  const secret = exfil(cmd, args, raw);
  if (secret) return secret;
  // ---- databases ----
  if (SQL_CLIENTS.test(cmd) || SQL_START.test(raw)) {
    let found = sqlJudge(raw);
    for (const f of sqlFiles(cmd, args)) found = sev(found, sqlFile(f));
    if (cmd === 'redis-cli' && args.some((a) => /^flush(all|db)$/i.test(a))) found = sev(found, { level: 'deny', why: 'FLUSHALL / FLUSHDB wipes the data store' });
    if (/^mongo/.test(cmd) && /dropDatabase\s*\(|\.drop\s*\(|deleteMany\s*\(\s*(\{\s*\})?\s*\)/.test(raw)) found = sev(found, { level: 'ask', why: 'drops or empties MongoDB data' });
    if (found) return found;
  }
  if (cmd === 'dropdb') return { level: 'deny', why: 'dropdb removes a whole database: ask a human' };
  // ---- git (structured: a commit message that mentions "reset --hard" is not a reset) ----
  if (cmd === 'git') {
    let i = 0;
    while (i < args.length && args[i].startsWith('-')) i += GIT_VALUE.has(args[i]) ? 2 : 1;
    const sub = args[i], a = args.slice(i + 1);
    const has = (...x) => a.some((v) => x.includes(v));
    if (sub === 'reset' && has('--hard')) return { level: 'ask', why: 'git reset --hard throws away uncommitted work' };
    if (sub === 'clean' && a.some((v) => /^-[a-zA-Z]*f/.test(v) || v === '--force')) return { level: 'ask', why: 'git clean deletes untracked files for good' };
    if (sub === 'checkout' && (has('-f', '--force', '.') || a.includes('--') && a.slice(a.indexOf('--') + 1).length)) return { level: 'ask', why: 'git checkout can discard uncommitted changes' };
    if (sub === 'restore' && !has('--staged') && (has('.', '--worktree') || a.some((v) => v === '--source'))) return { level: 'ask', why: 'discards uncommitted changes' };
    if (sub === 'switch' && has('--discard-changes', '-f', '--force')) return { level: 'ask', why: 'discards uncommitted changes' };
    if (sub === 'branch' && (has('-D') || (has('--delete') && has('--force', '-f')))) return { level: 'ask', why: 'git branch -D deletes a branch that may be unmerged' };
    if (sub === 'stash' && has('drop', 'clear')) return { level: 'ask', why: 'drops stashed work' };
    if (sub === 'push' && (has('--delete', '-d') || a.some((v) => /^:\S+/.test(v)))) return { level: 'ask', why: 'deletes a remote branch or tag' };
    if (sub === 'push' && a.some((v) => /^--(force|force-with-lease|force-if-includes|mirror)(=|$)/.test(v) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(v) || /^\+\S/.test(v))) return { level: 'ask', why: 'force push can overwrite work on the remote' };
    if (sub === 'filter-branch' || sub === 'filter-repo') return { level: 'ask', why: 'rewrites history' };
    if (sub === 'reflog' && has('expire', 'delete')) return { level: 'ask', why: 'deletes the reflog (the safety net for lost commits)' };
    if (sub === 'gc' && a.some((v) => /^--prune=now$/.test(v))) return { level: 'ask', why: 'prunes unreachable commits immediately' };
    if (sub === 'update-ref' && has('-d')) return { level: 'ask', why: 'deletes a ref' };
    if (sub === 'worktree' && has('remove') && has('--force', '-f')) return { level: 'ask', why: 'removes a worktree with uncommitted work' };
    if (sub === 'remote' && has('remove', 'rm', 'set-url')) return { level: 'ask', why: 'changes or removes the remote' };
    return null;
  }
  // ---- infrastructure, cloud, publishing ----
  const w = args.join(' ');
  if (cmd === 'kubectl' && /\bdelete\b/.test(w)) return { level: 'ask', why: 'deletes live infrastructure' };
  if ((cmd === 'terraform' || cmd === 'tofu') && /(^|\s)(destroy|apply|import|state\s+rm)(\s|$)/.test(w)) return { level: 'ask', why: 'deletes or changes live infrastructure' };
  if (cmd === 'pulumi' && /\bdestroy\b/.test(w)) return { level: 'ask', why: 'deletes live infrastructure' };
  if (cmd === 'helm' && /\b(uninstall|delete)\b/.test(w)) return { level: 'ask', why: 'removes a release' };
  if (cmd === 'docker' && (/\bsystem\s+prune\b/.test(w) || /\bvolume\s+(rm|prune)\b/.test(w) || /\b(rm|rmi)\b/.test(w) && /(\s|^)-[a-zA-Z]*f/.test(w) || /\bcompose\s+down\b/.test(w) && /(\s|^)(-v|--volumes)\b/.test(w))) return { level: 'ask', why: 'removes containers / volumes (data can be lost)' };
  if (cmd === 'docker-compose' && /\bdown\b/.test(w) && /(\s|^)(-v|--volumes)\b/.test(w)) return { level: 'ask', why: 'removes volumes (data can be lost)' };
  if (cmd === 'aws' && (/\bs3\s+(rm|rb)\b/.test(w) || /\bdelete-/.test(w) || /\bterminate-/.test(w))) return { level: 'ask', why: 'deletes cloud resources' };
  if (cmd === 'az' && /\bdelete\b/.test(w)) return { level: 'ask', why: 'deletes cloud resources' };
  if (cmd === 'gcloud' && /\bdelete\b/.test(w)) return { level: 'ask', why: 'deletes cloud resources' };
  if (/^(npm|yarn|pnpm|bun)$/.test(cmd) && /\bpublish\b/.test(w) || cmd === 'twine' && /\bupload\b/.test(w) || cmd === 'cargo' && /\bpublish\b/.test(w)) return { level: 'ask', why: 'publishes a release' };
  if (cmd === 'gh' && (/\brelease\s+(create|delete)\b/.test(w) || /\brepo\s+(delete|archive)\b/.test(w))) return { level: 'ask', why: 'publishes or deletes a release / repository' };
  // ---- ORM resets, object storage, more IaC ----
  const line = `${cmd} ${w}`;
  const hit = MORE.find(([re]) => re.test(line));
  if (hit) return { level: 'ask', why: hit[1] };
  return null;
}
export function classify(cmd) {
  const raw = String(cmd || '');
  if (/:\(\)\s*\{\s*:\|:&\s*\}\s*;\s*:/.test(raw) || />\s*\/dev\/(sd|nvme|disk|hd)/.test(raw)) return { level: 'deny', why: 'disk-destroying command' };
  let best = null;
  if (/\b(bash|sh|zsh|source|\.)\s+<\(\s*(curl|wget)\b|\b(bash|sh|zsh)\s+-c\s+["']?\$\(\s*(curl|wget)\b/.test(raw)) best = { level: 'ask', why: 'runs a downloaded script without anyone reading it' };
  let own = [];
  try { own = config().guard?.rules || []; } catch { /* a broken config must not switch the guard off */ }
  const custom = own.flatMap((r) => { try { return [[new RegExp(r.regex, 'i'), r]]; } catch { return []; } });
  let chain = [];
  for (const sg of expand(raw)) {
    best = sev(best, judgeSegment(sg));
    chain = sg.piped ? [...chain, sg] : [sg];
    if (chain.length > 1 && sg.words.length) best = sev(best, judgePipe(chain));
    for (const [re, r] of custom) if (sg.words.length && re.test(masked(sg))) best = sev(best, { level: r.level === 'deny' ? 'deny' : 'ask', why: String(r.why || 'your rule') });
    if (sg.interp && /\b(rmtree|rmSync|rimraf|os\.remove|os\.rmdir|unlink|shutil|fs\.rm|rm -rf|Remove-Item)\b/.test(sg.raw)) best = sev(best, { level: 'ask', why: 'a script one-liner that deletes files' });
  }
  return best;
}

// Best-effort freeze check for shell commands: literal write targets only (variables and globs cannot be judged).
export function bashWritesOutside(cmd, st = freezeState()) {
  if (!st) return null;
  const segs = lex(cmd);
  if (segs.some((sg) => base(sg.words[0].text) === 'cd' || base(sg.words[0].text) === 'pushd')) return null; // relative paths would be wrong after a cd
  const targets = [];
  for (const sg of segs) {
    const { cmd: c, args } = head(sg.words);
    const pos = args.filter((a) => !/^-/.test(a));
    if (/^(rm|mkdir|touch|rmdir|truncate|tee|ln|install|unlink)$/.test(c)) targets.push(...pos);
    else if (c === 'cp' || c === 'mv') { if (pos.length) targets.push(pos[pos.length - 1]); if (c === 'mv') targets.push(...pos.slice(0, -1)); }
    else if (c === 'sed' && args.some((a) => /^-[a-zA-Z]*i/.test(a))) { if (pos.length) targets.push(pos[pos.length - 1]); }
    else if (c === 'dd') targets.push(...args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3)));
    else if (c === 'curl') { args.forEach((a, i) => { if (/^(-o|--output)$/.test(a) && args[i + 1]) targets.push(args[i + 1]); }); }
    else if (c === 'wget') { args.forEach((a, i) => { if (/^(-O|--output-document)$/.test(a) && args[i + 1]) targets.push(args[i + 1]); }); }
    else if (/^(set-content|add-content|out-file|new-item|remove-item|copy-item|move-item|ri|del|erase|rd|md|ni)$/.test(c)) targets.push(...pos.filter((a) => !/^\/[a-z]$/i.test(a)));
    for (let i = 0; i < sg.words.length; i++) { const t = sg.words[i].text; const m = /^(\d*>>?)(.*)$/.exec(t); if (m && !sg.words[i].quoted && m[1]) targets.push(m[2] || (sg.words[i + 1] || {}).text || ''); }
  }
  for (const t of targets) {
    if (!t || /[$`*?{}]/.test(t) || t.startsWith('/dev/') || /^&\d$/.test(t) || t === '-') continue;
    const msg = checkEditPath(t, st);
    if (msg) return msg + ` (command writes to ${t})`;
  }
  return null;
}
// Used by the Claude Code Bash hook: returns {level, why} or null. A broken config must not switch the guard off.
export function decide(cmd) {
  let c = null;
  try { c = classify(cmd); } catch { c = { level: 'ask', why: 'the guard could not read this command' }; }
  if (c && c.level === 'deny') return c;
  const f = bashWritesOutside(cmd);
  if (f) return { level: 'deny', why: f };
  let careful;
  try { careful = config().guard?.careful !== false; } catch { careful = true; }
  return c && c.level === 'ask' && careful ? c : null;
}

export async function run(a) {
  const cmd = a._[0] || 'status';
  const cfg = config();
  if (cmd === 'status') {
    const st = freezeState();
    console.log(`NiyamSutra guard\n  careful: ${cfg.guard?.careful === false ? 'OFF' : 'on'} (asks before destructive commands; some are never allowed)\n  freeze:  ${st ? `edits only in ${[st.dir, ...(st.also || [])].join(', ')} (by ${st.by}, ${st.at})` : 'off'}\n  enforced by: Claude Code hooks (Bash, Write/Edit) and the git pre-commit hook (freeze). Other AI tools: rules text only (advisory). A seat belt, not a sandbox.`);
    return;
  }
  if (cmd === 'check') {
    const x = a._.slice(1).join(' ');
    if (!x) die('usage: guard check "<command>"');
    const w = bashWritesOutside(x);
    const d = classify(x) || (w && { level: 'deny', why: w });
    console.log(d ? `${d.level.toUpperCase()}: ${tag((d.level === 'ask' ? 'guard (careful): ' : 'guard: ') + d.why).replace(/^guard( \(careful\))?: /, '')}` : 'OK: the guard has nothing to say about this command');
    process.exitCode = d && d.level === 'deny' ? 2 : 0;
    return;
  }
  if (cmd === 'careful') {
    const v = a._[1];
    if (!v) { console.log('careful: ' + (cfg.guard?.careful === false ? 'OFF' : 'on')); return; }
    if (!['on', 'off'].includes(v)) die('usage: guard careful on|off');
    if (v === 'off') humanOnly('guard careful off');
    const p = path.join(ASD, 'niyamsutra.config.json');
    const j = JSON.parse(read(p) || '{}');
    j.guard = { ...(j.guard || {}), careful: v === 'on' };
    writeJson(p, j);
    console.log(`careful ${v}. Commit .niyamsutra/niyamsutra.config.json so the team gets the same setting.`);
    return;
  }
  if (cmd === 'freeze' || cmd === 'on') {
    const d = a._[1];
    if (!d) die(`usage: guard ${cmd} <dir> [--also a,b]`);
    if (freezeState()) humanOnly('guard freeze (changing a freeze that is already on)'); // an agent may start a freeze, never widen or move one
    const abs = path.resolve(ROOT, d);
    if (!inside(ROOT, abs) || norm(abs) === norm(path.resolve(ROOT))) die('the frozen folder must be a folder inside the project (not the project root)');
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) die('not a folder: ' + d);
    const also = a.also && a.also !== true ? String(a.also).split(',').map((x) => x.trim()).filter(Boolean) : [];
    for (const x of also) { const ax = path.resolve(ROOT, x); if (!inside(ROOT, ax) || norm(ax) === norm(path.resolve(ROOT))) die('--also must be a path inside the project, not the project root: ' + x); }
    write(freezeFile(), JSON.stringify({ dir: path.relative(ROOT, abs).split(path.sep).join('/'), also, by: me(), at: new Date().toISOString() }, null, 2) + '\n');
    if (cmd === 'on') { const p = path.join(ASD, 'niyamsutra.config.json'); const j = JSON.parse(read(p) || '{}'); j.guard = { ...(j.guard || {}), careful: true }; writeJson(p, j); }
    console.log(`frozen: edits only in ${path.relative(ROOT, abs)}${also.length ? ' + ' + also.join(', ') : ''}. Lift it with: guard unfreeze (human).`);
    return;
  }
  if (cmd === 'unfreeze') {
    humanOnly('guard unfreeze');
    fs.rmSync(freezeFile(), { force: true });
    console.log('freeze lifted');
    return;
  }
  die('usage: guard status | careful [on|off] | freeze <dir> | unfreeze | on <dir> | check "<command>"');
}
