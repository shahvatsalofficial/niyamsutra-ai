---
name: niyamsutra-release-notes
description: Release and deployment notes from merged tickets - user-visible changes, fixes, breaking changes, deploy steps, rollback.
---
# Release and deployment notes

1. Collect merged work: `git log <last-tag>..HEAD --format="%h %s"` and the ticket ids.
2. Group: Features, Fixes, Improvements, Breaking changes, Security. Write for the reader of the release, not the developer.
3. Deployment section: migrations, config/env changes (names only, never values), feature flags, order of steps, verification checks.
4. Rollback section: exact steps and data implications. Known issues listed honestly.
5. `artifact new --type release-notes --title "vX.Y.Z"`; fill; lint; human approval; push to tracker when asked.
