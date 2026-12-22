// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Memory that survives the chat: decisions (why we chose X), learnings (patterns, pitfalls, preferences) and context (where I stopped).
//   decision add --title "..." --why "..." [--context ".."] [--tags a,b] [--supersedes D-XXXX]
//   decision list [--all] [--tag t] | show <id> | redact <id> (HUMAN-ONLY)
//   learn add --type pattern|pitfall|preference --text "..." [--files a,b] | list [--type t] | search <words> | prune [--dup] [--older DAYS] [--yes] | export [--out f.md]
//   context save [--name n] [--note ".."] | list | restore [name] | clear [name]
// decisions and learnings are append-only event files in .niyamsutra/data/events/ (committed, so the whole team and the next agent see them);
// anything that looks like a secret is refused on write. context is per clone (.git/niyamsutra/context, never committed).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, DATA, readLedger, putRecord, newId, me, die, git, humanOnly, config, read, write, safeOut } from './lib.mjs';
import { stateDir } from './guard.mjs';
import { SECRETS } from './gate.mjs';
import { scanText } from './redact.mjs';

const noSecrets = (...texts) => {
  for (const t of texts) for (const l of String(t || '').split(/\r?\n/)) {
    const hit = SECRETS.find(([, r, v]) => { const m = r.exec(l); return m && (!v || v(m, l)); });
    if (hit) die(`this text looks like a secret (${hit[0]}). Memory is committed: write what it is, not the value. Nothing was saved.`);
  }
  const pii = scanText(texts.filter(Boolean).join('\n')).filter((h) => !/^(Email|Phone)/.test(h.kind));
  if (pii.length) die(`this text contains personal data (${[...new Set(pii.map((h) => h.kind))].join(', ')}). Memory is committed and shared: describe it without the value. Nothing was saved.`);
};
const need = (v, what, min = 3) => { if (!v || v === true || String(v).trim().length < min) die(`${what} is required (${min}+ characters)`); return String(v).trim(); };
const list = (v) => (v && v !== true ? String(v).split(',').map((x) => x.trim()).filter(Boolean) : []);
const line = (r, extra = '') => `${r.id}  ${r.at.slice(0, 10)}  ${extra}`;

function decision(a) {
  const sub = a._[1] || 'list';
  const all = readLedger('decisions', []);
  if (sub === 'add') {
    const title = need(a.title, '--title'), why = need(a.why, '--why', 10);
    noSecrets(title, why, a.context, ...list(a.tags));
    const r = { id: newId('D'), kind: 'decision', title, why, context: a.context && a.context !== true ? String(a.context) : '', tags: list(a.tags), status: 'active', supersedes: '', by: me(), at: new Date().toISOString(), branch: git(['rev-parse', '--abbrev-ref', 'HEAD']) };
    if (a.supersedes) {
      const old = all.find((x) => x.id === a.supersedes);
      if (!old) die('--supersedes: no decision ' + a.supersedes);
      r.supersedes = old.id;
      putRecord('decisions', { ...old, status: 'superseded', supersededBy: r.id });
    }
    putRecord('decisions', r);
    console.log(`decision ${r.id} saved${r.supersedes ? ` (replaces ${r.supersedes})` : ''}. Commit .niyamsutra/data/events so the team sees it.`);
    return;
  }
  if (sub === 'show') { const r = all.find((x) => x.id === a._[2]); if (!r) die('no decision ' + a._[2]); console.log(JSON.stringify(r, null, 2)); return; }
  if (sub === 'redact') {
    humanOnly('decision redact');
    const id = a._[2];
    if (!all.some((x) => x.id === id)) die('no decision ' + id);
    const dir = path.join(DATA, 'events', 'decisions');
    let n = 0;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const p = path.join(dir, f), ev = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (ev.id !== id) continue;
      ev.record = { ...ev.record, title: '[redacted]', why: '[redacted]', context: '', tags: [], status: 'redacted' };
      fs.writeFileSync(p, JSON.stringify(ev, null, 2) + '\n'); n++;
    }
    console.log(`decision ${id} redacted in ${n} event file(s). Git history still holds the old text: rewrite history if it was a leak.`);
    return;
  }
  if (sub !== 'list') die('usage: decision add|list|show|redact');
  const rows = all.filter((r) => (a.all ? true : r.status === 'active') && (!a.tag || (r.tags || []).includes(a.tag))).sort((x, y) => (x.at < y.at ? 1 : -1));
  if (!rows.length) { console.log('no decisions yet. Add one: decision add --title "..." --why "..."'); return; }
  for (const r of rows) console.log(line(r, `[${r.status}] ${r.title}${(r.tags || []).length ? '  #' + r.tags.join(' #') : ''}\n      why: ${r.why}`));
}

