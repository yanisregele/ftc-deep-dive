"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import bank from "@/content/games/deep-dive-questions.json";
import {
  TIERS,
  continueSession,
  newSession,
  resultText,
  secondsLeft,
  settleRound,
  type Mode,
  type Question,
  type Session,
} from "@/lib/deep-dive";
import { readRecord, readRejected, recordRejected, writeRecord } from "@/lib/deep-dive-storage";
import { DiveArcade } from "./dive-arcade";
import { DiveAudio, type DiveSound } from "@/lib/dive-audio";
const questions = bank.questions as Question[];
const byId = new Map(questions.map((question) => [question.id, question]));
export function DeepDive() {
  const [mode, setMode] = useState<Mode>("classic");
  const [session, setSession] = useState<Session | null>(null);
  const [input, setInput] = useState("");
  const [clock, setClock] = useState(0);
  const [notice, setNotice] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [sound, setSound] = useState(false);
  const [record, setRecord] = useState(0);
  const [previousRecord, setPreviousRecord] = useState(0);
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const current = useRef<Session | null>(null);
  const buffer = useRef("");
  const answerField = useRef<HTMLInputElement>(null);
  const feedbackTitle = useRef<HTMLHeadingElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const audio = useRef<DiveAudio | null>(null);
  const warnedRound = useRef("");
  const [rejectedCount, setRejectedCount] = useState(0);
  const question = session ? byId.get(session.deck[session.index])! : null;
  const seconds = session ? secondsLeft(session.deadline, clock) : 25;
  const playing = session?.phase === "playing";

  function commit(next: Session) {
    current.current = next;
    setSession(next);
  }
  function sfx(event: DiveSound, points?: number) { audio.current?.play(event, points); }
  function rejected(q: Question, value: string) {
    if (!value.trim()) return;
    try {
      recordRejected(q.id, value);
      setRejectedCount(readRejected().length);
    } catch {
      setStorageNotice(
        "Browserul nu permite salvarea locală. Refuzurile și recordul pot fi pierdute la închiderea paginii.",
      );
    }
  }
  function finishRound(action: "submit" | "pass" | "timeout") {
    const active = current.current;
    if (!active || active.phase !== "playing") return;
    const q = byId.get(active.deck[active.index])!;
    const now = Date.now();
    const effectiveAction = now >= active.deadline ? "timeout" : action;
    const next = settleRound(active, q, buffer.current, effectiveAction, now);
    if (next === active) {
      setNotice(
        buffer.current.trim()
          ? "Nu găsesc răspunsul în banca acestei întrebări. Mai poți încerca."
          : "Scrie un răspuns sau alege Pas.",
      );
      rejected(q, buffer.current);
      sfx("rejected");
      answerField.current?.focus();
      answerField.current?.select();
      return;
    }
    const last = next.rounds.at(-1)!;
    if (last.outcome === "timeout") rejected(q, buffer.current);
    setNotice(
      last.outcome === "accepted"
        ? `Răspuns acceptat. ${last.points} de puncte. ${TIERS[last.points as keyof typeof TIERS].name}.`
        : last.outcome === "passed"
          ? "Ai ales Pas. Zero puncte."
          : "Timpul a expirat. Răspunsul din câmp nu a fost acceptat.",
    );
    sfx(last.outcome === "accepted" ? "accepted" : last.outcome === "passed" ? "pass" : "timeout", last.points);
    commit(next);
  }

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setRecord(readRecord(mode));
        setRejectedCount(readRejected().length);
      } catch {
        setStorageNotice("Salvarea locală nu este disponibilă în acest browser.");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  useEffect(() => {
    const visibility = () => audio.current?.setVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => { document.removeEventListener("visibilitychange", visibility); audio.current?.dispose(); };
  }, []);

  useEffect(() => {
    if (!playing || !session) return;
    const roundKey = `${session.rounds.length}:${session.deck[session.index]}`;
    function tick() {
      const active = current.current;
      if (
        !active ||
        active.phase !== "playing" ||
        `${active.rounds.length}:${active.deck[active.index]}` !== roundKey
      )
        return;
      const now = Date.now();
      setClock((previous) =>
        Math.ceil((active.deadline - previous) / 1000) === Math.ceil((active.deadline - now) / 1000)
          ? previous
          : now,
      );
      if (now >= active.deadline) {
        const q = byId.get(active.deck[active.index])!;
        const next = settleRound(active, q, buffer.current, "timeout", now);
        const last = next.rounds.at(-1)!;
        sfx(last.outcome === "accepted" ? "accepted" : "timeout", last.points);
        if (last.outcome === "timeout" && buffer.current.trim()) {
          try {
            recordRejected(q.id, buffer.current);
            setRejectedCount(readRejected().length);
          } catch {
            setStorageNotice("Răspunsul refuzat nu a putut fi salvat local.");
          }
        }
        current.current = next;
        setSession(next);
        setNotice(
          last.outcome === "accepted"
            ? `Răspunsul din câmp a fost trimis automat: acceptat, ${last.points} puncte.`
            : "Timpul a expirat. Zero puncte.",
        );
        requestAnimationFrame(() => feedbackTitle.current?.focus());
      } else if (active.deadline - now <= 5000 && warnedRound.current !== roundKey) {
        warnedRound.current = roundKey;
        setNotice("Mai ai 5 secunde. La expirare, răspunsul din câmp se trimite automat.");
        sfx("warning");
      }
    }
    const interval = window.setInterval(tick, 100);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    const frame = requestAnimationFrame(() => {
      answerField.current?.focus({ preventScroll: true });
      tick();
    });
    return () => {
      clearInterval(interval);
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [playing, session?.deadline, session?.index, session?.rounds.length, session]);

  useEffect(() => {
    if (session?.phase !== "feedback" && session?.phase !== "results") return;
    const frame = requestAnimationFrame(() =>
      (session.phase === "results" ? resultTitle : feedbackTitle).current?.focus({
        preventScroll: true,
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [session?.phase]);

  function start() {
    const now = Date.now();
    try {
      const best = readRecord(mode);
      setRecord(best);
      setPreviousRecord(best);
    } catch {
      setPreviousRecord(record);
    }
    buffer.current = "";
    setInput("");
    setNotice("");
    setClock(now);
    setCopy("idle");
    warnedRound.current = "";
    commit(newSession(mode, questions, now));
    sfx("question");
  }
  function advance() {
    if (!current.current) return;
    const now = Date.now(),
      next = continueSession(current.current, questions, now);
    if (next.phase === "results") {
      try {
        setRecord(writeRecord(next.mode, next.score));
      } catch {
        setRecord((value) => Math.max(value, next.score));
        setStorageNotice("Recordul nu a putut fi salvat. Îl păstrăm până închizi pagina.");
      }
    }
    buffer.current = "";
    setInput("");
    setNotice("");
    setClock(now);
    commit(next);
    sfx(next.phase === "results" ? "finish" : "question");
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    sfx("submit");
    finishRound("submit");
  }
  function toggleSound() {
    const enabled = !sound;
    audio.current ??= new DiveAudio();
    if (!audio.current.setEnabled(enabled)) {
      setNotice("Sunetul nu este disponibil în acest browser.");
      return;
    }
    setSound(enabled);
    if (enabled) sfx("question");
  }
  async function copyResult() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(resultText(session));
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }
  function exportRejected() {
    try {
      const rows = readRejected();
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                game: "FTC Deep Dive",
                bankVersion: bank.version,
                exportedAt: new Date().toISOString(),
                rejected: rows,
              },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "ftc-deep-dive-refuzuri.json";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(`${rows.length} răspunsuri refuzate exportate.`);
    } catch {
      setStorageNotice(
        "Exportul nu este disponibil: browserul blochează accesul la salvările locale.",
      );
    }
  }
  return (
    <DiveArcade
      questions={questions}
      model={{
        mode,
        session,
        question,
        seconds,
        input,
        notice,
        storageNotice,
        sound,
        record,
        previousRecord,
        copy,
        rejectedCount,
      }}
      refs={{ answerField, feedbackTitle, resultTitle }}
      actions={{
        setMode,
        start,
        advance,
        submit,
        toggleSound,
        sceneSound: sfx,
        copyResult,
        exportRejected,
        pass: () => finishRound("pass"),
        menu: () => {
          current.current = null;
          setSession(null);
          setNotice("");
        },
        changeAnswer: (value) => {
          if (current.current && Date.now() >= current.current.deadline) {
            finishRound("timeout");
            return;
          }
          if (value !== buffer.current) sfx(value.length < buffer.current.length ? "erase" : "type");
          buffer.current = value;
          setInput(value);
          setNotice("");
        },
      }}
    />
  );
}
