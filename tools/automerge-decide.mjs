// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Arm GitHub auto-merge for low-risk pull requests. Anything unsure stays open.
// Runs from the base branch (never the PR's code). Env: AUTOMERGE_ENABLED REPO PR SHA GH_TOKEN
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { requiresGate } from './verify-ruleset.mjs';

const BOT = 'dependabot[bot]';
const TRUSTED = ['shahvatsalofficial', 'vatsalshah-ai'];
const GATE_LOGIC = /^(\.github\/|action\.yml$|tools\/(check-|gate|automerge|apply-ruleset|verify-ruleset|secret-scan))/;
const MARK = '<!-- automerge-hold -->';

const out = (action, reason, quiet = false) => ({ action, reason, quiet });

// every dependency in Dependabot's own commit metadata must say patch or minor
function smallUpdate(commits) {
  if (!commits?.length || !commits.every((c) => c.author?.login === BOT && c.commit?.verification?.verified)) return false;
  return commits.every(({ commit: { message } }) => {
    const names = message.match(/^- dependency-name:/gm)?.length || 0;
    return names > 0 && names === (message.match(/^ {2}update-type: ["']?version-update:semver-(patch|minor)["']?\s*$/gm)?.length || 0);
  });
}

export function decide({ enabled, rules, pr }) {
  if (enabled !== 'true') return out('hold', 'AUTOMERGE_ENABLED is not true', true);
  if (pr.fork !== false) return out('ignore', 'pull request from a fork');
  if (pr.author !== BOT && !TRUSTED.includes(pr.author)) return out('ignore', 'author is not trusted');
  if (pr.base !== 'main' || pr.draft) return out('ignore', 'draft, or not for main');
  if (pr.author !== BOT && !pr.labels?.includes('automerge')) return out('ignore', 'no automerge label');
  if (!requiresGate(rules)) return out('hold', 'the live rules of main do not show that "gate" is required', true);
  if (!pr.files?.length || pr.files.length !== pr.changedFiles) return out('hold', 'the list of changed files is incomplete');
  if (pr.versionChanged !== false) return out('hold', 'the release version changes, or cannot be read (publishing cannot be undone)');
  if (pr.author === BOT) return smallUpdate(pr.commits) ? out('merge', 'patch or minor update') : out('hold', 'major or unknown update, or commits not made by Dependabot');
  const touched = (f) => [f.filename, f.previous_filename].filter(Boolean);
  if (pr.files.some((f) => touched(f).some((n) => GATE_LOGIC.test(n)))) return out('hold', 'changes .github/ or the gate logic');
  if (pr.files.some((f) => touched(f).some((n) => n.startsWith('tests/')) && (['removed', 'renamed'].includes(f.status) || f.deletions > f.additions))) return out('hold', 'removes tests');
  return out('merge', 'trusted author with the automerge label');
}

function gh(args) {
  const r = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(r.stderr || 'gh failed');
  return r.stdout;
}

// `cli` runs gh and returns its output, throwing on failure
export function run(cli, env) {
  const { REPO: repo, PR: n, SHA: sha, AUTOMERGE_ENABLED: enabled } = env;
  if (enabled !== 'true') return out('hold', 'AUTOMERGE_ENABLED is not true', true);
  const json = (p) => JSON.parse(cli(['api', p]));
  const list = (p) => JSON.parse(cli(['api', '--paginate', '--slurp', p])).flat();
  const tryRead = (fn) => { try { return fn(); } catch { return null; } };

  const live = json(`repos/${repo}/pulls/${n}`);
  if (live.head.sha !== sha) return out('ignore', 'a newer commit has its own run', true);
  const version = (file, ref) => {
    const text = Buffer.from(json(`repos/${repo}/contents/${file}?ref=${ref}`).content, 'base64').toString('utf8');
    return file === 'package.json' ? JSON.parse(text).version : text.trim();
  };
  const result = decide({
    enabled,
    rules: tryRead(() => json(`repos/${repo}/rules/branches/main`)),
    pr: {
      author: live.user?.login,
      fork: live.head.repo?.full_name !== repo,
      draft: live.draft,
      base: live.base.ref,
      labels: live.labels.map((l) => l.name),
      changedFiles: live.changed_files,
      files: tryRead(() => list(`repos/${repo}/pulls/${n}/files?per_page=100`)),
      commits: tryRead(() => list(`repos/${repo}/pulls/${n}/commits?per_page=100`)),
      versionChanged: tryRead(() => ['package.json', 'payload/VERSION'].some((f) => version(f, live.base.sha) !== version(f, sha))),
    },
  });
  if (result.quiet) return result;

  const hold = (reason) => {
    cli(['api', '-X', 'POST', `repos/${repo}/issues/${n}/labels`, '-f', 'labels[]=needs-attention']);
    if (!list(`repos/${repo}/issues/${n}/comments?per_page=100`).some((c) => c.body?.includes(MARK))) {
      cli(['api', '-X', 'POST', `repos/${repo}/issues/${n}/comments`, '-f', `body=${MARK}\nNot merged automatically: ${reason}.`]);
    }
  };
  if (result.action === 'merge') {
    try {
      cli(['pr', 'merge', String(n), '--repo', repo, '--auto', '--squash', '--match-head-commit', sha]);
      return result;
    } catch (e) {
      const failed = out('hold', `GitHub refused auto-merge: ${e.message.trim().split('\n')[0]}`);
      hold(failed.reason);
      return failed;
    }
  }
  // an earlier run may have armed auto-merge; disarm before leaving the pull request open
  if (live.auto_merge) cli(['pr', 'merge', String(n), '--repo', repo, '--disable-auto']);
  if (result.action === 'hold') hold(result.reason);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { action, reason } = run(gh, process.env);
  console.log(`automerge: ${action} (${reason})`);
}
