# Error messages and fixes

**In short:** Look up a block or [gate](16-limits-and-glossary.md#glossary) failure by its id and see how to fix it.

Every block and gate failure prints a short id. Find the id or the message here, or run `node .niyamsutra/scripts/niyamsutra.mjs explain <id>` with no network.

## Try it

```bash runnable
npx niyamsutra explain NS-HUMAN-ONLY
```

You will see:

```text output
Why: Approvals and other decisions must come from a person, so an agent shell is refused.
```

<!-- Generated from payload/scripts/messages.mjs: node tests/accept/error-help.mjs --write -->

## Error help by message id

### NS-HUMAN-ONLY

Message: `... records a HUMAN decision and cannot run in an AI agent shell`

Why: Approvals and other decisions must come from a person, so an [agent](16-limits-and-glossary.md#glossary) shell is refused.

- Windows: A person opens their own PowerShell or cmd window (not the AI tool) and runs the command there. In Git Bash put winpty in front.
- Linux: A person opens their own terminal (not the AI tool) and runs the command there.

### NS-HUMAN-TERMINAL

Message: `approve needs a real terminal (hitl.requireTerminal is on)`

Why: The approval asks you to type a code, which needs an interactive terminal.

- Windows: Run it in PowerShell or cmd; in Git Bash use winpty.
- Linux: Run it in an interactive shell, not through a pipe or a script.

### NS-HUMAN-CONFIRM

Message: `not confirmed, nothing was recorded`

Why: The typed confirmation did not match.

- Windows: Run the command again and type exactly the code shown.
- Linux: Run the command again and type exactly the code shown.

### NS-HUMAN-NAME

Message: `reviewer must be a named human`

Why: An approval records the full name of an allowed person, never a tool or bot name.

- Windows: Run again with --reviewer "First Last", or set git config user.name. If hitl.reviewers is set, ask the lead to add the name.
- Linux: Run again with --reviewer "First Last", or set git config user.name. If hitl.reviewers is set, ask the lead to add the name.

### NS-HOOK-COMMIT-MSG

Message: `commit message must match ...`

Why: The commit subject does not follow the configured pattern.

- Windows: git commit -m "feat(scope): what changed"
- Linux: git commit -m "feat(scope): what changed"

### NS-HOOK-FROZEN

Message: `frozen: this commit changes files outside <folder>`

Why: A freeze limits edits to one folder and the commit touches others.

- Windows: Unstage them (git restore --staged <file>), or a person runs: node .niyamsutra/scripts/niyamsutra.mjs [guard](16-limits-and-glossary.md#glossary) unfreeze
- Linux: Unstage them (git restore --staged <file>), or a person runs: node .niyamsutra/scripts/niyamsutra.mjs guard unfreeze

### NS-PUSH-BRANCH

Message: `you are pushing <ref> but the gate checks the CHECKED-OUT branch`

Why: The gate can only judge the files of the branch you have checked out.

- Windows: git switch <branch>, then git push
- Linux: git switch <branch>, then git push

### NS-PUSH-GENERATED

Message: `docs/rules were auto-updated but are not committed`

Why: The [hook](16-limits-and-glossary.md#glossary) regenerated files and they are not part of the push yet.

- Windows: git add the listed files, git commit, git push
- Linux: git add the listed files, git commit, git push

### NS-PUSH-REDACT

Message: `redact: N possible personal-data / secret item(s) in this branch`

Why: redact.block is on and the branch adds text that looks personal or secret.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs redact --base, remove each item, commit again. Rotate any real secret.
- Linux: node .niyamsutra/scripts/niyamsutra.mjs redact --base, remove each item, commit again. Rotate any real secret.

### NS-PUSH-REPORT

Message: `push blocked: the gate report is required and must be fresh`

Why: A push needs a committed gate report for the current commit with no FAIL.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs gate, then: git add .niyamsutra/reports; git commit -m "chore: update NiyamSutra report"
- Linux: node .niyamsutra/scripts/niyamsutra.mjs gate, then: git add .niyamsutra/reports; git commit -m "chore: update NiyamSutra report"

### NS-HOOK-PROTECTED

Message: `<path> is a NiyamSutra control: an agent may read it but not change it`

Why: Config, evidence, kit scripts and hook settings are what hold the agent to the rules.

- Windows: A person makes the change in their own editor and has it reviewed in a pull request. The agent uses the niyamsutra commands.
- Linux: A person makes the change in their own editor and has it reviewed in a pull request. The agent uses the niyamsutra commands.

### NS-HOOK-BYPASS

Message: `--no-verify is not allowed. Fix the cause, do not bypass hooks`

Why: The command would skip the hooks, the review or the human check.

- Windows: Run the command without the bypass and fix what the hook reports.
- Linux: Run the command without the bypass and fix what the hook reports.

### NS-HOOK-HIDDEN

Message: `shell variables / substitution inside a niyamsutra command are not allowed`

Why: The guard must be able to read which command runs.

- Windows: Write the niyamsutra command out in full: node .niyamsutra/scripts/niyamsutra.mjs <command>
- Linux: Write the niyamsutra command out in full: node .niyamsutra/scripts/niyamsutra.mjs <command>

### NS-HOOK-HUMAN-COMMAND

Message: `this command records a HUMAN decision ... an agent must not`

Why: The agent tried to approve, reject or unlock something itself.

- Windows: A person runs the command in their own terminal.
- Linux: A person runs the command in their own terminal.

### NS-HOOK-FORCE-PUSH

Message: `force push (including +refspec) is not allowed`

Why: A force push can remove commits of other people.

- Windows: git pull --rebase, then git push
- Linux: git pull --rebase, then git push

### NS-HOOK-UNCHECKED

Message: `the hook could not check this call, so it is refused`

Why: The hook could not read the tool payload or failed while judging it, so it fails closed.

- Windows: Run node .niyamsutra/scripts/niyamsutra.mjs doctor. If the kit files are damaged, run upgrade.
- Linux: Run node .niyamsutra/scripts/niyamsutra.mjs doctor. If the kit files are damaged, run upgrade.

### NS-INSTALL-GUARD

Message: `install guard: <package>: <reason>`

Why: The package is recorded as malicious, looks like another name, is very new or could not be checked.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs vet "npm install <package>" --yes, check the spelling, or a person adds it to installGuard.allow.
- Linux: node .niyamsutra/scripts/niyamsutra.mjs vet "npm install <package>" --yes, check the spelling, or a person adds it to installGuard.allow.

### NS-GUARD-FROZEN

Message: `guard: frozen: edits are limited to <folder>`

Why: A freeze is on and the edit is outside it.

- Windows: Work inside that folder, or a person runs: node .niyamsutra/scripts/niyamsutra.mjs guard unfreeze
- Linux: Work inside that folder, or a person runs: node .niyamsutra/scripts/niyamsutra.mjs guard unfreeze

### NS-GUARD-DELETE

Message: `guard: recursive delete of a root, home, system or parent folder is never allowed`

Why: The command removes files that cannot be brought back.

- Windows: Name the exact build folder, for example Remove-Item -Recurse dist. Anything wider is for a person.
- Linux: Name the exact build folder, for example rm -rf dist. Anything wider is for a person.

### NS-GUARD-SECRET

Message: `guard: sends a secret file over the network`

Why: The command would print or send a secret.

- Windows: Do not send or print secret files. Let the program read the variable itself; a person handles tokens.
- Linux: Do not send or print secret files. Let the program read the variable itself; a person handles tokens.

### NS-GUARD-DATABASE

Message: `guard: DROP DATABASE / SCHEMA is never run by an agent: ask a human`

Why: The command can destroy data.

- Windows: Add a WHERE clause, or use a migration that is reviewed. A person runs drops and resets after a backup.
- Linux: Add a WHERE clause, or use a migration that is reviewed. A person runs drops and resets after a backup.

### NS-GUARD-DENY

Message: `guard: <reason>`

Why: The command is on the never-allowed list or breaks a freeze.

- Windows: Use a narrower command, or ask a person to run it. Try: node .niyamsutra/scripts/niyamsutra.mjs guard check "<command>"
- Linux: Use a narrower command, or ask a person to run it. Try: node .niyamsutra/scripts/niyamsutra.mjs guard check "<command>"

### NS-GUARD-ASK

Message: `guard (careful): <reason>`

Why: The command can lose work or change something shared, so a person confirms it.

- Windows: Read the command, then confirm only if you meant it. guard careful off (person only) stops the questions.
- Linux: Read the command, then confirm only if you meant it. guard careful off (person only) stops the questions.

### NS-BROWSE-SECRET-FIELD

Message: `this is a password / payment / one-time-code field`

Why: The kit never types secrets into a page.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs browse login, so a person types it themselves.
- Linux: node .niyamsutra/scripts/niyamsutra.mjs browse login, so a person types it themselves.

### NS-BROWSE-EVAL

Message: `eval is read-only`

Why: A page could steer the agent into leaking a signed-in session.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs browse text, or browse snapshot
- Linux: node .niyamsutra/scripts/niyamsutra.mjs browse text, or browse snapshot

### NS-BROWSE-BLOCKED

Message: `the page tried to open <site> and the browser refused`

Why: Sites outside this machine need consent and, if set, must be in browse.allowedHosts.

- Windows: A person runs: node .niyamsutra/scripts/niyamsutra.mjs browse goto <url> --yes
- Linux: A person runs: node .niyamsutra/scripts/niyamsutra.mjs browse goto <url> --yes

### NS-LEDGER-CORRUPT

Message: `ledger <file> is corrupt or has merge-conflict markers`

Why: An evidence file does not parse; the kit stops instead of reading it as empty.

- Windows: Open that one file, resolve the conflict markers (keep the intended content), or restore it: git checkout HEAD -- <file>
- Linux: Open that one file, resolve the conflict markers (keep the intended content), or restore it: git checkout HEAD -- <file>

### NS-GATE-LEDGER

Message: `Ledger <name>.json readable`

Why: An evidence file does not parse.

- Windows: Resolve the conflict markers in the named file, or restore it from git.
- Linux: Resolve the conflict markers in the named file, or restore it from git.

### NS-GATE-CMD

Message: `Build / lint / tests / coverage / SAST / dependency step`

Why: A configured command failed, is missing or did not produce a result.

- Windows: Run that command yourself and fix what it reports; set it in commands.* or run node .niyamsutra/scripts/niyamsutra.mjs scanners.
- Linux: Run that command yourself and fix what it reports; set it in commands.* or run node .niyamsutra/scripts/niyamsutra.mjs scanners.

### NS-GATE-SCOPE

Message: `Diff against a base branch / Full git history available`

Why: The gate cannot work out what changed.

- Windows: git fetch --unshallow (or fetch-depth: 0 in [CI](16-limits-and-glossary.md#glossary)) and make sure the base branch exists.
- Linux: git fetch --unshallow (or fetch-depth: 0 in CI) and make sure the base branch exists.

### NS-GATE-BRANCH

Message: `Branch naming`

Why: The branch name does not match branches.pattern.

- Windows: git branch -m feature/KEY-1-short-name
- Linux: git branch -m feature/KEY-1-short-name

### NS-GATE-COMMITS

Message: `Commit message convention`

Why: A commit subject does not match commits.pattern.

- Windows: git rebase -i <base> and reword the commit.
- Linux: git rebase -i <base> and reword the commit.

### NS-GATE-GEN-DRIFT

Message: `Rule/skill files in sync for the tools you use`

Why: Generated tool files differ from the source.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs gen, then commit the result.
- Linux: node .niyamsutra/scripts/niyamsutra.mjs gen, then commit the result.

### NS-GATE-LEDGER-TAMPER

Message: `Evidence ledgers only grow`

Why: A committed record was edited or deleted.

- Windows: git checkout <base> -- .niyamsutra/data for that record, then add a new record instead.
- Linux: git checkout <base> -- .niyamsutra/data for that record, then add a new record instead.

### NS-GATE-CONTROLS-WEAKENED

Message: `No control was weakened without approval`

Why: The branch loosens a setting of the gate.

- Windows: Undo the change, or a person runs: node .niyamsutra/scripts/niyamsutra.mjs approve controls
- Linux: Undo the change, or a person runs: node .niyamsutra/scripts/niyamsutra.mjs approve controls

### NS-GATE-CONTROLS-CHANGED

Message: `Gate/CI controls unchanged in this branch`

Why: The branch changes CI or gate files.

- Windows: Keep control changes in their own reviewed pull request.
- Linux: Keep control changes in their own reviewed pull request.

### NS-GATE-CONTROLS-OWNER

Message: `Control changes approved by a code owner`

Why: No code owner approved the change on the current commit.

- Windows: Ask a CODEOWNERS member to approve the pull request.
- Linux: Ask a CODEOWNERS member to approve the pull request.

### NS-GATE-SIZE

Message: `Pull request size limit`

Why: The change is over pr.maxChangedLines or pr.maxFiles.

- Windows: Split it into smaller pull requests.
- Linux: Split it into smaller pull requests.

### NS-GATE-SECRETS

Message: `Secret & credential scan`

Why: An added line or file looks like a secret.

- Windows: Rotate the secret first, remove it from the commits, then node .niyamsutra/scripts/niyamsutra.mjs leak.
- Linux: Rotate the secret first, remove it from the commits, then node .niyamsutra/scripts/niyamsutra.mjs leak.

### NS-GATE-FAKE-GREEN

Message: `No weakened tests or hidden failures`

Why: Tests were skipped or weakened, or failures are swallowed.

- Windows: Restore the assertion or fix the code under test.
- Linux: Restore the assertion or fix the code under test.

### NS-GATE-INTEL

Message: `No malicious or exploited dependency`

Why: A dependency is on a known malicious or exploited list.

- Windows: Remove or upgrade the named package.
- Linux: Remove or upgrade the named package.

### NS-GATE-AGENT-CONFIG

Message: `No unreviewed agent hook or MCP server`

Why: A hook or MCP server is new or changed.

- Windows: A person reviews it, then: node .niyamsutra/scripts/niyamsutra.mjs agent-scan --baseline
- Linux: A person reviews it, then: node .niyamsutra/scripts/niyamsutra.mjs agent-scan --baseline

### NS-GATE-UNSAFE-CODE

Message: `No new unsafe code`

Why: An added line matches a high-severity pattern.

- Windows: Use the safe form named in the finding.
- Linux: Use the safe form named in the finding.

### NS-GATE-DATABASE

Message: `Database safety`

Why: An added line risks data loss or an open database.

- Windows: Apply the safer form named by the rule id in the finding.
- Linux: Apply the safer form named by the rule id in the finding.

### NS-GATE-CLOUD

Message: `Cloud and infrastructure safety`

Why: An added line opens or weakens cloud resources.

- Windows: Apply the safer form named by the rule id in the finding.
- Linux: Apply the safer form named by the rule id in the finding.

### NS-GATE-TESTS

Message: `Tests ship with implementation`

Why: Code changed and no test did.

- Windows: Add or update a test in the same branch.
- Linux: Add or update a test in the same branch.

### NS-GATE-DOCS

Message: `Docs updated with code`

Why: Code changed and the docs did not.

- Windows: Update the docs in the same branch.
- Linux: Update the docs in the same branch.

### NS-GATE-REVIEW

Message: `AI review findings dispositioned`

Why: Open review findings remain.

- Windows: Fix them and run node .niyamsutra/scripts/niyamsutra.mjs review resolve; reject or defer is for a person.
- Linux: Fix them and run node .niyamsutra/scripts/niyamsutra.mjs review resolve; reject or defer is for a person.

### NS-GATE-HITL-CODE

Message: `Agent-authored code approved by human`

Why: Agent commits have no approval for the current commit.

- Windows: A person runs: node .niyamsutra/scripts/niyamsutra.mjs approve code
- Linux: A person runs: node .niyamsutra/scripts/niyamsutra.mjs approve code

### NS-GATE-PR-REVIEW

Message: `Approving GitHub review on the PR head`

Why: No approving review is on the latest commit.

- Windows: Ask a reviewer to approve the current head.
- Linux: Ask a reviewer to approve the current head.

### NS-GATE-ART-LINT

Message: `Work artifacts from templates`

Why: An [artifact](16-limits-and-glossary.md#glossary) does not follow its template.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs artifact lint, then fix the named fields.
- Linux: node .niyamsutra/scripts/niyamsutra.mjs artifact lint, then fix the named fields.

### NS-GATE-HITL-ART

Message: `Agent artifacts approved by human`

Why: An agent-written artifact has no approval.

- Windows: A person runs: node .niyamsutra/scripts/niyamsutra.mjs approve artifact --file <file>
- Linux: A person runs: node .niyamsutra/scripts/niyamsutra.mjs approve artifact --file <file>

### NS-GATE-CONSTITUTION-CHECK

Message: `Constitution adherence checklist for the ticket`

Why: The ticket has no checklist.

- Windows: node .niyamsutra/scripts/niyamsutra.mjs artifact new --type constitution-check --ticket KEY-1 --title "Adherence KEY-1"
- Linux: node .niyamsutra/scripts/niyamsutra.mjs artifact new --type constitution-check --ticket KEY-1 --title "Adherence KEY-1"
