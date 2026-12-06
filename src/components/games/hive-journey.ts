/** Presentation coordinates, independent of game score, rules and storage.
 * One unit is one screen height after the camera's base zoom is applied. */
export const TRAVEL_HEIGHTS = {
  0: 0,
  10: 0.5,
  15: 0.8,
  30: 1.5,
  60: 3,
  85: 4.5,
  100: 6,
} as const;

const STEPS = Object.entries(TRAVEL_HEIGHTS).map(([gain, screens]) => [Number(gain), screens] as const);
const HISTORY_LIMIT = 128;

/** A round has at most 100 points. Only this per-round input is bounded;
 * the accumulated journey remains unlimited in Endless. */
export function travelScreens(gain: number): number {
  if (!Number.isFinite(gain) || gain <= 0) return 0;
  if (gain >= 100) return TRAVEL_HEIGHTS[100];
  for (let i = 1; i < STEPS.length; i++) {
    const [toGain, toScreens] = STEPS[i];
    if (gain <= toGain) {
      const [fromGain, fromScreens] = STEPS[i - 1];
      return fromScreens + (toScreens - fromScreens) * (gain - fromGain) / (toGain - fromGain);
    }
  }
  return 0;
}

export type JourneySegment = {
  fromDepth: number;
  toDepth: number;
  fromScreens: number;
  toScreens: number;
};

export type JourneyPath = {
  segments: JourneySegment[];
  depth: number;
  screens: number;
};

/** Build exact totals from all rounds, retaining only nearby interpolation
 * history. Retained coordinates stay absolute when old segments are evicted. */
export function journeyPath(gains: readonly number[]): JourneyPath {
  const segments: JourneySegment[] = [];
  let depth = 0, screens = 0;
  for (const gain of gains) {
    if (!Number.isFinite(gain) || gain <= 0) continue;
    const nextDepth = depth + gain, nextScreens = screens + travelScreens(gain);
    segments.push({ fromDepth: depth, toDepth: nextDepth, fromScreens: screens, toScreens: nextScreens });
    if (segments.length > HISTORY_LIMIT) segments.shift();
    depth = nextDepth;
    screens = nextScreens;
  }
  return { segments, depth, screens };
}

/** Use the same score-space path for camera, landmarks and ruler. Future
 * landmarks extrapolate using the last known slope; evicted past history uses
 * the first retained slope, keeping the visible neighborhood continuous. */
export function worldAtDepth(path: JourneyPath, depth: number): number {
  const target = Number.isFinite(depth) ? Math.max(0, depth) : path.depth;
  const first = path.segments[0];
  if (!first) return target * 0.05;
  const segment = path.segments.find(item => target <= item.toDepth) ?? path.segments[path.segments.length - 1];
  const slope = (segment.toScreens - segment.fromScreens) / (segment.toDepth - segment.fromDepth);
  return segment.fromScreens + (target - segment.fromDepth) * slope;
}
