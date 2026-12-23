---
name: niyamsutra-design-to-page
description: Turn an approved mockup or variant into production HTML/CSS in the project's own stack and design tokens - semantic, accessible, responsive, with every state - and verify it in a browser at phone and desktop size.
---
# Mockup to production

1. Read DESIGN.md, the approved mockup, and 2 existing components that show the project's conventions (framework, CSS approach, naming). Reuse components; do not add a library for one screen.
2. Build semantic HTML first (landmarks, headings in order, labels tied to inputs, buttons vs links), then styles from the tokens. No inline colours, no magic numbers.
3. Every state: loading, empty, error, success, disabled, focus-visible. Keyboard path through the screen. Text contrast at least 4.5:1. Touch targets at least 44 px.
4. Responsive: design mobile first; check 375, 768 and 1280 px widths. No horizontal scroll on the page.
5. Verify for real with `niyamsutra-browse`: screenshots at `browse viewport iphone` and `desktop`, `browse console` shows no errors, `browse snapshot` shows labelled controls. Fix what you see.
6. Add tests where the project has a UI test setup. Run `niyamsutra-verify`. Show the person the screenshots and what is not done.
