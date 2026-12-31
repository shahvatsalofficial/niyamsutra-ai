// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// 1C / 3A: work artifacts from templates, lint, and push to Jira / Redmine.
import fs from 'node:fs';
import path from 'node:path';
import { ARTIFACTS, SRC, config, read, write, walk, parseFM, setFM, slug, today, rel, die, currentBranch, ticketOf, git } from './lib.mjs';
import { netFetch } from './net.mjs';

// kind: issue = creates a tracker item, comment = posts to the ticket, worklog = time entry
export const TYPES = {
  epic: ['business-analyst', 'issue', 'Epic'], story: ['business-analyst', 'issue', 'Story'],
  'acceptance-criteria': ['business-analyst', 'comment'], task: ['developer', 'issue', 'Task'],
  subtask: ['developer', 'issue', 'Sub-task'], defect: ['qa', 'issue', 'Bug'],
  'change-request': ['business-analyst', 'issue', 'Task'], 'test-case': ['qa', 'issue', 'Task'],
  estimate: ['developer', 'comment'], worklog: ['developer', 'worklog'], standup: ['developer', 'comment'],
  'release-notes': ['documentation', 'comment'], requirements: ['business-analyst', 'comment'],
  'tech-design': ['architect', 'comment'], adr: ['architect', 'comment'], 'api-contract': ['architect', 'comment'],
  'impl-plan': ['developer', 'comment'], 'test-plan': ['qa', 'comment'], 'review-notes': ['reviewer', 'comment'],
  'tech-doc': ['documentation', 'comment'], 'constitution-check': ['reviewer', 'comment'],
  spec: ['business-analyst', 'comment'], 'design-doc': ['business-analyst', 'comment'], 'plan-review': ['architect', 'comment'],
  'qa-report': ['qa', 'comment'], 'canary-report': ['qa', 'comment'], 'benchmark-report': ['developer', 'comment'], 'deploy-plan': ['architect', 'comment'],
  'design-review': ['reviewer', 'comment'], 'eval-plan': ['architect', 'comment'], 'threat-model': ['architect', 'comment'],
};

const PLACEHOLDER = /^(tbd|todo|xxx|\.\.\.|-+|n\/a n\/a|fill|filled in\.?)$/i;

