import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import ts from "typescript";
import {readFile} from "node:fs/promises";
import {sceneHarness} from "./hive-scene-harness.mjs";
async function compile(path){const module={exports:{}};vm.runInNewContext(ts.transpileModule(await readFile(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,Math});return module.exports;}
const {newBee,beePose,BEE_KINDS,BEE_ACTIONS}=await compile("src/components/games/hive-colony.ts");
const config=await compile("src/components/games/hive-scene-config.ts");
const random=config.seeded(12345),landings=[{x:100,y:300},{x:900,y:450}];
test("bee populations vary species, actions, entrances, lifetimes and wing phases",()=>{
 const bees=Array.from({length:300},()=>newBee(0,1000,700,random));
 assert.equal(new Set(bees.map(b=>b.kind)).size,BEE_KINDS.length);
 assert.equal(new Set(bees.map(b=>b.action)).size,BEE_ACTIONS.length);
 assert.equal(new Set(bees.map(b=>b.phase)).size,300);
 assert.ok(bees.some(b=>b.start.x<0)&&bees.some(b=>b.start.x>1000)&&bees.some(b=>b.start.y<0)&&bees.some(b=>b.start.y>700));
});
test("feeding lands at a real comb anchor, points the head down and visibly chews",()=>{
 const bee={...newBee(0,1000,700,random),action:"feed",life:16,landing:1};
 const p=beePose(bee,5,landings,{x:500,y:300},0),q=beePose(bee,5.1,landings,{x:500,y:300},0);
 assert.equal(p.state,"feed");assert.equal(p.x,900);assert.equal(p.y,450);
 assert.ok(p.angle>45);assert.notEqual(p.chew,q.chew);assert.ok(p.wing<.6);
});
test("all ten behaviours remain finite and expire with a fade",()=>{
 for(const action of BEE_ACTIONS){const b={...newBee(0,1000,700,random),action};for(let t=0;t<=b.life;t+=.1){const p=beePose(b,t,landings,{x:500,y:300},1);assert.ok([p.x,p.y,p.angle,p.wing,p.opacity].every(Number.isFinite));}assert.equal(beePose(b,b.life+1,landings,{x:0,y:0},0).done,true);}
});
test("waiting robot changes sides without crossing through the desktop question card",()=>{
 let props={depth:0,gains:[],active:true,waiting:true,round:0,record:0,reduced:false,animateDescent:false,counter:{current:{textContent:""}},onSettled(){},children:null};
 const scene=sceneHarness(config,props,1366,768);scene.step(200);
 const positions=[];
 for(let round=0;round<4;round++){props={...props,round};scene.render(props);for(let n=0;n<200;n++){scene.step();const tr=scene.root.querySelector("[data-robot]").style.transform;const match=tr.match(/translate3d\(([^p]+)px,([^p]+)px/);const x=Number(match[1]),y=Number(match[2]);assert.ok(x+48<383 || x>983 || y+46<368,"Robot overlaps question card");}positions.push(scene.root.dataset.robotPosition);}
 assert.notEqual(positions[0],positions[1]);scene.dispose();
});
