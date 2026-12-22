---
name: niyamsutra-design-variants
description: Produce three or four genuinely different design directions for one screen as real HTML files, screenshot them at desktop and phone size, and put them side by side so a person can choose. Use before committing to a UI.
---
# Design variants

1. Get the screen's job in one sentence, the audience, and DESIGN.md if it exists. If there is none, offer `niyamsutra-design-system` first.
2. Pick 3-4 directions that differ in structure and tone, not only colour (for example dense table, card grid, guided steps, single focus). Name each in two words.
3. Write each as a single self-contained HTML file in `docs/design/variants/<name>.html` with real content (no lorem ipsum), tokens at the top, and no external dependencies.
4. With `niyamsutra-browse`: open each (`browse goto http://localhost/...` or a local static server), `browse viewport desktop`, screenshot; `browse viewport iphone`, screenshot. Save under `docs/design/variants/shots/`.
5. Write `docs/design/variants/board.md` (and an HTML board if useful): one row per variant with both screenshots, what it is best at, what it costs, and your recommendation.
6. Ask the person to choose or mix. `niyamsutra decision add` the choice and why. Do not build the production version until they choose.
