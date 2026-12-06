import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const module = { exports: {} };
vm.runInNewContext(ts.transpileModule(await readFile("src/lib/dive-audio.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { module, exports: module.exports });
const { DiveAudio } = module.exports;
function fixture() {
  let created = 0;
  const voices = [], gains = [];
  const param = () => ({ value: 0, events: [],
    setValueAtTime(value, at) { this.events.push([value, at]); },
    exponentialRampToValueAtTime(value, at) { this.events.push([value, at]); } });
  const context = { currentTime: 0, state: "running", destination: {}, closed: false,
    resume() { return Promise.resolve(); }, close() { this.closed = true; return Promise.resolve(); },
    createGain() { const gain = { gain: param(), connect() {}, disconnect() { this.disconnected = true; } }; gains.push(gain); return gain; },
    createOscillator() {
      const voice = { frequency: param(), connect() {}, disconnect() { this.disconnected = true; },
        start(at) { this.started = at; }, stop(at) { this.stopped = at; if (at === undefined) this.onended?.(); } };
      voices.push(voice); return voice;
    },
  };
  const audio = new DiveAudio(() => { created++; return context; });
  return { audio, context, voices, gains, get created() { return created; } };
}
test("audio stays silent and creates no context until explicitly enabled", () => {
  const f = fixture(); f.audio.play("accepted", 100); assert.equal(f.created, 0);
  assert.equal(f.audio.setEnabled(true), true); f.audio.play("accepted", 100);
  assert.equal(f.created, 1); assert.equal(f.voices.length, 4);
  f.audio.setEnabled(false); const count = f.voices.length;
  f.audio.play("question"); assert.equal(f.voices.length, count);
  assert.ok(f.voices.every(v => v.disconnected));
  f.audio.setEnabled(true); assert.equal(f.created, 1); f.audio.dispose();
});
test("typing is rate limited; erasing changes pitch; no voice lingers", () => {
  const f = fixture(); f.audio.setEnabled(true);
  for (let i=0;i<30;i++) f.audio.play("type");
  assert.equal(f.voices.length, 1);
  f.context.currentTime = .05; f.audio.play("erase");
  assert.equal(f.voices.length, 2);
  assert.equal(f.voices[1].frequency.events[0][0], 330);
  for (const voice of f.voices) { assert.ok(voice.stopped - voice.started < .06); voice.onended(); }
  assert.ok(f.voices.every(v => v.disconnected));
});
test("each interaction has a finite envelope and hidden tabs stay quiet", () => {
  for (const event of ["submit","question","accepted","rejected","pass","timeout","warning","enter","arrival","zone","finish"]) {
    const f = fixture(); f.audio.setEnabled(true); f.audio.play(event, 100);
    assert.ok(f.voices.length > 0, event);
    assert.ok(f.voices.every(v => v.stopped > v.started && v.stopped < 1), event);
    assert.ok(f.gains.slice(1).every(g => g.gain.events.at(-1)[0] === .0001), event);
    f.audio.setVisible(false); const count = f.voices.length;
    f.audio.play(event); assert.equal(f.voices.length, count);
    f.audio.setVisible(true); f.audio.play(event); assert.ok(f.voices.length > count);
    f.audio.dispose(); assert.equal(f.context.closed, true);
  }
});
test("rapid events have a bounded voice count and unavailable audio fails safely", () => {
  const f = fixture(); f.audio.setEnabled(true);
  for(let i=0;i<100;i++) f.audio.play("accepted", 100);
  assert.equal(f.voices.length, 24);
  const broken = new DiveAudio(() => { throw Error("No audio support"); });
  assert.equal(broken.setEnabled(true), false);
  assert.doesNotThrow(() => { broken.play("question"); broken.dispose(); });
});
