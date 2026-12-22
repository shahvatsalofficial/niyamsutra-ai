---
name: niyamsutra-release
description: Write the release note fragment for a branch and explain the version bump. A person stamps the release. Use at the end of every user-visible change.
---
# Release fragment

1. On the feature branch, never edit CHANGELOG.md or VERSION. Run `node .niyamsutra/scripts/niyamsutra.mjs release fragment --bump patch` (use `minor` for a new feature, `major` for a breaking change).
2. Open `changelog.d/<branch>.md` and rewrite each line for a USER of the project: what they can do or what is fixed, not how you built it. Group under Added, Changed, Fixed, Security, Removed.
3. Commit it with the branch.
4. `niyamsutra release plan` shows pending fragments and the next version.
5. Stamping is a person's job at merge time: `niyamsutra release stamp` (dry run) then `--yes`. You never run `release stamp`.
6. Default bump is patch. Ask the person before suggesting more than that.
