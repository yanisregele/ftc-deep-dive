/** Presentation signals. Never used for scoring, timers or saved data. */
export type Spring = { value: number; velocity: number };
export function springStep(state: Spring, target: number, dt: number, stiffness = 70, damping = 14) {
  const steps = Math.max(1, Math.ceil(Math.min(.05, dt) / .008));
  const step = Math.min(.05, dt) / steps;
  for (let i = 0; i < steps; i++) {
    state.velocity += ((target - state.value) * stiffness - state.velocity * damping) * step;
    state.value += state.velocity * step;
  }
  return state.value;
}
export function idlePose(time: number) {
  const envelope = 11 + 4 * Math.sin(time * .173);
  return {
    x: Math.sin(time * .43) * 8 + Math.sin(time * .117 + 1) * 4,
    y: Math.sin(time * .91) * envelope + Math.sin(time * .31 + .7) * 4,
    tilt: Math.cos(time * .43) * 2.4 + Math.sin(time * .29) * 1.6,
    gaze: Math.sin(time * .41) + Math.sin(time * .137) * .6,
  };
}
export type QualityState = { level: number; bad: number; good: number };
/** Hysteresis prevents effects from flickering on/off around a single slow frame. */
export function sampleQuality(state: QualityState, fps: number) {
  state.bad = fps < 48 ? state.bad + 1 : 0;
  state.good = fps > 58 ? state.good + 1 : 0;
  if (state.bad >= 2 && state.level > 0) { state.level--; state.bad = 0; state.good = 0; }
  if (state.good >= 4 && state.level < 2) { state.level++; state.bad = 0; state.good = 0; }
  return state.level;
}
