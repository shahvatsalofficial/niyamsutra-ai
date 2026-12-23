---
name: niyamsutra-design-system
description: Write DESIGN.md for a project from what already exists (colours, fonts, spacing, components, logo) and the person's taste, so every later screen and every AI tool follows one visual system. Use before building UI.
---
# Design system

1. Run `node .niyamsutra/scripts/niyamsutra.mjs project-review` and read the brand section (logo, colours, theme files). Look at 3-5 real screens (`niyamsutra-browse` screenshots if a site runs). Never invent a brand the project does not have.
2. Ask the person, one question at a time, only what the code cannot tell you: who is the audience, three words for the feel, anything to avoid, light/dark, languages.
3. Write `DESIGN.md` at the project root with: purpose and feel; colour tokens (name, value, use; contrast of text on each background); type (families, sizes, weights, line height); spacing and radius scale; layout grid and breakpoints; components with states (default, hover, focus, disabled, error, loading, empty); icons and imagery rules; motion rules and `prefers-reduced-motion`; accessibility floor (contrast, focus, touch size 44 px); copy voice with 5 do / don't examples.
4. Make the tokens real: if the project has CSS variables or a theme file, point to them; do not duplicate values that can drift.
5. Add one line to `.niyamsutra/src/constitution/00-project-context.md`: "UI follows DESIGN.md". `niyamsutra decision add` for the key choices.
6. Stop for approval. Later UI work reads DESIGN.md first (`niyamsutra-design-to-page`, `niyamsutra-design-review`).
