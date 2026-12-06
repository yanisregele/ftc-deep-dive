import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { sceneHarness } from "./hive-scene-harness.mjs";

async function compile(file) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(await readFile(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { module, exports: module.exports, Math });
  return module.exports;
}
const config = await compile("src/components/games/hive-scene-config.ts");
const { idlePose, springStep, sampleQuality } = await compile("src/components/games/hive-life.ts");
const initial = () => ({ depth: 0, gains: [], active: true, record: 0, reduced: false,
  animateDescent: false, counter: { current: { textContent: "" } }, onSettled() {}, children: null });

test("one camera constant reveals at least 40% more world, including rare-fall overscan", () => {
  assert.ok(.8 / config.CAMERA_ZOOM >= 1.4);
  assert.equal(config.CAMERA_ZOOM, .5);
  assert.ok(config.WORLD_BOUNDS * config.CAMERA_ZOOM * .945 > 1);
});

test("idle has bounded varying amplitude and springs converge at 30/60/120 FPS", () => {
  const poses = Array.from({ length: 600 }, (_, i) => idlePose(i / 10));
  assert.ok(Math.max(...poses.map(p => p.y)) - Math.min(...poses.map(p => p.y)) > 25);
  assert.ok(poses.every(p => Math.abs(p.x) <= 12 && Math.abs(p.y) <= 19 && Math.abs(p.tilt) <= 4));
  assert.ok(Math.abs(idlePose(4).y - idlePose(4 + Math.PI * 2 / .91).y) > .5, "No short identical bob loop");
  for (const fps of [30, 60, 120]) {
    const state = { value: 0, velocity: 0 };
    for (let i=0;i<fps*3;i++) springStep(state, 8, 1/fps);
    assert.ok(Math.abs(state.value - 8) < .001);
    assert.ok(Number.isFinite(springStep(state, 0, 100)));
  }
});

test("quality hysteresis ignores isolated stalls and recovers gradually", () => {
  const state = { level: 2, bad: 0, good: 0 };
  sampleQuality(state, 20); assert.equal(state.level, 2);
  sampleQuality(state, 60); assert.equal(state.level, 2);
  for (let i=0;i<4;i++) sampleQuality(state, 25);
  assert.equal(state.level, 0);
  for (let i=0;i<3;i++) sampleQuality(state, 60);
  assert.equal(state.level, 0);
  sampleQuality(state, 60); assert.equal(state.level, 1);
});

test("real renderer reduces decorative population under sustained 25 FPS, preserving score and distance", () => {
  const scene = sceneHarness(config, initial(), 390, 844); scene.step(200, 40);
  assert.equal(scene.root.dataset.quality, "calm");
  assert.equal(scene.root.querySelectorAll("[data-pollen]").filter(n => !n.hidden).length, 4);
  assert.equal(scene.root.querySelectorAll("[data-hive-cell]").filter(n => n.style.display !== "none").length, 12);
  assert.equal(scene.root.dataset.visualScreens, "0.00000");
  assert.equal(scene.root.dataset.depth, "0.000"); scene.dispose();
});

test("entry and fall use real elapsed time even at five frames per second", () => {
  let entered = 0;
  let props = { ...initial(), active: false, entering: true, onEntered() { entered++; } };
  const scene = sceneHarness(config, props); scene.step(16, 200);
  assert.equal(entered, 1);
  props = { ...props, active: true, entering: false, depth: 100, gains: [100], animateDescent: true };
  scene.render(props); scene.step(22, 200);
  assert.equal(scene.root.dataset.depth, "100.000");
  assert.equal(scene.root.dataset.visualScreens, "6.00000"); scene.dispose();
});

test("zero-area resize during loading never sends the robot to the top-left corner", () => {
  const scene = sceneHarness(config, initial(), 1366, 768); scene.step();
  scene.resize(0, 0); scene.step(30);
  assert.equal(scene.root.dataset.viewport, "1366x768");
  const position = scene.root.querySelector("[data-robot]").style.transform;
  assert.ok(Number(position.match(/translate3d\(([^p]+)px/)[1]) > 600);
  scene.resize(390, 844); scene.step();
  assert.equal(scene.root.dataset.viewport, "390x844"); scene.dispose();
});
