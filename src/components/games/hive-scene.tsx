"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { HIVE, HIVE_ZONES, CAMERA_ZOOM, WORLD_BOUNDS, ENTRY_MS, descentDuration, easeDive, seeded, wrap, zoneIndex, population, SCENE_DENSITY, ANIMATION_INTENSITY, ROBOT_MAX_Y, robotAnchor, fallOffset, FALL_HOP_END, FALL_PEAK_AT } from "./hive-scene-config";
import { HiveScenery, SoilSection, BeeArt, ZoneRelics } from "./hive-scenery";
import { newBee, beePose, type Bee } from "./hive-colony";
import { idlePose, springStep, sampleQuality } from "./hive-life";
import { journeyPath, worldAtDepth } from "./hive-journey";
import styles from "./hive-scene.module.css";

const ASSET = "/game/bg/";
const LAYERS = ["", "layer-01-combs", "layer-02-structure", "layer-03-honey", "layer-04-foreground"];
const surfaceOpacityForEntry = (entry:number, active:boolean) => active ? 0 : 1 - easeDive(Math.max(0, Math.min(1, (entry-.3)/.7)));

type Props = {
  depth: number;
  active: boolean;
  waiting?: boolean;
  round?: number;
  urgent?: boolean;
  refusal?: string;
  entering?: boolean;
  onEntered?(): void;
  gains?: readonly number[];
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
    const landscape = scene.querySelector<HTMLElement>("[data-landscape]")!;
    const terrain = [...scene.querySelectorAll<SVGElement>("[data-terrain]")];
    const props = [...scene.querySelectorAll<SVGElement>("[data-land-prop]")];
    const butterflies = [...scene.querySelectorAll<SVGElement>("[data-butterfly]")];
    const cells = [...scene.querySelectorAll<SVGElement>("[data-hive-cell]")];
    const clusters = [...scene.querySelectorAll<SVGElement>("[data-rich-cluster]")];
    const relics = [...scene.querySelectorAll<SVGElement>("[data-zone-relic]")];
    let landProps: { x:number; y:number; size:number; speed:number }[] = [];
    const world = scene.querySelector<HTMLElement>("[data-world]")!;
    const ground = scene.querySelector<HTMLElement>("[data-ground]")!;
    const soil = scene.querySelector<SVGElement>("[data-soil]")!;
    const meadow = scene.querySelector<HTMLElement>("[data-meadow]")!;
    const contact = scene.querySelector<HTMLElement>("[data-contact]")!;
    const special = scene.querySelector<HTMLElement>("[data-special]")!;
    const flightCombs = [...scene.querySelectorAll<HTMLElement>("[data-flight-comb]")];
    const layers = [...scene.querySelectorAll<HTMLElement>("[data-layer]")];
    const palettes = [...scene.querySelectorAll<HTMLElement>("[data-palette]")];
    const walls = [...scene.querySelectorAll<HTMLElement>("[data-zone-wall]")];
    const sky = scene.querySelector<HTMLElement>("[data-sky]")!;
    const surface = scene.querySelector<HTMLElement>("[data-surface]")!;
    const flowers = scene.querySelector<HTMLElement>("[data-flowers]")!;
    const rays = scene.querySelector<HTMLElement>("[data-rays]")!;
    const shade = scene.querySelector<HTMLElement>("[data-light]")!;
    const vignette = scene.querySelector<HTMLElement>("[data-vignette]")!;
    const speedHaze = scene.querySelector<HTMLElement>("[data-speed-haze]")!;
    const robot = scene.querySelector<HTMLElement>("[data-robot]")!;
    const aura = scene.querySelector<HTMLElement>("[data-robot-aura]")!;
    const robotShadow=scene.querySelector<HTMLElement>("[data-robot-shadow]")!;
    const thrusters = [...scene.querySelectorAll<HTMLElement>("[data-thruster]")];
    const eyes = scene.querySelector<SVGElement>("[data-robot-eyes]");
    const rooms = [...scene.querySelectorAll<HTMLElement>("[data-room]")];
    const marker = scene.querySelector<HTMLElement>("[data-marker]")!;
    scene.style.setProperty("--density", String(SCENE_DENSITY));
    scene.style.setProperty("--camera-zoom", String(CAMERA_ZOOM));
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
    const fragments = [...scene.querySelectorAll<SVGElement>("[data-flight-fragment]")];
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
    const colony = bees.map((_,i) => ({bee:null as Bee|null,nextAt:i*.22+Math.random()*1.8}));
    const motes = pollen.map(() => ({ x: random(), y: random(), speed: 0.014 + random() * 0.02, phase: random() * 6.28 }));
    const dropletPaths = drops.map((_, i) => ({ x: i % 2 ? 0.91 + random() * 0.06 : 0.03 + random() * 0.06, phase: random(), speed: 0.06 + random() * 0.025 }));
    let width = 1, height = 1, tileHeight = 1, artWidth = 1, mobile = false, surfaceWidth = 1, surfaceHeight = 1, robotSize = 76;
    const tiltSpring = { value: 0, velocity: 0 };
    const cameraSpring = { value: 0, velocity: 0 };
    const poseX = { value: .5, velocity: 0 }, poseY = { value: .32, velocity: 0 };
    let lastRefusal = "", refusalAt = -100, acceptedAt = -100;
    const quality = { level: 2, bad: 0, good: 0 };
    let qualityTime = 0, qualityFrames = 0;
    let elapsed = 0, previousTime = 0, raf = 0, disposed = false;
    let path = journeyPath(inputs.current.gains ?? [inputs.current.depth]);
    let pathKey = `${inputs.current.gains?.length}:${inputs.current.depth}`;
    let arrivalTime = -100;
    let entryTime = 0, entryDone = false, wasEntering = false;
    let perfFrames = 0, perfTotal = 0, perfSlow = 0;
    let perfGaps: number[] = [];
    let currentDepth = inputs.current.depth, target = currentDepth, from = currentDepth;
    let travelTime = 0, duration = 0, moving = false, previousCounter = "";
    let pointerX = 0, pointerY = 0, swayX = 0, swayY = 0;
    let lastZone = zoneIndex(currentDepth), bannerStart = -100;
    let milestoneTime = -100, burstTime = -100, zoneFrom = lastZone, impactPlayed = false;
    const requested = new Set<number>();
    const images = new Set<HTMLImageElement>();

    function applyQuality() {
      const level = quality.level;
      scene!.dataset.quality = ["calm", "balanced", "full"][level];
      bees.forEach((bee, i) => bee.hidden = i >= Math.min(mobile ? HIVE.mobileBeeCount : HIVE.beeCount, [2, 3, 8][level]));
      pollen.forEach((mote, i) => mote.hidden = i >= Math.min(mobile ? HIVE.mobilePollenCount : HIVE.pollenCount, [4, 8, 32][level]));
      drops.forEach((drop, i) => drop.hidden = i >= [1, 2, population(6)][level]);
      cells.forEach((cell, i) => cell.style.display = i < [12, 24, 36][level] ? "block" : "none");
      props.forEach((prop, i) => prop.style.display = mobile && i % 3 !== 0 || level === 0 && i % 2 !== 0 ? "none" : "block");
      thrusters.forEach((jet, i) => jet.style.display = i < [3, 5, 7][level] ? "block" : "none");
    }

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
      // The loader and viewport changes can briefly report zero layout area.
      // Never replace valid camera dimensions with that transient measurement.
      if (rect.width < 2 || rect.height < 2) return;
      width = rect.width; height = rect.height; mobile = width < 600;
      scene!.dataset.viewport = `${width}x${height}`;
      const worldWidth = width * WORLD_BOUNDS, worldHeight = height * WORLD_BOUNDS;
      const groundY = worldHeight / 2 + height * .11 / CAMERA_ZOOM;
      landscape.style.clipPath=`polygon(0 0,100% 0,100% ${groundY}px,0 ${groundY}px)`;
      const randomLand = seeded(19120);
      terrain.forEach((plane, i) => {
        const h = i === 3 ? worldHeight + 600 : 400 + i * 70;
        plane.style.width = `${worldWidth}px`; plane.style.height = `${h}px`;
        plane.setAttribute("viewBox", `0 0 ${worldWidth} ${h}`);
        let d = `M0 ${h}`;
        for (let x=0;x<=worldWidth+12;x+=12) {
          const y = Math.round((100 + Math.sin(x * (.0013 + i * .0003) + i * 2) * (65 - i * 6) + Math.cos(x * .004 + i) * 22) / 8) * 8;
          d += `L${x} ${y}`;
        }
        plane.querySelector("path")!.setAttribute("d", d + `L${worldWidth} ${h}Z`);
      });
      landProps = props.map((prop, i) => {
        const family = Math.floor(i / 12);
        prop.style.display = mobile && i % 3 !== 0 ? "none" : "block";
        const size = family === 0 ? 120 + randomLand() * 90 : family === 1 ? 135 + randomLand() * 100 : family === 2 ? 110 : family === 3 ? 55 : 75;
        const x = (i % 12 + randomLand() * .7) / 12 * worldWidth;
        const y = family === 0 ? groundY - 500 - randomLand() * 350 : groundY - size - (family === 1 ? 120 + randomLand() * 160 : family === 2 ? 60 : 0);
        prop.style.width = `${size}px`; prop.style.height = `${family === 0 ? size * .4 : family === 1 ? size * 1.5 : size}px`;
        prop.setAttribute("viewBox", family === 0 ? "0 0 120 48" : family === 1 ? "0 0 80 120" : family === 2 ? "0 0 96 48" : family === 3 ? "0 0 64 72" : "0 0 64 40");
        return { x, y, size, speed: .18 + family * .16 };
      });
      robotSize = (width >= 1600 ? 120 : 96) * CAMERA_ZOOM;
      world.style.width = `${WORLD_BOUNDS * 100}%`; world.style.height = `${WORLD_BOUNDS * 100}%`;
      world.style.left = `${(1 - WORLD_BOUNDS) * 50}%`; world.style.top = `${(1 - WORLD_BOUNDS) * 50}%`;
      robot.style.width = `${robotSize}px`; robot.style.height = `${robotSize * 38 / 40}px`;
      surfaceWidth = mobile ? Math.max(width * 1.4, 580) : Math.min(width * 0.8, height * 1.35);
      surfaceHeight = surfaceWidth * 2 / 3;
      const soilHeight = worldHeight * 2;
      ground.style.height = `${soilHeight}px`;
      soil.setAttribute("viewBox", `0 0 ${worldWidth} ${soilHeight}`);
      let grassLine = "M0 0";
      for (let x=0;x<=worldWidth+12;x+=12) grassLine += `L${x} ${Math.round(Math.sin(x*.021)*3)*2}`;
      soil.querySelector("[data-grass-line]")!.setAttribute("d", grassLine);
      soil.querySelector("[data-sod]")!.setAttribute("d", grassLine + `L${worldWidth} 22L0 22Z`);
      const shaftHalf = surfaceWidth * .045, center = worldWidth / 2;
      const left = [], right = [];
      for (let y=0;y<=soilHeight;y+=24) {
        const x = center + Math.sin(y*.004) * Math.min(y*.08,80);
        const half = shaftHalf + Math.min(y*1.1,worldWidth*.44)+(y>48?Math.sin(y*.025)*12+Math.sin(y*.009)*18:0);
        left.push(`${x-half} ${y}`); right.unshift(`${x+half} ${y}`);
      }
      soil.querySelector("[data-tunnel]")!.setAttribute("d", `M${left.join("L")}L${right.join("L")}Z`);
      const rootRandom = seeded(19120);
      soil.querySelectorAll("[data-root-stem]").forEach((stem,i) => {
        let x = (i + rootRandom()*.8) / 18 * worldWidth, y = 0;
        let d = `M${x} 0`;
        const length = 120 + rootRandom()*670;
        while(y < length) {
          y += 14 + Math.round(rootRandom()*6)*6; d += `V${y}`;
          x += Math.round((rootRandom()-.5)*8)*8; d += `H${x}`;
          if(rootRandom()>.55) d += `m0 0h${rootRandom()>.5?28:-28}v24m0-24h${0}`;
        }
        stem.setAttribute("d",d);
      });
      surface.style.width = `${surfaceWidth}px`; surface.style.height = `${surfaceHeight}px`;
      flowers.style.width = `${surfaceWidth}px`; flowers.style.height = `${surfaceHeight}px`;
      meadow.style.height = `${height * .31 / CAMERA_ZOOM}px`;
      contact.style.width = `${surfaceWidth * .3}px`;
      // Round to the source pixel grid; repeat-y fills tall phones without
      // stretching, letterboxing, or cropping the two illustrated side walls.
      artWidth = Math.ceil((width + 32) / 384) * 384;
      tileHeight = artWidth * 2 / 3;
      // On portrait screens anchor each half at its outside edge. Their transparent
      // centers may overlap, but the honeycomb silhouettes never disappear offscreen.
      // Include overscan: otherwise pulling the camera back hides the side art
      // outside the visible viewport and makes a six-screen fall feel empty.
      const edgeWidth = width * (WORLD_BOUNDS - 1 / CAMERA_ZOOM) / 2 + width * (mobile ? .18 : .23) / CAMERA_ZOOM;
      const edgeArtWidth = Math.ceil(edgeWidth / 0.26 / 384) * 384;
      tileHeight = edgeArtWidth * 2 / 3;
      scene!.style.setProperty("--tile-height", `${tileHeight}px`);
      scene!.style.setProperty("--art-width", `${edgeArtWidth}px`);
      scene!.style.setProperty("--edge-width", `${edgeWidth}px`);
      scene!.style.setProperty("--far-width", `${artWidth}px`);
      layers[0].style.height = `${height * WORLD_BOUNDS + artWidth * 2 / 3 + 16}px`;
      applyQuality();
      schedule();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(scene);
    resize();
    window.addEventListener("resize", resize);
    function pointer(event: PointerEvent) {
      pointerX = event.clientX / width * 2 - 1;
      pointerY = event.clientY / height * 2 - 1;
    }
    function leave() { pointerX = 0; pointerY = 0; }
    window.addEventListener("pointermove", pointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);

    function draw(now: number) {
      if (disposed || document.hidden) { raf = 0; return; }
      if (width < 2 || height < 2) {
        resize();
        if (width < 2 || height < 2) { raf = requestAnimationFrame(draw); return; }
      }
      const gap = previousTime ? now - previousTime : 0;
      const dt = Math.min(0.05, gap / 1000);
      // Wall time drives journeys; only the spring integrator caps its step.
      // Otherwise a 5 FPS renderer stretches a four-second fall to sixteen seconds.
      const timeStep = gap / 1000;
      if (process.env.NODE_ENV === "development" && gap > 0) {
        perfFrames++; perfTotal += gap; perfGaps.push(gap); if (gap > 33.4) perfSlow++;
        if (perfTotal >= 2000 && perfFrames >= 2) {
          scene!.dataset.fps = String(Math.round(perfFrames * 1000 / perfTotal));
          scene!.dataset.slowFrames = String(perfSlow);
          perfGaps.sort((a, b) => a - b);
          scene!.dataset.frameP95 = perfGaps[Math.floor(perfGaps.length * .95)].toFixed(2);
          scene!.dataset.sampleFrames = String(perfFrames);
          perfFrames = 0; perfTotal = 0; perfSlow = 0; perfGaps = [];
        }
      }
      if (gap > 0) { qualityTime += gap; qualityFrames++; }
      if (qualityTime > 1800) {
        const previousLevel = quality.level;
        sampleQuality(quality, qualityFrames * 1000 / qualityTime);
        if (quality.level !== previousLevel) applyQuality();
        qualityTime = 0; qualityFrames = 0;
      }
      previousTime = now;
      const input = inputs.current, reduced = input.reduced;
      if (!reduced) elapsed += timeStep;
      if (input.refusal && input.refusal !== lastRefusal) { lastRefusal = input.refusal; refusalAt = elapsed; }
      if (input.entering && !wasEntering) { entryTime = 0; entryDone = false; }
      wasEntering = !!input.entering;
      if (!input.active && !input.entering) { entryTime = 0; entryDone = false; }
      if (input.active) { entryTime = ENTRY_MS / 1000; entryDone = true; }
      if (input.entering && !entryDone) {
        entryTime = reduced ? ENTRY_MS / 1000 : Math.min(ENTRY_MS / 1000, entryTime + timeStep);
        if (entryTime >= ENTRY_MS / 1000) { entryDone = true; input.onEntered?.(); }
      }
      const entry = entryTime / (ENTRY_MS / 1000);
      const approach = easeDive(Math.min(1, entry / 0.58));
      const intoHive = easeDive(Math.max(0, (entry - 0.42) / 0.58));
      scene!.dataset.entry = entry.toFixed(3);
      const nextPathKey = `${input.gains?.length}:${input.depth}`;
      if (pathKey !== nextPathKey) {
        path = journeyPath(input.gains ?? [...path.segments.map(segment => segment.toDepth - segment.fromDepth), Math.max(0, input.depth - target)]);
        if (input.depth === 0) path = journeyPath([]);
        pathKey = nextPathKey;
      }
      if (input.depth !== target) {
        from = currentDepth; target = input.depth; travelTime = 0; impactPlayed = false; arrivalTime = -100;
        moving = input.animateDescent && target > from && !reduced;
        if (moving) acceptedAt = elapsed;
        duration = descentDuration(target - from) / 1000;
        if (!moving) {
          currentDepth = target;
          input.onSettled(target);
          if (!input.active) { lastZone = 0; bannerStart = -100; input.onBiome?.(0); }
        }
      }
      if (moving && reduced) { currentDepth = target; moving = false; input.onSettled(target); }
      if (moving) {
        const milestoneAge = elapsed - milestoneTime;
        const timeScale = milestoneAge >= 0 && milestoneAge < 0.28
          ? 1 - 0.4 * Math.sin(milestoneAge / 0.28 * Math.PI) ** 2 : 1;
        travelTime = Math.min(duration, travelTime + timeStep * timeScale);
        currentDepth = from + (target - from) * easeDive(travelTime / duration);
        if (reduced || travelTime >= duration) {
          currentDepth = target; moving = false; arrivalTime = elapsed; input.onSettled(target);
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
      const visualDepth = worldAtDepth(path, currentDepth);
      scene!.dataset.visualScreens = visualDepth.toFixed(5);
      const progress = moving ? travelTime / duration : 1;
      scene!.dataset.travelProgress = progress.toFixed(3);
      const gain = Math.max(0, target - from);
      const intensity = reduced ? 0 : ANIMATION_INTENSITY;
      const fallPhase = Math.max(0, Math.min(1, (progress - FALL_HOP_END) / (FALL_PEAK_AT - FALL_HOP_END)));
      const velocity = moving ? Math.sin(Math.PI * fallPhase) * gain / 100 * intensity : 0;
      const baseAnchor = moving ? robotAnchor(from) + (robotAnchor(target) - robotAnchor(from)) * easeDive(progress) : robotAnchor(currentDepth);
      const anchor = Math.min(ROBOT_MAX_Y, baseAnchor + (moving ? fallOffset(progress, gain) : 0));
      if (moving && progress >= FALL_PEAK_AT && !impactPlayed) {
        impactPlayed = true; if (gain >= 60) burstTime = elapsed; cue(false, gain);
      }
      const burstAge = elapsed - burstTime;
      const shake = gain >= 85 && burstAge < 0.25 ? Math.sin(burstAge * 100) * (1 - burstAge / 0.25) * 3 * intensity : 0;
      marker.style.transform = `translate3d(0,${height * anchor}px,0)`;
      const zoom = reduced ? CAMERA_ZOOM : CAMERA_ZOOM * (1 - (gain >= 85 ? velocity * 0.055 : 0));
      world.style.transform = `scale(${zoom})`;
      const worldWidth = width * WORLD_BOUNDS, worldHeight = height * WORLD_BOUNDS;
      const worldGroundY = worldHeight / 2 + height * .11 / CAMERA_ZOOM;
      const drift = reduced || !input.active ? 0 : springStep(cameraSpring, moving ? Math.sin(progress * Math.PI * 2) * Math.min(20, gain * .22) : Math.sin(elapsed * .37) * 3, dt);
      const landing = !reduced && elapsed - arrivalTime < .45 ? Math.sin((elapsed - arrivalTime) * 26) * Math.exp(-(elapsed - arrivalTime) * 9) * 5 : 0;
      const cameraY = (visualDepth * height + intoHive * height * .80 + drift + landing) / zoom;
      scene!.dataset.cameraOffset = (drift + landing).toFixed(5);
      scene!.dataset.cameraY = cameraY.toFixed(2);
      const follow = 1 - Math.exp(-dt * 3);
      swayX += ((reduced || mobile ? 0 : pointerX * HIVE.pointerPixels) - swayX) * follow;
      swayY += ((reduced || mobile ? 0 : pointerY * HIVE.pointerPixels * 0.5) - swayY) * follow;
      layers.forEach((layer, i) => {
        if (i) layer.style.opacity = String((1 - surfaceOpacityForEntry(entry, input.active)) * [0,.28,.4,.95,.6][i]);
        const speed = HIVE.layerSpeeds[i];
        const idle = reduced ? 0 : Math.sin(elapsed * 0.22 + i) * 1.4;
        const period = i === 0 ? artWidth * 2 / 3 : tileHeight;
        const y = -wrap(cameraY * speed, period) + idle;
        layer.style.transform = `translate3d(${(swayX * speed + shake).toFixed(2)}px,${(y + swayY * speed).toFixed(2)}px,0)`;
      });

      const zone = input.active ? zoneIndex(currentDepth) : 0, next = Math.min(zone + 1, HIVE_ZONES.length - 1);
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
        wall.style.opacity = String(weight * 0.7);
        palettes[i].style.opacity = String(weight);
      });
      if (scene!.dataset.biome !== String(zone)) {
        scene!.dataset.biome = String(zone);
      }
      const surfaceOpacity = 1 - easeDive(Math.min(1, (currentDepth / 50 + intoHive)));
      landscape.style.opacity = String(surfaceOpacity);
      terrain.forEach((plane, i) => {
        if (surfaceOpacity < .001) return;
        const y = worldGroundY - 420 + i * 85 - cameraY * (.28 + i * .22);
        plane.style.transform = `translate3d(${swayX * (i + 1)}px,${y}px,0)`;
      });
      props.forEach((prop, i) => {
        if (surfaceOpacity < .001 || prop.style.display === "none") return;
        const p = landProps[i];
        const cloud = i < 12;
        const drift = reduced ? 0 : cloud ? Math.sin(elapsed * .018 + i) * 90 : Math.sin(elapsed * .7 + i * 2) * 3;
        prop.style.transform = `translate3d(${p.x + drift + swayX * p.speed}px,${p.y - cameraY * p.speed}px,0) rotate(${reduced || cloud ? 0 : Math.sin(elapsed * .5 + i) * 1.7}deg)`;
      });
      butterflies.forEach((butterfly, i) => {
        if (surfaceOpacity < .001) return;
        butterfly.style.transform = `translate3d(${worldWidth / 2 + Math.sin(elapsed * .3 + i * 3) * width * .7}px,${worldGroundY - 180 + Math.sin(elapsed * .8 + i) * 100 - cameraY}px,0) scaleX(${reduced ? 1 : .65 + Math.sin(elapsed * 6 + i) * .35})`;
      });
      cells.forEach((cell, i) => {
        if (cell.style.display === "none") return;
        const plane = i % 3, cellSize = mobile ? 90 + i % 5 * 20 : 160 + i % 5 * 40;
        const x = (i % 2 ? .70 + (i * .6180339 % 1) * .24 : .04 + (i * .6180339 % 1) * .24) * worldWidth;
        const period = worldHeight + 400;
        const y = wrap(i * 217 - cameraY * (.18 + plane * .23), period) - 200;
        cell.style.transform = `translate3d(${x}px,${y}px,0) scale(${cellSize / 100})`;
        cell.style.opacity = String((1 - surfaceOpacity) * [ .06, .09, .12 ][plane]);
      });
      sky.style.opacity = String(surfaceOpacity);
      const landings:{x:number;y:number}[]=[];
      clusters.forEach((cluster,i) => {
        const plane=i%3, size=(mobile?320:480)*(1+plane*.25), period=worldHeight+1000, speed=.4+plane*.22;
        const cycle=Math.floor((cameraY*speed-i*650)/period), variation=Math.sin(cycle*19.7+i*2.7);
        const cx=worldWidth/2+((i%2 ? .86 : .14)-.5)*width/zoom+variation*38;
        const cy=wrap(i*650-cameraY*speed,period)-400;
        cluster.style.width=`${size}px`;cluster.style.height=`${size*300/280}px`;
        cluster.style.transform=`translate3d(${cx-size*.5}px,${cy}px,0)`;
        cluster.style.opacity=String((1-surfaceOpacity)*(.3+plane*.22));
        const lx=width/2+(cx-size*.25-worldWidth/2)*zoom-24, ly=height/2+(cy+size*.35-worldHeight/2)*zoom-34;
        landings.push({x:lx,y:ly});
      });
      sky.style.transform = `translate3d(${swayX * 0.15}px,${-cameraY * 0.8}px,0)`;
      relics.forEach((relic,i)=>{
        const theme=i%6,size=mobile?480:720,period=worldHeight+600;
        const rx=worldWidth/2+((i%2?.86:.14)-.5)*width/zoom-size*.5;
        const ry=wrap(i*487-cameraY*(.27+i%3*.08),period)-300;
        relic.style.width=`${size}px`;relic.style.height=`${size*280/320}px`;
        relic.style.transform=`translate3d(${rx}px,${ry}px,0)`;
        relic.style.opacity=String(input.active&&zone===theme+2 ? .72:0);
      });

      // The cottage remains physically present during entry, travelling up with the world.
      surface.style.opacity = "1";
      const surfaceTop = worldGroundY - surfaceHeight * .65;
      surface.style.transform = `translate3d(${(worldWidth - surfaceWidth) / 2 + swayX}px,${surfaceTop - cameraY}px,0)`;
      ground.style.transform = `translate3d(0,${worldGroundY - cameraY}px,0)`;
      ground.style.opacity = String(1 - easeDive(Math.max(0, Math.min(1, (visualDepth - .4) / 2.8))));
      meadow.style.transform = `translate3d(0,${worldGroundY - cameraY - height * .31 / CAMERA_ZOOM}px,0)`;
      meadow.style.opacity = String(surfaceOpacity);
      contact.style.transform = `translate3d(${worldWidth / 2 - surfaceWidth * .15}px,${worldGroundY - cameraY - 5}px,0)`;
      contact.style.opacity = String(surfaceOpacity);
      flowers.style.opacity = String(surfaceOpacity);
      flowers.style.transform = surface.style.transform + ` rotate(${reduced ? 0 : Math.sin(elapsed * 0.35) * 0.2 + Math.sin(progress * Math.PI * 3) * velocity * 1.4}deg)`;
      rays.style.transform = `translate3d(${reduced ? 0 : Math.sin(elapsed * 0.13) * 8}px,0,0)`;
      rays.style.opacity = String(reduced ? 0.02 : 0.025 + Math.sin(elapsed * 0.22) * 0.01 + velocity*.18);
      const zoneShade = HIVE_ZONES[zoneFrom].shade + (HIVE_ZONES[zone].shade - HIVE_ZONES[zoneFrom].shade) * transition;
      const darkness = zoneShade + Math.min(0.07, currentDepth / 10000);
      shade.style.opacity = String(darkness);
      vignette.style.opacity = String(0.48 + Math.min(currentDepth / 1700, 0.3) + Math.sin(elapsed * 0.3) * 0.025 + velocity*.2);
      const menuX = width * .5 + surfaceWidth * .17 * CAMERA_ZOOM;
      const doorY = height * .61 - robotSize * 38 / 80;
      const round = input.round ?? 0;
      const desiredX = input.waiting ? mobile ? .40 + Math.sin(round * 1.7) * .17 : round % 2 ? .81 : .19 : moving ? .5 : poseX.value;
      const desiredY = input.waiting ? mobile ? .29 + Math.sin(round * 2.3) * .035 : .55 + Math.sin(round * 1.9) * .065 : moving ? anchor : poseY.value;
      const crossing = !mobile && input.waiting && Math.abs(poseX.value-desiredX)>.045;
      // Lift, cross above the card, then settle on the other side.
      const targetX = crossing && poseY.value>.28 ? poseX.value : desiredX;
      const targetY = crossing ? .25 : desiredY;
      const px = reduced ? desiredX : springStep(poseX,targetX,dt,34,11);
      const py = reduced ? desiredY : springStep(poseY,targetY,dt,34,11);
      const robotX = menuX + (width * px - menuX) * approach;
      const robotY = doorY + (height * py - doorY) * intoHive - robotSize * 38 / 80;
      const anticipation = moving && progress < FALL_HOP_END ? Math.sin(progress / FALL_HOP_END * Math.PI) ** 2 : 0;
      const recovery = moving && progress >= FALL_PEAK_AT ? Math.sin((progress - FALL_PEAK_AT) / (1 - FALL_PEAK_AT) * Math.PI) : 0;
      const idle = idlePose(elapsed);
      const happyAge = elapsed - acceptedAt, refusalAge = elapsed - refusalAt;
      const happy = !reduced && happyAge < .65 ? -Math.sin(happyAge / .65 * Math.PI) * 18 : 0;
      const tremor = !reduced && refusalAge < .45 ? Math.sin(refusalAge * 68) * (1 - refusalAge / .45) * 7 : 0;
      const bob = reduced || !input.active ? 0 : idle.y + happy + (input.urgent ? Math.sin(elapsed * 8) * 2 : 0);
      const side = reduced || !input.active ? 0 : idle.x + tremor;
      const tilt = reduced ? 0 : springStep(tiltSpring, (input.active ? idle.tilt : 0) + velocity * 8 - recovery * 1.5, dt);
      if (eyes) eyes.style.transform = `translateX(${reduced || !input.waiting ? 0 : idle.gaze}px)`;
      speedHaze.style.opacity = String(gain >= 60 && moving && !reduced ? velocity * .2 : 0);
      aura.style.transform = `translate3d(${robotX + side - 70}px,${robotY + bob - 32}px,0)`;
      aura.style.opacity = input.active ? String(.28 + velocity * .2) : "0";
      robotShadow.style.transform=`translate3d(${menuX-15}px,${height*.61-2}px,0)`;
      robotShadow.style.opacity=String(input.active?0:1-entry);
      thrusters.forEach((jet, i) => {
        if (jet.style.display === "none") return;
        const phase = wrap(elapsed * (moving ? 2 : .8) + i / thrusters.length, 1);
        jet.style.transform = `translate3d(${robotX + side + Math.sin(i * 2 + elapsed) * 8}px,${robotY + bob + robotSize * .85 + phase * (moving ? 40 : 18)}px,0) scale(${1 - phase})`;
        jet.style.opacity = reduced || !input.active ? "0" : String((1 - phase) * (moving ? .85 : .4));
      });
      robot.style.transform = `translate3d(${robotX - robotSize / 2 + side}px,${robotY + bob}px,0) rotate(${tilt}deg) scale(${1 + anticipation * 0.04 - velocity * 0.04},${1 - anticipation * 0.04 + velocity * 0.08})`;
      robot.style.opacity = input.active ? "1" : "0.95";
      robot.style.setProperty("--thrust",String(moving?1+velocity*3:.4));
      robot.style.setProperty("--thrust-opacity",reduced||!input.active?"0":String(.5+velocity*.5));
      scene!.dataset.robotPosition = `${px.toFixed(3)},${py.toFixed(3)}`;
      rooms.forEach((room, i) => {
        const depth = HIVE_ZONES[i + 2].depth;
        const roomY = worldHeight / 2 + (height * .35 - height / 2 + (worldAtDepth(path, depth) - visualDepth) * height) / zoom;
        room.style.transform = `translate3d(0,${roomY}px,0)`;
        room.style.opacity = input.active ? "1" : "0";
      });

      ruler.style.opacity = input.active ? "1" : "0";
      const firstMark = Math.max(0, Math.floor((currentDepth - 10) / 5) * 5);
      ticks.forEach((tick, i) => {
        const cm = firstMark + i * 5;
        tick.style.transform = `translate3d(0,${height * anchor + (worldAtDepth(path, cm) - visualDepth) * height}px,0)`;
        tick.querySelector("b")!.textContent = String(cm);
      });
      const bannerAge = elapsed - bannerStart;
      banner.style.opacity = !reduced && input.active && bannerAge < 1.4 ? String(Math.min(1, bannerAge * 12, (1.4 - bannerAge) * 5)) : "0";
      crown.style.opacity = String(zone === HIVE_ZONES.length - 1 ? 0.11 : 0);
      const milestoneAge = elapsed - milestoneTime;
      flash.style.opacity = String(!reduced && milestoneAge < 0.65 ? Math.sin(milestoneAge / 0.65 * Math.PI) * 0.26 : 0);
      glow.style.transform = `translate3d(${width * 0.5 - 90}px,${robotY - 70}px,0)`;
      glow.style.opacity = String(Math.min(0.45, currentDepth / 2500) + (zone === HIVE_ZONES.length - 1 ? 0.1 : 0) + (burstAge < 0.5 ? (1 - burstAge / 0.5) * 0.55 * intensity : 0));
      bursts.forEach((particle, i) => {
        const age = elapsed - burstTime, visible = !reduced && age >= 0 && age < 0.65;
        const angle = i * 2.39996, distance = age * (65 + i % 4 * 13) * intensity;
        particle.style.opacity = visible ? String((1 - age / 0.65) * 0.9) : "0";
        particle.style.transform = `translate3d(${width * .5 + Math.cos(angle) * distance}px,${robotY + 19 + Math.sin(angle) * distance + age * age * 45}px,0)`;
      });
      streaks.forEach((streak, i) => {
        const speed=.4+i%4*.3;
        streak.style.opacity=String(moving&&!reduced?velocity*(.25+i%3*.2):0);
        streak.style.transform=`translate3d(${(i*.6180339%1)*width}px,${wrap(i*197-cameraY*speed,height+250)-125}px,0) scaleY(${1+i%7*.8+velocity*3})`;
      });
      fragments.forEach((fragment,i) => {
        fragment.style.transform=`translate3d(${(i*.754877%1)*width}px,${wrap(i*283-cameraY*(.8+i%4*.35),height+300)-150}px,0) rotate(${i*47+elapsed*(i%2?7:-9)}deg) scale(${.45+i%4*.25})`;
        fragment.style.opacity=String(moving&&!reduced ? velocity*(gain>=60?.65:.12):0);
      });
      flightCombs.forEach((comb, i) => {
        comb.style.transform = `translate3d(${width * (i % 2 ? .84 : .08) + Math.sin(i * 19) * 20}px,${wrap(i * height * .29 - cameraY * (0.65 + i * .08), height + 200) - 100}px,0) scale(${.6 + i % 3 * .25})`;
        comb.style.opacity = String(gain >= 60 && moving && !reduced ? velocity * .65 : 0);
      });
      special.style.opacity = String(!reduced && gain === 100 ? (moving && progress > .82 ? Math.sin((progress - .82) / .18 * Math.PI) : Math.max(0, 1 - (elapsed - arrivalTime) / .7) * .5) : 0);
      bees.forEach((bee, i) => {
        if (bee.hidden) return;
        const slot=colony[i];
        if(!slot.bee && (elapsed>=slot.nextAt || reduced)) {
          slot.bee=newBee(elapsed,width,height);
          const visible=landings.map((p,index)=>({...p,index})).filter(p=>p.x>30&&p.x<width-30&&p.y>90&&p.y<height-80);
          if(input.active&&visible.length)slot.bee.landing=visible[Math.floor(Math.random()*visible.length)].index;
          if(!input.active && ["feed","walk","fan"].includes(slot.bee.action))slot.bee.action="fly";
        }
        if(!slot.bee){bee.style.opacity="0";return;}
        const b=slot.bee,targets=input.active?landings:[{x:width*.36,y:height*.61-14},{x:width*.64,y:height*.61-14}];
        const p=beePose(b,reduced?b.born+3:elapsed,targets,{x:robotX+side,y:robotY+bob},velocity);
        if(p.done){slot.bee=null;slot.nextAt=elapsed+.4+Math.random()*3.2;bee.style.opacity="0";return;}
        bee.dataset.kind=b.kind;bee.dataset.action=p.state;
        bee.style.transform=`translate3d(${p.x}px,${p.y}px,0) rotate(${p.angle*p.direction}deg) scale(${p.direction*b.size},${b.size})`;
        bee.style.opacity=String(p.opacity);
        bee.style.setProperty("--wing",String(reduced?.6:p.wing));
        bee.style.setProperty("--chew",`${p.chew*1.6}px`);
        bee.style.setProperty("--pair-y",`${-12+Math.sin((elapsed-b.born)*1.3+b.phase)*8}px`);
      });
      pollen.forEach((mote, i) => {
        if (mote.hidden) return;
        const p = motes[i];
        const x = p.x * width + Math.sin(elapsed * 0.35 + p.phase) * 16;
        const y = wrap((p.y - elapsed * p.speed) * height - cameraY * 0.22, height);
        mote.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y - velocity * 35)}px,0) scaleY(${1 + velocity * 2})`;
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
      window.removeEventListener("resize", resize);
      document.documentElement.removeEventListener("pointerleave", leave);
      if (sound) void sound.close().catch(() => {});
      images.forEach((img) => { img.onload = null; img.onerror = null; });
    };
  }, []);

  return (
    <div ref={root} className={styles.scene} data-hive-scene data-depth={0} aria-hidden="true">
      <div className={styles.world} data-world>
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
      <HiveScenery />
      <ZoneRelics />
      <div className={styles.meadow} data-meadow />
      <div className={styles.ground} data-ground><SoilSection /></div>
      <div className={styles.contactShadow} data-contact />
      <div className={styles.surface} data-surface />
      <div className={styles.flowers} data-flowers />
      {HIVE_ZONES.slice(2).map((zone, i) => (
        <div key={zone.depth} className={styles.room} data-room={i} data-kind={i}>
          <div className={styles.roomName}><small>{zone.depth} cm</small><span>{zone.name}</span></div>
          <svg viewBox="0 0 480 180" shapeRendering="crispEdges">
            <path d="M0 16h72v8h24v12h12v112H96v16H0zM480 16h-72v8h-24v12h-12v112h12v16h96z" fill={i === 4 ? '#311c19' : '#653915'} />
            {[0, 1, 2].map(n => <g key={n} transform={`translate(0 ${n * 48})`}>
              <path d="M12 30h32l12 12v20L44 74H12L0 62V42zM436 30h32l12 12v20l-12 12h-32l-12-12V42z" fill={i === 2 ? '#f6d79d' : '#a66b26'} stroke="#45270f" strokeWidth="4" />
              <path d="M12 34h30v4H12zM4 42h5v18H4zM436 34h30v4h-30zM428 42h5v18h-5z" fill="#ffe3a0" />
              <path d="M14 66h28v5H14zM46 45h5v17h-5zM438 66h28v5h-28zM470 45h5v17h-5z" fill="#744115" />
              {i === 1 && <g><path d="M8 50h40v14H8zM432 50h40v14h-40z" fill="#edaa39" /><path d="M8 50h40v4H8zM432 50h40v4h-40zM19 54h4v4h-4zM443 54h4v4h-4z" fill="#ffeaa1" /></g>}
              {i === 2 && <path d="M13 44h7v-4h10v4h6v12h-6v4H20v-4h-7zM441 44h7v-4h10v4h6v12h-6v4h-10v-4h-7z" fill="#fff1cd" />}
              {i === 4 && <path d="M12 35h8v8h-8zM448 55h6v6h-6z" fill="#5be4c8" />}
            </g>)}
            {i === 5 && <g><path d="M160 4h160v8h16v12h-24v8H168v-8h-24V12h16z" fill="#e9b64d" /><path d="M190 0h12v10h20V0h36v10h20V0h12v24H190z" fill="#ffe4a0" /><path d="M150 154h180v8h18v14H132v-14h18z" fill="#c68c37" /><g transform="translate(390 92)"><path d="M-10-25h10v9h-10zM4-25h10v9H4z" fill="#ffe4a0"/><path d="M-18-8h36v8h8v20h-8v8h-36v-8h-8V0h8z" fill="#251a19"/><path d="M-16-5h32v25h-32z" fill="#e9b64d"/><path d="M-5-5h8v25h-8z" fill="#5a361f"/><path d="M-17-2h10v5h-10z" fill="#fff0c1"/><path d="M-24-12h14v10h-14zM14-12h14v10H14z" fill="#fbead0"/></g></g>}
          </svg>
        </div>
      ))}
      </div>
      <div className={styles.light} data-light />
      <div className={styles.rays} data-rays />
      <div className={styles.vignette} data-vignette />
      <div className={styles.speedHaze} data-speed-haze />
      <div className={styles.flash} data-flash />
      <div className={styles.glow} data-glow />
      {Array.from({ length: 14 }, (_, i) => <i key={i} className={styles.burst} data-burst />)}
      {Array.from({ length: 48 }, (_, i) => <i key={i} className={styles.streak} data-streak />)}
      {Array.from({length:24},(_,i)=><svg key={i} className={styles.fragment} data-flight-fragment={i} viewBox="0 0 64 80"><path d={i%3===0?"M20 0h24v8h12v16h8v28h-8v16H44v8H20v-8H8V52H0V24h8V8h12z":i%3===1?"M8 16h32v8h16v16h8v24H48v8H16v-8H0V32h8z":"M20 0h8v24h16v8H28v24H12v24H4V48h16V24H8v-8h12z"} fill={i%3===0?"#d8a13f":i%3===1?"#78705c":"#9c7d43"}/><path d="M20 10h20v6H20zM8 28h6v22H8z" fill="#f2d394" opacity=".6"/></svg>)}
      <div className={styles.crown} data-crown>
        <svg viewBox="0 0 56 34" shapeRendering="crispEdges"><path d="M4 10h8v8h8V2h16v16h8v-8h8v20H4z" fill="#ffd778"/><path d="M4 30h48v4H4zM24 10h8v8h-8z" fill="#b76a22"/></svg>
      </div>
      {Array.from({ length: population(4) }, (_, i) => <i key={i} className={styles.shine} data-shine />)}
      {Array.from({ length: 8 }, (_, i) => <i key={i} className={styles.drop} data-drop />)}
      {Array.from({ length: 16 }, (_, i) => <i key={i} className={styles.burst} data-splat />)}
      {Array.from({ length: HIVE.pollenCount }, (_, i) => <i key={i} className={styles.pollen} data-pollen />)}
      {Array.from({ length: HIVE.beeCount }, (_, i) => <i key={i} className={styles.bee} data-bee><BeeArt /></i>)}
      {Array.from({ length: 9 }, (_, i) => <i key={i} className={styles.trail} data-trail />)}
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={styles.flightComb} data-flight-comb />)}
      <div className={styles.special} data-special><span>100</span><small>INOVAȚIE DE TOP</small></div>
      <div className={styles.robotAura} data-robot-aura />
      <i className={styles.robotShadow} data-robot-shadow />
      {Array.from({ length: 7 }, (_, i) => <i key={i} className={styles.jet} data-thruster />)}
      <div className={styles.robot} data-robot>{props.children}{props.carrying}</div>
      <div className={styles.ruler} data-ruler>
        {Array.from({ length: 9 }, (_, i) => <span key={i} data-tick><b>{i * 100}</b><small>cm</small></span>)}
        <i className={styles.depthMarker} data-marker />
      </div>
      <div className={styles.zoneBanner} data-zone-banner><span data-zone-depth /><strong data-zone-name /></div>
    </div>
  );
}
