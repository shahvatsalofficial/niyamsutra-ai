// Every workflow job has a timeout, and no write permission outside the list below.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';

const WRITE = {
  'gate.yml health': ['contents', 'issues', 'pull-requests'], // red main: one issue, one revert pull request
  'catch-up.yml catch-up': ['actions'], // starts the push workflows after a bot merge
  'release.yml smoke': ['issues'], // reports a release that does not install
  'automerge.yml automerge': ['contents', 'pull-requests'],
  'ruleset.yml verify': ['issues'],
  'codeql.yml analyze': ['security-events'],
  'pages.yml deploy': ['pages', 'id-token'],
  'release.yml release': ['contents', 'id-token'],
  'repo-meta.yml compare': ['issues'],
  'scorecard.yml analysis': ['security-events', 'id-token'],
  'security.yml zizmor': ['security-events'],
};
// shortcut: pages.yml was owned by another change; drop this once its job has timeout-minutes.
const NO_TIMEOUT = [];

function problems(file, text) {
  const out = [];
  const [head, body = ''] = text.replace(/\r/g, '').replace(/^\s*#.*\n/gm, '').split(/^jobs:.*$/m);
  if (!/^permissions:/m.test(head)) out.push(`${file}: no top-level permissions`);
  if (/write/.test(head.match(/^permissions:.*(\n[ \t]+.*)*/m)?.[0] || '')) out.push(`${file}: top-level write permission`);
  for (const job of body.split(/^(?=  [\w-]+:\s*$)/m).filter((x) => /^  [\w-]+:/.test(x))) {
    const at = `${file} ${job.match(/[\w-]+/)[0]}`;
    if (!/^    timeout-minutes: \d+/m.test(job) && !/^    uses:/m.test(job) && !NO_TIMEOUT.includes(at)) out.push(`${at}: no timeout`);
    const perm = job.match(/^    permissions:.*(\n      .*)*/m)?.[0] || '';
    if (/write-all/.test(perm)) out.push(`${at}: write-all`);
    for (const [, k] of perm.matchAll(/([\w-]+):\s*write\b/g)) if (!WRITE[at]?.includes(k)) out.push(`${at}: ${k}: write is not on the allow list`);
  }
  return out;
}
const dir = path.join(root, '.github/workflows');
for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
  const found = problems(f, fs.readFileSync(path.join(dir, f), 'utf8') + (planted ? '\n  planted:\n    runs-on: x\n' : ''));
  ok(!found.length, found.join('; '));
}
ok(problems('x.yml', 'permissions:\n  contents: read\njobs:\n  a:\n    timeout-minutes: 1\n    permissions:\n      contents: write\n').length === 1, 'an unlisted write is reported');
done('workflow-limits');
