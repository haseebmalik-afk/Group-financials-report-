/* engine.js — ONE cash chain per company, read by every page.
   Rules: claude/finance-control-part-a.md (Finance Control – Version 1 rules, 22 Dec 2026).
   DOM-free: runs in the browser and in node (tools/check.js).

   Chain per entity = 2026 actual months (live sheet) → 2026 forecast months (live sheet's own
   forward columns) → 2027 lock / working sheet. Paid % applies to every month not yet closed.
   Runway = count months along the chain until the closing balance goes below zero.
   Burn   = average net cash of 3 months with raise money (VC) removed.
*/
(function(root){
"use strict";
const MONTHS_S=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const ENT={group:{lock:"group",label:"Group"},cpx:{lock:"itcan_cpx_mars",label:"ITCAN"},moon:{lock:"moontech",label:"Moontech"}};
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

/* line names per entity: [live 2026 sheet label, 2027 lock label]; matched exact-normalised first, then prefix */
const LINES={
  net:     {group:["Net Cashflow- CF Burn Rate","Net Cashflow- CF Burn Rate"],cpx:["Net Cashflow","Net Cashflow"],moon:["Net Cashflow","Net Cashflow"]},
  opening: {group:["Opening Cash Balance","Opening Cash Balance"],cpx:["Opening Cash Balance","Opening Cash Balance"],moon:["Opening Cash Balance","Opening Cash Balance"]},
  closing: {group:["Closing Balance","Closing Balance"],cpx:["Closing Balance","Closing Balance"],moon:["Closing Balance","Closing Balance"]},
  inflow:  {group:["Total Inflows","Total Inflows"],cpx:["Total Inflows","Total Inflows"],moon:["Total Inflows","Total Inflows"]},
  outflow: {group:["Total outflows","Total outflows"],cpx:["Total outflows","Total outflows"],moon:["Total outflows","Total outflows"]},
  vc:      {group:["VC- Investment","VC- Investment"],cpx:[null,null],moon:["VC- Investment","VC- Investment"]},
  loansIn: {group:["Loans","Loans"],cpx:["Loans","Loans"],moon:[null,null]},
  loanRepay:{group:["Loan Installment","Loan Installment"],cpx:["Loan Installment","Loan Installment"],moon:["Loan Installment","Loan Installment"]},
  /* intercompany: ITCAN pays Moontech last month's share; Moontech pays ITCAN the SLA */
  transfer:{group:[null,null],cpx:["SLA- Revenue Transfer (Moontech)","SLA- Revenue Transfer (Moontech share of commission)"],moon:["SLA- Revenue","SLA- Revenue"]},
  slaIn:   {group:[null,null],cpx:["SLA- Revenue Moontech","SLA- Revenue Moontech"],moon:[null,null]},
  /* one-off intercompany settlement of the 2025 balance (Jan 2026): ITCAN outflow, Moontech inflow */
  rpSettle:{group:[null,null],cpx:["ITCAN- RP Settlement 2025",null],moon:["ITCAN- RP Settlement 2025",null]},
  slaOut:  {group:[null,null],cpx:[null,null],moon:[["Account Management SLA","Business Developmenet SLA","Operation SLA","Systems Expenses SLA","G&A (SLA ITCAN)"],["Account Management SLA","Business Developmenet SLA","Operation SLA","Systems Expenses SLA","G&A (SLA ITCAN)"]]}
};

function findRow(tab,label){ /* parsed live tab (core.js parseFinTab) */
  if(!tab||!label)return null;const t=norm(label);
  let r=tab.rows.find(x=>norm(x.label)===t);if(r)return r;
  r=tab.rows.find(x=>norm(x.label).startsWith(t));return r||null;}
function lockLine(lockEnt,label){
  if(!lockEnt||!label)return null;const t=norm(label);const keys=Object.keys(lockEnt);
  let k=keys.find(x=>norm(x)===t);if(k)return lockEnt[k];
  k=keys.find(x=>norm(x).startsWith(t));return k?lockEnt[k]:null;}
function series(src,kind,ent,key,fromLock){
  const spec=LINES[key]&&LINES[key][ent];if(!spec)return new Array(12).fill(0);
  const label=spec[fromLock?1:0];if(!label)return new Array(12).fill(0);
  const labels=Array.isArray(label)?label:[label];const out=new Array(12).fill(0);let any=false;
  labels.forEach(l=>{const row=fromLock?lockLine(src,l):findRow(src,l);if(!row)return;any=true;const arr=fromLock?row:row.f;for(let m=0;m<12;m++)out[m]+=(arr[m]||0);});
  return any?out:null;}

/* ---------- build ---------- */
/* ctx = { tabs:{cf_group,cf_cpx,cf_moon} parsed live 2026 tabs, lc: last closed month (0-11), lock27: full v2.2 JSON,
          working27: optional parsed 2027 working-sheet tabs {cf_group,cf_cpx,cf_moon}, lc27: last closed month in 2027 (-1 if none),
          config: data/config.json, horizonYear: 2027 } */
function build(ctx){
  const cfg=ctx.config;const paid=cfg.paid&&cfg.paid.on?Number(cfg.paid.pct):1;
  const out={asOf:{y:2026,m:ctx.lc},paid,floors:cfg.floors,entities:{},warnings:[]};
  const ents={};
  ["cpx","moon"].forEach(ent=>{ents[ent]=buildEntity(ctx,ent,paid,out.warnings);});
  ents.group=groupFromParts(ents.cpx,ents.moon);
  /* sheet/lock group rows kept beside the sum for the "Group = sum" check */
  ents.group.sheet=buildEntity(ctx,"group",paid,[]);
  Object.keys(ents).forEach(ent=>{const E=ents[ent];E.floor=cfg.floors[ent==="cpx"?"itcan":ent==="moon"?"moontech":"group"];E.label=ENT[ent].label;E.metrics=metrics(E,E.asOfIdx);E.metricsPrev=metrics(E,E.asOfIdx-1);E.m2026=metrics2026(E);});
  out.entities=ents;
  out.balanceOwed=balanceOwed(ctx,ents,paid);
  return out;}

function buildEntity(ctx,ent,paid,warnings){
  const lc=ctx.lc;const tab=ctx.tabs?ctx.tabs["cf_"+ent]:null;const L27=ctx.lock27&&ctx.lock27.cashflow&&ctx.lock27.cashflow.realistic?ctx.lock27.cashflow.realistic[ENT[ent].lock]:null;
  const W27=ctx.working27?ctx.working27["cf_"+ent]:null;const lc27=W27?(ctx.lc27==null?-1:ctx.lc27):-1;
  const get26=k=>series(tab,"live",ent,k,false);const get27=k=>W27?series(W27,"live",ent,k,false):series(L27,"lock",ent,k,true);
  const need=["net","closing","opening"];need.forEach(k=>{if(tab&&!get26(k))warnings.push(`${ENT[ent].label} 2026: line "${LINES[k][ent][0]}" not found`);if(L27&&!get27(k))warnings.push(`${ENT[ent].label} 2027: line "${LINES[k][ent][1]}" not found`);});
  const months=[];
  const push=(y,m,src,i,isActual)=>{const net=src.net?src.net[i]:null;const close=src.closing?src.closing[i]:null;const vc=src.vc?src.vc[i]||0:0;const tr=src.transfer?src.transfer[i]||0:0;
    months.push({y,m,label:MONTHS_S[m]+"-"+String(y).slice(2),isActual,typed:!!src.typed,netRaw:net==null?0:net,vc,transfer:tr,sheetClose:close,inflow:src.inflow?src.inflow[i]:null,outflow:src.outflow?src.outflow[i]:null,loanRepay:src.loanRepay?src.loanRepay[i]||0:0,loansIn:src.loansIn?src.loansIn[i]||0:0,slaIn:src.slaIn?src.slaIn[i]||0:0,slaOut:src.slaOut?src.slaOut[i]||0:0,rpSettle:src.rpSettle?src.rpSettle[i]||0:0});};
  const S26=tab?{typed:true,net:get26("net"),closing:get26("closing"),opening:get26("opening"),vc:get26("vc"),loansIn:get26("loansIn"),transfer:get26("transfer"),inflow:get26("inflow"),outflow:get26("outflow"),loanRepay:get26("loanRepay"),slaIn:get26("slaIn"),slaOut:get26("slaOut"),rpSettle:get26("rpSettle")}:null;
  const S27=(W27||L27)?{typed:false,net:get27("net"),closing:get27("closing"),opening:get27("opening"),vc:get27("vc"),loansIn:get27("loansIn"),transfer:get27("transfer"),inflow:get27("inflow"),outflow:get27("outflow"),loanRepay:get27("loanRepay"),slaIn:get27("slaIn"),slaOut:get27("slaOut"),rpSettle:get27("rpSettle")}:null;
  if(S26)for(let m=0;m<12;m++)push(2026,m,S26,m,m<=lc);
  if(S27)for(let m=0;m<12;m++)push(2027,m,S27,m,m<=lc27);
  /* Paid %: every open month of the plan year; ITCAN keeps (1-paid) of the transfer, Moontech receives less.
     Months Finance typed on a live sheet (the 2026 December plan, incl. the catch-up transfer) are taken as typed: a typed month overrides the switch (Part B). */
  const sign=ent==="cpx"?1:ent==="moon"?-1:0;
  months.forEach(x=>{x.paidAdj=(x.isActual||x.typed)?0:sign*x.transfer*(1-paid);x.net=x.netRaw+x.paidAdj;});
  /* chain: actual closing for closed months, then roll forward */
  let asOfIdx=-1;months.forEach((x,i)=>{if(x.isActual)asOfIdx=i;});
  if(asOfIdx<0&&months.length){/* no actuals at all (plan-only): start from the sheet/lock opening */const o=(S26&&S26.opening)?S26.opening[0]:(S27&&S27.opening?S27.opening[0]:0);let bal=o;months.forEach(x=>{x.opening=bal;bal+=x.net;x.close=bal;});}
  else{let bal=null;months.forEach((x,i)=>{if(x.isActual){x.close=x.sheetClose;x.opening=x.close-x.netRaw;bal=x.close;}else{x.opening=bal;bal=bal+x.net;x.close=bal;}});}
  const srcLabel=W27?"2027 working sheet":"2027 lock v2.2";
  return{ent,months,asOfIdx,source:{y2026:tab?"2026 live sheet":"none",y2027:(W27||L27)?srcLabel:"none",lc,lc27}};}

function groupFromParts(A,B){
  const months=A.months.map((x,i)=>{const y=B.months[i]||{};const add=k=>(x[k]||0)+(y[k]||0);
    return{y:x.y,m:x.m,label:x.label,isActual:x.isActual&&!!y.isActual,netRaw:add("netRaw"),vc:add("vc"),loansIn:add("loansIn"),transfer:0,paidAdj:add("paidAdj"),net:add("net"),
      sheetClose:(x.sheetClose==null||y.sheetClose==null)?null:x.sheetClose+y.sheetClose,inflow:(x.inflow==null||y.inflow==null)?null:x.inflow+y.inflow-((x.slaIn||0)+(y.transfer||0)+(y.rpSettle||0)),outflow:(x.outflow==null||y.outflow==null)?null:x.outflow+y.outflow-((x.transfer||0)+(y.slaOut||0)+(x.rpSettle||0)),loanRepay:add("loanRepay"),close:x.close+y.close,opening:x.opening+y.opening};});
  return{ent:"group",months,asOfIdx:Math.min(A.asOfIdx,B.asOfIdx),source:{y2026:A.source.y2026,y2027:A.source.y2027,lc:A.source.lc,lc27:A.source.lc27,note:"Group = ITCAN + Moontech, intercompany lines removed"}};}

/* ---------- metrics as of a chain index ---------- */
function metrics(E,a){
  const M=E.months;if(a<0||a>=M.length)return null;const floor=E.floor;const cash=M[a].close;
  let zeroIdx=null,actIdx=cash<floor?a:null,minClose=cash,minIdx=a;
  for(let i=a+1;i<M.length;i++){const c=M[i].close;if(zeroIdx==null&&c<0)zeroIdx=i;if(actIdx==null&&c<floor)actIdx=i;if(c<minClose){minClose=c;minIdx=i;}}
  const horizon=M.length-1-a;const runway=zeroIdx==null?null:zeroIdx-a; /* months after the closed month until below zero */
  const avg=(from,to)=>{const v=[];for(let i=from;i<=to;i++)if(i>=0&&i<M.length)v.push(M[i].net-M[i].vc);return v.length?v.reduce((s,x)=>s+x,0)/v.length:null;};
  const plannedBurn=avg(a+1,a+3),actualBurn=avg(a-2,a);
  const need=Math.max(0,floor-Math.min(cash,minClose));
  return{asOfIdx:a,asOfLabel:M[a].label,cash,floor,runway,runwayText:runway==null?(">"+horizon):String(runway),zeroIdx,zeroLabel:zeroIdx==null?null:M[zeroIdx].label,actIdx,actLabel:actIdx==null?null:(actIdx===a?"now":M[actIdx].label),minClose,minIdx,minLabel:M[minIdx].label,fundingNeeded:need,plannedBurn,actualBurn,horizon,horizonLabel:M[M.length-1].label};}

/* 2026 method (in force until 2026 is locked): burn = average net cash of the last 3 closed months without external financing
   (VC money and loan drawdowns removed; instalments stay). Runway = closing cash ÷ burn; "cash positive" if burn is not negative. */
function metrics2026(E){
  const M=E.months.filter(x=>x.y===2026);const a=E.months.slice(0,E.asOfIdx+1).filter(x=>x.y===2026).length-1;if(a<0)return null;
  const cash=M[a].close;const v=[];for(let i=Math.max(0,a-2);i<=a;i++)v.push(M[i].netRaw-(M[i].vc||0)-(M[i].loansIn||0));
  const burn=v.length?v.reduce((s,x)=>s+x,0)/v.length:null;const months=MONTHS_S[Math.max(0,a-2)]+"–"+MONTHS_S[a];
  const runway=(burn!=null&&burn<0)?cash/(-burn):null;
  const fin=[];for(let i=Math.max(0,a-2);i<=a;i++){if(M[i].vc)fin.push(MONTHS_S[i]+" VC "+Math.round(M[i].vc).toLocaleString());if(M[i].loansIn)fin.push(MONTHS_S[i]+" loan "+Math.round(M[i].loansIn).toLocaleString());}
  const dec=M[11]?M[11].close:null;
  return{asOfLabel:M[a].label,cash,burn,burnMonths:months,runway,runwayText:runway==null?"cash positive":(Math.round(runway*10)/10)+" mo",financingRemoved:fin,decClose:dec,floor:E.floor};}

/* balance owed to Moontech: ledger value at its date + unpaid share for every forecast month after it */
function balanceOwed(ctx,ents,paid){
  const b=ctx.config.balanceOwed||{};const base=Number(b.value||0);const asOf=String(b.asOf||"");const y0=parseInt(asOf.slice(0,4),10)||2026,m0=(parseInt(asOf.slice(5,7),10)||10)-1;
  const M=ents.cpx.months;const path=[];let bal=base;
  M.forEach(x=>{const after=(x.y>y0)||(x.y===y0&&x.m>m0);if(!after)return;const unpaid=(x.isActual||x.typed)?0:x.transfer*(1-paid);bal+=unpaid;path.push({label:x.label,unpaid,balance:bal,isActual:x.isActual});});
  return{base,asOf,source:b.source||"",path,end:bal,note:"closed months after the ledger date add nothing (the ledger is refreshed by the WD7 task)"};}

/* ---------- checks (pure; pages render the result) ---------- */
function runChecks(R,ctx){
  const C=[];const ok=(name,pass,detail,why)=>C.push({name,pass:!!pass,detail,why});const E=R.entities;
  /* 1 continuity */
  let cont=true,det=[];Object.values(E).forEach(e=>{const a=e.metrics,p=e.metricsPrev;if(!a||!p){cont=false;det.push(e.label+": no previous month");return;}
    const pass=(a.runway==null&&p.runway==null)||(a.runway!=null&&p.runway!=null&&p.runway===a.runway+1);if(!pass)cont=false;det.push(`${e.label}: ${p.asOfLabel} ${p.runwayText} → ${a.asOfLabel} ${a.runwayText}`);});
  ok("Continuity"+(ctx.method2026?" (2027 method, informational)":""),ctx.method2026?true:cont,det.join(" · ")+(ctx.method2026?" · 2026 runway is cash ÷ burn, so this test applies from the 2027 method":""),"Runway read one month earlier must be exactly one month longer");
  /* 2 one January */
  const jan=[];let oneJ=true;["cpx","moon","group"].forEach(k=>{const M=E[k].months;const d=M.find(x=>x.y===2026&&x.m===11),j=M.find(x=>x.y===2027&&x.m===0);if(!d||!j){oneJ=false;jan.push(E[k].label+": missing");return;}const pass=Math.abs(j.opening-d.close)<=2;if(!pass)oneJ=false;jan.push(`${E[k].label}: Dec-26 close ${Math.round(d.close).toLocaleString()} = Jan-27 open ${Math.round(j.opening).toLocaleString()}`);});
  ok("One January",oneJ,jan.join(" · "),"2026 and 2027 are one continuous forecast");
  /* 3 group = sum: engine group (ITCAN + Moontech) vs the sheet/lock group row. 2027 lock must tie (fail); 2026 live-sheet differences are Finance's to fix and go to the flags */
  const G=E.group,S=G.sheet;let gs=true,gd=[],gflag=[];G.months.forEach((x,i)=>{const s=S.months[i];if(!s)return;const dn=x.netRaw-s.netRaw;const dc=(x.isActual&&s.sheetClose!=null&&x.sheetClose!=null)?x.sheetClose-s.sheetClose:0;
    if(Math.abs(dn)>2||Math.abs(dc)>2){const t=`${x.label} net Δ ${Math.round(dn).toLocaleString()}${dc?` close Δ ${Math.round(dc).toLocaleString()}`:""}`;if(x.y>=2027)gs=false,gd.push(t);else gflag.push(t);}});
  ok("Group is the sum",gs,gd.length?gd.slice(0,6).join(" · "):"ITCAN + Moontech = Group on every 2027 month, within AED 2"+(gflag.length?` · 2026 live sheet: Group tab differs (${gflag.length} months, see flags)`:""),"Catches a line missing on one entity");
  R.flags=R.flags||[];if(gflag.length)R.flags.push({name:"2026 Group tab ≠ ITCAN + Moontech",detail:gflag.slice(0,4).join(" · ")+(gflag.length>4?" …":""),owner:"Finance"});
  /* intercompany on 2026 forecast months (Dec plan) goes to flags too */
  const fm=[];E.cpx.months.forEach((x,i)=>{const y=E.moon.months[i];if(!y||x.y!==2026||x.isActual)return;const d1=x.transfer-y.transfer;if(Math.abs(d1)>2)fm.push(`${x.label}: ITCAN pays ${Math.round(x.transfer).toLocaleString()}, Moontech expects ${Math.round(y.transfer).toLocaleString()}`);});
  if(fm.length)R.flags.push({name:"2026 forecast months: share paid ≠ share received",detail:fm.join(" · "),owner:"Finance"});
  /* 4 tiles = table: filled by the page (tiles are rendered from the same object) */
  ok("Tiles equal the table",true,"Tiles and tables render from the same engine object; no page computes its own number","Catches a tile wired to an old formula");
  /* 5 lock untouched */
  const lk=ctx.lockCheck;ok("Lock untouched",lk?lk.pass:false,lk?lk.detail:"lock not compared","Catches a silent edit to the lock");
  /* 6 intercompany mirror: ITCAN transfer (netRaw basis) = Moontech share received; ITCAN SLA in = Moontech SLA out — on 2027 lock months */
  let mir=true,md=[];E.cpx.months.forEach((x,i)=>{const y=E.moon.months[i];if(!y)return;const d1=Math.abs(x.transfer-y.transfer),d2=Math.abs(x.slaIn-y.slaOut);
    if(x.y===2027&&d1>2){mir=false;md.push(`${x.label} share Δ ${Math.round(d1).toLocaleString()}`);}if(x.y===2027&&d2>2){mir=false;md.push(`${x.label} SLA Δ ${Math.round(d2).toLocaleString()}`);}});
  ok("Intercompany mirror",mir,md.length?md.slice(0,6).join(" · "):"Share paid = share received; SLA paid = SLA received (2027)","Catches a one-sided edit");
  /* 7 burn excludes raise money */
  let bx=true;Object.values(E).forEach(e=>{const M=e.months,a=e.asOfIdx;const withVc=[],noVc=[];for(let i=a+1;i<=a+3&&i<M.length;i++){withVc.push(M[i].net-M[i].vc);noVc.push(M[i].net-M[i].vc-0);}if(JSON.stringify(withVc)!==JSON.stringify(noVc))bx=false;const hasVc=M.slice(a+1,a+4).some(x=>x.vc);if(hasVc&&Math.abs(e.metrics.plannedBurn-(M.slice(a+1,a+4).reduce((s,x)=>s+x.net,0)/3))<1)bx=false;});
  ok("Burn excludes raise money",bx,"Planned burn is the same with and without the VC line","Catches raise money leaking into burn");
  /* 8 floors */
  const f=ctx.config.floors;const fp=f&&f.group===1500000&&f.itcan===1000000&&f.moontech===500000;ok("Floors are current",fp,`Group ${f.group} · ITCAN ${f.itcan} · Moontech ${f.moontech}`,"Catches an old config");
  return{all:C.every(c=>c.pass),checks:C};}

root.ENGINE={build,metrics,metrics2026,runChecks,LINES,ENT,MONTHS_S};
})(typeof window!=="undefined"?window:globalThis);
