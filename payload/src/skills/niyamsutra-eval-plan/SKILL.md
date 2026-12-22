---
name: niyamsutra-eval-plan
description: Plan a paid or slow evaluation before spending anything - the question, success bar, arms, data, budget and stop rules, a $0 dry run, then a tiny priced pilot. Writes an eval-plan artifact; a person approves the spend.
---
# Eval plan

Use for anything that costs money or hours: model comparisons, prompt changes, load tests, A/B tests.

1. Write the one question ("does prompt B fix wrong-category answers without raising cost per answer?").
2. Decide the success bar BEFORE seeing results, as numbers and a rule: metric, minimum improvement, maximum cost, sample size.
3. Define the arms (what is compared), the data (where from, how many, how split, no leakage), and the grader (code, a rubric, or a person). Say which parts are random and the seed.
4. Set the budget and stop rules: cost cap per run, per day and in total; stop on error rate above X; no silent retries; every retry is logged.
5. Dry run with stubs at $0: the whole pipeline end to end on 3 fake items. Fix the plumbing.
6. Pilot on 3-5 real items, show the real cost per item, extrapolate the full cost, and ask the person to approve the spend.
7. `artifact new --type eval-plan --title "Eval: <question>"`. After the run, write the result against the bar you set. If you changed the bar, say so and why.
8. The procedure and the record are above; the runner for the cases is below.

## Running it
Write the cases as `eval new <name>`: each case is a command and what must come out (exit code, text that must or must not appear), plus a pass-rate bar. A person then runs `eval lock <name>` BEFORE any result exists; after that the runner refuses a changed file. `eval run <name>` runs the cases on your machine, records the pass rate and says whether it got worse than last time. The kit calls no model itself: if your command calls a paid API, that cost is yours, so price the pilot first.
