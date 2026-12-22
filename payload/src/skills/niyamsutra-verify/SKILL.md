---
name: niyamsutra-verify
description: Run the project's own build, lint, type check and tests, fix what fails, repeat until green. Stops after 3 failed attempts on the same failure. Never weakens a check.
---
# Verify

1. Read `.niyamsutra/niyamsutra.config.json` -> `commands`. Run, in order: build, static/type check, lint, test. Use `node .niyamsutra/scripts/niyamsutra.mjs gate --fast` if you want the kit's view.
2. On a failure: read the real error, find the cause, make the smallest fix, re-run only that command, then the whole list.
3. After 3 failed fixes of the same failure: STOP. Write what you tried, what you learned, and ask the person.
4. Forbidden: skipping or deleting a test, `.skip`, lowering a threshold, silencing a linter or scanner, `--no-verify`, changing the command to a no-op.
5. If a failure is not from your change, prove it: run the same command on the base branch and show the result. Otherwise say "unverified".
6. Finish with the exact commands you ran and their results. Then `niyamsutra-pr-ready`.

## On a fresh checkout
Green on your machine is not green. Before you call it done, run `node .niyamsutra/scripts/niyamsutra.mjs cleanroom`: it clones the committed code into a temporary folder, installs, and runs your build, lint and test commands with a minimal environment (no tokens, no local files). A FAIL there means the code depends on something that is not committed. `--docker node:20` runs the same steps in an image. Uncommitted changes are not tested, so commit first.
