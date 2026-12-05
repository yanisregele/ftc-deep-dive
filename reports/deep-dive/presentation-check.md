# BIOBUZZ presentation check — 5 December 2026

- `npm test`: 25 passing tests, including the 17 original rule/storage/bank tests.
- `npm run typecheck`: passed.
- `npm run build`: passed; all three existing game routes still build statically.
- There is no separate lint script configured in this repository.
- Byte hashes compared with the original ZIP: `deep-dive.ts`,
  `deep-dive-storage.ts`, `deep-dive.tsx`, and the questions JSON are unchanged.
- No dependencies, network services, keys, or deployment were added.

## Browser checks

| Viewport | Observed result |
| --- | --- |
| 1920 × 1080 / 1440 × 810 | Full viewport; centered HUD, robot and feedback. |
| 2520 × 1080 | No borders or scroll; cover art and centered interface. |
| 1024 × 768 | 4:3 framing fills viewport; ruler and next button remain visible. |
| 390 × 844 | Portrait HUD, five bees, fourteen pollen sprites; question and results usable. |
| 320 × 568 | No scrollbars; robot stays above feedback; next button below it. |
| 844 × 390 | Compact robot anchor; robot and next button do not overlap feedback. |

Document scroll dimensions matched the viewport in every inspected size. The
normal viewport was restored and the menu was left open at `http://127.0.0.1:3000/`.

Played Classic through seven 100-point answers to 700 cm and inspected the result
screen. Played ten Endless rounds to 1,000 cm with three batteries. An invalid
answer at 100 cm left the actual camera at exactly 100.000 cm and allowed retry.
During a 100-point dive, the counter showed 2 cm at camera 2.013 cm, then both
landed exactly on 100 cm. Inspected all zone transitions and the queen reward.

Checked the final periodic textures again at 800 cm after removing dither seam
bands. Five layers move independently; the robot stays in upper-middle screen
space. The real scene effect is also exercised by a deterministic frame/DOM
harness: camera/counter agreement, single rAF, hidden-tab pause/resume, reduced
motion with no idle polling, and initialization at a restored 12,345 cm.

Development frame samples on this computer reported approximately 109–144 fps
over 120-frame windows. This is a local preview measurement, not a physical
mid-range-phone benchmark. Device sizes above are browser viewport tests.

The embedded preview blocked the native Fullscreen API; its rejection was caught
and the fixed edge-to-edge scene continued normally. Native fullscreen must be
permitted by the host browser/frame. No production behavior relies on it.

Repeated live CSS edits triggered a Next.js CSS hot-reload `removeChild` warning;
a clean reload cleared it. No game runtime error was observed after clean reload.
The production build passes independently of development hot replacement.

## Asset limits

Generated plates are natively 1536 × 1024, exported on a consistent pixel grid to
3072 × 2048 with integer nearest-neighbor scaling. This meets export dimensions;
it is not native 3K generated detail. All production scenery/sprites total about
439 KiB including the manifest. No GIF/video, remote image dependencies, alpha matte halos, or copied
Krillion artwork. Full prompts and reproducible pipeline are in `ASSETS.md`.
