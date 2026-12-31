// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Where does the code live and what does that platform already enforce? Facts come from (1) what you declared (`niyamsutra setup`),
// (2) what the GitHub / GitLab CLI can read, (3) CI files in the repo. Anything unknown is reported as UNKNOWN and asked about,
// never guessed as "missing".
import { spawnSync } from 'node:child_process';
import { config, git, ciText } from './lib.mjs';
import { allow } from './net.mjs';

export const PLATFORMS = {
  github: { label: 'GitHub', plans: { free: 'GitHub Free', team: 'GitHub Team', 'enterprise-cloud': 'GitHub Enterprise Cloud', 'enterprise-server': 'GitHub Enterprise Server (self-hosted)' } },
  gitlab: { label: 'GitLab', plans: { free: 'GitLab Free', premium: 'GitLab Premium', ultimate: 'GitLab Ultimate', 'self-managed': 'GitLab self-managed' } },
  azure: { label: 'Azure DevOps', plans: { cloud: 'Azure DevOps Services', server: 'Azure DevOps Server' } },
  bitbucket: { label: 'Bitbucket', plans: { cloud: 'Bitbucket Cloud', 'data-center': 'Bitbucket Data Center' } },
  other: { label: 'Other / self-hosted Git', plans: {} },
  none: { label: 'No remote yet', plans: {} },
};
// what the scan wants to know; `declare` flags use these keys
export const FACTS = {
  branchProtection: 'Protected branches / rulesets that require pull requests with reviews',
  requiredChecks: 'Required status checks before merge',
  commitRules: 'Server-side commit-message / branch-name rules (rulesets, push rules, pre-receive hooks)',
  secretScanning: 'Platform secret scanning / push protection',
  codeScanning: 'Platform code scanning / SAST (CodeQL, GitLab SAST, ...)',
  dependencyScanning: 'Platform dependency alerts / dependency review',
  ci: 'A CI pipeline runs for this repository (in the repo or defined centrally)',
};

// every call that leaves through gh or glab is recorded, and offline mode stops it
const tool = (name, args) => { if (args[0] === 'api') { const i = args.indexOf('--hostname'); try { allow('https://' + (i < 0 ? (name === 'gh' ? 'github.com' : 'gitlab.com') : args[i + 1]), { kind: name, why: `${name} api` }); } catch { return { ok: false }; } } const r = spawnSync(name, args, { encoding: 'utf8' }); return r.error ? { ok: false, missing: true } : { ok: r.status === 0, out: r.stdout || '', err: r.stderr || '' }; };
const json = (name, args) => { const r = tool(name, args); if (!r.ok) return { ok: false, missing: r.missing }; try { return { ok: true, json: JSON.parse(r.out || 'null') }; } catch { return { ok: r.ok, json: null }; } };

