"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { useReducedMotion } from "framer-motion";
import { Battery, Volume2, VolumeX, CircleHelp, X, Download, Maximize, Minimize } from "lucide-react";
import { HiveScene } from "./hive-scene";
import { useSceneAssets } from "./scene-asset-gate";
import { HIVE_ZONES } from "./hive-scene-config";
import type { DiveSound } from "@/lib/dive-audio";
import {
  TIERS,
  examples,
  resultText,
  type Mode,
  type Question,
  type Session,
} from "@/lib/deep-dive";
import styles from "./dive-arcade.module.css";

type ArcadeModel = {
  mode: Mode;
  session: Session | null;
  question: Question | null;
  seconds: number;
  input: string;
  notice: string;
  storageNotice: string;
  sound: boolean;
  record: number;
  previousRecord: number;
  copy: "idle" | "copied" | "manual";
  rejectedCount: number;
};
type ArcadeActions = {
  setMode(mode: Mode): void;
  start(): void;
  advance(): void;
  submit(event: FormEvent): void;
  pass(): void;
  changeAnswer(value: string): void;
  toggleSound(): void;
  sceneSound(event: DiveSound, points?: number): void;
  menu(): void;
  copyResult(): void;
  exportRejected(): void;
};
type ArcadeRefs = {
  answerField: RefObject<HTMLInputElement | null>;
  feedbackTitle: RefObject<HTMLHeadingElement | null>;
  resultTitle: RefObject<HTMLHeadingElement | null>;
};

function PixelRobot() {
  return (
    <svg viewBox="0 0 40 38" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M18 0h3v7h-3z" fill="#092338" />
      <path d="M17 0h5v3h-5z" fill="#ff6596" />
      <path d="M8 6h24v4h4v17h-4v5H8v-5H4V10h4z" fill="#052638" />
      <path d="M9 8h22v3h3v14h-3v5H9v-5H6V11h3z" fill="#ff617f" />
      <path d="M9 8h22v3H9zM6 11h4v11H6z" fill="#ffb9b8" />
      <path d="M11 12h18v10H11z" fill="#072e42" />
      <g data-robot-eyes><path d="M13 14h5v4h-5zm9 0h5v4h-5z" fill="#88f6ee" /></g>
      <path d="M15 24h10v3H15z" fill="#c62c68" />
      <path d="M0 19h5v9H0zm35 0h5v9h-5z" fill="#65dbe7" />
      <path d="M5 32h30v3H5zm3 3h4v3H8zm20 0h4v3h-4z" fill="#a6d7dc" />
    </svg>
  );
}

