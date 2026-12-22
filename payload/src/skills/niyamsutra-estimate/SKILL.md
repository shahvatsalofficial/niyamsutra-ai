---
name: niyamsutra-estimate
description: Estimate and break down work into tasks with ranges, assumptions, risks and confidence, as an estimate artifact.
---
# Estimation and breakdown

1. Read the approved story, design and the code it touches. Identify unknowns.
2. Break into tasks of at most 1 day each: design/contract, implementation per layer, tests (always counted), migration, docs, review/rework buffer.
3. Estimate each as a range (optimistic / likely / pessimistic hours). Sum with a buffer proportional to unknowns.
4. State assumptions, dependencies, risks and a confidence level (high / medium / low). Never a single point estimate presented as certain.
5. Create it: `artifact new --type estimate`, plus `task` artifacts for the breakdown. Lint, then human approval.
6. After delivery, compare actual vs estimate in the worklog and note the delta.
7. Always show TWO numbers per task: **person alone** and **person with an agent**, and why they differ. Rough compression to start from (calibrate with `niyamsutra retro` data, do not trust blindly): boilerplate, tests, docs, migrations of mechanical code 3-10x faster; well-specified features 2-4x; debugging an unknown cause 1-1.5x; design decisions, reviews and approvals 1x (a person must still read). Review and rework time stays on the person's side: never estimate it to zero.
