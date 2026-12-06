/** Deterministic production pipeline; run with `node tools/build-hive-assets.mjs`. */
import sharp from "sharp";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "tools/art-source");
const out = path.join(root, "public/game/bg");
await mkdir(out, { recursive: true });
const manifest = [];

async function pixels(name, width = 384, height = 256) {
  return sharp(await readFile(path.join(source, `${name}.png`)))
    .resize(width, height, { fit: "fill", kernel: "nearest" }).ensureAlpha()
    .raw().toBuffer();
}

function crisp(data) {
  for (let i = 0; i < data.length; i += 4) {
    // Drop generated soft alpha glows; never matte against white/black.
    data[i + 3] = data[i + 3] >= 210 ? 255 : 0;
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.round(data[i + c] / 8) * 8);
    if (!data[i + 3]) data.fill(0, i, i + 4);
  }
  return data;
}

function seamless(data, w, h) {
  // The generated far wall contains nondirectional hex cells. A reflected
  // return makes its lighting periodic, with identical joins and no seam band.
  const tile = Buffer.alloc(w * h * 2 * 4);
  data.copy(tile);
  for (let y = 0; y < h; y++) data.copy(tile, (h + y) * w * 4, (h - 1 - y) * w * 4, (h - y) * w * 4);
  return tile;
}

function cappedEdges(data, w, h, near) {
  // A small illustrated wax ledge is a natural occluder for the side-plate join.
  // Unlike alpha crossfading it produces no dotted/ghosted cells or matte halo.
  const edge = near ? 48 : 72;
  const ramp = near ? [[104,48,16,255],[184,96,24,255],[248,184,64,255],[255,216,112,255]]
    : [[48,24,8,255],[96,48,16,255],[144,80,24,255],[184,112,32,255]];
  for (let y = 0; y < 5; y++) for (let x = 0; x < w; x++) {
    const color = x < edge || x >= w - edge ? ramp[Math.min(3, y)] : [0,0,0,0];
    data.set(color, (y * w + x) * 4);
    data.set(color, ((h - 1 - y) * w + x) * 4);
  }
  return data;
}

async function save(name, data, w, h, scale = 8) {
  const target = path.join(out, `${name}.webp`);
  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .resize(w * scale, h * scale, { kernel: "nearest" })
    .webp({ lossless: true, effort: 6 }).toFile(target);
  manifest.push({ file: `${name}.webp`, width: w * scale, height: h * scale,
    bytes: (await stat(target)).size });
}

const far = crisp(await pixels("layer-00-far"));
await save("layer-00-sky", far, 384, 256);
for (const name of ["layer-01-combs", "layer-02-structure", "layer-03-honey", "layer-04-foreground"]) {
  await save(name, cappedEdges(crisp(await pixels(name)), 384, 256, name.includes("foreground") || name.includes("honey")), 384, 256);
}
const meadow = crisp(await pixels("surface-meadow"));
const flowers = Buffer.alloc(meadow.length);
for (let y = 0; y < 165; y++) for (let x = 0; x < 384; x++) {
  if (x >= 134 && x <= 250) continue;
  const at = (y * 384 + x) * 4;
  meadow.copy(flowers, at, at, at + 4);
  meadow.fill(0, at, at + 4);
}
await save("surface-meadow", meadow, 384, 256);
await save("surface-flowers", flowers, 384, 256);

// Reuse the generated far wall with hand-set palette ramps. These small images
// are requested only as a camera approaches their zone, including in Endless.
const palettes = [
  [1.00, 0.84, 0.55], [0.94, 0.65, 0.34], [0.90, 0.68, 0.36],
  [0.85, 0.49, 0.24], [0.57, 0.26, 0.16], [1.00, 0.70, 0.29],
];
for (let z = 0; z < palettes.length; z++) {
  const wall = Buffer.alloc(384 * 128 * 4);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 384; x++) {
    const src = ((y + 96) * 384 + x) * 4, dst = (y * 384 + x) * 4;
    const light = (far[src] + far[src + 1] + far[src + 2]) / 3;
    for (let c = 0; c < 3; c++) wall[dst + c] = Math.round(light * palettes[z][c] / 8) * 8;
    wall[dst + 3] = 255;
  }
  await save(`zone-${z.toString().padStart(2, "0")}-wall`, seamless(wall, 384, 128), 384, 256);
}

// Four equal cells; normalize body registration and the pixel grid once offline.
const beeSource = sharp(path.join(source, "bee-sprites.png"));
const meta = await beeSource.metadata();
const cellW = meta.width / 4;
const frames = [];
for (let f = 0; f < 4; f++) {
  const frame = await beeSource.clone().extract({ left: cellW * f, top: 0, width: cellW, height: meta.height })
    .resize(32, 48, { fit: "fill", kernel: "nearest" }).ensureAlpha().raw().toBuffer();
  frames.push({ input: crisp(frame), raw: { width: 32, height: 48, channels: 4 }, left: f * 32, top: 0 });
}
await sharp({ create: { width: 128, height: 48, channels: 4, background: "#00000000" } })
  .composite(frames).webp({ lossless: true }).toFile(path.join(out, "bee-flap.webp"));

// Tiny deliberately drawn sprites use the same palette/grid as the art plates.
const sprite = (rows, colors) => {
  const data = Buffer.alloc(rows[0].length * rows.length * 4);
  rows.forEach((row, y) => [...row].forEach((key, x) => {
    const color = colors[key]; if (color) data.set(color, (y * row.length + x) * 4);
  }));
  return data;
};
const colors = { a: [255, 216, 112, 255], b: [232, 152, 40, 255], c: [255, 241, 193, 255] };
await save("pollen", sprite([".a.", "aca", ".a."], colors), 3, 3, 2);
await save("honey-drop", sprite(["..a..", "..a..", ".aaa.", ".aca.", "aacab", "abbab", ".bbb."], colors), 5, 7, 2);
await save("cell-shine", sprite(["...c...", "...a...", "..aaa..", "caaaaac", "..aaa..", "...a...", "...c..."], colors), 7, 7, 2);
// V2 artwork keeps generated alpha. Downsample once onto a logical pixel grid;
// rendering uses nearest-neighbour scaling, including the independent wings.
await sharp(path.join(source, "soil-v2.png")).resize(256, 256, { kernel: "nearest" })
  .webp({ lossless: true }).toFile(path.join(out, "soil-v2.webp"));
await sharp(path.join(source, "bee-body-v2.png")).trim({ background: "#00000000", threshold: 20 })
  .resize(64, 40, { fit: "contain", background: "#00000000", kernel: "nearest" })
  .webp({ lossless: true }).toFile(path.join(out, "bee-body-v2.webp"));
for (const name of ["soil-v2", "bee-body-v2"]) {
  const file = `${name}.webp`, meta = await sharp(path.join(out, file)).metadata();
  manifest.push({ file, width: meta.width, height: meta.height, bytes: (await stat(path.join(out, file))).size });
}
await writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Built ${manifest.length + 1} assets; ${Math.round(manifest.reduce((n, a) => n + a.bytes, 0) / 1024)} KiB + bee sheet.`);