function QuestionSources({ question }: { question: Question }) {
  return (
    <details className={styles.sourceDetails}>
      <summary>Întrebarea și sursele</summary>
      <p lang="en">{question.question}</p>
      {question.season && <p>{question.season}</p>}
      <ul>
        {question.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.title} ·{" "}
              {decodeURIComponent(source.url.split("/").pop() ?? "")
                .replace(/\.html?$|\.md$/, "")
                .replaceAll("_", " ")}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function DiveArcade({
  model: m,
  actions: a,
  refs: { answerField, feedbackTitle, resultTitle },
  questions,
}: {
  model: ArcadeModel;
  actions: ArcadeActions;
  refs: ArcadeRefs;
  questions: Question[];
}) {
  const help = useRef<HTMLDialogElement>(null);
  const sourceDialog = useRef<HTMLDialogElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const [attempts, setAttempts] = useState(0);
  const [debug, setDebug] = useState(false);
  useEffect(() => {
    const allowed = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_GAME_DEBUG === "true";
    setDebug(allowed && new URLSearchParams(location.search).get("debug") === "1");
  }, []);
  const [entering, setEntering] = useState(false);
  const { ready } = useSceneAssets();
  const actionsRef = useRef(a);
  useEffect(() => { actionsRef.current = a; });
  const entered = useCallback(() => { setEntering(false); actionsRef.current.start(); }, []);
  function begin() { if (ready && !entering) { a.sceneSound("enter"); a.menu(); setSettledDepth(0); setEntering(true); } }
  function menu() { setEntering(false); a.menu(); }
  const [biome, setBiome] = useState(0);
  const reachedBiome = useCallback((zone: number) => setBiome(zone), []);
  const [settledDepth, setSettledDepth] = useState(0);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const reduce = useReducedMotion();
  const settled = useCallback((depth: number) => setSettledDepth(depth), []);
  useEffect(() => {
    setFullscreenAvailable(!!document.fullscreenEnabled);
    const update = () => setFullscreen(document.fullscreenElement === pageRef.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await pageRef.current?.requestFullscreen();
    } catch {
      // Fixed viewport presentation remains usable when an embed/iOS blocks the API.
      setFullscreenAvailable(false);
    }
  }
  const s = m.session,
    result = s?.rounds.at(-1),
    playing = s?.phase === "playing";
  const feedback = s?.phase === "feedback",
    results = s?.phase === "results";
  const score = s?.score ?? 0;
  const travelling = !!(feedback && result?.points && !reduce && settledDepth !== score);
  const feedbackReady = feedback && !travelling;
  useEffect(() => {
    if (!feedbackReady) return;
    const frameId = requestAnimationFrame(() =>
      feedbackTitle.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frameId);
  }, [feedbackReady, feedbackTitle]);
  const suggest = m.question && result ? examples(m.question, result) : null;
  const finalRound = s && (s.batteries === 0 || (s.mode === "classic" && s.rounds.length === 7));
  const questionLookup = new Map(questions.map((q) => [q.id, q]));
  const graph = s?.rounds.reduce<number[]>(
    (values, round) => [...values, values.at(-1)! + round.points],
    [0],
  ) ?? [0];
  const graphMax = Math.max(score, 100);
  return (
    <main ref={pageRef} className={styles.page} lang="ro" data-biobuzz>
      <section
        className={`${styles.scene} ${s ? styles.inGame : ""} ${results ? styles.finished : ""}`}
        data-state={entering ? "entering" : s?.phase ?? "menu"}
        data-question-id={m.question?.id}
        aria-label="FTC Deep Dive"
      >
        <HiveScene
          depth={score}
          active={!!s}
          entering={entering}
          onEntered={entered}
          gains={s?.rounds.map(round => round.points) ?? []}
          waiting={playing}
          round={s?.rounds.length ?? 0}
          urgent={playing && m.seconds <= 5}
          refusal={m.notice.startsWith("Nu găsesc") ? `${attempts}:${m.notice}` : ""}
          record={m.record}
          sound={m.sound}
          onSound={a.sceneSound}
          onBiome={reachedBiome}
          animateDescent={!!(feedback && result?.outcome === "accepted")}
          reduced={!!reduce}
          counter={counterRef}
          onSettled={settled}
          carrying={travelling && result?.answerId ? (
            <span className={styles.carryingAnswer}>
              {m.question?.answers.find((answer) => answer.id === result.answerId)?.label}
            </span>
          ) : null}
        >
          <PixelRobot />
        </HiveScene>
        <div className={styles.scanlines} aria-hidden="true" />
        <div className={styles.hud}>
          <div className={styles.scoreBox}>
            <span>{s ? "ADÂNCIME" : "RECORD"}</span>
            <strong>
              <span key={s ? "session" : "record"} ref={counterRef}>{s ? 0 : m.record}</span>
              <small>{s ? "cm" : "pct"}</small>
            </strong>
            {s && <div className={styles.biomeBadges} aria-label={`${biome + 1} din ${HIVE_ZONES.length} zone descoperite`}>
              {HIVE_ZONES.map((_, index) => <i key={index} data-earned={index <= biome}>⬡</i>)}
            </div>}
          </div>
          {s && (
            <div className={styles.roundBox}>
              <div className={styles.roundDots} aria-hidden="true">
                {Array.from(
                  { length: s.mode === "classic" ? 7 : Math.min(7, s.rounds.length + 1) },
                  (_, i) => (
                    <i key={i} data-lit={i < s.rounds.length + (playing ? 1 : 0)} />
                  ),
                )}
              </div>
              <span>
                RUNDA {s.rounds.length + (playing ? 1 : 0)}
                {s.mode === "classic" ? " / 7" : ""}
              </span>
            </div>
          )}
          <div className={styles.hudRight}>
            {s?.mode === "endless" && (
              <div className={styles.air} aria-label={`${s.batteries} din 3 baterii`}>
                <span>ENERGIE</span>
                {[0, 1, 2].map((n) => (
                  <Battery key={n} size={19} aria-hidden="true" data-full={n < s.batteries} />
                ))}
                <b>{s.batteries}/3</b>
              </div>
            )}
            <button
              className={`daisy-btn ${styles.iconButton}`}
              aria-label={m.sound ? "Oprește sunetul" : "Pornește sunetul"}
              aria-pressed={m.sound}
              onClick={a.toggleSound}
            >
              {m.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            {fullscreenAvailable && (
              <button
                className={`daisy-btn ${styles.iconButton}`}
                aria-label={fullscreen ? "Ieși din ecran complet" : "Ecran complet"}
                title={fullscreen ? "Ieși din ecran complet" : "Ecran complet"}
                aria-pressed={fullscreen}
                onClick={toggleFullscreen}
              >
                {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
              </button>
            )}
            {s || entering ? (
              <button className={`daisy-btn ${styles.quit}`} onClick={menu}>
                MENIU
              </button>
            ) : (
              <button
                className={`daisy-btn ${styles.iconButton}`}
                aria-label="Cum se joacă"
                onClick={() => help.current?.showModal()}
              >
                <CircleHelp size={18} />
              </button>
            )}
          </div>
        </div>

        {!s && (
          <>
            <div className={styles.title} aria-hidden={entering}>
              <span className={styles.ftc}>FTC · BIOBUZZ</span>
              <h1>DEEP DIVE</h1>
              <p>
                {m.mode === "classic" ? "EXPLOREAZĂ ADÂNCUL STUPULUI" : "TOT MAI ADÂNC ÎN STUP"}
              </p>
            </div>
            <div className={styles.menu} inert={entering} aria-hidden={entering}>
              <div className={styles.modeTabs} role="group" aria-label="Mod de joc">
                <button
                  className="daisy-btn"
                  aria-pressed={m.mode === "classic"}
                  onClick={() => a.setMode("classic")}
                >
                  CLASIC
                </button>
                <button
                  className="daisy-btn"
                  aria-pressed={m.mode === "endless"}
                  onClick={() => a.setMode("endless")}
                >
                  ENDLESS
                </button>
              </div>
              <button
                className={`daisy-btn ${styles.pinkButton} ${styles.begin}`}
                onClick={begin}
                disabled={!ready || entering}
              >
                {ready ? "▼ ÎNCEPE COBORÂREA ▼" : "SE PREGĂTEȘTE STUPUL…"}
              </button>
              <button
                className={`daisy-btn ${styles.navyButton}`}
                onClick={() => help.current?.showModal()}
              >
                CUM SE JOACĂ
              </button>
              <p>
                {m.mode === "classic"
                  ? "7 ÎNTREBĂRI · 25 SECUNDE · 700 PUNCTE"
                  : "3 BATERII · 100 PUNCTE = O REÎNCĂRCARE"}
              </p>
            </div>
          </>
        )}

        {entering && <p className={styles.entryStatus} role="status">Intrăm în stup… <span>Cronometrul începe când poți scrie.</span></p>}

        {playing && m.question && (
          <>
            <section className={styles.prompt} aria-labelledby="current-question">
                {debug && (
                  <details open className={styles.debugAnswers} aria-label="Răspunsuri pentru debug">
                    <summary>Răspunsuri pentru verificare</summary>
                    <strong>DEBUG · RĂSPUNSURI ACCEPTATE</strong>
                    <div>
                      {[...m.question.answers].sort((a, b) => b.points - a.points).map((answer) => (
                        <button
                          key={answer.id}
                          type="button"
                          title={answer.synonyms.join(", ")}
                          onClick={() => { a.changeAnswer(answer.label); answerField.current?.focus(); }}
                        >
                          {answer.label} <b>{answer.points}</b>
                        </button>
                      ))}
                    </div>
                  </details>
                )}
              <span className={styles.category}>{m.question.category}</span>
              <h2 id="current-question">{m.question.translation}</h2>
              <p id="answer-hint">{m.question.hint}</p>
              {m.question.season && <span className={styles.season}>{m.question.season}</span>}
            </section>
            <form className={styles.answerDock} onSubmit={event => { setAttempts(value => value + 1); a.submit(event); }}>
              <div
                className={`${styles.timer} ${m.seconds <= 5 ? styles.urgent : ""}`}
                role="timer"
                aria-label={`${m.seconds} secunde rămase`}
              >
                <svg viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="19" />
                  <circle
                    cx="22"
                    cy="22"
                    r="19"
                    strokeDasharray={`${(119.4 * m.seconds) / 25} 119.4`}
                  />
                </svg>
                <strong aria-hidden="true">{m.seconds}</strong>
              </div>
              <label className={styles.inputWrap}>
                <span className={styles.srOnly}>Răspunsul tău</span>
                <input
                  ref={answerField}
                  className="daisy-input"
                  value={m.input}
                  onChange={(event) => a.changeAnswer(event.target.value)}
                  aria-describedby="current-question answer-hint game-notice"
                  maxLength={180}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="Un răspuns…"
                />
              </label>
              <button
                type="button"
                className={`daisy-btn ${styles.navyButton} ${styles.pass}`}
                onClick={a.pass}
              >
                PAS
              </button>
              <button type="submit" className={`daisy-btn ${styles.pinkButton} ${styles.send}`}>
                TRIMITE
              </button>
            </form>
          </>
        )}

        {feedbackReady && result && m.question && (
          <section className={styles.feedback} data-points={result.points}>
            <h2 tabIndex={-1} ref={feedbackTitle}>
              {result.points
                ? TIERS[result.points as keyof typeof TIERS].name
                : result.outcome === "passed"
                  ? "PAS"
                  : "TIMP EXPIRAT"}
            </h2>
            <div className={styles.rarity}>
              <span>COMUN</span>
              {[10, 15, 30, 60, 85, 100].map((points) => (
                <i key={points} data-active={points <= result.points} />
              ))}
              <span>RAR</span>
            </div>
            <p className={styles.accepted}>
              {result.answerId
                ? `„${m.question.answers.find((answer) => answer.id === result.answerId)?.label}”`
                : result.input
                  ? `„${result.input}” nu a fost acceptat.`
                  : "Niciun răspuns acceptat."}
            </p>
            <strong className={styles.points}>
              +{result.points} PCT <span>· cobori {result.points} cm</span>
            </strong>
            {s.mode === "endless" && (
              <p className={styles.batteryNotice}>
                {result.points === 100
                  ? "Energie reîncărcată"
                  : result.outcome !== "accepted"
                    ? "O baterie pierdută"
                    : "Bateriile sunt păstrate"}{" "}
                · {s.batteries}/3
              </p>
            )}
            <div className={styles.examples}>
              <h3>{suggest?.rarer ? "RĂSPUNSURI MAI RARE" : "ALTE RĂSPUNSURI ACCEPTATE"}</h3>
              {suggest?.answers.map((answer) => (
                <div key={answer.id}>
                  <span>{answer.label}</span>
                  <b>{answer.points}</b>
                </div>
              ))}
            </div>
            <button
              className={styles.sourceButton}
              onClick={() => sourceDialog.current?.showModal()}
            >
              Întrebarea și sursele
            </button>
          </section>
        )}
        {feedbackReady && (
          <button className={`daisy-btn ${styles.pinkButton} ${styles.next}`} onClick={a.advance}>
            {finalRound ? "REZULTATE ▸" : "URMĂTOAREA ▸"}
          </button>
        )}

        {results && s && (
          <section className={styles.resultPanel} aria-label="Rezultatul partidei">
            <div className={styles.resultTop}>
              <span>
                {s.mode === "classic"
                  ? `${score} DIN 700 PUNCTE`
                  : `${s.rounds.length} RUNDE · ${score} PUNCTE`}
              </span>
              {score > m.previousRecord && <b>RECORD NOU</b>}
            </div>
            <h2 ref={resultTitle} tabIndex={-1}>
              {score.toLocaleString("ro-RO")}
              <small>cm</small>
            </h2>
            <p className={styles.recordLine}>RECORD {m.record} PCT · RARITATE ESTIMATĂ</p>
            <svg
              className={styles.graph}
              viewBox="0 0 400 72"
              role="img"
              aria-label="Adâncimea cumulată după fiecare rundă"
            >
              <path d="M0 65H400" stroke="#3b6b7b" fill="none" />
              <polyline
                points={graph
                  .map(
                    (value, i) =>
                      `${(i / Math.max(1, graph.length - 1)) * 398},${65 - (value / graphMax) * 58}`,
                  )
                  .join(" ")}
                fill="none"
                stroke="#45e8ef"
                strokeWidth="2"
              />
              <circle cx="398" cy={65 - (score / graphMax) * 58} r="4" fill="#ff568e" />
            </svg>
            <div className={styles.recap}>
              <h3>RĂSPUNSURILE TALE</h3>
              {s.rounds.map((round, i) => {
                const q = questionLookup.get(round.questionId)!;
                const answer = q.answers.find((answer) => answer.id === round.answerId);
                return (
                  <details key={`${i}:${q.id}`}>
                    <summary>
                      <span className={styles.roundIndex}>{i + 1}</span>
                      <span>
                        {q.translation}
                        <b>
                          {answer?.label ?? (round.outcome === "passed" ? "Pas" : "Timp expirat")}
                        </b>
                      </span>
                      <strong>{round.points}</strong>
                    </summary>
                    <p>Ai scris: {round.input || "—"}</p>
                    <QuestionSources question={q} />
                  </details>
                );
              })}
            </div>
            {m.copy === "manual" && (
              <label className={styles.manualCopy}>
                Copiază manual
                <textarea
                  readOnly
                  value={resultText(s)}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </label>
            )}
            <div className={styles.resultButtons}>
              <button className={`daisy-btn ${styles.pinkButton}`} onClick={begin}>
                REJOACĂ
              </button>
              <button className={`daisy-btn ${styles.navyButton}`} onClick={a.copyResult}>
                {m.copy === "copied" ? "COPIAT" : "COPIAZĂ"}
              </button>
              <button className={`daisy-btn ${styles.navyButton}`} onClick={menu}>
                MENIU
              </button>
            </div>
          </section>
        )}
        <p
          className={`${styles.notice} ${feedback ? styles.feedbackNotice : ""}`}
          id="game-notice"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {m.notice}
        </p>
        {m.storageNotice && (
          <p className={styles.storageNotice} role="status">
            {m.storageNotice}
          </p>
        )}
        <div className={styles.sceneFoot}>
          <button aria-label={`Exportă refuzurile (${m.rejectedCount})`} onClick={a.exportRejected}>
            <Download size={12} />
            <span>REFUZURI {m.rejectedCount}</span>
          </button>
        </div>
      </section>
      <dialog ref={help} className={styles.dialog}>
        <button
          className={`daisy-btn ${styles.close}`}
          aria-label="Închide regulile"
          onClick={() => help.current?.close()}
        >
          <X size={18} />
        </button>
        <h2>CUM SE JOACĂ</h2>
        <p>
          Ai 25 de secunde și o întrebare cu multe răspunsuri corecte. Răspunsurile mai rare
          valorează mai mult.
        </p>
        <p>
          Primul răspuns acceptat încheie runda. La refuz poți încerca din nou. La expirare, ce ai
          scris se trimite automat. Viteza nu aduce puncte.
        </p>
        <p>
          <b>CLASIC:</b> 7 întrebări, maximum 700 puncte.
          <br />
          <b>ENDLESS:</b> 3 baterii. Pierzi una la Pas sau la expirare fără răspuns acceptat. 100 de
          puncte reîncarcă una, până la 3.
        </p>
        <div className={styles.tierList}>
          {Object.entries(TIERS).map(([points, tier]) => (
            <p key={points}>
              <strong>{points}</strong>
              <span>
                {tier.name}
                <small>{tier.description}</small>
              </span>
            </p>
          ))}
        </div>
        <p>
          Raritatea este estimată editorial, nu bazată pe statistici reale. Banca are{" "}
          {questions.length} întrebări. Un răspuns corect care lipsește poate fi refuzat. Păstrăm
          local ultimele 500 de refuzuri distincte, cu export.
        </p>
        <p>
          Ignorăm majusculele, diacriticele și separatorii. Identificatorii și termenii scurți cer o
          potrivire exactă. Pentru ceilalți termeni acceptăm o greșeală mică doar când potrivirea
          este neambiguă.
        </p>
        <button className={`daisy-btn ${styles.pinkButton}`} onClick={() => help.current?.close()}>
          AM ÎNȚELES
        </button>
      </dialog>
      <dialog ref={sourceDialog} className={styles.dialog}>
        <button
          className={`daisy-btn ${styles.close}`}
          aria-label="Închide sursele"
          onClick={() => sourceDialog.current?.close()}
        >
          <X size={18} />
        </button>
        <h2>ÎNTREBAREA ȘI SURSELE</h2>
        {m.question && (
          <>
            <p>{m.question.translation}</p>
            <QuestionSources question={m.question} />
          </>
        )}
      </dialog>
    </main>
  );
}
