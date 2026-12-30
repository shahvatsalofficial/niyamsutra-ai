# How to remove it

**In short:** Delete the kit folder, its [hooks](16-limits-and-glossary.md#glossary) and the files it added, then reset one git setting.
Your application code is not touched.

## Before you start

- Run these yourself, in your own terminal, on a new branch.
- Open `.niyamsutra/.kit-manifest.json`. It lists what the installer wrote. Read it before you delete the folder.
- Keep a copy of `.niyamsutra/data/` and `.niyamsutra/reports/` if you need the approval records later.
- `.claude/` may also hold your own files. Delete only what the kit added.

## Remove it

The example is for a project installed with `--light --tools=claude`, with the install committed. It stops git using the hooks, deletes the kit folders and workflows, then lists what is left.

```bash runnable
git config --unset core.hooksPath
git rm -r -q .niyamsutra .githooks .claude
git rm -q .github/workflows/niyamsutra.yml .github/workflows/niyamsutra-main-watch.yml
git ls-files
```

You will see:

```text output
.gitattributes
.github/CODEOWNERS
.github/dependabot.yml
.github/pull_request_template.md
.gitignore
CLAUDE.md
```

Your own project files would be listed too.

## Files to check by hand

| File | What to do |
|---|---|
| `CLAUDE.md` and other tool rule files | Delete them, or remove only the kit's part if you wrote your own text in them |
| `.gitignore`, `.gitattributes` | Remove the lines marked NiyamSutra |
| `.github/CODEOWNERS`, `dependabot.yml`, pull request template | Delete only if the installer created them |
| Untracked files in `.niyamsutra/` | Delete the folder if it is still there |

Then commit. If you turned on branch protection that requires the NiyamSutra checks, remove those required checks too, or pull requests will wait for them for ever.
