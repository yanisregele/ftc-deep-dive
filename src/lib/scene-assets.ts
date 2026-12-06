export type SceneAsset = { url: string; kind: "image" | "font"; family?: string };

export const SCENE_ASSETS: readonly SceneAsset[] = [
  ...[
    "layer-00-sky", "layer-01-combs", "layer-02-structure", "layer-03-honey",
    "layer-04-foreground", "surface-meadow", "surface-flowers", "bee-flap",
    "pollen", "honey-drop", "cell-shine", "soil-v2", "bee-body-v2",
    ...[0, 1, 2, 3, 4, 5].map(index => `zone-${String(index).padStart(2, "0")}-wall`),
  ].map(name => ({ url: `/game/bg/${name}.webp`, kind: "image" as const })),
  { url: "/game/fonts/VT323-Regular.ttf", kind: "font", family: "Dive Pixel" },
  { url: "/game/fonts/Jersey10-Regular.ttf", kind: "font", family: "Dive Display" },
];

export type AssetProgress = {
  loaded: number;
  settled: number;
  total: number;
  failed: string[];
};

/** Count only resources actually loaded and decoded. Every task has a hard
 * deadline, including font APIs which cannot themselves be aborted. */
export async function loadAssetBatch(
  assets: readonly SceneAsset[],
  load: (asset: SceneAsset, signal: AbortSignal) => Promise<void>,
  onProgress: (progress: AssetProgress) => void,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<AssetProgress> {
  const progress: AssetProgress = { loaded: 0, settled: 0, total: assets.length, failed: [] };
  onProgress({ ...progress, failed: [] });
  await Promise.all(assets.map(async asset => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abort: (() => void) | undefined;
    const cancelled = new Promise<never>((_, reject) => {
      abort = () => { controller.abort(); reject(new Error("Asset load cancelled")); };
      if (options.signal?.aborted) abort();
      else options.signal?.addEventListener("abort", abort, { once: true });
      timer = setTimeout(() => { controller.abort(); reject(new Error("Asset load timed out")); }, options.timeoutMs ?? 30_000);
    });
    try {
      await Promise.race([Promise.resolve().then(() => load(asset, controller.signal)), cancelled]);
      progress.loaded++;
    } catch {
      progress.failed.push(asset.url);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (abort) options.signal?.removeEventListener("abort", abort);
      progress.settled++;
      onProgress({ ...progress, failed: [...progress.failed] });
    }
  }));
  return { ...progress, failed: [...progress.failed] };
}