export function lint(file) {
  const text = read(file);
  const { fm, body } = parseFM(text);
  const errs = [];
  if (!TYPES[fm.type]) return [`unknown type "${fm.type}"`];
  if (/<FILL|\{\{/.test(text)) errs.push('unfilled placeholders (<FILL...> or {{...}})');
  for (const k of ['title', 'role', 'produced_by', 'status']) if (!fm[k]) errs.push(`front matter "${k}" empty`);
  const tpl = read(path.join(SRC, 'templates', fm.type + '.md'));
  const lines = body.split(/\r?\n/);
  const at = {};
  lines.forEach((l, i) => { if (/^## /.test(l)) at[l.trim()] = i; });
  for (const h of (tpl.match(/^## .+$/gm) || []).map((s) => s.trim())) {
    if (!(h in at)) { errs.push(`missing section "${h}"`); continue; }
    const next = lines.findIndex((l, i) => i > at[h] && /^## /.test(l));
    const section = lines.slice(at[h] + 1, next < 0 ? undefined : next).join('\n').trim();
    if (section.length < 8 || PLACEHOLDER.test(section)) errs.push(`empty or placeholder section "${h}"`);
  }
  return errs;
}

export function lintArtifacts(ticket) {
  const files = walk(path.join(ARTIFACTS, ticket)).filter((f) => f.endsWith('.md'));
  const invalid = [], drafts = [], types = [];
  for (const f of files) {
    const e = lint(f);
    const fm = parseFM(read(f)).fm;
    types.push(fm.type);
    if (e.length) invalid.push(`${rel(f)}: ${e.join(', ')}`);
    if (fm.status !== 'approved') drafts.push(path.basename(f));
  }
  return { total: files.length, invalid, drafts, types };
}

const ticketRe = () => new RegExp('^(?:' + (config().tracker?.ticketPattern || '[A-Z][A-Z0-9]+-[0-9]+') + ')$');

function create(a) {
  const type = a.type;
  if (!TYPES[type]) die(`--type must be one of: ${Object.keys(TYPES).join(', ')}`);
  if (!a.title || String(a.title).length < 3) die('--title is required (3+ characters)');
  const ticket = String(a.ticket || ticketOf(currentBranch()) || '');
  if (ticket && !ticketRe().test(ticket)) die(`--ticket "${ticket}" does not match tracker.ticketPattern (${config().tracker?.ticketPattern}). No path characters allowed.`);
  const tpl = read(path.join(SRC, 'templates', type + '.md'));
  if (!tpl) die(`template missing: .niyamsutra/src/templates/${type}.md`);
  const vars = { id: `${type}-${ticket || 'NA'}-${slug(a.title)}`, ticket, title: String(a.title).replace(/[\r\n]+/g, ' '), role: TYPES[type][0], producer: String(a.by || 'ai-tool').replace(/[\r\n]+/g, ' '), date: today() };
  const text = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
  const file = path.join(ARTIFACTS, ticket || '_unlinked', `${type}-${slug(a.title)}.md`);
  if (!file.startsWith(ARTIFACTS + path.sep)) die('artifact path escapes .niyamsutra/artifacts');
  if (fs.existsSync(file)) die(`exists: ${rel(file)}`);
  write(file, text);
  console.log(`Created ${rel(file)}\nNow ask the ${TYPES[type][0]} agent to fill every <FILL> section, then: niyamsutra artifact lint, and the HUMAN runs: niyamsutra approve artifact --file ${rel(file)} --reviewer "Name"`);
}

function list() {
  const rows = walk(ARTIFACTS).filter((f) => f.endsWith('.md')).map((f) => { const { fm } = parseFM(read(f)); return `${(fm.status || '?').padEnd(9)} ${(fm.type || '?').padEnd(18)} ${fm.tracker_ref ? '[' + fm.tracker_ref + '] ' : ''}${rel(f)}`; });
  console.log(rows.join('\n') || 'no artifacts yet');
}

async function push(a) {
  const file = a.file || a._[1];
  if (!file || !fs.existsSync(file)) die('usage: artifact push <file> [--yes] [--allow-draft] [--force]');
  const errs = lint(file);
  if (errs.length) die('lint failed: ' + errs.join('; '));
  const text = read(file);
  const { fm, body } = parseFM(text);
  if (fm.status !== 'approved' && !a['allow-draft']) die('artifact is not approved by a human yet (status: ' + fm.status + '). Approve it first, or pass --allow-draft to log a draft knowingly.');
  if (fm.tracker_ref && !a.force) die(`already logged as ${fm.tracker_ref}; pushing again would create a duplicate (worklogs: duplicate time). Use --force only if you really mean it.`);
  const [, kind, jiraType] = TYPES[fm.type];
  const tr = config().tracker || {};
  if (!['jira', 'redmine'].includes(tr.kind)) die('set tracker.kind (jira|redmine), baseUrl, projectKey in .niyamsutra/niyamsutra.config.json');
  let u;
  try { u = new URL(tr.baseUrl); } catch { die('tracker.baseUrl is not a valid URL'); }
  if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) die('tracker.baseUrl must be https');
  if (tr.allowedHosts?.length && !tr.allowedHosts.includes(u.hostname)) die(`tracker host ${u.hostname} is not in tracker.allowedHosts (${tr.allowedHosts.join(', ')}). The token would be sent there.`);
  if (fm.ticket && !ticketRe().test(fm.ticket)) die('ticket in front matter does not match tracker.ticketPattern');
  for (const ref of ['origin/main', 'origin/master', 'main', 'master']) { // the token must not follow a baseUrl that this branch changed
    let bh = '';
    try { bh = new URL(JSON.parse(git(['show', `${ref}:.niyamsutra/niyamsutra.config.json`])).tracker?.baseUrl).hostname; } catch { continue; }
    if (bh && bh !== u.hostname && !tr.allowedHosts?.includes(u.hostname) && !a['new-host']) die(`tracker host differs from ${ref} (${bh} -> ${u.hostname}). A pull request could be redirecting the token. If this is intended: add the host to tracker.allowedHosts or pass --new-host.`);
    break;
  }
  const base = tr.baseUrl.replace(/\/$/, '');
  const jira = tr.kind === 'jira';
  const T = encodeURIComponent(fm.ticket || '');
  let req;
  if (kind === 'issue') {
    req = jira
      ? { url: `${base}/rest/api/2/issue`, method: 'POST', body: { fields: { project: { key: tr.projectKey }, summary: fm.title, description: body.trim(), issuetype: { name: jiraType }, labels: ['niyamsutra', 'ai-generated'], ...(jiraType === 'Sub-task' && fm.ticket ? { parent: { key: fm.ticket } } : {}) } } }
      : { url: `${base}/issues.json`, method: 'POST', body: { issue: { project_id: tr.projectKey, subject: fm.title, description: body.trim() } } };
  } else if (!fm.ticket) die('this artifact needs a ticket (front matter "ticket")');
  else if (kind === 'comment') {
    const txt = `*${fm.type}: ${fm.title}* (by ${fm.produced_by}${fm.approved_by ? ', approved by ' + fm.approved_by : ''})\n\n${body.trim()}`;
    req = jira ? { url: `${base}/rest/api/2/issue/${T}/comment`, method: 'POST', body: { body: txt } }
      : { url: `${base}/issues/${T}.json`, method: 'PUT', body: { issue: { notes: txt } } };
  } else {
    const hours = parseFloat(fm.hours);
    if (!(hours > 0 && hours <= 24)) die('worklog needs front matter hours between 0 and 24');
    const comment = body.replace(/^#.*$/gm, '').trim().slice(0, 500);
    req = jira ? { url: `${base}/rest/api/2/issue/${T}/worklog`, method: 'POST', body: { timeSpentSeconds: Math.round(hours * 3600), comment, started: `${fm.date || today()}T09:00:00.000+0000` } }
      : { url: `${base}/time_entries.json`, method: 'POST', body: { time_entry: { issue_id: fm.ticket, hours, comments: comment, spent_on: fm.date || today() } } };
  }
  if (!a.yes) { console.log(`DRY RUN (add --yes to send; the token goes to ${u.hostname}):\n` + JSON.stringify(req, null, 2)); return; }
  const token = process.env.NIYAMSUTRA_TRACKER_TOKEN;
  if (!token) die('set env NIYAMSUTRA_TRACKER_TOKEN (and NIYAMSUTRA_TRACKER_USER for Jira). Never commit them.');
  if (jira && !process.env.NIYAMSUTRA_TRACKER_USER) die('Jira needs env NIYAMSUTRA_TRACKER_USER (your account email)');
  const auth = jira ? { Authorization: 'Basic ' + Buffer.from(`${process.env.NIYAMSUTRA_TRACKER_USER}:${token}`).toString('base64') } : { 'X-Redmine-API-Key': token };
  const r = await netFetch(req.url, { method: req.method, headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify(req.body), redirect: 'error' }, { kind: 'tracker-push', bytes: JSON.stringify(req.body).length, why: 'niyamsutra artifact push' });
  const raw = await r.text();
  if (!r.ok) die(`tracker said ${r.status}: ${raw.slice(0, 300)}`);
  let j = {}; try { j = JSON.parse(raw); } catch { /* empty body on PUT */ }
  const ref = j.key || j.issue?.id || j.id || fm.ticket;
  write(file, setFM(text, 'tracker_ref', String(ref)));
  console.log(`Pushed -> ${ref}`);
}

export async function run(a) {
  const sub = a._[0];
  if (sub === 'new') return create(a);
  if (sub === 'list') return list();
  if (sub === 'push') return push(a);
  if (sub === 'lint') {
    const files = a.file ? [a.file] : walk(ARTIFACTS).filter((f) => f.endsWith('.md'));
    let bad = 0;
    for (const f of files) { const e = lint(f); if (e.length) { bad++; console.log(`[FAIL] ${rel(path.resolve(f))}: ${e.join('; ')}`); } }
    console.log(bad ? `${bad} of ${files.length} artifact(s) invalid` : `${files.length} artifact(s) valid`);
    process.exitCode = bad ? 1 : 0;
    return;
  }
  console.log('usage: artifact new --type <t> --title "..." [--ticket K-1] [--by claude-code] | lint [--file f] | list | push <file> [--yes] [--allow-draft] [--force]\ntypes: ' + Object.keys(TYPES).join(', '));
}
