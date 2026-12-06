"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { loadAssetBatch, SCENE_ASSETS, type SceneAsset } from "@/lib/scene-assets";

type AssetState = {
  ready: boolean;
  progress: number;
  failed: boolean;
  retry(): void;
};
const AssetsContext = createContext<AssetState>({ ready: false, progress: 0, failed: false, retry() {} });
export const useSceneAssets = () => useContext(AssetsContext);
const loadedFonts = new Map<string, FontFace>();

async function loadAsset(asset: SceneAsset, signal: AbortSignal) {
  if (signal.aborted) throw new Error("Cancelled");
  if (asset.kind === "font") {
    const key = `${asset.family}:${asset.url}`;
    if (loadedFonts.get(key)?.status === "loaded") return;
    // A CSS FontFace that failed once can remain in its error state. A fresh
    // instance retries the same local URL; successful faces alone are retained.
    const face = new FontFace(asset.family!, `url("${asset.url}") format("truetype")`, { weight: "400", style: "normal" });
    await face.load();
    if (signal.aborted) throw new Error("Cancelled");
    // Strict Mode or overlapping retries must not add duplicate/stale faces.
    if (loadedFonts.get(key)?.status !== "loaded") {
      document.fonts.add(face);
      loadedFonts.set(key, face);
    }
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const image = new Image();
    let settled = false;
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", cancel);
      image.onload = null; image.onerror = null;
      if (error) reject(error); else resolve();
    }
    function cancel() { image.removeAttribute("src"); finish(new Error("Cancelled")); }
    signal.addEventListener("abort", cancel, { once: true });
    image.onload = () => {
      void image.decode().then(() => finish(), () => finish(new Error("Image decode failed")));
    };
    image.onerror = () => finish(new Error("Image unavailable"));
    image.src = asset.url;
  });
}

export function SceneAssetGate({ children }: { children: ReactNode }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const retry = () => { setLoaded(0); setPhase("loading"); setAttempt(value => value + 1); };
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    void loadAssetBatch(SCENE_ASSETS, loadAsset, progress => {
      if (!disposed) setLoaded(progress.loaded);
    }, { signal: controller.signal }).then(progress => {
      if (!disposed) setPhase(progress.failed.length ? "error" : "ready");
    });
    return () => { disposed = true; controller.abort(); };
  }, [attempt]);
  const ready = phase === "ready";
  const progress = Math.floor(loaded / SCENE_ASSETS.length * 100);
  return (
    <AssetsContext.Provider value={{ ready, progress, failed: phase === "error", retry }}>
      <div className="hive-game" data-revealed={ready} inert={!ready} aria-hidden={!ready}>{children}</div>
      <section className="hive-loader" data-hive-loader data-phase={phase} data-asset-total={SCENE_ASSETS.length} aria-label="Încărcarea jocului" aria-hidden={ready}>
        <div className="hive-loader-art" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
        <div className="hive-loader-content">
          <p className="hive-loader-kicker">FTC · BIOBUZZ</p>
          <div className="hive-loader-robot" aria-hidden="true">
            <svg viewBox="0 0 40 38" shapeRendering="crispEdges">
              <path d="M18 0h3v7h-3z" fill="#092338" /><path d="M17 0h5v3h-5z" fill="#ff6596" />
              <path d="M8 6h24v4h4v17h-4v5H8v-5H4V10h4z" fill="#052638" />
              <path d="M9 8h22v3h3v14h-3v5H9v-5H6V11h3z" fill="#ff617f" />
              <path d="M9 8h22v3H9zM6 11h4v11H6z" fill="#ffb9b8" />
              <path d="M11 12h18v10H11z" fill="#072e42" />
              <path d="M13 14h5v4h-5zm9 0h5v4h-5z" fill="#88f6ee" />
              <path d="M15 24h10v3H15z" fill="#c62c68" />
              <path d="M0 19h5v9H0zm35 0h5v9h-5z" fill="#65dbe7" />
              <path d="M5 32h30v3H5zm3 3h4v3H8zm20 0h4v3h-4z" fill="#a6d7dc" />
            </svg>
          </div>
          <h1>DEEP DIVE</h1>
          <p className="hive-loader-status" role="status" aria-live="polite">
            {phase === "error" ? "Stupul nu s-a încărcat complet." : "Pregătim intrarea în stup…"}
          </p>
          <progress className="daisy-progress hive-loader-progress" value={loaded} max={SCENE_ASSETS.length} aria-label="Resurse încărcate" />
          <p className="hive-loader-count"><span>{progress}%</span><span>{loaded} / {SCENE_ASSETS.length}</span></p>
          {phase === "error" ? <div className="hive-loader-error"><p>Verifică legătura la internet și încearcă din nou.</p><button className="daisy-btn" onClick={retry}>Reîncearcă</button></div> : <p className="hive-loader-foot">Răspunsurile rare te duc mai adânc.</p>}
          <noscript><p>Activează JavaScript pentru a intra în joc.</p></noscript>
        </div>
      </section>
    </AssetsContext.Provider>
  );
}
