---
name: niyamsutra-document-release
description: Before a release, check that the docs match what the code now does - README, guides, API docs, config reference, examples, changelog fragment - and fix or list every mismatch. Use during ship.
---
# Document the release

1. List what changed: `git diff <base>...HEAD --stat`, new or changed commands, flags, endpoints, config keys, environment variables, defaults, error messages, UI text.
2. For each change search the docs for the old behaviour (`niyamsutra brain search <name>` then grep): README, `docs/`, API docs, examples, comments that describe behaviour, help text.
3. Run every example and command shown in the docs that the change could affect. A doc line that does not run as written is a defect.
4. Fix mismatches in the same change. Keep the voice of the existing docs. For user-visible changes check the release fragment (`niyamsutra release plan`).
5. Report: files checked, mismatches fixed, mismatches left (with why), examples you could not run.
6. For a new document use `niyamsutra-docgen` (it asks type and level first).

## Also

Run `doc drift --base main` before the release: code changed with no document changed, a version missing from the changelog, and broken links between Markdown files fail it.
