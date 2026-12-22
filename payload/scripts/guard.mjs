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
import { ROOT, ASD, config, read, write, git, die, humanOnly, me, writeJson } from './lib.mjs';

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

// ---- a small shell lexer: segments of words, with quotes removed ----
const unheredoc = (s) => s.replace(/<<-?[ \t]*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n[ \t]*\2(?=\n|$)/g, '');
const SEP_WORDS = new Set(['then', 'do', 'else', 'elif', 'fi', 'done', '{', '}']);
export function lex(input) {
  const s = unheredoc(String(input || '')).replace(/\r/g, '');
  const segs = [];
  let words = [], cur = '', inWord = false, q = null, quotedWord = false, rawStart = 0, quoted = [];
  const endWord = () => { if (inWord) { words.push({ text: cur, quoted: quotedWord }); } cur = ''; inWord = false; quotedWord = false; };
  const endSeg = (i) => { endWord(); if (words.length) segs.push({ words, raw: s.slice(rawStart, i) }); words = []; rawStart = i + 1; };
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
    if (c === '\n' || c === ';' || c === '|' || c === '&' || c === '(' || c === ')' || c === '`') { if ((c === '&' || c === '|') && s[i + 1] === c) i++; endSeg(i); continue; }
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
  return { cmd: base((words[i] || {}).text), args: words.slice(i + 1).map((x) => x.text), xargs };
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

// ---- rules ----
const SAFE_CLEAN = /^(node_modules|dist|build|out|\.next|\.nuxt|target|coverage|__pycache__|\.pytest_cache|\.cache|tmp|\.tmp|bin|obj|\.gradle|\.turbo)(\/|$)/;
const DANGER = /^(\/|\/\*|~|~\/|~\/\*|\$home|\$\{home\}|\$home\/\*?|\/home|\/home\/[^/]+|\/users|\/users\/[^/]+|\/mnt\/[a-z]|\/c\/users(\/[^/]+)?|[a-z]:|[a-z]:\/\*?|%userprofile%\S*|\/(etc|usr|bin|sbin|var|opt|boot|lib|lib64|dev|proc|sys|root|srv)(\/\*?)?|\.\.|\.\.\/\.\.(\/.*)?|\.\*)$/i;
const normTarget = (t) => { let x = String(t).replace(/\\/g, '/'); if (/^[A-Za-z]:\/?$/.test(x)) return x.replace(/\/$/, '') + '/'; x = path.posix.normalize(x || '.'); return x.length > 1 ? x.replace(/\/+$/, '') : x; };
const SQL_CLIENTS = /^(psql|mysql|mariadb|sqlite3|sqlcmd|mongosh|mongo|redis-cli|cockroach|clickhouse-client|sqlplus|duckdb|bq|isql|usql)$/;
const SQL_START = /^\s*(DROP|TRUNCATE|DELETE|UPDATE)\b/i;
const sev = (a, b) => (!a ? b : !b ? a : a.level === 'deny' ? a : b.level === 'deny' ? b : a);

function judgeSegment(sg) {
  const { cmd, args, xargs } = head(sg.words);
  if (!cmd) return null;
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
  // ---- databases ----
  if (SQL_CLIENTS.test(cmd) || SQL_START.test(raw)) {
    if (/\bDROP\s+(DATABASE|SCHEMA)\b/i.test(raw)) return { level: 'deny', why: 'DROP DATABASE / SCHEMA is never run by an agent: ask a human' };
    if (/\b(DROP\s+(TABLE|VIEW|INDEX)|TRUNCATE\s+(TABLE\s+)?\w)/i.test(raw)) return { level: 'ask', why: 'drops or empties a table' };
    if (/\bDELETE\s+FROM\s+\S+/i.test(raw) && !/\bWHERE\b/i.test(raw)) return { level: 'ask', why: 'DELETE without WHERE' };
    if (/\bUPDATE\s+\S+\s+SET\b/i.test(raw) && !/\bWHERE\b/i.test(raw)) return { level: 'ask', why: 'UPDATE without WHERE' };
  }
  // ---- git (structured: a commit message that mentions "reset --hard" is not a reset) ----
  if (cmd === 'git') {
    let i = 0;
    while (i < args.length && (/^-/.test(args[i]) || args[i - 1] === '-C' || args[i - 1] === '-c')) i++;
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
  if ((cmd === 'terraform' || cmd === 'tofu') && (/\bdestroy\b/.test(w) || /\bapply\b/.test(w) && /-auto-approve/.test(w))) return { level: 'ask', why: 'deletes or changes live infrastructure' };
  if (cmd === 'pulumi' && /\bdestroy\b/.test(w)) return { level: 'ask', why: 'deletes live infrastructure' };
  if (cmd === 'helm' && /\b(uninstall|delete)\b/.test(w)) return { level: 'ask', why: 'removes a release' };
  if (cmd === 'docker' && (/\bsystem\s+prune\b/.test(w) || /\bvolume\s+(rm|prune)\b/.test(w) || /\b(rm|rmi)\b/.test(w) && /(\s|^)-[a-zA-Z]*f/.test(w) || /\bcompose\s+down\b/.test(w) && /(\s|^)(-v|--volumes)\b/.test(w))) return { level: 'ask', why: 'removes containers / volumes (data can be lost)' };
  if (cmd === 'docker-compose' && /\bdown\b/.test(w) && /(\s|^)(-v|--volumes)\b/.test(w)) return { level: 'ask', why: 'removes volumes (data can be lost)' };
  if (cmd === 'aws' && (/\bs3\s+(rm|rb)\b/.test(w) || /\bdelete-/.test(w) || /\bterminate-/.test(w))) return { level: 'ask', why: 'deletes cloud resources' };
  if (cmd === 'az' && /\bdelete\b/.test(w)) return { level: 'ask', why: 'deletes cloud resources' };
  if (cmd === 'gcloud' && /\bdelete\b/.test(w)) return { level: 'ask', why: 'deletes cloud resources' };
  if (/^(npm|yarn|pnpm|bun)$/.test(cmd) && /\bpublish\b/.test(w) || cmd === 'twine' && /\bupload\b/.test(w) || cmd === 'cargo' && /\bpublish\b/.test(w)) return { level: 'ask', why: 'publishes a release' };
  if (cmd === 'gh' && (/\brelease\s+(create|delete)\b/.test(w) || /\brepo\s+(delete|archive)\b/.test(w))) return { level: 'ask', why: 'publishes or deletes a release / repository' };
  return null;
}
export function classify(cmd) {
  const raw = String(cmd || '');
  if (/:\(\)\s*\{\s*:\|:&\s*\}\s*;\s*:/.test(raw) || />\s*\/dev\/(sd|nvme|disk|hd)/.test(raw)) return { level: 'deny', why: 'disk-destroying command' };
  let best = null;
  for (const sg of expand(raw)) {
    best = sev(best, judgeSegment(sg));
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
  let careful = true;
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
    console.log(d ? `${d.level.toUpperCase()}: ${d.why}` : 'OK: the guard has nothing to say about this command');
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
