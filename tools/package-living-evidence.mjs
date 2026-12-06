/** Package screenshots already captured through CUA; does not automate a browser. */
import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
const dir = "reports/deep-dive/living-2026-12-06";
const runs = JSON.parse(await readFile(`${dir}/active-fall-frames.json`, "utf8"));
const summaries = [];
for (const points of [10, 30, 60, 85, 100]) {
  const index = runs.findIndex(run => run.points === points), run = runs[index];
  const paths = run.frames.map((_, frame) => `${dir}/active-${points}-${index}-${String(frame).padStart(3,"0")}.jpg`);
  const meta = await sharp(paths[0]).metadata();
  const pixels = await Promise.all(paths.map(path => sharp(path).resize(meta.width, meta.height).removeAlpha().raw().toBuffer()));
  await sharp(Buffer.concat(pixels), { raw: { width: meta.width, height: meta.height * paths.length, channels: 3, pageHeight: meta.height } })
    .webp({ quality: 85, loop: 0, delay: run.frames.map((frame, i) => i === run.frames.length - 1 ? 900 : Math.max(40, Math.min(2000, run.frames[i+1].at - frame.at))) })
    .toFile(`${dir}/fall-${points}.webp`);
  const mid = run.frames.reduce((best, frame, i) => Math.abs(Number(frame.state.travelProgress) - .55) < Math.abs(Number(run.frames[best].state.travelProgress) - .55) ? i : best, 0);
  summaries.push({ points, frames: paths.length, viewport: run.frames[0].state.viewport, video: `fall-${points}.webp`, middle: paths[mid],
    startScreens: Number(run.frames[0].state.visualScreens), finalScreens: Number(run.frames.at(-1).state.visualScreens),
    lastFpsWindow: Number(run.frames.at(-1).state.fps) });
}
const before = await sharp(`${dir}/before-1920.jpg`).resize(960,540).toBuffer();
const after = await sharp(`${dir}/final-desktop-start.jpg`).resize(960,540).toBuffer();
await sharp({ create: { width:1920,height:540,channels:3,background:"#160b05" } })
  .composite([{input:before,left:0,top:0},{input:after,left:960,top:0}]).jpeg({quality:92}).toFile(`${dir}/before-after.jpg`);
const mids = await Promise.all(summaries.map(summary => sharp(summary.middle).resize(234,506).toBuffer()));
await sharp({create:{width:1170,height:506,channels:3,background:"#160b05"}})
  .composite(mids.map((input,i)=>({input,left:i*234,top:0}))).jpeg({quality:90}).toFile(`${dir}/falls-contact-sheet.jpg`);
await writeFile(`${dir}/recordings.json`, JSON.stringify(summaries,null,2));
console.log(JSON.stringify(summaries,null,2));
