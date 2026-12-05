"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { HIVE, HIVE_ZONES, descentDuration, easeDive, seeded, wrap, zoneIndex, population, SCENE_DENSITY, ANIMATION_INTENSITY, ROBOT_MAX_Y, robotAnchor, fallOffset, FALL_HOP_END, FALL_PEAK_AT } from "./hive-scene-config";
import styles from "./hive-scene.module.css";

const ASSET = "/game/bg/";
const LAYERS = ["", "layer-01-combs", "layer-02-structure", "layer-03-honey", "layer-04-foreground"];

type Props = {
  depth: number;
  active: boolean;
  record: number;
  animateDescent: boolean;
  reduced: boolean;
  counter: RefObject<HTMLSpanElement | null>;
  onSettled(depth: number): void;
  children: ReactNode;
  carrying?: ReactNode;
  sound?: boolean;
  onBiome?(zone: number): void;
};

/** A single, visibility-aware rAF owns camera, counter, ruler and all atmosphere.
 * No frame-by-frame React state and no independent animation clocks. */
export function HiveScene(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  const inputs = useRef(props);
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => { inputs.current = props; wake.current?.(); });

  useEffect(() => {
    const scene = root.current;
    if (!scene) return;
    const layers = [...scene.querySelectorAll<HTMLElement>("[data-layer]")];
    const palettes = [...scene.querySelectorAll<HTMLElement>("[data-palette]")];
    const walls = [...scene.querySelectorAll<HTMLElement>("[data-zone-wall]")];
    const sky = scene.querySelector<HTMLElement>("[data-sky]")!;
    const surface = scene.querySelector<HTMLElement>("[data-surface]")!;
    const flowers = scene.querySelector<HTMLElement>("[data-flowers]")!;
    const rays = scene.querySelector<HTMLElement>("[data-rays]")!;
    const shade = scene.querySelector<HTMLElement>("[data-light]")!;
    const vignette = scene.querySelector<HTMLElement>("[data-vignette]")!;
    const robot = scene.querySelector<HTMLElement>("[data-robot]")!;
    const marker = scene.querySelector<HTMLElement>("[data-marker]")!;
    scene.style.setProperty("--density", String(SCENE_DENSITY));
    const ruler = scene.querySelector<HTMLElement>("[data-ruler]")!;
    const ticks = [...scene.querySelectorAll<HTMLElement>("[data-tick]")];
    const bees = [...scene.querySelectorAll<HTMLElement>("[data-bee]")];
    const pollen = [...scene.querySelectorAll<HTMLElement>("[data-pollen]")];
    const drops = [...scene.querySelectorAll<HTMLElement>("[data-drop]")];
    const splats = [...scene.querySelectorAll<HTMLElement>("[data-splat]")];
    const trail = [...scene.querySelectorAll<HTMLElement>("[data-trail]")];
    const shines = [...scene.querySelectorAll<HTMLElement>("[data-shine]")];
    const banner = scene.querySelector<HTMLElement>("[data-zone-banner]")!;
    const bannerTitle = scene.querySelector<HTMLElement>("[data-zone-name]")!;
    const bannerDepth = scene.querySelector<HTMLElement>("[data-zone-depth]")!;
    const flash = scene.querySelector<HTMLElement>("[data-flash]")!;
    const glow = scene.querySelector<HTMLElement>("[data-glow]")!;
    const bursts = [...scene.querySelectorAll<HTMLElement>("[data-burst]")];
    const streaks = [...scene.querySelectorAll<HTMLElement>("[data-streak]")];
    let sound: AudioContext | null = null;
    function cue(milestone: boolean, gain: number) {
      if (!inputs.current.sound) return;
      try {
        sound ??= new AudioContext(); void sound.resume().catch(() => {});
        const notes = milestone ? [523, 659, 784, 1047] : gain >= 85 ? [659, 988] : [440];
        notes.forEach((hz, i) => {
          const oscillator = sound!.createOscillator(), volume = sound!.createGain();
          const at = sound!.currentTime + i * 0.075;
          oscillator.type = "triangle"; oscillator.frequency.value = hz;
          volume.gain.setValueAtTime(0.018, at); volume.gain.exponentialRampToValueAtTime(0.001, at + 0.19);
          oscillator.connect(volume); volume.connect(sound!.destination); oscillator.start(at); oscillator.stop(at + 0.2);
        });
      } catch { /* Optional sound never affects the game or camera. */ }
    }
    const crown = scene.querySelector<HTMLElement>("[data-crown]")!;
    const random = seeded(HIVE.seed);
    const beePaths = bees.map((_, i) => ({
      side: i % 2, phase: random() * Math.PI * 2, speed: 0.17 + random() * 0.16,
      baseY: 0.16 + random() * 0.61, size: 0.8 + random() * 0.45,
    }));
    const motes = pollen.map(() => ({ x: random(), y: random(), speed: 0.014 + random() * 0.02, phase: random() * 6.28 }));
    const dropletPaths = drops.map((_, i) => ({ x: i % 2 ? 0.91 + random() * 0.06 : 0.03 + random() * 0.06, phase: random(), speed: 0.06 + random() * 0.025 }));
    let width = 1, height = 1, tileHeight = 1, artWidth = 1, mobile = false, surfaceWidth = 1, surfaceHeight = 1;
    let elapsed = 0, previousTime = 0, raf = 0, disposed = false;
    let perfFrames = 0, perfTotal = 0, perfSlow = 0;
    let currentDepth = inputs.current.depth, target = currentDepth, from = currentDepth;
    let travelTime = 0, duration = 0, moving = false, previousCounter = "";
    let pointerX = 0, pointerY = 0, swayX = 0, swayY = 0;
    let lastZone = zoneIndex(currentDepth), bannerStart = -100;
    let milestoneTime = -100, burstTime = -100, zoneFrom = lastZone, impactPlayed = false;
    const requested = new Set<number>();
    const images = new Set<HTMLImageElement>();

    function loadZone(index: number) {
      if (requested.has(index)) return;
      requested.add(index);
      const img = new Image();
      images.add(img);
      img.onload = () => {
        if (!disposed) walls[index].style.backgroundImage = `url(${img.src})`;
        images.delete(img);
      };
      img.onerror = () => images.delete(img);
      img.src = `${ASSET}zone-${String(HIVE_ZONES[index].art).padStart(2, "0")}-wall.webp`;
    }
    function resize() {
      const rect = scene!.getBoundingClientRect();
      width = rect.width; height = rect.height; mobile = width < 600;
      surfaceWidth = mobile ? Math.max(width, 680) : Math.min(width, height * 1.6);
      surfaceHeight = surfaceWidth * 2 / 3;
      surface.style.width = `${surfaceWidth}px`; surface.style.height = `${surfaceHeight}px`;
      flowers.style.width = `${surfaceWidth}px`; flowers.style.height = `${surfaceHeight}px`;
      // Round to the source pixel grid; repeat-y fills tall phones without
      // stretching, letterboxing, or cropping the two illustrated side walls.
      artWidth = Math.ceil((width + 32) / 384) * 384;
      tileHeight = artWidth * 2 / 3;
      // On portrait screens anchor each half at its outside edge. Their transparent
      // centers may overlap, but the honeycomb silhouettes never disappear offscreen.
      const edgeWidth = mobile ? Math.min(width * 0.19, 86) : width * 0.17;
      const edgeArtWidth = Math.ceil(edgeWidth / 0.26 / 384) * 384;
      tileHeight = edgeArtWidth * 2 / 3;
      scene!.style.setProperty("--tile-height", `${tileHeight}px`);
      scene!.style.setProperty("--art-width", `${edgeArtWidth}px`);
      scene!.style.setProperty("--edge-width", `${edgeWidth}px`);
      scene!.style.setProperty("--far-width", `${artWidth}px`);
      layers[0].style.height = `${height + artWidth * 2 / 3 + 16}px`;
      bees.forEach((bee, i) => bee.hidden = i >= (mobile ? HIVE.mobileBeeCount : HIVE.beeCount));
      pollen.forEach((mote, i) => mote.hidden = i >= (mobile ? HIVE.mobilePollenCount : HIVE.pollenCount));
      drops.forEach((drop, i) => drop.hidden = i >= population(6));
      schedule();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(scene);
    resize();
    function pointer(event: PointerEvent) {
      pointerX = event.clientX / width * 2 - 1;
      pointerY = event.clientY / height * 2 - 1;
    }
    function leave() { pointerX = 0; pointerY = 0; }
    window.addEventListener("pointermove", pointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);

    function draw(now: number) {
      if (disposed || document.hidden) { raf = 0; return; }
      const gap = previousTime ? now - previousTime : 0;
      const dt = Math.min(0.05, gap / 1000);
      if (process.env.NODE_ENV === "development" && gap > 0) {
        perfFrames++; perfTotal += gap; if (gap > 33.4) perfSlow++;
        if (perfFrames >= 120) {
          scene!.dataset.fps = String(Math.round(perfFrames * 1000 / perfTotal));
          scene!.dataset.slowFrames = String(perfSlow);
          perfFrames = 0; perfTotal = 0; perfSlow = 0;
        }
      }
      previousTime = now;
      const input = inputs.current, reduced = input.reduced;
      if (!reduced) elapsed += dt;
      if (input.depth !== target) {
        from = currentDepth; target = input.depth; travelTime = 0; impactPlayed = false;
        moving = input.animateDescent && target > from && !reduced;
        duration = descentDuration(target - from) / 1000;
        if (!moving) {
          currentDepth = target;
          input.onSettled(target);
          if (!input.active) { lastZone = 0; bannerStart = -100; input.onBiome?.(0); }
        }
      }
      if (moving) {
        const milestoneAge = elapsed - milestoneTime;
        const timeScale = milestoneAge >= 0 && milestoneAge < 0.28
          ? 1 - 0.4 * Math.sin(milestoneAge / 0.28 * Math.PI) ** 2 : 1;
        travelTime = Math.min(duration, travelTime + dt * timeScale);
        currentDepth = from + (target - from) * easeDive(travelTime / duration);
        if (reduced || travelTime >= duration) {
          currentDepth = target; moving = false; input.onSettled(target);
        }
      }
      // Exact score-space coordinate is never accumulated from pixel deltas.
      scene!.dataset.depth = currentDepth.toFixed(3);
      scene!.dataset.targetDepth = String(target);
      scene!.dataset.travelling = String(moving);
      const count = String(input.active ? Math.floor(currentDepth) : input.record);
      if (count !== previousCounter && input.counter.current) {
        input.counter.current.textContent = Number(count).toLocaleString("ro-RO"); previousCounter = count;
      }
      const pxPerCm = height / HIVE.viewportCm;
      const progress = moving ? travelTime / duration : 1;
      const gain = Math.max(0, target - from);
      const intensity = reduced ? 0 : ANIMATION_INTENSITY;
      const fallPhase = Math.max(0, Math.min(1, (progress - FALL_HOP_END) / (FALL_PEAK_AT - FALL_HOP_END)));
      const velocity = moving ? Math.sin(Math.PI * fallPhase) * gain / 100 * intensity : 0;
      const baseAnchor = moving ? robotAnchor(from) + (robotAnchor(target) - robotAnchor(from)) * easeDive(progress) : robotAnchor(currentDepth);
      const anchor = input.active ? Math.min(ROBOT_MAX_Y, baseAnchor + (moving ? fallOffset(progress, gain) : 0)) : 0.43;
      if (moving && progress >= FALL_PEAK_AT && !impactPlayed) {
        impactPlayed = true; if (gain >= 60) burstTime = elapsed; cue(false, gain);
      }
      const burstAge = elapsed - burstTime;
      const shake = gain >= 85 && burstAge < 0.25 ? Math.sin(burstAge * 100) * (1 - burstAge / 0.25) * 3 * intensity : 0;
      marker.style.transform = `translate3d(0,${height * anchor}px,0)`;
      const cameraY = currentDepth * pxPerCm;
      const follow = 1 - Math.exp(-dt * 3);
      swayX += ((reduced || mobile ? 0 : pointerX * HIVE.pointerPixels) - swayX) * follow;
      swayY += ((reduced || mobile ? 0 : pointerY * HIVE.pointerPixels * 0.5) - swayY) * follow;
      layers.forEach((layer, i) => {
        const speed = HIVE.layerSpeeds[i];
        const idle = reduced ? 0 : Math.sin(elapsed * 0.22 + i) * 1.4;
        const period = i === 0 ? artWidth * 2 / 3 : tileHeight;
        const y = -wrap(cameraY * speed, period) + idle;
        layer.style.transform = `translate3d(${(swayX * speed + shake).toFixed(2)}px,${(y + swayY * speed).toFixed(2)}px,0)`;
      });

      const zone = zoneIndex(currentDepth), next = Math.min(zone + 1, HIVE_ZONES.length - 1);
      loadZone(zone);
      if (currentDepth > HIVE_ZONES[next].depth - 130 || target >= HIVE_ZONES[next].depth) loadZone(next);
      if (zone !== lastZone && input.active) {
        zoneFrom = lastZone; lastZone = zone; bannerStart = elapsed; milestoneTime = elapsed;
        burstTime = elapsed;
        bannerTitle.textContent = "ZONĂ NOUĂ: " + HIVE_ZONES[zone].name;
        bannerDepth.textContent = HIVE_ZONES[zone].depth + " cm";
        input.onBiome?.(zone); if (!reduced) cue(true, gain);
      }
      const transition = reduced ? 1 : Math.min(1, (elapsed - milestoneTime) / 0.65);
      walls.forEach((wall, i) => {
        const weight = i === zone ? transition : i === zoneFrom && transition < 1 ? 1 - transition : 0;
        wall.style.opacity = String(weight * 0.5);
        palettes[i].style.opacity = String(weight);
      });
      if (scene!.dataset.biome !== String(zone)) {
        scene!.dataset.biome = String(zone);
      }
      const surfaceOpacity = zone === 0 ? 1 : zoneFrom === 0 ? 1 - transition : 0;
      sky.style.opacity = String(surfaceOpacity);
      sky.style.transform = `translate3d(${swayX * 0.15}px,${-cameraY * 0.8}px,0)`;

      surface.style.opacity = input.active ? "0" : String(surfaceOpacity * 0.8);
      surface.style.transform = `translate3d(${(width - surfaceWidth) / 2 + swayX}px,${height * (mobile ? 0.55 : 0.68) - surfaceHeight * 0.66 - cameraY * 1.3}px,0)`;
      flowers.style.opacity = String(surfaceOpacity * 0.55);
      flowers.style.transform = surface.style.transform + ` rotate(${reduced ? 0 : Math.sin(elapsed * 0.35) * 0.2 + Math.sin(progress * Math.PI * 3) * velocity * 1.4}deg)`;
      rays.style.transform = `translate3d(${reduced ? 0 : Math.sin(elapsed * 0.13) * 8}px,0,0)`;
      rays.style.opacity = String(reduced ? 0.02 : 0.025 + Math.sin(elapsed * 0.22) * 0.01);
      const zoneShade = HIVE_ZONES[zoneFrom].shade + (HIVE_ZONES[zone].shade - HIVE_ZONES[zoneFrom].shade) * transition;
      const darkness = zoneShade + Math.min(0.07, currentDepth / 10000);
      shade.style.opacity = String(darkness);
      vignette.style.opacity = String(0.48 + Math.min(currentDepth / 1700, 0.3) + Math.sin(elapsed * 0.3) * 0.025);
      const robotY = height * anchor - 19;
      const anticipation = moving && progress < FALL_HOP_END ? Math.sin(progress / FALL_HOP_END * Math.PI) ** 2 : 0;
      const recovery = moving && progress >= FALL_PEAK_AT ? Math.sin((progress - FALL_PEAK_AT) / (1 - FALL_PEAK_AT) * Math.PI) : 0;
      const bob = reduced ? 0 : Math.sin(elapsed * 1.15) * 1.6;
      robot.style.transform = `translate3d(${width * (input.active ? 0.5 : 0.72) - 20 + (reduced ? 0 : Math.sin(elapsed * 0.6) * 2.5)}px,${robotY + bob}px,0) rotate(${reduced ? 0 : Math.sin(elapsed * 0.8) + velocity * 4 - recovery * 1.5}deg) scale(${1 + anticipation * 0.04 - velocity * 0.07},${1 - anticipation * 0.04 + velocity * 0.12})`;
      robot.style.opacity = input.active ? "1" : "0.95";

      ruler.style.opacity = input.active ? "1" : "0";
      const firstMark = Math.max(0, Math.floor((currentDepth - anchor * HIVE.viewportCm) / 100) * 100);
      ticks.forEach((tick, i) => {
        const cm = firstMark + i * 100;
        tick.style.transform = `translate3d(0,${height * anchor + (cm - currentDepth) * pxPerCm}px,0)`;
        tick.querySelector("b")!.textContent = String(cm);
      });
      const bannerAge = elapsed - bannerStart;
      banner.style.opacity = !reduced && input.active && bannerAge < 1.4 ? String(Math.min(1, bannerAge * 12, (1.4 - bannerAge) * 5)) : "0";
      crown.style.opacity = String(zone === HIVE_ZONES.length - 1 ? 0.11 : 0);
      const milestoneAge = elapsed - milestoneTime;
      flash.style.opacity = String(!reduced && milestoneAge < 0.65 ? Math.sin(milestoneAge / 0.65 * Math.PI) * 0.26 : 0);
      glow.style.transform = `translate3d(${width * 0.5 - 90}px,${robotY - 70}px,0)`;
      glow.style.opacity = String(Math.min(0.45, currentDepth / 2500) + (zone === 3 ? 0.1 : 0) + (burstAge < 0.5 ? (1 - burstAge / 0.5) * 0.55 * intensity : 0));
      bursts.forEach((particle, i) => {
        const age = elapsed - burstTime, visible = !reduced && age >= 0 && age < 0.65;
        const angle = i * 2.39996, distance = age * (65 + i % 4 * 13) * intensity;
        particle.style.opacity = visible ? String((1 - age / 0.65) * 0.9) : "0";
        particle.style.transform = `translate3d(${width * .5 + Math.cos(angle) * distance}px,${robotY + 19 + Math.sin(angle) * distance + age * age * 45}px,0)`;
      });
      streaks.forEach((streak, i) => {
        streak.style.opacity = String(gain >= 85 ? velocity * 0.45 : 0);
        streak.style.transform = `translate3d(${width * .5 + (i % 2 ? 1 : -1) * (28 + i * 10)}px,${robotY - 20 - i * 12}px,0) scaleY(${1 + velocity * 2})`;
      });
      bees.forEach((bee, i) => {
        if (bee.hidden) return;
        const p = beePaths[i];
        // A monotonic time warp yields calm pauses without discontinuities.
        const time = elapsed * p.speed, slow = time + Math.sin(time) * 0.82;
        const angle = slow + p.phase;
        const baseX = p.side ? 0.92 : 0.08;
        const x = width * baseX + Math.sin(angle) * width * 0.035 + (p.side ? 1 : -1) * velocity * 22;
        const y = height * p.baseY + Math.sin(angle * 2) * (mobile ? 18 : 34);
        const direction = Math.cos(angle) >= 0 ? 1 : -1;
        bee.style.transform = `translate3d(${x}px,${y}px,0) scale(${direction * p.size},${p.size})`;
        bee.style.opacity = String(0.65 + p.size * 0.2);
        bee.style.backgroundPosition = `${(reduced ? 0 : Math.floor(elapsed * 9 + i) % 4) * 100 / 3}% 0`;
      });
      pollen.forEach((mote, i) => {
        if (mote.hidden) return;
        const p = motes[i];
        const x = p.x * width + Math.sin(elapsed * 0.35 + p.phase) * 16;
        const y = wrap((p.y - elapsed * p.speed) * height - cameraY * 0.22, height);
        mote.style.transform = `translate3d(${Math.round(x < width * .5 ? x * .40 : width - (width - x) * .40)}px,${Math.round(y - velocity * 35)}px,0) scaleY(${1 + velocity * 2})`;
        mote.style.opacity = String(0.15 + (Math.sin(elapsed * 0.65 + p.phase) + 1) * 0.1);
      });
      drops.forEach((drop, i) => {
        if (drop.hidden) return;
        const p = dropletPaths[i], t = wrap(elapsed * p.speed + p.phase, 1);
        const y = wrap((0.2 + t * t * 0.65 + velocity * 0.12) * height - cameraY * 0.9, height);
        drop.style.transform = `translate3d(${Math.round(p.x * width)}px,${Math.round(y)}px,0) scaleY(${1 + Math.max(0, 0.18 - t) * 3 + velocity * 2})`;
        drop.style.opacity = reduced ? "0.4" : String(Math.min(0.8, (1 - t) * 2));
        for (let side = 0; side < 2; side++) {
          const splat = splats[i * 2 + side];
          if (!splat) continue;
          const age = Math.max(0, (t - 0.9) * 10);
          splat.style.opacity = !reduced && t > 0.9 ? String((1 - age) * 0.6) : "0";
          splat.style.transform = `translate3d(${p.x * width + (side ? 1 : -1) * age * 16}px,${y + age * age * 13}px,0)`;
        }
      });
      trail.forEach((mote, i) => {
        const t = wrap(elapsed * 0.75 + i / trail.length, 1);
        mote.style.opacity = moving && progress > FALL_HOP_END && progress < 0.96 && !reduced ? String((1 - t) * (gain >= 85 ? 1 : gain >= 60 ? 0.65 : 0.3) * intensity) : "0";
        mote.style.transform = `translate3d(${width * 0.5 + Math.sin(i * 3 + t * 5) * 13}px,${robotY - (progress < FALL_PEAK_AT ? 1 : -1) * t * (50 + gain * 0.5)}px,0)`;
      });
      shines.forEach((shine, i) => {
        shine.style.opacity = String((0.2 + Math.sin(elapsed * 0.8 + i * 2) * 0.15) * Math.min(1, currentDepth / 80 + 0.2));
        shine.style.transform = `translate3d(${width * (i % 2 ? 0.92 : 0.07)}px,${wrap(height * (i + 1) / 5 - cameraY * 0.9, height)}px,0)`;
      });
      // Reduced motion draws once. New props, resize, or visibility wake it up;
      // it needs no polling timer or continuous animation.
      if (reduced) {
        raf = 0;
      } else raf = requestAnimationFrame(draw);
    }
    function schedule() {
      if (!raf && !document.hidden) { previousTime = 0; raf = requestAnimationFrame(draw); }
    }
    function visibility() {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; previousTime = 0; }
      else schedule();
    }
    wake.current = schedule;
    document.addEventListener("visibilitychange", visibility);
    inputs.current.onSettled(currentDepth); inputs.current.onBiome?.(lastZone);
    schedule();
    return () => {
      disposed = true; cancelAnimationFrame(raf); wake.current = null;
      observer.disconnect(); document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pointermove", pointer);
      document.documentElement.removeEventListener("pointerleave", leave);
      if (sound) void sound.close().catch(() => {});
      images.forEach((img) => { img.onload = null; img.onerror = null; });
    };
  }, []);

  return (
    <div ref={root} className={styles.scene} data-hive-scene data-depth={0} aria-hidden="true">
      <div className={styles.palette}>
        {HIVE_ZONES.map((zone, i) => <i key={zone.depth} data-palette={i} style={{ backgroundColor: `rgb(${zone.color.join(",")})`, opacity: 0 }} />)}
      </div>
      <div className={styles.layer} data-layer="0">
        {HIVE_ZONES.map((zone, i) => <div key={zone.depth} className={styles.farWall} data-zone-wall={i} />)}
      </div>
      <div className={styles.sky} data-sky />
      {LAYERS.slice(1).map((asset, i) => (
        <div key={asset} className={`${styles.layer} ${styles.edges}`} data-layer={i + 1}>
          <div className={styles.leftEdge} style={{ backgroundImage: `url(${ASSET}${asset}.webp)` }} />
          <div className={styles.rightEdge} style={{ backgroundImage: `url(${ASSET}${asset}.webp)` }} />
        </div>
      ))}
      <div className={styles.surface} data-surface />
      <div className={styles.flowers} data-flowers />
      <div className={styles.light} data-light />
      <div className={styles.rays} data-rays />
      <div className={styles.vignette} data-vignette />
      <div className={styles.flash} data-flash />
      <div className={styles.glow} data-glow />
      {Array.from({ length: 14 }, (_, i) => <i key={i} className={styles.burst} data-burst />)}
      {Array.from({ length: 4 }, (_, i) => <i key={i} className={styles.streak} data-streak />)}
      <div className={styles.crown} data-crown>
        <svg viewBox="0 0 56 34" shapeRendering="crispEdges"><path d="M4 10h8v8h8V2h16v16h8v-8h8v20H4z" fill="#ffd778"/><path d="M4 30h48v4H4zM24 10h8v8h-8z" fill="#b76a22"/></svg>
      </div>
      {Array.from({ length: population(4) }, (_, i) => <i key={i} className={styles.shine} data-shine />)}
      {Array.from({ length: 8 }, (_, i) => <i key={i} className={styles.drop} data-drop />)}
      {Array.from({ length: 16 }, (_, i) => <i key={i} className={styles.burst} data-splat />)}
      {Array.from({ length: HIVE.pollenCount }, (_, i) => <i key={i} className={styles.pollen} data-pollen />)}
      {Array.from({ length: HIVE.beeCount }, (_, i) => <i key={i} className={styles.bee} data-bee />)}
      {Array.from({ length: 9 }, (_, i) => <i key={i} className={styles.trail} data-trail />)}
      <div className={styles.robot} data-robot>{props.children}{props.carrying}</div>
      <div className={styles.ruler} data-ruler>
        {Array.from({ length: 9 }, (_, i) => <span key={i} data-tick><b>{i * 100}</b><small>cm</small></span>)}
        <i className={styles.depthMarker} data-marker />
      </div>
      <div className={styles.zoneBanner} data-zone-banner><span data-zone-depth /><strong data-zone-name /></div>
    </div>
  );
}
