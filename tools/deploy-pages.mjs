/** Publish an already built out/ to gh-pages. Credentials stay in process memory. */
import {execFileSync} from "node:child_process";
import {mkdtemp,cp} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
const repository="yanisregele/ftc-deep-dive";
const options=["-c","credential.helper=","-c","credential.helper=manager","-c","credential.https://github.com.helper=","-c","credential.https://github.com.helper=manager","-c","credential.interactive=never"];
const env={...process.env,GIT_TERMINAL_PROMPT:"0",GCM_INTERACTIVE:"Never"};
const git=(args,cwd=process.cwd(),input)=>execFileSync("git",[...options,...args],{cwd,env,encoding:"utf8",input,stdio:input?"pipe":["ignore","pipe","pipe"]});
const credential=Object.fromEntries(git(["credential","fill"],process.cwd(),"protocol=https\nhost=github.com\n\n").trim().split("\n").map(line=>{const at=line.indexOf("=");return[line.slice(0,at),line.slice(at+1)];}));
if(!credential.password)throw Error("No GitHub credential available");
const headers={Authorization:`Bearer ${credential.password}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"};
const api=async(method,path,body)=>{const response=await fetch(`https://api.github.com/repos/${repository}/${path}`,{method,headers,body:body?JSON.stringify(body):undefined});const data=await response.json();return{status:response.status,data};};
const folder=await mkdtemp(join(tmpdir(),"biobuzz-pages-"));
git(["init","-b","gh-pages"],folder);git(["remote","add","origin",`https://github.com/${repository}.git`],folder);
if(git(["ls-remote","--heads","origin","gh-pages"],folder).trim()){
 git(["fetch","--depth=1","origin","gh-pages"],folder);git(["reset","--mixed","FETCH_HEAD"],folder);
}
await cp(resolve("out"),folder,{recursive:true});git(["add","-A"],folder);
if(git(["status","--porcelain"],folder).trim()){
 git(["-c","user.name=yanisregele","-c","user.email=195811193+yanisregele@users.noreply.github.com","commit","-m","Publish FTC BioBuzz Deep Dive"],folder);
 git(["push","origin","HEAD:refs/heads/gh-pages"],folder);
}
const current=await api("GET","pages");
if(current.status===404){const result=await api("POST","pages",{build_type:"legacy",source:{branch:"gh-pages",path:"/"}});if(result.status!==201)throw Error(`Pages activation failed (${result.status}): ${result.data.message}`);console.log(JSON.stringify({enabled:true,url:result.data.html_url}));}
else if(current.status!==200)throw Error(`Pages lookup failed (${current.status}): ${current.data.message}`);
else if(current.data.source?.branch!=="gh-pages")throw Error("Existing Pages uses another branch; published files were saved without changing that setting");
console.log(JSON.stringify({publishedBranch:"gh-pages",commit:git(["rev-parse","HEAD"],folder).trim()}));
