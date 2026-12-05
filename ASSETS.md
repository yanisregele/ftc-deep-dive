# BIOBUZZ scenery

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

## Refinement tuning and behavior

All presentation tuning is in `src/components/games/hive-scene-config.ts`.
No rule, scoring, answer-bank, storage or game-controller change is required.

| Constant | Default | Effect |
| --- | --- | --- |
| SCENE_DENSITY | 0.5 | Scales ambient counts, edge opacity and prop occupancy. |
| ANIMATION_INTENSITY | 1.0 | Dive reactions / shake / trail amplitude; intended range 0–1.5. |
| ROBOT_START_Y / ROBOT_MAX_Y | 0.15 / 0.70 | Screen height fraction during a dive; the final camera recovery settles above feedback. |
| FALL_MIN_MS / FALL_MAX_MS | 1200 / 3500 | Duration from 10 to 100 points, with a brief milestone slowdown. |
| FALL_EASING | quintic smootherstep | Shared score-space camera/counter/ruler easing with zero velocity and acceleration at both ends. |
| FALL_HOP_END / FALL_PEAK_AT | .10 / .70 | Anticipation and plunge phase boundaries; continuous velocity into the soft recovery. |
| BIOME_THRESHOLDS | 0 / 150 / 350 / 550 | Meadow, upper comb, honey chamber, queen. |
| HIVE.layerSpeeds | .15 / .35 / .6 / .9 / 1.3 | Five reusable parallax plates, driven directly by the exact interpolated depth. |
| HIVE.viewportCm | 520 | Visible world height in centimeters; lower values make camera travel more pronounced. |
| HIVE.beeCount / mobileBeeCount | 4 / 3 | Derived from base 8 / 6 times density. |
| HIVE.pollenCount / mobilePollenCount | 16 / 8 | Derived from base 32 / 16 times density. |
| HIVE.seed | 19120 | Reproducible bounded paths, no per-frame randomness. |

The central 50% is clear of bee paths and high-contrast hive details. Existing
plates retain their complete silhouettes with restrained layer opacity and only
a horizontal fade at their inner edge. Vertical stripe masks were removed because
they cut cells/planks and did not share the artwork's tile period. The pixel source
and pixel grid are unchanged. No new generated images are needed. The surface
uses cover scaling on portrait screens, so no cyan fallback rectangle is exposed
under the artwork. Warm base palettes and depth lighting crossfade together.
Four active biome palettes reuse wall exports 00, 02, 03 and 05. The two unused
legacy wall exports are not requested by the game. A biome never swaps art before
its exact threshold; only the next palette is preloaded ahead of the crossing.

A single visibility-aware rAF owns transforms and opacity. Scene dimensions are
set on resize; palette opacity changes only during a milestone. Big falls add a short
trail, pixel burst, 250 ms shake, speed lines, stretched particles and a glow;
small falls stay quiet. Existing Romanian rarity names and scoring tiers are
preserved. WebAudio cues respect the user's sound switch and fail gracefully.

At a threshold the renderer slows briefly, crossfades for 650 ms, flashes a honey
wipe, shows "ZONĂ NOUĂ" for at most 1.4 seconds, and updates the HUD badge count.
Reduced motion snaps directly to score and badges with no idle rAF or polling.
Hidden tabs stop the loop; returning excludes hidden time from animation.

Endless reuses the queen biome after 550 cm with bounded tile offsets and no
additional biome allocations. The camera initializes from the provided score;
this does not add session persistence.

Screenshots: `reports/deep-dive/refinement-shots/`, at 0, 100, 300 and 600 cm,
1440 × 810 desktop and 390 × 844 phone. The temporary capture receiver is removed
before the production build. See `reports/deep-dive/refinement-check.md`.
