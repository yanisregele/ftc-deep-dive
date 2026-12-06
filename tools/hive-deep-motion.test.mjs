import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { sceneHarness } from "./hive-scene-harness.mjs";

const configModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(await readFile("src/components/games/hive-scene-config.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { module: configModule, exports: configModule.exports, Math });
const config = configModule.exports;
const tiers = [[10, .5], [30, 1.5], [60, 3], [85, 4.5], [100, 6]];
const near = (a, b, epsilon = .025) => assert.ok(Math.abs(a - b) < epsilon, `${a} != ${b}`);

function initialProps() {
  return { depth: 0, gains: [], active: true, record: 0, animateDescent: false, reduced: false,
    counter: { current: { textContent: "" } }, onSettled() {}, children: null };
}
function scale(scene) {
  return Number(scene.root.querySelector("[data-world]").style.transform.match(/scale\(([^)]+)\)/)[1]);
}
function translateY(node) {
  return Number(node.style.transform.match(/translate3d\([^,]+,([^p]+)px/)[1]);
}
// Compose the actual non-wrapping cottage transform with the parent world zoom.
// This proves geometry travels, rather than only testing the camera data counter.
function visibleSurfaceY(scene, height) {
  return height / 2 + (translateY(scene.root.querySelector("[data-surface]")) - height * config.WORLD_BOUNDS / 2) * scale(scene);
}
const cameraOffset = scene => Number(scene.root.dataset.cameraOffset);
function finish(scene) {
  let frames = 0;
  do {
    scene.step(1, 1000 / 120);
    if (++frames > 800) throw new Error("Descent never settled");
  } while (scene.root.dataset.travelling === "true");
  return frames * 1000 / 120;
}

for (const [width, height] of [[1920, 1080], [1366, 768], [390, 844]]) {
  test(`renderer moves 10/30/60/85/100 points by .5/1.5/3/4.5/6 visible screens at ${width}x${height}`, () => {
    for (const [gain, distance] of tiers) {
      let props = initialProps();
      const scene = sceneHarness(config, props, width, height);
      scene.step();
      const before = visibleSurfaceY(scene, height);
      const beforeOffset = cameraOffset(scene);
      props = { ...props, depth: gain, gains: [gain], animateDescent: true };
      scene.render(props);
      const actualDuration = finish(scene);
      near(Number(scene.root.dataset.visualScreens), distance, 1e-8);
      near((before - visibleSurfaceY(scene, height) - cameraOffset(scene) + beforeOffset) / height, distance, 1e-6);
      near(scale(scene), config.CAMERA_ZOOM, 1e-8);
      assert.equal(scene.root.dataset.depth, gain.toFixed(3));
      assert.equal(Number(props.counter.current.textContent), gain);
      assert.ok(actualDuration >= config.descentDuration(gain) - 10);
      assert.ok(actualDuration <= config.descentDuration(gain) + 200);
      scene.dispose();
    }
  });
}

test("100-point plunge is monotonic despite the pullback, reaches six screens, then holds position", () => {
  let props = initialProps();
  const scene = sceneHarness(config, props, 1366, 768);
  scene.step();
  props = { ...props, depth: 100, gains: [100], animateDescent: true }; scene.render(props);
  let previous = 0, sawPullback = false;
  for (let frame = 0; frame < 600; frame++) {
    scene.step(1, 1000 / 120);
    const distance = Number(scene.root.dataset.visualScreens);
    assert.ok(distance >= previous && distance <= 6); previous = distance;
    sawPullback ||= scale(scene) < config.CAMERA_ZOOM * .98;
  }
  assert.ok(sawPullback, "Rare fall must pull the scenery camera back");
  assert.equal(previous, 6);
  const landed = visibleSurfaceY(scene, 768);
  props = { ...props, gains: [100, 0], animateDescent: false }; scene.render(props); scene.step(60);
  near(visibleSurfaceY(scene, 768), landed, 7);
  assert.equal(scene.root.dataset.visualScreens, "6.00000", "Zero points may only bob the camera, never add distance");
  assert.equal(scene.root.dataset.travelling, "false");
  scene.dispose();
});

test("consecutive 100-point falls preserve accumulated physical distance and do not replay history", () => {
  let props = initialProps();
  const scene = sceneHarness(config, props, 390, 844); scene.step();
  const start = visibleSurfaceY(scene, 844);
  const startOffset = cameraOffset(scene);
  for (let round = 1; round <= 5; round++) {
    props = { ...props, depth: round * 100, gains: Array(round).fill(100), animateDescent: true };
    scene.render(props); finish(scene);
    near(Number(scene.root.dataset.visualScreens), round * 6, 1e-8);
    near((start - visibleSurfaceY(scene, 844) - cameraOffset(scene) + startOffset) / 844, round * 6, 1e-6);
  }
  scene.dispose();
  const restored = sceneHarness(config, { ...props, depth: 20_000, gains: Array(200).fill(100) }, 390, 844);
  restored.step();
  assert.equal(restored.root.dataset.travelling, "false");
  assert.equal(restored.root.dataset.visualScreens, "1200.00000");
  restored.dispose();
});

test("menu reset, hidden-tab pause and reduced-motion interruption keep both coordinate systems correct", () => {
  let props = initialProps();
  const scene = sceneHarness(config, props, 1366, 768); scene.step();
  props = { ...props, depth: 100, gains: [100], animateDescent: true }; scene.render(props); scene.step(80);
  const pausedDepth = scene.root.dataset.depth, pausedScreens = scene.root.dataset.visualScreens;
  scene.hide(true); scene.step(600); scene.hide(false); scene.step();
  assert.equal(scene.root.dataset.depth, pausedDepth);
  assert.equal(scene.root.dataset.visualScreens, pausedScreens);
  props = { ...props, reduced: true }; scene.render(props); scene.step();
  assert.equal(scene.root.dataset.depth, "100.000");
  assert.equal(scene.root.dataset.visualScreens, "6.00000");
  assert.equal(scene.pendingFrames, 0);
  props = { ...initialProps(), active: false, reduced: true }; scene.render(props); scene.step();
  assert.equal(scene.root.dataset.depth, "0.000");
  assert.equal(scene.root.dataset.visualScreens, "0.00000");
  scene.dispose();
});
