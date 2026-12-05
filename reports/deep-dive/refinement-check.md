# BIOBUZZ refinement verification

## Scope

Presentation only. Rule engine, game controller, question bank, scoring, storage
and existing Romanian quiz copy are unchanged. Existing art is reused with sparse
edge fades, lower opacity and a clear central 50%; no new dependency,
remote service, video, GIF, keys or deployment.

## Tunables

`src/components/games/hive-scene-config.ts` contains `SCENE_DENSITY=0.5`,
`ANIMATION_INTENSITY=1`, `ROBOT_START_Y=0.15`, `ROBOT_MAX_Y=0.70`,
`FALL_MIN_MS=1200`, `FALL_MAX_MS=3500`, `FALL_EASING`, and
`BIOME_THRESHOLDS={meadow:0,upper:150,honey:350,queen:550}`.

Default populations: four/three bees and sixteen/eight pollen motes on desktop/
phone, three active drips. All bees stay in the outer lanes, outside the central
50%. Decorative plate masks and opacity also respond to density.

## Visual checkpoints

Eight original JPEGs in `refinement-shots/`: desktop 1440 × 810 and phone 390 ×
844, each at 0, 100, 300 and 600 cm. Dimensions verified from the actual files.
The 0 cm capture is an active question, others are settled feedback screens. The
requested development-only answer list remains available above the question.

At every checkpoint: edge-to-edge scene, no page scroll, clear center, no center
bees, readable HUD/prompt/rarity/result/next button, robot clear of feedback.
At 600 cm all four biome badges are collected; queen scene has a warmer golden
palette and a subtle crown/glow. Viewport returned to normal; game menu left open.
The final flower pass keeps flowers separate from the hidden cottage: their edge
sprites remain visible and react to the dive gust without entering the calm zone.

The 350 cm milestone was inspected during a phone fall: renderer depth 350.504,
biome index 2, stretched robot at y=364.5 px, golden trail, speed lines and
`ZONĂ NOUĂ: Camera cu miere` banner, before feedback. Banner duration is 1.4 s,
crossfade 650 ms, smooth time-dilation pulse 280 ms. Audio cues follow the existing mute
switch. A clean reload produced no browser console errors.

The actual scene-effect harness checks short/long plunge amplitude, exact final
depth, synchronous counter, callback crossing at 150–152 cm before target 200,
hidden-tab pause/resume, reduced-motion idle sleep and restored Endless depth.
Default large-fall peak is over 60% screen height, then camera recovery settles
above feedback. Refused answers keep the same target and do not start a fall.

Development frame sample at 600 cm: 143 fps on this computer; not a benchmark
on a physical mid-range phone. One rAF with bounded delta time, transform/opacity
animation; dimensions change only on resize, palette opacity only at milestones.

## Background and motion follow-up

Removed the repeating vertical masks that cut through honeycomb silhouettes and
caused discontinuities when the artwork wrapped. The sky now uses cover on all
aspect ratios; the exposed cyan rectangle on portrait screens is gone. Base
palettes and lighting crossfade together rather than switching abruptly. One
restrained light ray replaces the intersecting polygon.

Robot anticipation, plunge and recovery now have continuous position/velocity,
with quintic camera easing, quieter idle bob, gentler squash/stretch, and a trail
that changes direction during recovery. Removed the transient camera impulse;
world displacement is derived solely from interpolated score and parallax speed.
The world scale is 520 cm per viewport.

Fresh checkpoints are in `background-fix/`: desktop 1440 × 810 and phone
390 × 844, at 0, 100, 300 and 600 cm. The 0 cm shots show active questions;
the other checkpoints show settled feedback. During a desktop fall the robot
was also inspected at 241 cm with its trail/streaks visible below screen center.

## Checks

- `npm test`: 28 tests (17 original, 11 presentation), including continuous fall
  phase joins and palette/lighting interpolation during the real milestone loop.
- `npm run typecheck`: passed on the final revision.
- `npm run build`: passed on the final revision; only the existing game routes are exported.
- No separate lint command is configured in the repository.
- Temporary screenshot receiver removed before the production build.