function remoteInfo() {
  const raw = git(['remote', 'get-url', 'origin']);
  const url = raw.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/]*@/i, (m, p) => p); // never keep embedded credentials (up to the LAST @ before the path)
  const m = url.match(/^(?:https?:\/\/|ssh:\/\/|git@)([^/:]+)[/:](.+?)(?:\.git)?\/?$/);
  const host = m ? m[1] : '';
  const repo = m ? (/^ssh:/i.test(url) ? m[2].replace(/^\d+\//, '') : m[2]) : ''; // ssh://host:2222/group/repo has a port
  const kind = /github/i.test(host) ? 'github' : /gitlab/i.test(host) ? 'gitlab' : /dev\.azure|visualstudio/i.test(host) ? 'azure' : /bitbucket/i.test(host) ? 'bitbucket' : host ? 'other' : 'none';
  return { url, host, repo, kind };
}

export function probe({ noCli = false } = {}) {
  const cfg = config().platform || {};
  const r = remoteInfo();
  const kind = cfg.kind || r.kind;
  let plan = cfg.plan || '';
  const facts = {};
  const set = (k, value, source, note = '') => { facts[k] = { value, source, note }; };
  for (const k of Object.keys(FACTS)) set(k, null, 'unknown');
  const cli = { used: '', note: '' };

  if (kind === 'github' && !noCli) {
    const m = r.repo.match(/^([^/]+)\/([^/]+)$/);
    const gh = (p, ...a) => json('gh', ['api', ...(r.host && r.host !== 'github.com' ? ['--hostname', r.host] : []), p, ...a]);
    const rp = m ? gh(`repos/${m[1]}/${m[2]}`) : { ok: false };
    if (rp.missing) cli.note = 'GitHub CLI (gh) is not installed: nothing could be read from GitHub';
    else if (!rp.ok) cli.note = 'GitHub CLI is installed but could not read this repository (not logged in? run: gh auth login)';
    else if (rp.json) {
      cli.used = 'gh';
      const repo = rp.json, def = repo.default_branch || 'main', sa = repo.security_and_analysis || {};
      if (!plan) plan = r.host && r.host !== 'github.com' ? 'enterprise-server' : repo.private === false ? 'free' : '';
      cli.visibility = repo.private ? 'private' : 'public';
      if (sa.secret_scanning) set('secretScanning', sa.secret_scanning.status === 'enabled', 'detected', 'repository security settings' + (sa.secret_scanning_push_protection?.status === 'enabled' ? ' (push protection on)' : ''));
      if (sa.dependabot_security_updates) set('dependencyScanning', sa.dependabot_security_updates.status === 'enabled', 'detected', 'Dependabot security updates');
      const rules = gh(`repos/${m[1]}/${m[2]}/rules/branches/${def}`); // effective rules incl. organisation / enterprise rulesets
      if (rules.ok && Array.isArray(rules.json)) {
        const types = new Set(rules.json.map((x) => x.type));
        set('branchProtection', types.has('pull_request'), 'detected', 'rulesets for ' + def + (types.size ? ': ' + [...types].join(', ') : ': none'));
        set('requiredChecks', types.has('required_status_checks'), 'detected', 'rulesets');
        set('commitRules', ['commit_message_pattern', 'branch_name_pattern', 'commit_author_email_pattern'].some((t) => types.has(t)), 'detected', 'rulesets');
        if (types.has('workflows')) set('ci', true, 'detected', 'required workflows from a ruleset (defined centrally)');
        if (types.has('code_scanning')) set('codeScanning', true, 'detected', 'ruleset requires code scanning');
      }
      const bp = gh(`repos/${m[1]}/${m[2]}/branches/${def}/protection`);
      if (bp.ok && bp.json) { facts.branchProtection = { value: true, source: 'detected', note: 'classic branch protection' + (bp.json.required_pull_request_reviews ? ' with required reviews' : '') }; if (bp.json.required_status_checks) set('requiredChecks', true, 'detected', 'classic branch protection'); }
      else if (facts.branchProtection.value === null && bp.err !== undefined) { /* keep unknown */ }
      const wf = gh(`repos/${m[1]}/${m[2]}/actions/workflows`);
      if (wf.ok && wf.json) { if ((wf.json.total_count || 0) > 0) set('ci', true, 'detected', `${wf.json.total_count} workflow(s) known to GitHub Actions`); /* zero workflows does NOT mean no CI: Jenkins, Azure Pipelines, CircleCI ... */ if ((wf.json.workflows || []).some((w) => /codeql|code.?scan/i.test(w.name + w.path))) set('codeScanning', true, 'detected', 'a CodeQL workflow exists'); }
      const cs = gh(`repos/${m[1]}/${m[2]}/code-scanning/default-setup`);
      if (cs.ok && cs.json && cs.json.state) set('codeScanning', cs.json.state === 'configured', 'detected', 'code scanning default setup: ' + cs.json.state);
      const va = tool('gh', ['api', ...(r.host && r.host !== 'github.com' ? ['--hostname', r.host] : []), `repos/${m[1]}/${m[2]}/vulnerability-alerts`]);
      if (va.ok) set('dependencyScanning', true, 'detected', 'Dependabot alerts enabled');
    }
  } else if (kind === 'gitlab' && !noCli) {
    const path = encodeURIComponent(r.repo);
    const hn = r.host && r.host !== 'gitlab.com' ? ['--hostname', r.host] : [];
    const pb = json('glab', ['api', ...hn, `projects/${path}/protected_branches`]);
    if (pb.missing) cli.note = 'GitLab CLI (glab) is not installed: nothing could be read from GitLab';
    else if (pb.ok && Array.isArray(pb.json)) { cli.used = 'glab'; const locked = pb.json.some((b) => (b.push_access_levels || []).length && b.push_access_levels.every((l) => l.access_level === 0)); if (locked) set('branchProtection', true, 'detected', 'a protected branch allows no direct push (merge requests only; best effort)'); else if (pb.json.length) facts.branchProtection.note = 'protected branches exist but direct pushes may be allowed: confirm approvals/merge requests with setup --declare=branchProtection'; const pr = json('glab', ['api', ...hn, `projects/${path}/push_rule`]); if (pr.ok && pr.json) set('commitRules', !!(pr.json.commit_message_regex || pr.json.branch_name_regex), 'detected', 'push rules (best effort)'); }
    else cli.note = 'GitLab CLI could not read this project (not logged in? run: glab auth login)';
  }

  // CI text in the repo adds evidence for any platform
  const ci = ciText();
  if (ci.files.length) { if (facts.ci.value !== true) set('ci', true, 'detected', 'CI files in the repository: ' + ci.files.slice(0, 3).join(', ')); }
  if (/gitleaks|trufflehog|secret.?detection|Security\/Secret-Detection/i.test(ci.text) && facts.secretScanning.value !== true) set('secretScanning', true, 'detected', 'a secret scan runs in CI');
  if (/codeql|semgrep|Security\/SAST|sonar|snyk code/i.test(ci.text) && facts.codeScanning.value !== true) set('codeScanning', true, 'detected', 'a SAST scan runs in CI');
  if (/dependency-review|osv-scanner|trivy|Security\/Dependency-Scanning|npm audit|snyk|dependabot/i.test(ci.text) && facts.dependencyScanning.value !== true) set('dependencyScanning', true, 'detected', 'a dependency scan runs in CI');

  // your answers fill what could not be detected (detected facts win; a conflict is shown)
  for (const [k, v] of Object.entries(cfg.declared || {})) {
    if (!(k in FACTS)) continue;
    if (facts[k].value === null) set(k, !!v, 'declared', 'declared by you in `niyamsutra setup` (not verified)');
    else if (facts[k].value !== !!v) facts[k].note += ` | you declared ${!!v}, detected ${facts[k].value}: detection wins`;
  }
  if (cfg.ciLocation === 'central' && facts.ci.value !== true) set('ci', true, 'declared', 'declared by you: CI is defined centrally (outside this repository)');
  if (cfg.ciLocation === 'none') set('ci', false, 'declared', 'declared by you: no CI');

  const configured = !!(cfg.kind || cfg.plan || Object.keys(cfg.declared || {}).length || cfg.ciLocation);
  const unknown = Object.entries(facts).filter(([, f]) => f.value === null).map(([k]) => k);
  return { kind, kindLabel: PLATFORMS[kind]?.label || kind, plan, planLabel: PLATFORMS[kind]?.plans?.[plan] || plan || 'unknown', host: r.host, repo: r.repo, url: r.url, configured, declared: !!configured, cli, facts, unknown, visibility: cli.visibility || '' };
}
