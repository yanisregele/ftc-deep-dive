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
  assert.equal(scene.root.querySelector("[data-surface]").style.opacity, "0", "Cottage stays out of the active calm zone");
  assert.ok(Number(scene.root.querySelector("[data-flowers]").style.opacity) > 0, "Edge flowers remain visible to react to the dive");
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
  assert.equal(zoneIndex(100_000), 3);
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


test("large falls plunge over 60% of the screen and recover; short falls stay short", () => {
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
      maximum = Math.max(maximum, Number(transform.match(/translate3d\([^,]+,([^p]+)px/)[1]) + 19);
    }
    assert.equal(scene.root.dataset.depth, gain.toFixed(3)); scene.dispose(); return maximum / 810;
  }
  assert.ok(peak(100) > 0.60); assert.ok(peak(10) < 0.30);
  assert.equal(module.exports.descentDuration(10), 1200);
  assert.equal(module.exports.descentDuration(100), 3500);
});

test("milestone callback fires as camera crosses the threshold, before settling", () => {
  let scene; const events=[];
  let props={depth:100,active:true,record:0,animateDescent:false,reduced:false,
    counter:{current:{textContent:""}},onSettled(){},children:null,
    onBiome(zone){events.push({zone,depth:scene ? Number(scene.root.dataset.depth) : 100});}};
  scene=sceneHarness(module.exports,props); scene.step();
  props={...props,depth:200,animateDescent:true};scene.render(props);
  const palettes=scene.root.querySelectorAll("[data-palette]");
  let blended=false, largestShadeStep=0;
  let previousShade=Number(scene.root.querySelector("[data-light]").style.opacity);
  for(let frame=0;frame<250;frame++) {
    scene.step();
    blended ||= Number(palettes[0].style.opacity)>0 && Number(palettes[1].style.opacity)>0;
    const shade=Number(scene.root.querySelector("[data-light]").style.opacity);
    largestShadeStep=Math.max(largestShadeStep,Math.abs(shade-previousShade)); previousShade=shade;
  }
  const crossed=events.find(event=>event.zone===1);
  assert.ok(crossed.depth>=150 && crossed.depth<152);
  assert.ok(blended, "Biome colors must crossfade while the camera is moving");
  assert.ok(largestShadeStep<0.01, "Depth lighting must not jump at the milestone");
  assert.equal(scene.root.dataset.depth,"200.000");scene.dispose();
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
