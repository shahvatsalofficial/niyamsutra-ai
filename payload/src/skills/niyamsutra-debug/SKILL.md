---
name: niyamsutra-debug
description: Debugging and root-cause analysis - reproduce, isolate, prove the cause, fix with a regression test.
---
# Debugging and RCA

1. Reproduce. Capture exact steps, input, environment, logs. If you cannot reproduce, say so and list what you need.
2. Isolate: bisect by commit, input, or layer. Form one hypothesis at a time and test it.
3. Prove the root cause (not the symptom) with evidence: log line, failing assertion, minimal repro.
4. Write the failing regression test first. Then the smallest fix at the root. Check callers of the changed code.
5. Look for the same bug elsewhere (grep the pattern).
6. Run tests and `niyamsutra gate`.
7. RCA note (put in the `defect` artifact or PR): impact, root cause, why it escaped (test gap?), fix, prevention.

Never: add a try/catch to hide it, retry until green, or fix without a test.
