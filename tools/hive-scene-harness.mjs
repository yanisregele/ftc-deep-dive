/** Minimal deterministic DOM/clock adapter for the real scene effect.
 * It tests scheduling and camera behavior, not browser rendering (checked visually). */
import vm from "node:vm";
import ts from "typescript";
import { readFile } from "node:fs/promises";

const compiled = ts.transpileModule(await readFile("src/components/games/hive-scene.tsx", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

const journeyModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(await readFile("src/components/games/hive-journey.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { module: journeyModule, exports: journeyModule.exports, Number, Math, Object });
const lifeModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(await readFile("src/components/games/hive-life.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { module: lifeModule, exports: lifeModule.exports, Math });
const sceneryCode = ts.transpileModule(await readFile("src/components/games/hive-scenery.tsx", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const colonyModule={exports:{}};
vm.runInNewContext(ts.transpileModule(await readFile("src/components/games/hive-colony.ts","utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,{module:colonyModule,exports:colonyModule.exports,Math});

export function sceneHarness(config, initialProps, width = 390, height = 844) {
  const refs = [], effects = [], cleanups = [], frames = new Map(), listeners = new Map();
  let cursor = 0, mounted = false, nextFrame = 1, now = 0, props = initialProps;
  let viewWidth = width, viewHeight = height, observedResize;
  const events = {
    addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name) { listeners.delete(name); },
  };
  const document = { ...events, hidden: false, documentElement: { ...events } };
  class Element {
    constructor(tag, attributes = {}) {
      this.tag = tag; this.attributes = attributes;
      this.style = { setProperty(name, value) { this[name] = value; } };
      this.dataset = {}; this.textContent = ""; this.hidden = false;
      this.children = [attributes.children].flat(Infinity).filter((child) => child instanceof Element);
    }
    querySelectorAll(selector) {
      const attr = selector.startsWith("[") ? selector.slice(1, -1) : null;
      const matches = [];
      const visit = (node) => {
        if (attr ? Object.hasOwn(node.attributes, attr) : node.tag === selector) matches.push(node);
        node.children.forEach(visit);
      };
      this.children.forEach(visit); return matches;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    setAttribute(name, value) { this.attributes[name] = value; }
    getBoundingClientRect() { return { width: viewWidth, height: viewHeight, left: 0, top: 0 }; }
  }
  function jsx(tag, attributes) {
    if (typeof tag === "function") return tag(attributes);
    const node = new Element(tag, attributes);
    if (attributes?.ref && !attributes.ref.current) attributes.ref.current = node;
    return node;
  }
  const react = {
    useRef(initial) { return refs[cursor++] ??= { current: initial }; },
    useEffect(callback, deps) { if (!mounted || !deps) effects.push(callback); },
  };
  const module = { exports: {} };
  const sceneryModule = { exports: {} };
  vm.runInNewContext(sceneryCode, { module: sceneryModule, exports: sceneryModule.exports,
    require() { return { jsx, jsxs: jsx, Fragment: "fragment" }; } });
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require(name) {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
      if (name === "./hive-scene-config") return config;
      if (name === "./hive-journey") return journeyModule.exports;
      if (name === "./hive-life") return lifeModule.exports;
      if (name === "./hive-colony") return colonyModule.exports;
      if (name === "./hive-scenery") return sceneryModule.exports;
      if (name.endsWith(".css")) return { default: new Proxy({}, { get: (_, key) => key }) };
      throw new Error(`Unexpected scene dependency ${name}`);
    },
    document, window: events,
    process: { env: { NODE_ENV: "test" } },
    ResizeObserver: class { constructor(callback) { observedResize = callback; } observe() {} disconnect() {} },
    Image: class { set src(value) { this.value = value; this.onload?.(); } get src() { return this.value; } },
    requestAnimationFrame(callback) { const id = nextFrame++; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    Math, Set,
  });
  function render(next = props) {
    props = next; cursor = 0; module.exports.HiveScene(props);
    for (const effect of effects.splice(0)) {
      const cleanup = effect(); if (cleanup) cleanups.push(cleanup);
    }
    mounted = true;
  }
  render();
  return {
    render,
    get root() { return refs[0].current; },
    get pendingFrames() { return frames.size; },
    step(count = 1, ms = 1000 / 60) {
      for (let i = 0; i < count; i++) {
        now += ms; const work = [...frames.values()]; frames.clear(); work.forEach((callback) => callback(now));
      }
    },
    hide(value) { document.hidden = value; listeners.get("visibilitychange")?.(); },
    resize(w, h) { viewWidth = w; viewHeight = h; observedResize(); },
    dispose() { cleanups.forEach((cleanup) => cleanup()); },
  };
}
