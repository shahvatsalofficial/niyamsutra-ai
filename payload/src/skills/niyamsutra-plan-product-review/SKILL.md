---
name: niyamsutra-plan-product-review
description: Review a plan like a founder - is this the right problem and the right size? Four modes - expand, selective expand, hold scope, reduce. Writes a plan-review artifact. Does not review code.
---
# Plan review: product

Pick the mode WITH the person first: **expand** (think bigger), **selective** (keep scope, add only the high-value extras), **hold** (scope is right, make it airtight), **reduce** (cut to the minimum).

1. Read the spec/design-doc. Restate the goal in one sentence; if you cannot, that is finding number 1.
2. Check: is this the problem worth solving now? Who is the user and what do they stop doing? What is the 10x version and the 0.1x version? What is the cost of being wrong?
3. In **reduce** mode list what to cut and what breaks if you cut it. In **expand** mode list at most three bigger ideas with the extra cost.
4. `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type plan-review --title "Product review: <plan>"`. Findings by severity; mark each as DECISION NEEDED (a person chooses) or FIX (you can change the plan).
5. Record choices with `niyamsutra decision add`. Do not change scope on your own: scope is the person's call.
