/** Package existing CUA captures; no browser automation or network access. */
import sharp from "sharp";
import {readFile,writeFile} from "node:fs/promises";
const dir="reports/deep-dive/colony-2026-12-06";
const runs=JSON.parse(await readFile(`${dir}/fall-frames.json`,"utf8"));
for(const points of [10,30,60,85,100]){
 const index=runs.findIndex(r=>r.points===points),run=runs[index];
 const paths=run.frames.map((_,i)=>`${dir}/fall-${points}-${index}-${String(i).padStart(3,"0")}.jpg`);
 const {width,height}=await sharp(paths[0]).metadata();
 const pixels=await Promise.all(paths.map(p=>sharp(p).resize(width,height).removeAlpha().raw().toBuffer()));
 await sharp(Buffer.concat(pixels),{raw:{width,height:height*pixels.length,channels:3,pageHeight:height}})
  .webp({quality:85,loop:0,delay:run.frames.map((f,i)=>i===run.frames.length-1?900:Math.max(40,Math.min(2000,run.frames[i+1].at-f.at)))})
  .toFile(`${dir}/descent-${points}.webp`);
}
const before=await sharp("reports/deep-dive/living-2026-12-06/after-390x844.jpg").resize(390,844).toBuffer();
const after=await sharp(`${dir}/verified-start-phone.png`).resize(390,844).toBuffer();
await sharp({create:{width:780,height:844,channels:3,background:"#160b05"}})
 .composite([{input:before,left:0,top:0},{input:after,left:390,top:0}]).jpeg({quality:92}).toFile(`${dir}/before-after-ground.jpg`);
await writeFile(`${dir}/recordings.json`,JSON.stringify([10,30,60,85,100].map(points=>({points,path:`descent-${points}.webp`,type:"Timestamped sampled CUA frames, not a continuous screen recording"})),null,2));
console.log("Packaged five sampled descents and mobile comparison.");
