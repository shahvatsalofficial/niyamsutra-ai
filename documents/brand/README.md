# NiyamSutra AI brand kit (v1.0)

This folder is the one source of the logo and colours for the README, the website, reports and social images. Owner approval of the v1.0 design is pending.

## Idea

Niyam means rule, Sutra means thread. A one-line N, a dotted thread and a saffron tick, on a rounded square with a stitched seam (the Sutra family).

## Geometry

The mark is drawn on a 64 x 64 grid.

| Part | Shape |
| --- | --- |
| Tile | 64 x 64, corner radius 15, gradient from the top left to the bottom right |
| Seam | 55 x 55 at 4.5, radius 11, line 1.2, dashes 2.6 / 3.4, 50% opacity |
| N | `M12 45V19L30 45V19`, line 5, round ends |
| Thread | `M34.5 32H38.5`, line 2.4, dashes 1.2 / 2.6 |
| Tick | `M42 32.5L46 36.5L52.5 27.5`, line 4 |
| Favicon | radius 14, N only, line 8 |

The word "NiyamSutra AI" in the wide and stacked logos is drawn as simple geometric centre-line paths (heavier for "Niyam", lighter for "Sutra", small raised "AI"). It is not set in Inter: these are not outlines of a font.

## Files

| File | Use |
| --- | --- |
| `logo-mark.svg` | the mark, default |
| `logo-mark-on-dark.svg` | saffron tile for dark backgrounds |
| `logo-mark-white.svg` | white frame and art, for photos and solid colour |
| `logo-mark-mono.svg` | one colour (`currentColor`), art cut out |
| `logo-glyph.svg` | no frame; N in `currentColor`, saffron thread and tick |
| `logo-horizontal-light.svg`, `logo-horizontal-dark.svg` | wide logo, named for the background theme |
| `logo-stacked-light.svg`, `logo-stacked-dark.svg` | stacked logo, named for the background theme |
| `favicon.svg`, `favicon.ico` | favicon; under 24 px use the N only |
| `*-WxH.png` | PNG copies; transparent except `apple-touch-icon` |
| `brand-tokens.css`, `brand-tokens.json` | colour tokens |

`currentColor` takes effect only when the SVG is inline; in an `<img>` it is black.

## Colours

| Colour | Hex | Use |
| --- | --- | --- |
| Niyam Navy | #16213A | tile, text on light |
| Thread Navy | #2C4170 | tile gradient end |
| Sutra Saffron | #F0933F | tick, accent on dark. Never text on white (2.35:1) |
| Deep Saffron | #C2570C | button fill on light, white text 4.5:1 |
| Saffron Ink | #9A4306 | accent text on light, 6.6:1 |
| Seam Sand | #FFD9B0 | seam and thread |
| Glow | #FFB877 | accent text on dark, 10.93:1 |
| White / Paper | #FFFFFF / #F7F8FC | light backgrounds |
| Deep | #0D1321 | dark background |
| Fog | #E9EDF6 | text on dark |

## Rules

* Clear space: one quarter of the mark height on every side.
* Smallest size: mark 16 px, wide logo 120 px wide.
* Do not stretch, rotate or recolour; no shadows or added outlines.
* Alt text: "NiyamSutra AI".

## Who may use the name and logo

The NiyamSutra AI name and logo belong to the project owner, Vatsal Shah. The Apache-2.0 licence covers the code and does not grant the right to use names or logos (licence section 6).

* Anyone may use them, unaltered, to refer to this project: in an article, a talk, a list of tools or a link to the repository.
* Do not use them as the name or logo of a fork, product or service, or in a way that suggests the owner endorses or runs it.
* For any other use, ask the owner first.

## Check

`node tools/check-brand.mjs` checks this folder. `node tests/accept/brand.mjs` also proves that the check catches planted faults.

The `theme` block of `brand-tokens.json` holds every colour of the website (light, dark, diagrams); `tools/build-site.mjs` writes the CSS and diagrams from it.
