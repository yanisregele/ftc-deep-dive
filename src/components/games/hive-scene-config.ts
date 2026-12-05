/** All visual tuning lives here. Counts scale from density, never game rules. */
export const SCENE_DENSITY = 0.5;
export const ANIMATION_INTENSITY = 1.0;
export const ROBOT_START_Y = 0.15;
export const ROBOT_MAX_Y = 0.70;
export const FALL_MIN_MS = 1200;
export const FALL_MAX_MS = 3500;
// Zero velocity and acceleration at both ends; shared by camera and pose segments.
export const FALL_EASING = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const FALL_HOP_END = 0.10;
export const FALL_PEAK_AT = 0.70;
export const BIOME_THRESHOLDS = { meadow: 0, upper: 150, honey: 350, queen: 550 } as const;
export const population = (maximum: number) => Math.round(maximum * Math.max(0, Math.min(1, SCENE_DENSITY)));
/** Presentation only: all distances are derived from the game's unmodified score. */
export const HIVE = {
  descentMinMs: FALL_MIN_MS,
  descentMaxMs: FALL_MAX_MS,
  viewportCm: 520,
  layerSpeeds: [0.15, 0.35, 0.6, 0.9, 1.3],
  beeCount: population(8),
  mobileBeeCount: population(6),
  pollenCount: population(32),
  mobilePollenCount: population(16),
  pointerPixels: 5,
  seed: 19120,
} as const;

export const HIVE_ZONES = [
  { depth: BIOME_THRESHOLDS.meadow, name: "Pajiștea și intrarea în stup", art: 0, color: [105, 58, 22], shade: 0.04 },
  { depth: BIOME_THRESHOLDS.upper, name: "Fagurii de sus", art: 2, color: [99, 65, 29], shade: 0.12 },
  { depth: BIOME_THRESHOLDS.honey, name: "Camera cu miere", art: 3, color: [79, 39, 20], shade: 0.20 },
  { depth: BIOME_THRESHOLDS.queen, name: "Camera reginei", art: 5, color: [125, 91, 36], shade: 0.21 },
] as const;

/** Peak is depth-relative; camera recovery ends above the unchanged feedback UI. */
export function robotAnchor(depth: number) {
  const zone = zoneIndex(depth), start = HIVE_ZONES[zone].depth;
  const end = HIVE_ZONES[zone + 1]?.depth ?? start + 200;
  return ROBOT_START_Y + 0.11 * Math.min(1, (depth - start) / (end - start));
}
export function fallOffset(t: number, gain: number) {
  const amplitude = Math.min(0.52, 0.07 + Math.max(0, gain - 10) / 90 * 0.45);
  if (t < FALL_HOP_END) return -(Math.sin(t / FALL_HOP_END * Math.PI) ** 2) * 0.012;
  if (t < FALL_PEAK_AT) return amplitude * FALL_EASING((t - FALL_HOP_END) / (FALL_PEAK_AT - FALL_HOP_END));
  const settle = FALL_EASING((t - FALL_PEAK_AT) / (1 - FALL_PEAK_AT)) - 1;
  return amplitude * (-1.6 * settle ** 3 - 0.6 * settle ** 2);
}
export function descentDuration(gain: number) {
  return HIVE.descentMinMs + (HIVE.descentMaxMs - HIVE.descentMinMs) * Math.min(1, Math.max(0, gain - 10) / 90);
}
export const easeDive = FALL_EASING;
export const wrap = (n: number, length: number) => ((n % length) + length) % length;
export function zoneIndex(depth: number) {
  let index = 0;
  while (index < HIVE_ZONES.length - 1 && depth >= HIVE_ZONES[index + 1].depth) index++;
  return index;
}
export function seeded(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}
