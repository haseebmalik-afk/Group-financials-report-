#!/usr/bin/env node
/* tools/check.js — runs the engine on fixtures (or a live snapshot) and the eight checks.
   Exit 1 on any failure. Used by the pre-push hook (tools/install-hooks.sh).
   Usage: node tools/check.js [--fixtures test/fixtures] [--lc 10] */
const fs=require("fs"),path=require("path"),vm=require("vm"),crypto=require("crypto");
const ROOT=path.resolve(__dirname,"..");
const args=process.argv.slice(2);const opt=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
const FIX=path.resolve(ROOT,opt("--fixtures","test/fixtures"));const LC=parseInt(opt("--lc","10"),10);

/* browser shims so core.js and engine.js evaluate in node */
const ctx={console,window:null,document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]},localStorage:{getItem:()=>null,setItem(){}},fetch:async()=>{throw new Error("no fetch in node");},Chart:undefined};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
for(const f of ["js/core.js","js/engine.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),ctx,{filename:f});

/* every script must at least parse */
for(const f of fs.readdirSync(path.join(ROOT,"js"))){try{new vm.Script(fs.readFileSync(path.join(ROOT,"js",f),"utf8"),{filename:f});}catch(e){console.error("SYNTAX ERROR in js/"+f+": "+e.message);process.exit(1);}}
const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f),"utf8"));
const config=read("data/config.json"),lock27=read("data/lock_2027.json");
const tabs={};for(const k of ["cf_group","cf_cpx","cf_moon"]){const p=path.join(FIX,k+".csv");if(!fs.existsSync(p)){console.error("missing fixture",p);process.exit(2);}tabs[k]=ctx.parseFinTab(ctx.parseCSV(fs.readFileSync(p,"utf8")));}

/* lock untouched: sha256 of data/lock_2027.json vs data/lock_2027.sha256 (written at relock) */
const sha=crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT,"data/lock_2027.json"))).digest("hex");
const want=fs.existsSync(path.join(ROOT,"data/lock_2027.sha256"))?fs.readFileSync(path.join(ROOT,"data/lock_2027.sha256"),"utf8").trim().split(/\s+/)[0]:null;
const lockCheck={pass:want===sha,detail:want?(want===sha?"data/lock_2027.json matches the relock hash":"data/lock_2027.json differs from the relock hash"):"no data/lock_2027.sha256"};

const R=ctx.ENGINE.build({tabs,lc:LC,lock27,config});
const C=ctx.ENGINE.runChecks(R,{config,lockCheck});
const f=v=>v==null?"—":Math.round(v).toLocaleString("en-US");
console.log(`Engine as of ${R.entities.cpx.metrics.asOfLabel} · paid ${Math.round(R.paid*100)}% · floors ${JSON.stringify(R.floors)}`);
for(const k of ["group","cpx","moon"]){const e=R.entities[k],m=e.metrics,p=e.metricsPrev;
  console.log(`${e.label.padEnd(9)} cash ${f(m.cash).padStart(11)} | runway ${m.runwayText.padStart(3)} (prev ${p?p.runwayText:"—"}) zero ${m.zeroLabel||"—"} | act-by ${m.actLabel||"none"} | need ${f(m.fundingNeeded)} (low ${f(m.minClose)} ${m.minLabel}) | burn plan ${f(m.plannedBurn)} actual ${f(m.actualBurn)}`);}
for(const k of ["group","cpx","moon"]){const e=R.entities[k],m=e.m2026;console.log(`${e.label.padEnd(9)} 2026 method: cash ${f(m.cash)} | burn ${m.burnMonths} ${f(m.burn)} / mo (removed: ${m.financingRemoved.join(", ")||"none"}) | runway ${m.runwayText} | Dec-26 sheet close ${f(m.decClose)}`);}
console.log(`Balance owed to Moontech: ${f(R.balanceOwed.base)} at ${R.balanceOwed.asOf} → ${f(R.balanceOwed.end)} at ${R.entities.cpx.months[R.entities.cpx.months.length-1].label}`);
if(R.warnings.length)console.log("warnings:",R.warnings.join(" | "));
console.log("");for(const c of C.checks)console.log(`${c.pass?"PASS":"FAIL"}  ${c.name.padEnd(26)} ${c.detail}`);
if(args.includes("--dump"))fs.writeFileSync(path.join(ROOT,"test/engine_out.json"),JSON.stringify(R,null,1));
process.exit(C.all?0:1);
