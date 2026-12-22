---
name: niyamsutra-design-motion
description: Check and design motion - what moves, why, how long, and whether the page respects reduced-motion and stays cheap to render. Measured with the built-in browser (browse motion), not by eye.
---
# Motion

Motion explains change (something appeared, moved, finished). Decoration that repeats forever is noise, and for some visitors it is harm.

1. Read DESIGN.md for the project's durations and easing. If there are none, propose: 150 ms feedback, 250 ms enter and exit, 400 ms for large moves. Ease-out when something arrives, ease-in when it leaves.
2. For every animation say what it explains. If you cannot say, delete it.
3. Animate `transform` and `opacity` only. Width, height, top, left, margin and padding force the browser to re-layout on every frame.
4. Every animation that is not essential needs a `@media (prefers-reduced-motion: reduce)` rule that removes or shortens it. Spinners may stay; endless decoration may not.
5. Anything that moves on its own for more than 5 seconds needs a pause control. Nothing flashes more than 3 times per second.
6. Measure, do not guess: `node .niyamsutra/scripts/niyamsutra.mjs browse motion <url>` (add `--yes` for a non-local URL). It lists animations, switches "reduce motion" on and checks what still runs, flags layout-property animation, long animations and autoplaying video. Exit 1 means a FAIL.
7. Fix what the report names, run it again, and show the person the before and after lines. Say what the check cannot see: feel, timing on a slow phone, and anything that starts only after a click.

## Generate, then measure
`node .niyamsutra/scripts/niyamsutra.mjs motion new fade-in,slide-up,pulse --out src/motion.css` writes ready motion: durations as variables, only transform and opacity, and the reduced-motion rule included. `motion list` shows the presets (fade-in, slide-up, scale-in, shake, pulse, skeleton). Use them first; write custom motion only when none fits, then run `browse motion` on it.
