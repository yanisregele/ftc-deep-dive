import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
const code = ts.transpileModule(await readFile("src/lib/deep-dive.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const gameModule = { exports: {} };
vm.runInNewContext(code, { module: gameModule, exports: gameModule.exports, Map, Set, Date, Math });
const game = gameModule.exports;
const storageMap = new Map();
const storageModule = { exports: {} };
const storageCode = ts.transpileModule(await readFile("src/lib/deep-dive-storage.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
vm.runInNewContext(storageCode, {
  module: storageModule,
  exports: storageModule.exports,
  Date,
  localStorage: {
    getItem: (key) => storageMap.get(key) ?? null,
    setItem: (key, value) => storageMap.set(key, value),
  },
});
const storage = storageModule.exports;
const bank = JSON.parse(await readFile("src/content/games/deep-dive-questions.json", "utf8"));
const q = {
  id: "test",
  category: "mecanisme",
  answers: [
    { id: "a", label: "gear", synonyms: ["roată dințată", "roți dințate"], points: 10 },
    { id: "b", label: "planetary gearbox", synonyms: ["reductor planetar"], points: 100 },
    { id: "c", label: "M3", synonyms: [], points: 85, strict: true },
    { id: "d", label: "setPower", synonyms: [], points: 60, strict: true },
  ],
};
const start = (mode = "classic", deadline = 25_000) => ({
  mode,
  deck: [q.id],
  index: 0,
  score: 0,
  batteries: 3,
  deadline,
  phase: "playing",
  rounds: [],
});
test("normalization ignores case, Romanian diacritics, spaces, punctuation and hyphens", () => {
  assert.equal(game.matchAnswer(q, "  ROATĂ-DINȚATĂ ").answer.id, "a");
  assert.equal(game.matchAnswer(q, "PlanetaryGearbox").answer.id, "b");
  assert.equal(game.matchAnswer(q, "roți dințate").answer.id, "a");
  assert.equal(game.matchAnswer(q, "gears").answer.id, "a");
  assert.equal(game.matchAnswer(q, "planetary gearboxes").answer.id, "b");
});
test("small spelling errors are accepted only for unambiguous non-code words", () => {
  assert.equal(game.matchAnswer(q, "planetary gearbpx").answer.id, "b");
  assert.equal(game.matchAnswer(q, "geer"), null);
  assert.equal(game.matchAnswer(q, "M4"), null);
  assert.equal(game.matchAnswer(q, "setPowe"), null);
  assert.equal(game.matchAnswer(q, "set-power()").answer.id, "d");
  assert.equal(game.matchAnswer(q, ""), null);
  assert.equal(game.matchAnswer(q, "x".repeat(181)), null);
});
test("ambiguous fuzzy matches are rejected instead of guessed", () => {
  const ambiguous = {
    ...q,
    answers: [
      { id: "x", label: "abcdef", synonyms: [], points: 10 },
      { id: "y", label: "abcdeg", synonyms: [], points: 100 },
    ],
  };
  assert.equal(game.matchAnswer(ambiguous, "abcdeh"), null);
});
test("refusal leaves the live round, score and batteries unchanged", () => {
  const session = start("endless");
  assert.equal(game.settleRound(session, q, "banana", "submit", 100), session);
});
test("first accepted answer ends the round, without a speed bonus or duplicate score", () => {
  const quick = game.settleRound(start(), q, "gear", "submit", 1);
  const late = game.settleRound(start(), q, "gear", "submit", 24_999);
  assert.equal(quick.score, 10);
  assert.equal(late.score, 10);
  assert.equal(quick.phase, "feedback");
  assert.equal(game.settleRound(quick, q, "planetary gearbox", "submit", 100), quick);
});
test("timer is deadline-based across tab suspension and expires exactly at zero", () => {
  assert.equal(game.secondsLeft(25_000, 0), 25);
  assert.equal(game.secondsLeft(25_000, 24_999), 1);
  assert.equal(game.secondsLeft(25_000, 25_000), 0);
  assert.equal(game.remainingMs(25_000, 800_000), 0);
  const ended = game.settleRound(start("endless"), q, "banana", "submit", 25_000);
  assert.equal(ended.rounds[0].outcome, "timeout");
  assert.equal(ended.batteries, 2);
});
test("deadline auto-submission accepts valid buffer and only empty/invalid expiry loses a battery", () => {
  assert.equal(game.settleRound(start("endless"), q, "gear", "timeout", 25_000).batteries, 3);
  assert.equal(game.settleRound(start("endless"), q, "", "timeout", 25_000).batteries, 2);
});
test("pass loses one battery; a 100-point answer restores one up to three", () => {
  const passed = game.settleRound(start("endless"), q, "gear", "pass", 100);
  assert.equal(passed.score, 0);
  assert.equal(passed.batteries, 2);
  assert.equal(
    game.settleRound({ ...start("endless"), batteries: 1 }, q, "planetary gearbox", "submit", 100)
      .batteries,
    2,
  );
  assert.equal(
    game.settleRound(start("endless"), q, "planetary gearbox", "submit", 100).batteries,
    3,
  );
});
test("zero batteries ends Endless after feedback and cannot underflow", () => {
  const exhausted = game.settleRound({ ...start("endless"), batteries: 1 }, q, "", "pass", 100);
  assert.equal(exhausted.batteries, 0);
  assert.equal(game.continueSession(exhausted, [q], 1000).phase, "results");
});
test("Classic has seven questions and a maximum score of 700", () => {
  const questions = Array.from({ length: 10 }, (_, i) => ({
    ...q,
    id: `q${i}`,
    category: `category${i}`,
  }));
  let session = game.newSession("classic", questions, 0, () => 0.5);
  for (let i = 0; i < 7; i++) {
    const active = questions.find((question) => question.id === session.deck[session.index]);
    session = game.settleRound(session, active, "planetary gearbox", "submit", i * 30_000 + 1);
    session = game.continueSession(session, questions, (i + 1) * 30_000);
  }
  assert.equal(session.score, 700);
  assert.equal(session.rounds.length, 7);
  assert.equal(session.phase, "results");
});
test("deck has no repeats, starts with varied categories, and Endless renews a consumed deck", () => {
  const deck = game.questionDeck(bank.questions, () => 0.42);
  assert.equal(new Set(deck).size, bank.questions.length);
  const lookup = new Map(bank.questions.map((question) => [question.id, question]));
  assert.equal(new Set(deck.slice(0, 7).map((id) => lookup.get(id).category)).size, 7);
  const session = { ...start("endless"), deck, index: deck.length - 1, phase: "feedback" };
  const next = game.continueSession(session, bank.questions, 100_000, () => 0.42);
  assert.notEqual(next.deck[0], deck.at(-1));
  assert.equal(next.deadline, 125_000);
});
test("stale callbacks for previous questions cannot settle the next round", () => {
  const active = { ...start(), deck: ["different"] };
  assert.equal(game.settleRound(active, q, "gear", "submit", 100), active);
});
test("examples are genuinely rarer when available; 100 points never promises rarer examples", () => {
  const broad = bank.questions.find((q) => q.answers.length >= 25);
  const result = { answerId: broad.answers[0].id, points: 10 };
  const rare = game.examples(broad, result);
  assert.equal(rare.answers.length, 3);
  assert(rare.answers.every((answer) => answer.points > result.points));
  assert.equal(
    game.examples(broad, { answerId: broad.answers.at(-1).id, points: 100 }).rarer,
    false,
  );
});
test("JSON bank has unique ids, ten categories, legitimate point levels, sources, and round-tripping aliases", () => {
  assert(bank.questions.length >= 60);
  assert.equal(new Set(bank.questions.map((q) => q.category)).size, 10);
  assert.equal(new Set(bank.questions.map((q) => q.id)).size, bank.questions.length);
  for (const q of bank.questions) {
    assert(q.question && q.translation && q.sources.length && q.answers.length >= 3);
    assert(q.answers.length >= 25 || q.coverageNote, q.id);
    for (const source of q.sources)
      assert(source.status === "verified" && source.url.startsWith("https://"));
    assert.equal(new Set(q.answers.map((a) => a.id)).size, q.answers.length);
    for (const a of q.answers) {
      assert(game.POINTS.includes(a.points));
      for (const alias of [a.label, ...a.synonyms])
        assert.equal(game.matchAnswer(q, alias)?.answer.id, a.id, `${q.id}: ${alias}`);
    }
  }
});
test("records are independent per mode, persist and never decrease", () => {
  storageMap.clear();
  assert.equal(storage.readRecord("classic"), 0);
  assert.equal(storage.writeRecord("classic", 700), 700);
  assert.equal(storage.writeRecord("classic", 10), 700);
  assert.equal(storage.readRecord("endless"), 0);
  assert.equal(storage.writeRecord("endless", 1500), 1500);
  assert.equal(storage.readRecord("classic"), 700);
});
test("rejected answers are bounded, deduplicated and retain exportable question ids", () => {
  storageMap.clear();
  storage.recordRejected("test", " bad answer ");
  storage.recordRejected("test", "bad answer");
  assert.equal(storage.readRejected().length, 1);
  assert.equal(storage.readRejected()[0].questionId, "test");
  for (let i = 0; i < 510; i++) storage.recordRejected("test", `rejected ${i}`);
  assert.equal(storage.readRejected().length, 500);
  assert.equal(storage.readRejected().at(-1).input, "rejected 509");
});
test("a pass exactly on the deadline validates the last pre-deadline buffer", () => {
  const ended = game.settleRound(start("endless"), q, "planetary gearbox", "pass", 25_000);
  assert.equal(ended.rounds[0].outcome, "accepted");
  assert.equal(ended.batteries, 3);
});
