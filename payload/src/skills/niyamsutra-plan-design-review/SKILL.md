---
name: niyamsutra-plan-design-review
description: Review the design of a plan before it is built - flows, states, empty and error screens, accessibility, consistency. Scores each dimension 0-10 and says what a 10 looks like. Writes a plan-review artifact.
---
# Plan review: design

1. Read the spec and any mockups or the existing UI. Read the design tokens/colours/logo found by `niyamsutra project-review`.
2. Score 0-10 with one line each on what would make it a 10: user flow, information hierarchy, states (loading, empty, error, success, partial), copy and labels, consistency with the existing product, accessibility (keyboard, contrast, screen reader, touch size), responsive behaviour.
3. Look for generic filler: placeholder copy, default component styling, decorative gradients, icons with no meaning, walls of cards. Name each and propose the specific replacement.
4. Ask the person ONE question per real design choice, with your recommendation and the cost of each option.
5. `artifact new --type plan-review --title "Design review: <plan>"`. Findings by severity; edit the plan text for the FIX items, leave DECISION items for the person.
6. Do not restyle the product on your own.
