# BIOBUZZ scenery

Latest visual revision (6 December 2026): the cottage bitmap is retained, with
its floating shelf clipped from the composition. Original SVG soil, roots and
stones share its ground plane and mask a widening underground cavern. Original
illustrated comb plates are enlarged; `ZoneRelics` adds reservoirs, nursery
cells, pollen jars, bioluminescent fungi and a royal arch. `hive-colony.ts` and
`BeeArt` replace fixed bee paths with six species and ten randomized behaviours.
The original bee sheet is retained. No new raster generation or dependencies.
Eight presentation zones now include pollen at 420 cm; scoring is unchanged.
Current local QA: `reports/deep-dive/colony-2026-12-06/`. It is generated evidence
and excluded from the requested GitHub checkpoint; earlier notes below are historical.

Original art direction: `src/content/games/media/deep-dive-hive.webp` (retained).
The new artwork follows its amber wax cells, timber braces, flowers, chunky bees,
limited colors and square dithering. No Krillion assets, video, GIF, remote URLs,
keys, or runtime services are used.

## Generation and exports

Separate image-generation requests produced the five plates, meadow entrance,
and four-frame bee sheet. The original Windows reference path was rejected by
the image service; the reference was visually inspected and its art direction
was described in each independent generation prompt instead.

Full verbatim successful prompts are in `tools/art-source/prompts.json`.
The corresponding original PNGs are kept beside it, so builds do not depend on
the image service. Summary of the seven prompts:

| Source | Prompt / composition |
| --- | --- |
| `layer-00-far.png` | Opaque distant sky, ivory clouds, meadow, honeycomb wall fading into mahogany; center calm, no foreground or bees. |
| `layer-01-combs.png` | Transparent distant honeycomb clusters on the outside 22% of each edge; empty center, vertically repeating. |
| `layer-02-structure.png` | Transparent timber planks, diagonal braces, shelves and small wax cells on the outside edges. |
| `layer-03-honey.png` | Transparent glowing honeycomb rims, cream wax caps, square highlights and hanging golden honey drips. |
| `layer-04-foreground.png` | Transparent dark mahogany edge silhouettes, chunky honey blobs, rich amber highlights, open shaft. |
| `surface-meadow.png` | Transparent wooden hive cottage, black entrance, daisies, purple foxgloves, grass and a dripping wax shelf. |
| `bee-sprites.png` | Four identical right-facing yellow/brown bees in an equal-cell strip, ivory wings at four flap positions. |

Shared prompt constraints: *intentional chunky square pixel grid, cozy 16-bit
game art, limited honey palette, square dithering; no painterly textures, smooth
gradients, blur, antialiasing, letters or logos*. Palette anchors:
`#ffd469 #e69b25 #ad5610 #69300d #301209`.

The generator supplied 1536 × 1024 plates and a 2172 × 724 bee strip, **not native
3K detail**. Exporting uses a deliberate 384 × 256 logical grid, nearest-neighbor
integer 8× enlargement to **3072 × 2048** and lossless WebP. This keeps pixels
consistent rather than inventing detail with interpolated enlargement. Transparency
is real alpha, thresholded to 0/255; semitransparent generated glows are discarded
without applying a white/black matte. Browser images use `pixelated` with
`crisp-edges` fallback. Soft lighting is a separate CSS overlay, never image blur.

## Rebuild

```sh
node tools/build-hive-assets.mjs
```

`sharp` is already installed by Next.js. The deterministic pipeline writes
`public/game/bg/` and `manifest.json`; no network is needed. It also:

- Registers four 32 × 48 bee frames into `bee-flap.webp` (facing left via scaleX).
- Adds short wax/timber ledges at side-plate tile boundaries, hiding joins without
  dithered alpha bands, inverted drips or crossfade halos.
- Makes the distant hex wall periodic using a reflected return (only the
  nondirectional wall texture is reflected), then exports six zone palettes.
- Builds tiny hand-authored pollen, honey-drop and cell-shine sprites from the
  same palette in the script. These small symbols are code-authored, not generated.

Production scenery plus sprites weighs approximately **439 KiB** (see the manifest
and actual directory for exact bytes), comfortably below 6 MB. Source PNGs are
offline authoring files and are never downloaded by the game. Far zone textures
are loaded only when the camera approaches their threshold. The five shared
plates are needed immediately for parallax; there are no duplicate per-zone
foreground downloads.

## Camera and living world — 6 December 2026

The single framing control is `CAMERA_ZOOM = 0.5` in
`src/components/games/hive-scene-config.ts`. The previous value was 0.8:
objects occupy 62.5% of their previous width, revealing 60% more world.
`WORLD_BOUNDS = 1.12 / CAMERA_ZOOM` supplies overscan during rare falls.

| Setting | Current value |
| --- | --- |
| Entry | 2800 ms after all 19 resources load/decode; timer starts on completion |
| Descent | 1000–4000 ms; quintic acceleration and braking |
| Distances | 10/15/30/60/85/100 points = .5/.8/1.5/3/4.5/6 viewport heights |
| Parallax | .24/.48/.76/1/1.28 plus four landscape planes and three cell planes |
| Robot | 48 px; 60 px from 1600 px viewport width; varying idle, spring tilt, gaze, reactions, thrusters |
| Zones | Meadow, entrance 0, upper comb 100, honey 240, nursery 360, deep 480, queen 620 cm |
| Quality | Three automatic effect budgets, with reduction/recovery hysteresis |

`hive-journey.ts` separates physical distance from unchanged scoring and retains
cumulative Endless travel. Camera sway and landing impact are bounded offsets.
Zero points add no distance. A zero-area resize is ignored.
`hive-life.ts` owns springs, varying idle and automatic decoration budgets.
`hive-scenery.tsx` is an original reusable SVG symbol atlas: clouds, trees, bushes,
flowers, grass, butterflies and layered cells. Honey/nursery motifs crossfade.
Mobile cells stay smaller and away from the character. No new dependencies,
downloads or modifications to the original raster plates.

One visibility-aware requestAnimationFrame loop updates transforms and opacity.
Only springs cap their step; journeys use real elapsed time, so slow frames do
not multiply the intended duration. Hidden tabs pause visual motion; the existing
absolute gameplay deadline continues. Reduced motion draws directly and sleeps.
Optional procedural WebAudio cues remain synchronized with falls and milestones.

Development exposes two-second rAF scheduling samples through `data-fps`,
`data-frame-p95`, `data-slow-frames` and the decoration budget as `data-quality`.
These include capture/resize overhead; they are not GPU timing or physical phone
benchmarks. Production omits FPS instrumentation. Answer helpers require
`?debug=1` plus development or an explicitly enabled `NEXT_PUBLIC_GAME_DEBUG=true`
build. The public Pages export now enables this flag at the owner's request;
normal links still hide the answer helpers.

Current screenshots, sampled animated WebP recordings, geometry, FPS and cycle
results: `reports/deep-dive/living-2026-12-06/`. Earlier reports are historical.
