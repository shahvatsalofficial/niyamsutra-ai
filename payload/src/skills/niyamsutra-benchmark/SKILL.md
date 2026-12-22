---
name: niyamsutra-benchmark
description: Measure response time before and after a change and fail on a regression - baseline, compare, report. Use for performance-sensitive pages and endpoints.
---
# Benchmark

1. Pick ONE URL or endpoint and the environment (same machine, same data, quiet network). Say it in the report.
2. On the base branch: `node .niyamsutra/scripts/niyamsutra.mjs benchmark --url <url> --runs 10 --save` (add `--yes` for non-local URLs).
3. On your branch: `... benchmark --url <url> --runs 10 --compare --tolerance 20`.
4. If it reports REGRESSION: find the cause (new query, bigger payload, missing cache), propose the fix, re-measure. Never raise the tolerance to pass.
5. `artifact new --type benchmark-report --title "Benchmark <change>"`; include baseline, result, numbers of runs and the environment.
6. A few runs from one machine are an indication, not proof. Say so.

## Web vitals
Response time is only half of "fast". For a page, also run `node .niyamsutra/scripts/niyamsutra.mjs browse vitals <url>`: first byte, first contentful paint, largest contentful paint and layout shift in the built-in browser, rated good / needs work / poor with the published thresholds, plus requests and bytes. Exit 1 on POOR. It is one lab run on this machine without throttling and without INP; say so when you report it.
