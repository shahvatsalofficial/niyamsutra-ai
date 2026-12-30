// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Stable ids and help for block and failure messages. tag() is the one place that adds the id; `explain` reads the same text offline.
import { RULES } from './secret-rules.mjs';

export const PAGE = '18-error-help';
export const HEADING = 'Error help by message id';
const URL_BASE = `https://shahvatsalofficial.github.io/niyamsutra-ai/niyamsutra/html/${PAGE}.html`;
const NS = 'node .niyamsutra/scripts/niyamsutra.mjs';

// win / linux: the fix in PowerShell or cmd, and in a Linux shell. One string when both are the same.
const e = (id, re, message, why, win, linux = win) => ({ id, re, message, why, win, linux });
const gate = (check, message, why, fix) => ({ ...e('NS-GATE-' + check.toUpperCase(), null, message, why, fix), gate: check });

// order matters: the first match wins, so specific entries come before the general ones
export const ENTRIES = [
  e('NS-HUMAN-ONLY', /records a HUMAN decision/, '... records a HUMAN decision and cannot run in an AI agent shell', 'Approvals and other decisions must come from a person, so an agent shell is refused.', 'A person opens their own PowerShell or cmd window (not the AI tool) and runs the command there. In Git Bash put winpty in front.', 'A person opens their own terminal (not the AI tool) and runs the command there.'),
  e('NS-HUMAN-TERMINAL', /needs a real terminal/, 'approve needs a real terminal (hitl.requireTerminal is on)', 'The approval asks you to type a code, which needs an interactive terminal.', 'Run it in PowerShell or cmd; in Git Bash use winpty.', 'Run it in an interactive shell, not through a pipe or a script.'),
  e('NS-HUMAN-CONFIRM', /not confirmed, nothing was recorded/, 'not confirmed, nothing was recorded', 'The typed confirmation did not match.', 'Run the command again and type exactly the code shown.'),
  e('NS-HUMAN-NAME', /reviewer must be|is not in hitl\.reviewers/, 'reviewer must be a named human', 'An approval records the full name of an allowed person, never a tool or bot name.', `Run again with --reviewer "First Last", or set git config user.name. If hitl.reviewers is set, ask the lead to add the name.`),
  e('NS-HOOK-COMMIT-MSG', /commit message must match/, 'commit message must match ...', 'The commit subject does not follow the configured pattern.', 'git commit -m "feat(scope): what changed"'),
  e('NS-HOOK-FROZEN', /this commit changes files outside/, 'frozen: this commit changes files outside <folder>', 'A freeze limits edits to one folder and the commit touches others.', 'Unstage them (git restore --staged <file>), or a person runs: ' + NS + ' guard unfreeze'),
  e('NS-PUSH-BRANCH', /gate checks the CHECKED-OUT branch/, 'you are pushing <ref> but the gate checks the CHECKED-OUT branch', 'The gate can only judge the files of the branch you have checked out.', 'git switch <branch>, then git push'),
  e('NS-PUSH-GENERATED', /auto-updated but are not committed/, 'docs/rules were auto-updated but are not committed', 'The hook regenerated files and they are not part of the push yet.', 'git add the listed files, git commit, git push'),
  e('NS-PUSH-REDACT', /possible personal-data \/ secret item/, 'redact: N possible personal-data / secret item(s) in this branch', 'redact.block is on and the branch adds text that looks personal or secret.', NS + ' redact --base, remove each item, commit again. Rotate any real secret.'),
  e('NS-PUSH-REPORT', /report is required|push blocked - the gate report/, 'push blocked: the gate report is required and must be fresh', 'A push needs a committed gate report for the current commit with no FAIL.', `${NS} gate, then: git add .niyamsutra/reports; git commit -m "chore: update NiyamSutra report"`),
  e('NS-HOOK-PROTECTED', /is a NiyamSutra control|is evidence or a|not editable from the shell/, '<path> is a NiyamSutra control: an agent may read it but not change it', 'Config, evidence, kit scripts and hook settings are what hold the agent to the rules.', 'A person makes the change in their own editor and has it reviewed in a pull request. The agent uses the niyamsutra commands.'),
  e('NS-HOOK-BYPASS', /--no-verify|git commit -n skips|disabling hooks|git hooks path|bypasses the controls|NIYAMSUTRA_HUMAN is for/, '--no-verify is not allowed. Fix the cause, do not bypass hooks', 'The command would skip the hooks, the review or the human check.', 'Run the command without the bypass and fix what the hook reports.'),
  e('NS-HOOK-HIDDEN', /inside a niyamsutra command|through node -e/, 'shell variables / substitution inside a niyamsutra command are not allowed', 'The guard must be able to read which command runs.', 'Write the niyamsutra command out in full: ' + NS + ' <command>'),
  e('NS-HOOK-HUMAN-COMMAND', /this command records a HUMAN decision/, 'this command records a HUMAN decision ... an agent must not', 'The agent tried to approve, reject or unlock something itself.', 'A person runs the command in their own terminal.'),
  e('NS-HOOK-FORCE-PUSH', /force push \(including/, 'force push (including +refspec) is not allowed', 'A force push can remove commits of other people.', 'git pull --rebase, then git push'),
  e('NS-HOOK-UNCHECKED', /could not check this call/, 'the hook could not check this call, so it is refused', 'The hook could not read the tool payload or failed while judging it, so it fails closed.', 'Run ' + NS + ' doctor. If the kit files are damaged, run upgrade.'),
  e('NS-INSTALL-GUARD', /install guard: /, 'install guard: <package>: <reason>', 'The package is recorded as malicious, looks like another name, is very new or could not be checked.', NS + ' vet "npm install <package>" --yes, check the spelling, or a person adds it to installGuard.allow.'),
  e('NS-GUARD-FROZEN', /frozen: edits are limited/, 'guard: frozen: edits are limited to <folder>', 'A freeze is on and the edit is outside it.', 'Work inside that folder, or a person runs: ' + NS + ' guard unfreeze'),
  e('NS-GUARD-DELETE', /recursive delete|deletes files|find that deletes|destroys file contents/, 'guard: recursive delete of a root, home, system or parent folder is never allowed', 'The command removes files that cannot be brought back.', 'Name the exact build folder, for example Remove-Item -Recurse dist. Anything wider is for a person.', 'Name the exact build folder, for example rm -rf dist. Anything wider is for a person.'),
  e('NS-GUARD-SECRET', /secret file|environment variable|access token/, 'guard: sends a secret file over the network', 'The command would print or send a secret.', 'Do not send or print secret files. Let the program read the variable itself; a person handles tokens.'),
  e('NS-GUARD-DATABASE', /DATABASE|database|drops or|DELETE without|UPDATE without|data store|SQL file|MongoDB/, 'guard: DROP DATABASE / SCHEMA is never run by an agent: ask a human', 'The command can destroy data.', 'Add a WHERE clause, or use a migration that is reviewed. A person runs drops and resets after a backup.'),
  e('NS-GUARD-DENY', /guard: |disk|diskpart|dd onto|permission change/, 'guard: <reason>', 'The command is on the never-allowed list or breaks a freeze.', 'Use a narrower command, or ask a person to run it. Try: ' + NS + ' guard check "<command>"'),
  e('NS-GUARD-ASK', /guard \(careful\)/, 'guard (careful): <reason>', 'The command can lose work or change something shared, so a person confirms it.', 'Read the command, then confirm only if you meant it. guard careful off (person only) stops the questions.'),
  e('NS-BROWSE-SECRET-FIELD', /password \/ payment \/ one-time-code/, 'this is a password / payment / one-time-code field', 'The kit never types secrets into a page.', NS + ' browse login, so a person types it themselves.'),
  e('NS-BROWSE-EVAL', /eval is read-only/, 'eval is read-only', 'A page could steer the agent into leaking a signed-in session.', NS + ' browse text, or browse snapshot'),
  e('NS-BROWSE-BLOCKED', /browser refused|off this machine|not in browse\.allowedHosts/, 'the page tried to open <site> and the browser refused', 'Sites outside this machine need consent and, if set, must be in browse.allowedHosts.', 'A person runs: ' + NS + ' browse goto <url> --yes'),
  e('NS-LEDGER-CORRUPT', /is corrupt or has merge-conflict markers/, 'ledger <file> is corrupt or has merge-conflict markers', 'An evidence file does not parse; the kit stops instead of reading it as empty.', 'Open that one file, resolve the conflict markers (keep the intended content), or restore it: git checkout HEAD -- <file>'),
  gate('ledger', 'Ledger <name>.json readable', 'An evidence file does not parse.', 'Resolve the conflict markers in the named file, or restore it from git.'),
  gate('cmd', 'Build / lint / tests / coverage / SAST / dependency step', 'A configured command failed, is missing or did not produce a result.', `Run that command yourself and fix what it reports; set it in commands.* or run ${NS} scanners.`),
  gate('scope', 'Diff against a base branch / Full git history available', 'The gate cannot work out what changed.', 'git fetch --unshallow (or fetch-depth: 0 in CI) and make sure the base branch exists.'),
  gate('branch', 'Branch naming', 'The branch name does not match branches.pattern.', 'git branch -m feature/KEY-1-short-name'),
  gate('commits', 'Commit message convention', 'A commit subject does not match commits.pattern.', 'git rebase -i <base> and reword the commit.'),
  gate('gen-drift', 'Rule/skill files in sync for the tools you use', 'Generated tool files differ from the source.', NS + ' gen, then commit the result.'),
  gate('ledger-tamper', 'Evidence ledgers only grow', 'A committed record was edited or deleted.', 'git checkout <base> -- .niyamsutra/data for that record, then add a new record instead.'),
  gate('controls-weakened', 'No control was weakened without approval', 'The branch loosens a setting of the gate.', 'Undo the change, or a person runs: ' + NS + ' approve controls'),
  gate('controls-changed', 'Gate/CI controls unchanged in this branch', 'The branch changes CI or gate files.', 'Keep control changes in their own reviewed pull request.'),
  gate('controls-owner', 'Control changes approved by a code owner', 'No code owner approved the change on the current commit.', 'Ask a CODEOWNERS member to approve the pull request.'),
  gate('size', 'Pull request size limit', 'The change is over pr.maxChangedLines or pr.maxFiles.', 'Split it into smaller pull requests.'),
  gate('secrets', 'Secret & credential scan', 'An added line or file looks like a secret.', `Rotate the secret first, remove it from the commits, then ${NS} leak.`),
  gate('fake-green', 'No weakened tests or hidden failures', 'Tests were skipped or weakened, or failures are swallowed.', 'Restore the assertion or fix the code under test.'),
  gate('intel', 'No malicious or exploited dependency', 'A dependency is on a known malicious or exploited list.', 'Remove or upgrade the named package.'),
  gate('agent-config', 'No unreviewed agent hook or MCP server', 'A hook or MCP server is new or changed.', `A person reviews it, then: ${NS} agent-scan --baseline`),
  gate('unsafe-code', 'No new unsafe code', 'An added line matches a high-severity pattern.', 'Use the safe form named in the finding.'),
  gate('database', 'Database safety', 'An added line risks data loss or an open database.', 'Apply the safer form named by the rule id in the finding.'),
  gate('cloud', 'Cloud and infrastructure safety', 'An added line opens or weakens cloud resources.', 'Apply the safer form named by the rule id in the finding.'),
  gate('tests', 'Tests ship with implementation', 'Code changed and no test did.', 'Add or update a test in the same branch.'),
  gate('docs', 'Docs updated with code', 'Code changed and the docs did not.', 'Update the docs in the same branch.'),
  gate('review', 'AI review findings dispositioned', 'Open review findings remain.', `Fix them and run ${NS} review resolve; reject or defer is for a person.`),
  gate('hitl-code', 'Agent-authored code approved by human', 'Agent commits have no approval for the current commit.', `A person runs: ${NS} approve code`),
  gate('pr-review', 'Approving GitHub review on the PR head', 'No approving review is on the latest commit.', 'Ask a reviewer to approve the current head.'),
  gate('art-lint', 'Work artifacts from templates', 'An artifact does not follow its template.', `${NS} artifact lint, then fix the named fields.`),
  gate('hitl-art', 'Agent artifacts approved by human', 'An agent-written artifact has no approval.', `A person runs: ${NS} approve artifact --file <file>`),
  gate('constitution-check', 'Constitution adherence checklist for the ticket', 'The ticket has no checklist.', `${NS} artifact new --type constitution-check --ticket KEY-1 --title "Adherence KEY-1"`),
];

export function mask(text) {
  let out = String(text);
  for (const r of RULES) out = out.replace(new RegExp(r.regex.source, r.regex.flags.replace('g', '') + 'g'), (m, ...g) => (r.ok && !r.ok([m, ...g], out) ? m : m.slice(0, 4) + '****'));
  return out;
}
export const gateEntry = (id) => ENTRIES.find((x) => x.gate === String(id).split(':')[0]);
export const find = (message) => ENTRIES.find((x) => x.re?.test(message));
export const helpLine = (x) => `help ${x.id}: ${URL_BASE}#${x.id.toLowerCase()}  (offline: ${NS} explain ${x.id})`;
// the message with any secret masked and, when it is a known block, its id and help link at the end
export function tag(message) {
  const m = mask(message), x = find(m);
  return x ? `${m}\n  ${helpLine(x)}` : m;
}

const entryText = (x) => `Message: \`${x.message}\`\n\nWhy: ${x.why}\n\n- Windows: ${x.win}\n- Linux: ${x.linux}`;
export const page = () => `# Error messages and fixes

**In short:** Look up a block or gate failure by its id and see how to fix it.

Every block and gate failure prints a short id. Find the id or the message here, or run \`${NS} explain <id>\` with no network.

## Try it

\`\`\`bash runnable
npx niyamsutra explain NS-HUMAN-ONLY
\`\`\`

You will see:

\`\`\`text output
Why: Approvals and other decisions must come from a person, so an agent shell is refused.
\`\`\`

<!-- Generated from payload/scripts/messages.mjs: node tests/accept/error-help.mjs --write -->

## ${HEADING}

${ENTRIES.map((x) => `### ${x.id}\n\n${entryText(x)}`).join('\n\n')}
`;

export function run(a) {
  const id = String(a._[0] || '').toUpperCase();
  const x = ENTRIES.find((y) => y.id === id);
  if (x) return console.log(`${x.id}\n\n${entryText(x)}`);
  console.log((id ? `no help entry "${id}". ` : 'usage: explain <id>. ') + 'Known ids:\n  ' + ENTRIES.map((y) => y.id).join('\n  '));
  if (id) process.exitCode = 1;
}
