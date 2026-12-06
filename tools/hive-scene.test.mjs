import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import vm from "node:vm";
import sharp from "sharp";
import ts from "typescript";
import { sceneHarness } from "./hive-scene-harness.mjs";

const module = { exports: {} };
const code = ts.transpileModule(await readFile("src/components/games/hive-scene-config.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
vm.runInNewContext(code, { module, exports: module.exports, Math });
const { HIVE, HIVE_ZONES, easeDive, descentDuration, wrap, zoneIndex, seeded } = module.exports;

test("the actual scene synchronizes score/camera, pauses when hidden, and sleeps in reduced motion", () => {
  const counter = { current: { textContent: "" } }, settled = [];
  let props = { depth: 0, active: true, record: 0, animateDescent: false, reduced: false,
    counter, onSettled: (depth) => settled.push(depth), children: null };
  const scene = sceneHarness(module.exports, props);
  scene.step();
  assert.ok(scene.root.querySelector("[data-surface]").style.transform.includes("translate3d"), "Cottage moves out with the world instead of disappearing");
  assert.equal(Number(scene.root.querySelector("[data-flowers]").style.opacity), 0, "Surface fades only after the entrance journey");
  props = { ...props, depth: 100, animateDescent: true }; scene.render(props); scene.step(90);
  const mid = Number(scene.root.dataset.depth);
  assert.ok(mid > 0 && mid < 100);
  assert.equal(Number(counter.current.textContent), Math.floor(mid));
  assert.equal(scene.pendingFrames, 1, "One animation loop only");
  scene.hide(true); assert.equal(scene.pendingFrames, 0); scene.step(1000);
  assert.equal(Number(scene.root.dataset.depth), mid, "Hidden time must not advance animation");
  scene.hide(false); scene.step();
  assert.equal(Number(scene.root.dataset.depth), mid, "Resume must not jump by the hidden duration");
  scene.step(200);
  assert.equal(scene.root.dataset.depth, "100.000"); assert.equal(counter.current.textContent, "100");
  assert.equal(settled.at(-1), 100);
  props = { ...props, animateDescent: false }; scene.render(props); scene.step(30);
  assert.equal(scene.root.dataset.depth, "100.000", "Refusal/no score change must not move camera");
  props = { ...props, depth: 200, animateDescent: true, reduced: true }; scene.render(props); scene.step();
  assert.equal(scene.root.dataset.depth, "200.000"); assert.equal(counter.current.textContent, "200");
  assert.equal(scene.pendingFrames, 0, "Reduced motion must not poll or animate while idle");
  const transform = scene.root.querySelector("[data-robot]").style.transform;
  scene.step(100); assert.equal(scene.root.querySelector("[data-robot]").style.transform, transform);
  scene.dispose(); assert.equal(scene.pendingFrames, 0);
});

test("a restored Endless depth initializes exactly, without replaying the whole descent", () => {
  const counter = { current: { textContent: "" } };
  const scene = sceneHarness(module.exports, { depth: 12_345, active: true, record: 0,
    animateDescent: true, reduced: false, counter, onSettled() {}, children: null });
  scene.step(); assert.equal(scene.root.dataset.depth, "12345.000");
  assert.equal(scene.root.dataset.travelling, "false");
  assert.equal(counter.current.textContent.replaceAll(".", ""), "12345"); scene.dispose();
});

test("camera interpolation is monotonic, proportional and lands on the exact score", () => {
  for (const gain of [0, 10, 15, 30, 60, 85, 100]) {
    let previous = 137;
    for (let frame = 0; frame <= 180; frame++) {
      const depth = 137 + gain * easeDive(frame / 180);
      assert.ok(depth >= previous && depth <= 137 + gain); previous = depth;
    }
    assert.equal(previous, 137 + gain);
  }
  assert.ok(descentDuration(10) < descentDuration(100));
  assert.equal(descentDuration(0), HIVE.descentMinMs);
  assert.equal(descentDuration(1000), HIVE.descentMaxMs);
});

test("zone transitions occur at real cm boundaries, with a bounded Endless zone", () => {
  HIVE_ZONES.forEach((zone, i) => {
    assert.equal(zoneIndex(zone.depth), i);
    if (i) assert.equal(zoneIndex(zone.depth - 0.001), i - 1);
  });
  assert.equal(zoneIndex(100_000), HIVE_ZONES.length - 1);
  for (const depth of [0, 700, 1000, 100_000, -10]) {
    const offset = wrap(depth * 1.3, 768);
    assert.ok(offset >= 0 && offset < 768);
    assert.ok(Math.abs(wrap(depth * 1.3 + 768, 768) - offset) < 1e-8);
  }
});

test("seeded animation paths are reproducible and remain inside their numeric bounds", () => {
  const first = seeded(HIVE.seed), second = seeded(HIVE.seed);
  for (let i = 0; i < 1000; i++) {
    const value = first(); assert.equal(value, second()); assert.ok(value >= 0 && value < 1);
  }
});

test("five independent parallax speeds, bounded mobile population and no video/GIF assets", async () => {
  assert.equal(new Set(HIVE.layerSpeeds).size, 5);
  assert.ok(HIVE.mobileBeeCount < HIVE.beeCount && HIVE.beeCount <= 10);
  assert.ok(HIVE.mobilePollenCount < HIVE.pollenCount && HIVE.pollenCount <= 40);
  const files = await readdir("public/game/bg");
  assert.ok(!files.some((f) => /\.(mp4|webm|gif)$/i.test(f)));
  let bytes = 0;
  for (const file of files) bytes += (await stat(`public/game/bg/${file}`)).size;
  assert.ok(bytes < 6 * 1024 * 1024, `Scenery is ${bytes} bytes`);
});

test("full-size plates have binary true alpha and empty transparent text centers", async () => {
  for (const name of ["layer-01-combs", "layer-02-structure", "layer-03-honey", "layer-04-foreground"]) {
    const image = sharp(`public/game/bg/${name}.webp`), metadata = await image.metadata();
    assert.ok(metadata.width >= 2560); assert.ok(metadata.hasAlpha);
    const { data, info } = await image.resize(384, 256, { kernel: "nearest" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < data.length; i += 4) assert.ok(data[i] === 0 || data[i] === 255);
    for (let y = 0; y < info.height; y++) {
      assert.equal(data[(y * info.width + Math.floor(info.width / 2)) * 4 + 3], 0);
    }
  }
});

test("all repeating art plates have identical top/bottom scanlines", async () => {
  const manifest = JSON.parse(await readFile("public/game/bg/manifest.json", "utf8"));
  for (const { file } of manifest.filter((f) => /zone-|layer-0[1-4]/.test(f.file))) {
    const { data, info } = await sharp(`public/game/bg/${file}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const stride = info.width * 4;
    assert.deepEqual(data.subarray(0, stride), data.subarray((info.height - 1) * stride), file);
  }
  const bee = await sharp("public/game/bg/bee-flap.webp").metadata();
  assert.equal(bee.width, 128); assert.equal(bee.height, 48); assert.ok(bee.hasAlpha);
});


test("the camera follows: robot remains central for every scoring tier", () => {
  function peak(gain) {
    const counter = { current: { textContent: "" } };
    let props = { depth: 0, active: true, record: 0, animateDescent: false, reduced: false,
      counter, onSettled() {}, children: null };
    const scene = sceneHarness(module.exports, props, 1440, 810);
    scene.step(); props = { ...props, depth: gain, animateDescent: true }; scene.render(props);
    let maximum = 0;
    for (let frame=0;frame<250;frame++) {
      scene.step();
      const transform = scene.root.querySelector("[data-robot]").style.transform;
      maximum = Math.max(maximum, Number(transform.match(/translate3d\([^,]+,([^p]+)px/)[1]) + parseFloat(scene.root.querySelector("[data-robot]").style.height) / 2);
    }
    assert.equal(scene.root.dataset.depth, gain.toFixed(3)); scene.dispose(); return maximum / 810;
  }
  for (const gain of [10, 60, 100]) { assert.ok(peak(gain) >= .31); assert.ok(peak(gain) < .49); }
  assert.equal(module.exports.descentDuration(10), 1000);
  assert.equal(module.exports.descentDuration(100), 4000);
});

test("milestone callback fires as camera crosses the threshold, before settling", () => {
  let scene; const events=[];
  let props={depth:200,active:true,record:0,animateDescent:false,reduced:false,
    counter:{current:{textContent:""}},onSettled(){},children:null,
    onBiome(zone){events.push({zone,depth:scene ? Number(scene.root.dataset.depth) : 200});}};
  scene=sceneHarness(module.exports,props); scene.step();
  props={...props,depth:300,animateDescent:true};scene.render(props);
  const palettes=scene.root.querySelectorAll("[data-palette]");
  let blended=false, largestShadeStep=0;
  let previousShade=Number(scene.root.querySelector("[data-light]").style.opacity);
  for(let frame=0;frame<250;frame++) {
    scene.step();
    blended ||= Number(palettes[2].style.opacity)>0 && Number(palettes[3].style.opacity)>0;
    const shade=Number(scene.root.querySelector("[data-light]").style.opacity);
    largestShadeStep=Math.max(largestShadeStep,Math.abs(shade-previousShade)); previousShade=shade;
  }
  const crossed=events.find(event=>event.zone===3);
  assert.ok(crossed.depth>=240 && crossed.depth<242);
  assert.ok(blended, "Biome colors must crossfade while the camera is moving");
  assert.ok(largestShadeStep<0.01, "Depth lighting must not jump at the milestone");
  assert.equal(scene.root.dataset.depth,"300.000");scene.dispose();
});


test("crossing successive zones keeps existing blend weights and never flashes the screen", () => {
  let props={depth:200,active:true,record:0,animateDescent:false,reduced:false,
    counter:{current:{textContent:""}},onSettled(){},children:null};
  const scene=sceneHarness(module.exports,props);
  scene.step(180);
  const palettes=scene.root.querySelectorAll("[data-palette]");
  let previous=palettes.map(node=>Number(node.style.opacity)), crossings=0;
  let lastZone=scene.root.dataset.biome;
  props={...props,depth:635,animateDescent:true};scene.render(props);
  for(let i=0;i<400;i++) {
    scene.step();
    const weights=palettes.map(node=>Number(node.style.opacity));
    assert.ok(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-9, "Color coverage stays constant");
    assert.ok(weights.every((weight,j)=>Math.abs(weight-previous[j])<.023), "No layer resets at a new boundary");
    if(lastZone!==scene.root.dataset.biome)crossings++;
    lastZone=scene.root.dataset.biome; previous=weights;
  }
  assert.ok(crossings>=4);
  assert.equal(scene.root.querySelector("[data-flash]"),null);
  scene.dispose();
});

test("anticipation, fall and recovery meet without position or velocity discontinuities", () => {
  const {fallOffset, FALL_HOP_END, FALL_PEAK_AT}=module.exports;
  const epsilon=1e-5;
  for(const gain of [10,30,60,100]) {
    assert.equal(Math.abs(fallOffset(0,gain)),0);
    assert.equal(Math.abs(fallOffset(1,gain)),0);
    for(const t of [FALL_HOP_END,FALL_PEAK_AT]) {
      const left=(fallOffset(t,gain)-fallOffset(t-epsilon,gain))/epsilon;
      const right=(fallOffset(t+epsilon,gain)-fallOffset(t,gain))/epsilon;
      assert.ok(Math.abs(left-right)<0.001, 'Motion must be C1 at phase boundaries');
    }
  }
});

test("entry completes once after the journey, pauses when hidden, and restarts cleanly", () => {
  let entered = 0;
  let props = { depth: 0, active: false, entering: false, record: 0, reduced: false,
    animateDescent: false, counter: { current: { textContent: "" } }, onSettled() {},
    onEntered() { entered++; }, children: null };
  const scene = sceneHarness(module.exports, props);
  props = { ...props, entering: true }; scene.render(props); scene.step(70);
  assert.equal(entered, 0); assert.ok(Number(scene.root.dataset.entry) > 0);
  const entry = scene.root.dataset.entry;
  scene.hide(true); scene.step(200); assert.equal(scene.root.dataset.entry, entry);
  scene.hide(false); scene.step(200); assert.equal(entered, 1);
  scene.step(200); assert.equal(entered, 1);
  props = { ...props, entering: false, active: true }; scene.render(props); scene.step();
  props = { ...props, entering: true, active: false }; scene.render(props); scene.step();
  assert.ok(Number(scene.root.dataset.entry) < .02); scene.step(200);
  assert.equal(entered, 2); scene.dispose();
});

test("world distance scales with score; zero points never move the camera; reduced motion interrupts safely", () => {
  let props = { depth: 0, active: true, record: 0, reduced: false, animateDescent: false,
    counter: { current: { textContent: "" } }, onSettled() {}, children: null };
  const scene = sceneHarness(module.exports, props, 1366, 768); scene.step();
  const start = Number(scene.root.dataset.cameraY);
  scene.step(30);
  assert.equal(scene.root.dataset.visualScreens, "0.00000");
  assert.ok(Math.abs(Number(scene.root.dataset.cameraY) - start) < 6, "Idle sway stays within three screen pixels");
  props = { ...props, depth: 60, animateDescent: true }; scene.render(props); scene.step(30);
  assert.ok(Number(scene.root.dataset.depth) > 0 && Number(scene.root.dataset.depth) < 60);
  props = { ...props, reduced: true }; scene.render(props); scene.step();
  assert.equal(scene.root.dataset.depth, "60.000"); assert.equal(scene.pendingFrames, 0);
  assert.ok(Math.abs(Number(scene.root.dataset.cameraY) - start - 3 * 768 / module.exports.CAMERA_ZOOM) < .02);
  scene.dispose();
});
