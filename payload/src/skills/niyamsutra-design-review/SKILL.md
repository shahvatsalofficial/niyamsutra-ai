---
name: niyamsutra-design-review
description: Audit a RUNNING screen like a senior designer - hierarchy, spacing, type, colour, states, accessibility, responsive - with screenshots, then fix the mechanical issues in small commits. Writes a design-review artifact.
---
# Design review (live)

1. Get the URL and the flow to review; DESIGN.md if present. Use `niyamsutra-browse`: `browse goto`, `browse screenshot --full`, then `browse viewport iphone` and again.
2. Score 0-10 with one line on what a 10 looks like: first impression and hierarchy, spacing rhythm, typography (scale, line length, weights), colour and contrast, component consistency, states (empty, error, loading), forms and feedback, navigation and wayfinding, imagery and icons, motion, accessibility (keyboard, focus, labels, alt text), responsive behaviour, copy.
3. Look for filler: placeholder text, default component styling everywhere, meaningless icons, every block in a card, gradients for decoration. Name each and the specific replacement.
4. Check with the tools: `browse console` (errors), `browse snapshot` (unlabelled controls), keyboard path with `browse press Tab`.
5. `artifact new --type design-review --title "Design review: <screen>"`: findings by severity with the screenshot path, a fix list, what is good, what you did not review.
6. Fix mechanical issues only (spacing, contrast, missing labels, focus styles) in separate small commits with before/after screenshots; stop if more than 20% of the screen would change or after 30 fixes. Taste decisions go to the person.

## Measured checks
Run them on the live page, then judge what they cannot: `browse a11y <url>` (language, titles, alt text, labels, names, heading order, duplicate ids, zoom, contrast, touch targets), `browse motion <url>` (reduced motion, layout animation) and `browse vitals <url>` (first byte, paint, layout shift). Put the FAIL lines in the design-review artifact and fix them before you comment on taste.

## Also

Run `design contrast` as well as `design check`: it reads the text and background colours named in DESIGN.md and fails below 4.5 (WCAG AA body text). Fix the tokens, not the page.
