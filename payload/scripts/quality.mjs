// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// 3C: did agent-authored work hold up after merge? Auto-detected from git + manual events.
import { config, commits, isAi, readLedger, putRecord, newId, die, git } from './lib.mjs';

export const MANUAL = ['qa_escape', 'uat_prod_escape', 'rework_ticket', 'regression_failure', 'security_post_merge', 'client_reported', 'reverted_merge', 'hotfix_after_merge'];
export const LABEL = { reverted_merge: 'Reverted merges', hotfix_after_merge: 'Hotfixes right after merge', qa_escape: 'Defects escaping to QA', uat_prod_escape: 'Defects escaping to UAT/production', rework_ticket: 'Rework tickets', regression_failure: 'Regression failures', security_post_merge: 'Security findings post-merge', client_reported: 'Client-reported issues' };

export function scan(days = 180) {
  const cfg = config();
  const all = commits(['--since', `${days} days ago`]);
  const agent = all.filter(isAi);
  const ev = [];
  for (const c of all) {
    const m = (c.subject + '\n' + c.body).match(/This reverts commit ([0-9a-f]{7,40})/i);
    const t = m && agent.find((x) => x.sha.startsWith(m[1].toLowerCase()));
    if (t) ev.push({ type: 'reverted_merge', ref: t.sha.slice(0, 8), at: c.date, note: c.subject, auto: true });
  }
  const win = (cfg.quality?.hotfixWindowDays ?? 7) * 864e5;
  for (const f of all.filter((c) => /^(fix|hotfix)(\(|:|!)/i.test(c.subject))) {
    const t = agent.find((x) => x.sha !== f.sha && new Date(f.date) - new Date(x.date) > 0 && new Date(f.date) - new Date(x.date) <= win && f.files.some((p) => x.files.includes(p)));
    if (t) ev.push({ type: 'hotfix_after_merge', ref: t.sha.slice(0, 8), at: f.date, note: f.subject, auto: true });
  }
  const since = Date.now() - days * 864e5;
  const manual = readLedger('quality-events').filter((e) => new Date(e.at) >= since);
  const events = [...ev, ...manual];
  const max = cfg.quality?.maxPer100 ?? 10;
  const rows = Object.keys(LABEL).map((k) => {
    const n = events.filter((e) => e.type === k).length;
    const rate = agent.length ? (n / agent.length) * 100 : 0;
    return { type: k, label: LABEL[k], count: n, per100: +rate.toFixed(1), status: n === 0 ? 'pass' : rate > max ? 'warn' : 'pass' };
  });
  return { days, agentCommits: agent.length, totalCommits: all.length, maxPer100: max, rows, events };
}

export async function run(a) {
  const sub = a._[0] || 'scan';
  if (sub === 'log') {
    if (!MANUAL.includes(a.type)) die(`--type one of: ${MANUAL.join(', ')}`);
    readLedger('quality-events'); // refuses to continue on a corrupt ledger
    putRecord('quality-events', { id: newId('Q'), type: a.type, ref: a.ref || a.commit || '', at: new Date().toISOString(), note: a.note || '', auto: false });
    console.log('logged ' + a.type);
    return;
  }
  const s = scan(+a.days || 180);
  console.log(`3C agent output quality - last ${s.days} days: ${s.agentCommits} agent commit(s) of ${s.totalCommits}`);
  for (const r of s.rows) console.log(`[${r.status.toUpperCase()}] ${r.label}: ${r.count} (${r.per100} per 100 agent commits)`);
  console.log('Note: git detection is an approximation (matches files + time window). Log QA/UAT/client issues with: quality log --type <t> --ref KEY-1');
}
