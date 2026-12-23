---
name: niyamsutra-critique-product
description: Critique a plan from the product side - right problem, right size? Agree the scope direction first - grow, keep or trim. Writes a plan-review artifact. Does not review code.
---
# Plan review: product

Agree the scope direction WITH the person first: **grow** (a bigger aim is on the table), **keep** (size is right; find the holes) or **trim** (cut to the smallest useful slice).

1. Read the spec/design-doc. Restate the goal in one sentence; if you cannot, that is finding number 1.
2. Check: is this the problem worth solving now? Who is the user and what do they stop doing? What is the 10x version and the 0.1x version? What is the cost of being wrong?
3. When trimming, list what to cut and what breaks if you cut it. When growing, list at most three bigger ideas with the extra cost.
4. `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type plan-review --title "Product review: <plan>"`. Findings by severity; mark each as DECISION NEEDED (a person chooses) or FIX (you can change the plan).
5. Record choices with `niyamsutra decision add`. Do not change scope on your own: scope is the person's call.