function learn(a) {
  const sub = a._[1] || 'list';
  const all = readLedger('learnings', []);
  const live = all.filter((r) => r.status !== 'pruned' && r.status !== 'redacted');
  if (sub === 'stale') { // learnings that name files which no longer exist, or are older than --days (default 180): review, then learn prune <id>
    const days = Math.max(1, +a.days || 180), have = new Set(git(['ls-files']).split('\n'));
    const bad = live.filter((r) => (r.files || []).some((f) => !have.has(String(f).replace(/\\/g, '/'))) || (Date.now() - Date.parse(r.at)) / 86400000 > days);
    console.log(bad.length ? `${bad.length} learning(s) to review:\n` + bad.map((r) => `${r.id}  ${r.type}  ${r.text.slice(0, 90)}  [${(r.files || []).some((f) => !have.has(String(f).replace(/\\/g, '/'))) ? 'names a file that is gone' : 'older than ' + days + ' days'}]  -> learn prune ${r.id}`).join('\n') : `no stale learnings (${live.length} active)`);
    return;
  }
  if (sub === 'add') {
    const type = String(a.type || 'pattern');
    if (!['pattern', 'pitfall', 'preference'].includes(type)) die('--type must be pattern, pitfall or preference');
    const text = need(a.text, '--text', 10);
    noSecrets(text, ...list(a.files));
    const dup = live.find((r) => r.text.toLowerCase() === text.toLowerCase());
    if (dup) { console.log(`already known: ${dup.id}`); return; }
    const r = { id: newId('L'), kind: 'learning', type, text, files: list(a.files), status: 'active', by: me(), at: new Date().toISOString() };
    putRecord('learnings', r);
    console.log(`learning ${r.id} saved (${type}).`);
    return;
  }
  if (sub === 'list') {
    const rows = live.filter((r) => !a.type || r.type === a.type);
    if (!rows.length) { console.log('no learnings yet. learn add --type pitfall --text "..."'); return; }
    for (const r of rows) console.log(line(r, `[${r.type}] ${r.text}${r.files?.length ? '  (' + r.files.join(', ') + ')' : ''}`));
    return;
  }
  if (sub === 'search') {
    const words = a._.slice(2).map((w) => w.toLowerCase());
    if (!words.length) die('usage: learn search <words>');
    const rows = live.filter((r) => words.every((w) => (r.text + ' ' + (r.files || []).join(' ') + ' ' + r.type).toLowerCase().includes(w)));
    console.log(rows.length ? rows.map((r) => line(r, `[${r.type}] ${r.text}`)).join('\n') : 'nothing matches');
    return;
  }
  if (sub === 'prune') {
    const days = a.older && a.older !== true ? +a.older : 0;
    const seen = new Set();
    const drop = live.filter((r) => { const k = r.text.toLowerCase().replace(/\s+/g, ' '); const dupe = seen.has(k); seen.add(k); return (a.dup && dupe) || (days && Date.now() - Date.parse(r.at) > days * 864e5); });
    if (!a.dup && !days) die('usage: learn prune [--dup] [--older DAYS] [--yes]');
    console.log(`${drop.length} learning(s) would be pruned${a.yes ? '' : ' (add --yes to do it)'}`);
    if (a.yes) for (const r of drop) putRecord('learnings', { ...r, status: 'pruned' });
    return;
  }
  if (sub === 'export') {
    const md = '# Learnings\n\n' + ['pitfall', 'pattern', 'preference'].map((t) => `## ${t}s\n\n` + (live.filter((r) => r.type === t).map((r) => `- ${r.text}${r.files?.length ? ' (' + r.files.join(', ') + ')' : ''} - ${r.id}`).join('\n') || '- (none)')).join('\n\n') + '\n';
    if (a.out && a.out !== true) { write(safeOut(a.out), md); console.log('written ' + a.out); } else process.stdout.write(md);
    return;
  }
  if (sub === 'redact') {
    humanOnly('learn redact');
    const id = a._[2];
    if (!all.some((x) => x.id === id)) die('no learning ' + id);
    const dir = path.join(DATA, 'events', 'learnings');
    let n = 0;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) { const p = path.join(dir, f), ev = JSON.parse(fs.readFileSync(p, 'utf8')); if (ev.id !== id) continue; ev.record = { ...ev.record, text: '[redacted]', files: [], status: 'redacted' }; fs.writeFileSync(p, JSON.stringify(ev, null, 2) + '\n'); n++; }
    console.log(`learning ${id} redacted in ${n} event file(s).`);
    return;
  }
  die('usage: learn add|list|search|prune|stale|export|redact');
}

