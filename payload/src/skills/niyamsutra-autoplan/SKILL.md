---
name: niyamsutra-autoplan
description: Run the planning reviews in order - product, design, developer experience, engineering - and bring back only the decisions a person must make. Use after a spec exists.
---
# Autoplan

Goal: one pass, few interruptions. Only taste and scope questions reach the person.

1. Read the spec. Decide which reviews apply: product (always for new features), design (if there is a UI), devex (if there is an API/CLI/SDK), engineering (always, last).
2. Run each review as its own skill (`niyamsutra-plan-product-review`, `niyamsutra-plan-design-review`, `niyamsutra-plan-devex-review`, `niyamsutra-plan-eng-review`), in that order, in the mode the person chose once at the start (default: selective).
3. Apply every mechanical FIX to the spec. Collect every DECISION.
4. Ask the DECISIONS in one numbered list, each with your recommendation. Mechanical choices are never asked.
5. Log the answers with `niyamsutra decision add`.
6. Stop and ask for approval of the final spec. You do not start coding.
