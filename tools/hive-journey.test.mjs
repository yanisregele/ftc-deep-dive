import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

const module = { exports: {} };
const compiled = ts.transpileModule(await readFile("src/components/games/hive-journey.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
vm.runInNewContext(compiled, { module, exports: module.exports, Number, Math, Object });
const { TRAVEL_HEIGHTS, travelScreens, journeyPath, worldAtDepth } = module.exports;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test("each tier has the requested screen-height distance, with monotonic interpolation", () => {
  for (const [gain, distance] of Object.entries(TRAVEL_HEIGHTS)) assert.equal(travelScreens(Number(gain)), distance);
  near(travelScreens(12.5), 0.65);
  near(travelScreens(92.5), 5.25);
  let previous = 0;
  for (let gain = 0; gain <= 100; gain += 0.25) {
    const next = travelScreens(gain);
    assert.ok(next >= previous);
    previous = next;
  }
  assert.equal(travelScreens(-10), 0);
  assert.equal(travelScreens(Number.NaN), 0);
  assert.equal(travelScreens(1000), 6);
});

test("zero-point rounds create no travel or division-by-zero segments", () => {
  const empty = journeyPath([0, 0, 0]);
  assert.equal(empty.depth, 0);
  assert.equal(empty.screens, 0);
  assert.equal(empty.segments.length, 0);
  near(worldAtDepth(empty, 100), 5);
  const mixed = journeyPath([0, 10, 0, 100, 0]);
  assert.equal(mixed.segments.length, 2);
  assert.equal(mixed.depth, 110);
  assert.equal(mixed.screens, 6.5);
});

test("a restored journey maps every round boundary and mid-round score exactly", () => {
  const path = journeyPath([10, 15, 30, 60, 85, 100]);
  const depths = [0, 10, 25, 55, 115, 200, 300];
  const screens = [0, 0.5, 1.3, 2.8, 5.8, 10.3, 16.3];
  for (let i = 0; i < depths.length; i++) near(worldAtDepth(path, depths[i]), screens[i]);
  for (let i = 1; i < depths.length; i++) {
    near(worldAtDepth(path, (depths[i - 1] + depths[i]) / 2), (screens[i - 1] + screens[i]) / 2);
  }
  near(path.screens, 16.3);
  assert.equal(path.depth, 300);
  near(worldAtDepth(path, 350), 19.3);
  assert.equal(worldAtDepth(path, -1), 0);
});

test("repeated 100-point falls retain six heights per round without an Endless cap", () => {
  const path = journeyPath(Array(10_000).fill(100));
  assert.equal(path.depth, 1_000_000);
  assert.equal(path.screens, 60_000);
  assert.equal(path.segments.length, 128);
  const first = path.segments[0];
  assert.equal(first.fromDepth, 987_200);
  assert.equal(first.fromScreens, 59_232);
  near(worldAtDepth(path, path.depth - 50), 59_997);
  near(worldAtDepth(path, path.depth + 100), 60_006);
  for (let i = 1; i < path.segments.length; i++) {
    assert.equal(path.segments[i].fromDepth, path.segments[i - 1].toDepth);
    assert.equal(path.segments[i].fromScreens, path.segments[i - 1].toScreens);
  }
});

test("discarding old history preserves total sums and continuous nearby interpolation", () => {
  const gains = Array.from({ length: 1_000 }, (_, i) => [10, 15, 30, 60, 85, 100, 0][i % 7]);
  const path = journeyPath(gains);
  assert.equal(path.depth, gains.reduce((sum, gain) => sum + gain, 0));
  near(path.screens, gains.reduce((sum, gain) => sum + travelScreens(gain), 0));
  let previous = -Infinity;
  const start = path.segments[0].fromDepth;
  for (let depth = start; depth <= path.depth + 100; depth += 0.5) {
    const value = worldAtDepth(path, depth);
    assert.ok(Number.isFinite(value) && value >= previous);
    previous = value;
  }
  near(worldAtDepth(path, path.depth), path.screens);
});