function context(a) {
  const sub = a._[1] || 'list';
  const dir = path.join(stateDir(), 'context');
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'main';
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']) || '(no git)';
  const f = (n) => path.join(dir, slug(n) + '.md');
  if (sub === 'save') {
    const name = a.name && a.name !== true ? String(a.name) : branch;
    const note = a.note && a.note !== true ? String(a.note) : '';
    noSecrets(note);
    const status = git(['status', '--short', '-uall']).split('\n').slice(0, 40).join('\n');
    const log = git(['log', '-5', '--format=%h %s']);
    let gate = ''; try { const g = JSON.parse(read(path.join(DATA, 'last-gate.json'))); gate = `last gate: ${g.verdict || g.result || JSON.stringify(g).slice(0, 80)}`; } catch { /* none */ }
    const open = readLedger('review-findings', []).filter((x) => x.status === 'open').length;
    const doc = `# Context: ${name}\nsaved ${new Date().toISOString()} by ${me()}\n\n- branch: ${branch}\n- HEAD: ${git(['rev-parse', '--short', 'HEAD'])}\n- open review findings: ${open}\n${gate ? '- ' + gate + '\n' : ''}\n## Note (where I stopped, what is next)\n${note || '(none)'}\n\n## Recent commits\n${log || '(none)'}\n\n## Uncommitted\n${status || '(clean)'}\n`;
    write(f(name), doc);
    console.log(`context saved: ${name}. Resume with: context restore ${slug(name)}`);
    return;
  }
  if (sub === 'list') { const fs2 = fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.md')) : []; console.log(fs2.length ? fs2.map((x) => '  ' + x.replace(/\.md$/, '')).join('\n') : 'no saved context. context save --note "where I stopped"'); return; }
  if (sub === 'restore') {
    const name = a._[2] || branch;
    if (!fs.existsSync(f(name))) die('no saved context named ' + slug(name) + '. See: context list');
    const t = read(f(name));
    console.log(t);
    const m = /- branch: (.+)/.exec(t);
    if (m && m[1] !== branch) console.log(`NOTE: this was saved on branch ${m[1]}; you are on ${branch}.`);
    return;
  }
  if (sub === 'diff') {
    const name = a._[2] || branch;
    if (!fs.existsSync(f(name))) die('no saved context named ' + slug(name) + '. See: context list');
    const t = read(f(name)), h = (/- HEAD: (\w+)/.exec(t) || [])[1] || '';
    const since = h ? git(['log', '--format=%h %s', h + '..HEAD']).split('\n').filter(Boolean) : [];
    const files = h ? git(['diff', '--name-only', h]).split('\n').filter(Boolean) : [];
    console.log(`Since context "${slug(name)}" was saved (HEAD ${h || 'unknown'}): ${since.length} new commit(s), ${files.length} file(s) differ.`);
    since.slice(0, 15).forEach((c) => console.log('  ' + c)); if (files.length) console.log('Files: ' + files.slice(0, 20).join(', '));
    const note = /## Note[^\n]*\n([\s\S]*?)\n\n##/.exec(t); if (note) console.log('Your note then: ' + note[1].trim());
    return;
  }
  if (sub === 'clear') { const n = a._[2]; if (n) fs.rmSync(f(n), { force: true }); else fs.rmSync(dir, { recursive: true, force: true }); console.log('cleared'); return; }
  die('usage: context save|list|restore|clear');
}

export const runDecision = (a) => decision({ ...a, _: ['decision', ...a._] });
export const runLearn = (a) => learn({ ...a, _: ['learn', ...a._] });
export const runContext = (a) => context({ ...a, _: ['context', ...a._] });
