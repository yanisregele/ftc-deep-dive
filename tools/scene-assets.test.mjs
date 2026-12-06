import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
async function compiled(file, dependencies = {}) {
  const module = { exports: {} };
  const source = await readFile(file, "utf8");
  const output = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  vm.runInNewContext(output, { module, exports: module.exports,
    require(name) { if (name in dependencies) return dependencies[name]; return require(name); },
    AbortController, setTimeout, clearTimeout,
  });
  return module.exports;
}
const assets = await compiled("src/lib/scene-assets.ts");

test("resource progress advances only after actual loading/decoding finishes", async () => {
  const work = [], snapshots = [];
  const list = assets.SCENE_ASSETS.slice(0, 3);
  const completed = assets.loadAssetBatch(list, () => new Promise(resolve => work.push(resolve)), snapshot => snapshots.push(snapshot));
  await Promise.resolve();
  assert.equal(snapshots.at(-1).loaded, 0);
  work[1](); await new Promise(resolve => setImmediate(resolve));
  assert.equal(snapshots.at(-1).loaded, 1);
  assert.equal(snapshots.at(-1).total, 3);
  work[0](); work[2]();
  const result = await completed;
  assert.equal(result.loaded, 3); assert.equal(result.settled, 3); assert.equal(result.failed.length, 0);
});

test("failed resources never count as ready; a retry starts clean and can succeed", async () => {
  const list = assets.SCENE_ASSETS.slice(0, 2);
  const first = await assets.loadAssetBatch(list, async asset => { if (asset.url === list[0].url) throw new Error("offline"); }, () => {});
  assert.equal(first.loaded, 1); assert.equal(first.failed[0], list[0].url);
  const second = await assets.loadAssetBatch(list, async () => {}, () => {});
  assert.equal(second.loaded, 2); assert.equal(second.failed.length, 0);
  assert.equal(first.failed.length, 1, "Retry must not mutate evidence from the failed attempt");
});

test("a stalled image/font promise has a hard deadline even if it ignores AbortSignal", async () => {
  let aborted = false;
  const result = await assets.loadAssetBatch(assets.SCENE_ASSETS.slice(-1), (_, signal) => {
    signal.addEventListener("abort", () => { aborted = true; });
    return new Promise(() => {});
  }, () => {}, { timeoutMs: 15 });
  assert.equal(aborted, true); assert.equal(result.loaded, 0); assert.equal(result.failed.length, 1);
});

test("unmount cancellation settles pending loads without waiting for the network", async () => {
  const controller = new AbortController();
  const completed = assets.loadAssetBatch(assets.SCENE_ASSETS.slice(0, 2), () => new Promise(() => {}), () => {}, { signal: controller.signal });
  controller.abort();
  const result = await completed;
  assert.equal(result.failed.length, 2); assert.equal(result.settled, 2); assert.equal(result.loaded, 0);
});

test("preload manifest covers every shipped scene image and original local font", async () => {
  const { readdir } = await import("node:fs/promises");
  const images = (await readdir("public/game/bg")).filter(file => file.endsWith(".webp")).sort();
  assert.deepEqual(assets.SCENE_ASSETS.filter(asset => asset.kind === "image").map(asset => asset.url.split("/").at(-1)).sort().join(","), images.join(","));
  assert.equal(new Set(assets.SCENE_ASSETS.map(asset => asset.url)).size, assets.SCENE_ASSETS.length);
  for (const asset of assets.SCENE_ASSETS) {
    assert.ok(asset.url.startsWith("/game/"));
    assert.ok((await readFile(`public${asset.url}`)).length > 0);
    if (asset.kind === "font") assert.deepEqual(await readFile(`public${asset.url}`), await readFile(`src/content/games/media/${asset.url.split("/").at(-1)}`));
  }
});

test("first server HTML already contains the styled loading screen and an inert hidden game", async () => {
  const css = await compiled("src/components/games/scene-loading-css.ts");
  const gate = await compiled("src/components/games/scene-asset-gate.tsx", { "@/lib/scene-assets": assets });
  const layout = await compiled("src/app/layout.tsx", {
    "./globals.css": {},
    "@/components/games/scene-asset-gate": gate,
    "@/components/games/scene-loading-css": css,
    "@/lib/scene-assets": assets,
  });
  const html = renderToStaticMarkup(React.createElement(layout.default, { children: React.createElement("button", null, "Game controls") }));
  assert.ok(html.indexOf("<style>") < html.indexOf("<body>"));
  assert.ok(html.includes('.hive-game{opacity:0;visibility:hidden;'));
  assert.ok(html.includes("data-hive-loader"));
  assert.ok(html.includes('data-phase="loading"'));
  assert.ok(html.includes('data-revealed="false" inert="" aria-hidden="true"'));
  assert.ok(html.includes(`<progress class="daisy-progress hive-loader-progress" value="0" max="${assets.SCENE_ASSETS.length}"`));
  assert.ok(html.includes("hive-loader-robot"));
  assert.ok(html.includes('as="font"'));
  assert.ok(html.includes('prefers-reduced-motion:reduce'));
});
