import {execFileSync} from "node:child_process";
import {readdir,readFile,writeFile} from "node:fs/promises";
execFileSync(process.execPath,["node_modules/next/dist/bin/next","build","--webpack"],{stdio:"inherit",env:{...process.env,GITHUB_PAGES:"true",NEXT_PUBLIC_GAME_DEBUG:"true"}});
async function visit(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=`${dir}/${e.name}`;if(e.isDirectory())await visit(p);else if(/\.(html|js|css|json|txt)$/.test(p)){const s=await readFile(p,"utf8");const next=s.replace(/(?<![A-Za-z0-9])\/game\//g,"/ftc-deep-dive/game/");if(next!==s)await writeFile(p,next);}}}
await visit("out");await writeFile("out/.nojekyll","");
