# Maintaining NiyamSutra AI by hand

Every step the automation does, as commands you can paste into PowerShell from the repository folder. Run one line at a time and stop when one fails. You need Node 22+, git, and `gh` logged in as the owner.

```powershell
$repo = 'shahvatsalofficial/niyamsutra-ai'
```

## Run the checks on your machine

```powershell
node tools/check-all.mjs
node tools/secret-scan.mjs
node tools/check-repo-settings.mjs
node tools/check-dependabot-settings.mjs
```

`check-all` prints `NOT_RUN` for the checks only GitHub can run. `check-repo-settings` only reads; add `--apply` to turn the missing settings on.

## Start a workflow by hand

```powershell
gh workflow run gate.yml --ref main
gh workflow run ci.yml --ref main
gh workflow run quality.yml --ref main
gh workflow run security.yml --ref main
gh workflow run release.yml --ref main
gh workflow run pages.yml --ref main
gh run list --limit 10
```

`gate.yml` judges the runs that already exist for that commit; it goes red if one of CI, Quality, Security or CodeQL never ran on it. After you re-run a failed job, re-run the gate too.

`release.yml` runs the self-test and the package test before it publishes, and publishes only from `main`. `pages.yml` publishes `documents/` as it is on the branch, without running tests: check that CI is green first.

## Stop the automation

Auto-merge runs only when the repository variable `AUTOMERGE_ENABLED` is `true`. Turning it off stops new decisions; a pull request where auto-merge is already armed needs the second command:

```powershell
gh variable set AUTOMERGE_ENABLED --body false --repo $repo
gh pr merge 123 --disable-auto --repo $repo
```

To stop releases or the website:

```powershell
gh workflow disable release.yml
gh workflow disable pages.yml
gh workflow enable release.yml
gh workflow enable pages.yml
```

## Merge a held pull request

```powershell
gh pr checks 123 --repo $repo
gh pr diff 123 --repo $repo
gh pr merge 123 --squash --repo $repo
```

Replace `123` with the pull request number. Merge only when the required checks are green. A held pull request has the label `needs-attention` and a comment with the reason.

A merge made by auto-merge uses the workflow token, and GitHub starts no push workflows for it: start `gate.yml` (and `pages.yml` if `documents/` changed) by hand. GitHub also refuses that token for changes to workflow files, so those Dependabot pull requests stay held: merge them here.

## Publish by hand

Use this only when `release.yml` cannot run. A published npm version cannot be replaced, and a release from your machine has no build provenance.

```powershell
git switch main
git pull --ff-only
git status --porcelain
npm run build
node tests/selftest.mjs
node tests/package.mjs
$v = (Get-Content payload/VERSION).Trim()
Compress-Archive -Path ready -DestinationPath "niyamsutra-ready-v$v.zip"
npm pack
node tools/build-release-files.mjs
Get-FileHash "niyamsutra-ready-v$v.zip", "niyamsutra-$v.tgz", kit-files.sha256.json, niyamsutra.cdx.json | ForEach-Object { "$($_.Hash.ToLower())  $(Split-Path $_.Path -Leaf)" } | Set-Content -Encoding ascii SHA256SUMS.txt
node tools/build-release-files.mjs --check
npm publish --access public
node tools/release-notes.mjs | Set-Content -Encoding utf8 notes.md
gh release create "v$v" "niyamsutra-ready-v$v.zip" "niyamsutra-$v.tgz" kit-files.sha256.json niyamsutra.cdx.json SHA256SUMS.txt --repo $repo --target (git rev-parse HEAD) --title "NiyamSutra AI v$v" --notes-file notes.md
```

`git status --porcelain` must print nothing before you go on.

## Roll back a bad release

Point users back to the last good version, then fix forward with a new version number.

```powershell
$bad = '0.0.0'
$good = '0.0.0'
npm dist-tag add "niyamsutra@$good" latest
npm deprecate "niyamsutra@$bad" "Broken release, use $good"
gh release edit "v$good" --latest --repo $repo
gh release edit "v$bad" --prerelease --repo $repo
```

Set the two version numbers first. Then revert the bad change in a pull request (`git revert <commit>`).

## Repair or relax the branch rules

The ruleset for `main` is kept in `.github/rulesets/main.json`. The first command only says what it would do, the second writes it, the third compares the live rules:

```powershell
node tools/apply-ruleset.mjs
node tools/apply-ruleset.mjs --apply
node tools/verify-ruleset.mjs
```

Look first, and keep a copy:

```powershell
gh api "repos/$repo/branches/main/protection" | Set-Content -Encoding utf8 protection-backup.json
gh api "repos/$repo/rulesets"
```

If a required check can no longer report (for example a job was renamed), remove that one name:

```powershell
gh api -X DELETE "repos/$repo/branches/main/protection/required_status_checks/contexts" -f "contexts[]=THE CHECK NAME"
gh api -X POST "repos/$repo/branches/main/protection/required_status_checks/contexts" -f "contexts[]=THE CHECK NAME"
```

The first line removes it, the second puts it back. If a ruleset (not branch protection) blocks you, turn it off and on again with its `id` from the list:

```powershell
gh api -X PUT "repos/$repo/rulesets/ID" -f enforcement=disabled
gh api -X PUT "repos/$repo/rulesets/ID" -f enforcement=active
```
