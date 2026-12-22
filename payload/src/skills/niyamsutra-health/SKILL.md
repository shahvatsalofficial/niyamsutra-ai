---
name: niyamsutra-health
description: Measure code health 0-10 from the project's own commands (tests, lint, types, build, dependencies) with a trend, then propose the smallest fixes by weight. Use weekly or before a release.
---
# Health

1. `node .niyamsutra/scripts/niyamsutra.mjs health` (add `--fast` for a quick look; `--folder <dir> --yes` for every project in a folder: a person runs it, because it runs each project's own scripts). It runs the commands you configured and keeps a history.
2. Read `.niyamsutra/reports/health.md`. Weights: test 3, static 2, lint 2, build 2, dependencies 1, sast 1, coverage 1, format 0.5.
3. For every FAIL: show the first real error line, the cause, and the smallest fix. Order by weight, then by effort.
4. For every "not configured": say what it would cost to add it. Never fake a command to raise the score.
5. Compare with the last run (the tool prints the trend). If the score fell, find the commit range that did it (`git log` between the two dates).
6. Do not fix more than the person asked. Offer a ranked list and let them choose.

## Also

Set `health.maxDrop` (for example 1) in the config, or run `health --max-drop 1`, so a falling score fails instead of passing quietly. The report names the slowest check.
