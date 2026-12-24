/* pages.js — Version 1 pages: Overview, Cashflow, Finance Control, boot and navigation.
   Every number on these pages comes from ENGINE (js/engine.js) or the parsed live tabs. No page computes its own runway or burn.
   Rules: Finance Control – Version 1 rules (22 Dec 2026). */
"use strict";
var LOCKED=null;var DATA={};            /* data/*.json */
var LOCKED_BY_YEAR={};  /* summary-shape locks for the P&L pages */
var R=null;             /* ENGINE.build result */
var CHECKS=null;        /* ENGINE.runChecks result */
var FIXTURE=/[?&]fixture=1/.test(location.search);
var VERSION="v6.7 · 24 Dec 2026";

CONFIG.TABS={
  pnl_group:{base:"pnl",gid:"2082897314",label:"P&L · Live (Group)"},
  pnl_cpx:{base:"pnl",gid:"312525118",label:"P&L · Live (ITCAN+CPX/MARS)"},
  pnl_moon:{base:"pnl",gid:"1487839714",label:"P&L · Live Moontech"},
  cf_group:{base:"cash",gid:"1922464043",label:"Cashflow · (Group) Live"},
  cf_moon:{base:"cash",gid:"888714563",label:"Cashflow · Moontech Live"},
  cf_cpx:{base:"cash",gid:"1796161324",label:"Cashflow · (ITCAN+CPX) Live"},
  cf_invest:{base:"cash",gid:"1232387704",label:"Cashflow · Investment Summary",plain:true}};
CONFIG.USD_AED=3.6725;CONFIG.NEXT_Q="Q1 2027";var LOANS=null;STATE.ui.loanYear=2026;
CONFIG.YEARS={2026:{live:true},2027:{live:false}};
STATE.year=2026;STATE.data={};STATE.page="key";STATE.ui.keyEnt="group";STATE.ui.cashEnt="group";STATE.ui.tryPaid=null;STATE.ui.cashWin="ahead";
if(FIXTURE){tabURL=function(key){return"test/fixtures/"+key+".csv";};}
function planOnly(){return STATE.year!==2026;}
function pctS(v){return v==null||!isFinite(v)?"—":(v>=0?"+":"")+(v*100).toFixed(1)+"%";}
function fmtD(d){return d?new Date(d).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"—";}
function money(v,cur){if(v==null||isNaN(v))return"—";const x=cur?v:cv(v);const a=Math.abs(x),sg=x<0?"-":"";const c=cur||curLabel();const t=a>=1e6?(a/1e6).toFixed(1)+"M":a>=1e3?(a/1e3).toFixed(1)+"K":Math.round(a).toLocaleString();return sg+c+" "+t;}
function subShow(pageId,subId){const pg=document.getElementById("pg-"+pageId);if(!pg)return;pg.querySelectorAll(":scope > .sub").forEach(s=>s.classList.toggle("on",s.id==="pg-"+subId));}
const ENTS=[{k:"group",label:"Group"},{k:"cpx",label:"ITCAN · CPX/MARS"},{k:"moon",label:"Moontech"}];
function barRow(parts){return`<div class="pillrow" style="margin-bottom:16px">${parts.join("")}</div>`;}
function seg(label,items,cur,attr){return`<span class="lbl">${label}</span>${pills(items,cur,attr).replace('class="pills"','class="pills" style="margin:0"')}`;}
function mkChart(id,cfg){const c=document.getElementById(id);if(!c||typeof Chart==="undefined")return;if(STATE.charts[id]){STATE.charts[id].destroy();}STATE.charts[id]=new Chart(c.getContext("2d"),cfg);}
function runningMargin(ent){ent=ent||"group";const la=CONFIG.LAST_ACTUAL.pnl;const A=STATE.A[ENT_PNL_TAB[ent]];if(!A||!A.sales||!A.gp)return null;
  const s=split(A.sales,la).actual,g=split(A.gp,la).actual;const R0=LOCKED.pnl.realistic[ent];const from=Math.max(0,la-TRAIL+1);const rs=sum(s,from,la),rg=sum(g,from,la);const ps=sum(R0.sales,from,la),pg=sum(R0.gp,from,la);
  return{gpm:rs?rg/rs:null,planGpm:ps?pg/ps:null,months:MONTHS_S[from]+"–"+MONTHS_S[la],series:s.map((v,i)=>v&&g[i]!=null?g[i]/v:null),plan:R0.sales.map((v,i)=>v?R0.gp[i]/v:null)};}

/* ================================================================ ENGINE wiring */
function paidInForce(){const p=DATA.config.paid;const t=STATE.ui.tryPaid;return t==null?{pct:p.on?p.pct:1,on:p.on,saved:true}:{pct:t.on?t.pct:1,on:t.on,saved:false};}
function buildEngine(){
  const cfg=JSON.parse(JSON.stringify(DATA.config));const t=STATE.ui.tryPaid;cfg.paid={pct:t?t.pct:cfg.paid.pct,on:t?t.on:true}; /* toggle on the 2027 cash plan; default on at the saved % */
  R=ENGINE.build({tabs:{cf_group:STATE.tabs.cf_group,cf_cpx:STATE.tabs.cf_cpx,cf_moon:STATE.tabs.cf_moon},lc:CONFIG.LAST_ACTUAL.cash,lock27:DATA.lock27,config:cfg});
  CHECKS=ENGINE.runChecks(R,{config:cfg,lockCheck:DATA.lockCheck||{pass:false,detail:"lock hash not computed"},method2026:true});
  return R;}
function M(ent){return R&&R.entities[ent]?R.entities[ent].metrics:null;}
function entLabel(ent){return ent==="cpx"?"ITCAN":ent==="moon"?"Moontech":"Group";}
function blocked(what){return`<div class="blocked">Not shown: a check failed (${what}). See Finance Control.</div>`;}
function aiFor(ent){const a=DATA.ai&&DATA.ai.entities?DATA.ai.entities[ent]:null;return a||null;}

/* ---- 2026 tiles (method in force): cash, burn = last 3 closed months ex external financing, runway = cash ÷ burn ---- */
function tiles2026(ent){
  const E=R.entities[ent],m=E.m2026;if(!m)return"";
  const rw=m.runway==null?'<span class="pos">cash positive</span>':`<span class="${m.runway<=3?"neg":""}">${m.runwayText}</span>`;
  const fin=m.financingRemoved.length?`<span class="chip n">removed: ${m.financingRemoved.join(", ")}</span>`:'<span class="chip n">no external financing in these months</span>';
  return`<div class="col12"><div class="ktiles">
    ${kpiTile("Cash · "+m.asOfLabel,money(m.cash),"","","closing bank balance · last closed month","Closing bank balance of the last closed month, from the 2026 live cash sheet.")}
    ${kpiTile("Burn · "+m.burnMonths,`<span class="${m.burn>=0?"pos":"neg"}">${money(m.burn)}</span>`,fin,"","per month · average of the last 3 closed months · external financing removed","Average net cash of the last 3 closed months with VC money and loan drawdowns taken out. Loan instalments stay in.")}
    ${kpiTile("Runway",rw,m.runway==null?'<span class="chip g">burn is not negative</span>':`<span class="chip ${m.runway<=3?"r":"n"}">cash ÷ burn</span>`,"","months of cash at the current burn","Closing cash divided by burn. Cash positive when the business is not burning.")}
    ${kpiTile("December 2026 · sheet forecast",money(m.decClose),'<span class="chip n">2026 live sheet</span>',"","closing balance Finance expects at year end","The December column of the 2026 live cash sheet. Becomes the actual when December is closed, and the 2027 opening.")}
  </div><div class="csub" style="margin:-6px 0 14px">2026 method · burn and runway on actuals only · 2027 shows plans only until 2026 is locked</div></div>`;}

/* ---- 2027 plan tiles ---- */
function plan27(ent){const E=R.entities[ent];const dec=E.months.findIndex(x=>x.y===2026&&x.m===11);return ENGINE.metrics(E,dec);}
function planTiles(ent,withSwitch){
  const L27=LOCKED_BY_YEAR[2027];const Rr=L27.pnl.realistic[ent],T=L27.pnl.target[ent];const E=R.entities[ent];const P=E.months.filter(x=>x.y===2027);
  const open=P.length?P[0].opening:null,end=P.length?P[P.length-1].close:null;const m=plan27(ent);const pct=Math.round(R.paid*100);
  const rw=m.runway==null?`<span class="pos">12+ mo</span>`:`<span class="${m.runway<=3?"neg":""}">${m.runway} mo</span>`;
  const needTile=(label,k)=>{const mm=plan27(k);return kpiTile(label,mm.fundingNeeded>0?`<span class="neg">${money(mm.fundingNeeded)}</span>`:'<span class="pos">None</span>',mm.fundingNeeded>0?`<span class="chip n">low ${fK(mm.minClose)} in ${mm.minLabel}</span> <span class="chip n">floor ${fK(mm.floor)}</span>`:`<span class="chip n">stays above floor ${fK(mm.floor)}</span>`,"","to keep "+entLabel(k)+" above its floor through 2027",`Floor minus the lowest closing balance in the 2027 plan, at the Paid % in force. Floors: Group 1.5M · ITCAN 1.0M · Moontech 0.5M.`);};
  return`<div class="col12"><div class="ktiles">
    ${kpiTile("Revenue 2027 · plan",money(sum(Rr.sales)),`<span class="chip p">Target ${fK(sum(T.sales))}</span>`,"","Realistic / Target, locked 21 Dec 2026 (v2.2)")}
    ${kpiTile("Net result 2027 · plan",`<span class="${signCls(sum(Rr.net))}">${money(sum(Rr.net))}</span>`,`<span class="chip p">Target ${fK(sum(T.net))}</span>`,"","Realistic / Target")}
    ${kpiTile("Cash · 1 Jan 2027 opening",money(open),'<span class="chip n">December 2026 closing on the 2026 live sheet</span>',"","replaced by the actual when December closes")}
    ${kpiTile("Runway · 2027 plan",rw,m.runway==null?`<span class="chip g">above zero through Dec-27 · year-end ${fK(end)}</span>`:`<span class="chip r">below zero in ${m.zeroLabel}</span>`,"","months from 1 Jan 2027 until cash goes below zero · RP settlement "+(R.paid<1?pct+"%":"off (100%)"),"Counted month by month along the 2027 cash plan from the 1 January opening. Changes with the RP settlement toggle.")}
    ${ent==="moon"?needTile("Raise needed · Moontech","moon"):ent==="cpx"?needTile("Loan needed · ITCAN","cpx"):needTile("Raise needed · Moontech","moon")+needTile("Loan needed · ITCAN","cpx")}
  </div><div class="csub" style="margin:-6px 0 14px">2027 plan · RP settlement ${R.paid<1?pct+"% on":"off, 100% paid"} · Group = ITCAN + Moontech</div></div>`;}

/* ================================================================ OVERVIEW */
function renderKeyPage(){
  const el=document.getElementById("pg-key");const ent=STATE.ui.keyEnt||"group";const EN=entLabel(ent);
  const bar=barRow([seg("Company",ENTS,ent,"kent")]);
  if(!R||!CHECKS){el.innerHTML=bar+blocked("engine not built");return;}
  const fail=!CHECKS.all;const E=R.entities[ent];
  if(planOnly()){ /* 2027: plans only */
    const L27=LOCKED_BY_YEAR[2027];const Rr=L27.pnl.realistic[ent],T=L27.pnl.target[ent];const P=E.months.filter(x=>x.y===2027);
    el.innerHTML=bar+`<div class="hrow"><div><h1>Overview · ${EN} · 2027 plan</h1><div class="psub"><span class="chip b">■ Realistic</span> <span class="chip p">— Target</span> · locked 21 Dec 2026 (v2.2)</div></div></div>
    <div class="grid">${fail?`<div class="col12">${blocked(CHECKS.checks.filter(c=>!c.pass).map(c=>c.name).join(", "))}</div>`:planTiles(ent)}
      <div class="card p0 col6"><div class="chd"><div class="eyebrow">Revenue 2027</div><div class="ctitle">Realistic vs Target, month by month</div></div><div class="chartbox short"><canvas id="ch-k4"></canvas></div></div>
      <div class="card p0 col6"><div class="chd"><div class="eyebrow">Cash 2027</div><div class="ctitle">Closing balance · Realistic plan from the December 2026 opening</div></div><div class="chartbox short"><canvas id="ch-k3"></canvas></div></div>
      <div class="card p0 col6"><div class="chd"><div class="eyebrow">Net result 2027</div><div class="ctitle">Realistic vs Target, cumulative</div></div><div class="chartbox short"><canvas id="ch-k5"></canvas></div></div>
      <div class="card p0 col6"><div class="chd"><div class="eyebrow">Net cash 2027</div><div class="ctitle">Realistic plan by month · raise money shown separately</div></div><div class="chartbox short"><canvas id="ch-k2"></canvas></div></div></div>`;
    bindPills(el,"kent",v=>{STATE.ui.keyEnt=v;renderKeyPage();});
    mkChart("ch-k4",{type:"bar",data:{labels:MONTHS_S,datasets:[{label:"Realistic",data:Rr.sales,backgroundColor:cssVar("--brand"),borderRadius:4,order:5},{label:"Target",data:T.sales,type:"line",borderColor:cssVar("--target"),borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.25,order:1}]},options:baseOpts()});
    mkChart("ch-k3",{type:"line",data:{labels:P.map(x=>x.label),datasets:[{label:"Closing balance · Realistic",data:P.map(x=>x.close),borderColor:cssVar("--ink"),borderWidth:2.2,borderDash:[6,4],pointRadius:2,tension:.25}]},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
    mkChart("ch-k5",{type:"line",data:{labels:MONTHS_S,datasets:[{label:"Realistic (cum.)",data:cumFill(Rr.net),borderColor:cssVar("--brand"),borderWidth:2.2,pointRadius:0,tension:.25},{label:"Target (cum.)",data:cumFill(T.net),borderColor:cssVar("--target"),borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.25}]},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
    mkChart("ch-k2",{type:"bar",data:{labels:P.map(x=>x.label),datasets:[{label:"Net cash (ex raise money)",data:P.map(x=>x.net-x.vc),backgroundColor:P.map(x=>x.net-x.vc>=0?cssVar("--green"):cssVar("--red")),borderRadius:4,stack:"n"},{label:"Raise money",data:P.map(x=>x.vc||null),backgroundColor:cssVar("--target"),borderRadius:4,stack:"n"}]},options:baseOpts(),plugins:[zeroLinePlugin()]});
    return;}
  const la=CONFIG.LAST_ACTUAL.pnl;const W=win(la);const Y=2026;
  const A=STATE.A[ENT_PNL_TAB[ent]];const L26=LOCKED_BY_YEAR[2026];const Rr=L26.pnl.realistic[ent],T=L26.pnl.target[ent];
  const sales=A&&A.sales?split(A.sales,la):null,net=A&&A.net?split(A.net,la):null;
  const ytdRev=sales?sum(sales.actual,W.from,W.toA):null,ytdNet=net?sum(net.actual,W.from,W.toA):null;
  const ytdRevT=sum(T.sales,W.from,W.toA),ytdNetT=sum(T.net,W.from,W.toA),ytdRevR=sum(Rr.sales,W.from,W.toA),ytdNetR=sum(Rr.net,W.from,W.toA);
  const RM=runningMargin(ent);const Mo=E.months.filter(x=>x.y===2026);const a=Mo.filter(x=>x.isActual).length-1;
  el.innerHTML=bar+`
  <div class="hrow"><div><h1>Overview · ${EN}</h1><div class="psub">Cash as of ${Mo[a]?Mo[a].label:"—"} · P&amp;L ${W.isYTD?"Jan–"+MONTHS_S[la]:W.label} ${Y} · <span class="chip b">■ Actual</span> <span class="chip f">■ Sheet forecast</span> <span class="chip n">— Realistic</span> <span class="chip p">— Target</span></div></div></div>
  <div class="grid">
    ${fail?`<div class="col12">${blocked(CHECKS.checks.filter(c=>!c.pass).map(c=>c.name).join(", "))}</div>`:tiles2026(ent)}
    <div class="col12"><div class="ktiles">
      ${kpiTile(`Revenue ${W.label} ${Y} · actual`,money(ytdRev),deltaChip(ytdRev!=null?ytdRev-ytdRevT:null,true,fK," vs Target")+deltaChip(ytdRev!=null?ytdRev-ytdRevR:null,true,fK," vs Realistic"),"sp-krev","Target "+fK(ytdRevT)+" · Realistic "+fK(ytdRevR))}
      ${kpiTile(`Net result ${W.label} ${Y} · actual`,`<span class="${signCls(ytdNet)}">${money(ytdNet)}</span>`,deltaChip(ytdNet!=null?ytdNet-ytdNetT:null,true,fK," vs Target")+deltaChip(ytdNet!=null?ytdNet-ytdNetR:null,true,fK," vs Realistic"),"sp-knet","Target "+fK(ytdNetT)+" · Realistic "+fK(ytdNetR))}
      ${kpiTile("Running margin · "+(RM?RM.months:""),pct(RM?RM.gpm:null,1),RM?`<span class="chip ${RM.gpm>=RM.planGpm?"g":"r"}">plan ${pct(RM.planGpm,1)}</span>`:"","sp-kgpm","gross profit ÷ revenue, last 3 booked months")}
      ${kpiTile("Target 2026 · FY",money(sum(T.sales)),`<span class="chip p">net ${fK(sum(T.net))}</span> <span class="chip n">Realistic ${fK(sum(Rr.sales))} / ${fK(sum(Rr.net))}</span>`,"","revenue / net result, plans locked Sept 2026")}
    </div></div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Cash 2026</div><div class="ctitle">Closing balance · actual, then the sheet's forecast</div></div><div class="chartbox short"><canvas id="ch-k3"></canvas></div></div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Revenue ${Y}</div><div class="ctitle">Actual vs Realistic vs Target, month by month</div></div><div class="chartbox short"><canvas id="ch-k4"></canvas></div></div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Net cash by month · 2026</div><div class="ctitle">External financing shown separately</div></div><div class="chartbox short"><canvas id="ch-k2"></canvas></div></div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Net result ${Y}</div><div class="ctitle">Actual vs Realistic vs Target, cumulative</div></div><div class="chartbox short"><canvas id="ch-k5"></canvas></div></div>
  </div>`;
  bindPills(el,"kent",v=>{STATE.ui.keyEnt=v;renderKeyPage();});
  if(sales)sparkline("sp-krev",sales.actual.slice(W.from,W.toA+1),cssVar("--blue"));if(net)sparkline("sp-knet",net.actual.slice(W.from,W.toA+1),cssVar(ytdNet>=0?"--green":"--red"));if(RM)sparkline("sp-kgpm",RM.series,cssVar("--brand"));
  const lab=Mo.map(x=>x.label);
  mkChart("ch-k3",{type:"line",data:{labels:lab,datasets:[{label:"Actual",data:Mo.map((x,i)=>i<=a?x.close:null),borderColor:cssVar("--blue"),borderWidth:2.4,pointRadius:2.5,tension:.25},{label:"Sheet forecast",data:Mo.map((x,i)=>i>=a?x.close:null),borderColor:cssVar("--ink"),borderWidth:2.2,borderDash:[6,4],pointRadius:2,tension:.25}]},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
  mkChart("ch-k2",{type:"bar",data:{labels:lab,datasets:[{label:"Net cash (ex financing)",data:Mo.map(x=>x.netRaw-x.vc-x.loansIn),backgroundColor:Mo.map((x,i)=>i<=a?(x.netRaw-x.vc-x.loansIn>=0?cssVar("--green"):cssVar("--red")):cssVar("--fct")),borderRadius:4,stack:"n"},{label:"VC + loans in",data:Mo.map(x=>(x.vc+x.loansIn)||null),backgroundColor:cssVar("--target"),borderRadius:4,stack:"n"}]},options:baseOpts(),plugins:[zeroLinePlugin()]});
  if(sales)mkChart("ch-k4",{type:"bar",data:{labels:MONTHS_S,datasets:[{label:"Actual",data:sales.actual,backgroundColor:cssVar("--brand"),borderRadius:4,order:5},{label:"Plan (open months)",data:sales.display.map((v,i)=>i>la?(Rr.sales[i]||null):null),backgroundColor:cssVar("--fct"),borderRadius:4,order:5},{label:"Realistic",data:Rr.sales,type:"line",borderColor:cssVar("--faint"),borderWidth:2,pointRadius:0,tension:.25,order:2},{label:"Target",data:T.sales,type:"line",borderColor:cssVar("--target"),borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.25,order:1}]},options:baseOpts()});
  if(net)mkChart("ch-k5",{type:"line",data:{labels:MONTHS_S,datasets:[{label:"Actual (cum.)",data:cumFill(net.actual.map((v,i)=>i<=la?v:0)).map((v,i)=>i<=la?v:null),borderColor:cssVar("--brand"),borderWidth:2.2,pointRadius:0,tension:.25},{label:"Realistic",data:cumFill(Rr.net),borderColor:cssVar("--faint"),borderWidth:2,pointRadius:0,tension:.25},{label:"Target",data:cumFill(T.net),borderColor:cssVar("--target"),borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.25}]},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});}

/* ================================================================ CASH */
function rpSwitchHTML(){const p=DATA.config.paid;const t=STATE.ui.tryPaid;const on=t?t.on:true,pct=Math.round((t?t.pct:p.pct)*100);
  return`<div class="pillrow" style="margin-bottom:14px;gap:12px;flex-wrap:wrap;align-items:center"><span class="lbl">RP settlement</span><button class="tog ${on?"on":""}" id="paidOn" type="button" aria-pressed="${on}"><span class="knob"></span><span class="tl">${on?"ON":"OFF"}</span></button><span class="switch" style="padding:4px 8px"><input type="number" id="paidPct" min="0" max="100" step="1" value="${pct}" ${on?"":"disabled"}>%</span><span class="asof">default ${Math.round(p.pct*100)}% (2026 rate) · ${on?"ITCAN pays "+pct+"% of last month’s share and keeps the rest":"100% paid"} · view only</span></div>`;}
function bindRp(root){const on=root.querySelector("#paidOn"),pc=root.querySelector("#paidPct");const cur=()=>STATE.ui.tryPaid||{on:true,pct:DATA.config.paid.pct};
  const apply=(o,pct)=>{STATE.ui.tryPaid={on:o,pct:Math.max(0,Math.min(100,pct))/100};buildEngine();rerenderAll();};
  if(on)on.addEventListener("click",()=>apply(!cur().on,Math.round(cur().pct*100)));if(pc)pc.addEventListener("change",()=>apply(cur().on,Number(pc.value)||0));}
function cashTable(ent,year){
  const E=R.entities[ent];const Mo=E.months.filter(x=>x.y===year);const a=Mo.filter(x=>x.isActual).length-1;
  const th=Mo.map((x,i)=>`<th class="${i<=a?"mo-a-c":"mo-f-c"}">${x.label}</th>`).join("");
  const row=(label,get,cls)=>`<tr class="${cls||""}"><td>${label}</td>${Mo.map((x,i)=>{const v=get(x,i);return`<td class="tnum ${i<=a?"act":"fct"} ${v!=null&&v<0?"unf":""}">${moneyPlain(v)}</td>`;}).join("")}<td class="tnum">${moneyPlain(label==="Opening balance"?(Mo[0]?Mo[0].opening:null):label==="Closing balance"?(Mo[Mo.length-1]?Mo[Mo.length-1].close:null):Mo.reduce((s,x,i)=>s+(get(x,i)||0),0))}</td></tr>`;
  const y27=year===2027&&ent!=="group";
  const rows=[row("Opening balance",x=>x.opening),row("Total inflows",x=>x.inflow),row("Total outflows",x=>x.outflow==null?null:-Math.abs(x.outflow)),
    y27?row(ent==="cpx"?"of which share paid to Moontech (plan, 100%)":"of which share received from ITCAN (plan, 100%)",x=>ent==="cpx"?-x.transfer:x.transfer):"",
    year===2027?row("RP settlement adjustment",x=>x.paidAdj||null):"",
    row("VC money in",x=>x.vc||null),row("Loan drawdowns",x=>x.loansIn||null),row("Loan instalments",x=>x.loanRepay?-Math.abs(x.loanRepay):null),row(year===2027?"Net cash · after RP settlement":"Net cash",x=>year===2027?x.net:x.netRaw,"subtot"),row("Closing balance",x=>x.close,"sum")].join("");
  return`<div class="twrap cfwrap"><table class="cf"><thead><tr><th>Line</th>${th}<th>FY</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="csub">${year===2026?"Shaded = actual (closed) months; December = the sheet's own forecast until closed.":"Realistic cash plan (lock v2.2) from the December 2026 closing on the 2026 live sheet, with the RP settlement toggle applied. Group = ITCAN + Moontech, intercompany lines removed."}</div>`;}
function renderCashPage(){
  const el=document.getElementById("pg-cash");const ent=STATE.ui.cashEnt||"group";const EN=entLabel(ent);
  if(!R||!CHECKS){el.innerHTML=blocked("engine not built");return;}
  const E=R.entities[ent];const Y=STATE.year;const Mo=E.months.filter(x=>x.y===Y);const a=Mo.filter(x=>x.isActual).length-1;
  const fail=!CHECKS.all;
  el.innerHTML=barRow([seg("Company",ENTS,ent,"cent")])+(Y===2027?rpSwitchHTML():"")+`
  <div class="hrow"><div><h1>Cashflow · ${EN}${Y===2027?" · 2027 plan":""}</h1><div class="psub">${Y===2026?"2026 live cash sheet · actuals to "+(Mo[a]?Mo[a].label:"—")+", then the sheet's forecast":"Realistic cash plan, locked 21 Dec 2026 (v2.2) · opening = December 2026 closing on the 2026 live sheet"}</div></div></div>
  <div class="grid">
    ${fail?`<div class="col12">${blocked(CHECKS.checks.filter(c=>!c.pass).map(c=>c.name).join(", "))}</div>`:(Y===2026?tiles2026(ent):planTiles(ent))}
    <div class="card col12 p0"><div class="chd"><div class="eyebrow">${Y===2026?"Cash 2026":"Cash plan 2027"}</div><div class="ctitle">${EN} · month by month</div></div>${cashTable(ent,Y)}</div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Closing balance</div><div class="ctitle">${Y===2026?"Actual, then the sheet's forecast":"Realistic plan"}</div></div><div class="chartbox short"><canvas id="ch-cash"></canvas></div></div>
  </div>`;
  bindPills(el,"cent",v=>{STATE.ui.cashEnt=v;renderCashPage();});if(Y===2027)bindRp(el);
  const lab=Mo.map(x=>x.label);
  mkChart("ch-cash",{type:"line",data:{labels:lab,datasets:Y===2026?[{label:"Actual",data:Mo.map((x,i)=>i<=a?x.close:null),borderColor:cssVar("--blue"),borderWidth:2.4,pointRadius:2.5,tension:.25},{label:"Sheet forecast",data:Mo.map((x,i)=>i>=a?x.close:null),borderColor:cssVar("--ink"),borderWidth:2.2,borderDash:[6,4],pointRadius:2,tension:.25}]:[{label:"Realistic plan",data:Mo.map(x=>x.close),borderColor:cssVar("--ink"),borderWidth:2.2,borderDash:[6,4],pointRadius:2,tension:.25}]},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});}

/* ================================================================ SCENARIOS (2026 only): what happened, and how each company survived */
STATE.ui.sc26={noVc:true,noLoan:true,fullRp:true,hidden:{}};
function scenario2026(){
  const E=R.entities;const lc=CONFIG.LAST_ACTUAL.cash;const o=STATE.ui.sc26;const S=DATA.config.scenario2026;const fx=DATA.config.fx_usd_aed;
  const Pm=STATE.A.pnl_moon;const inv=Pm&&Pm.moonRev?split(Pm.moonRev,CONFIG.LAST_ACTUAL.pnl).display:null; /* MoonTech- Total, invoiced through ITCAN */
  const I=E.cpx.months.filter(x=>x.y===2026),Mn=E.moon.months.filter(x=>x.y===2026);
  const mk=(ent)=>{const M=ent==="cpx"?I:Mn;const rows=[];let bal=M[0].opening,balA=M[0].opening;
    for(let m=0;m<12;m++){const x=M[m];let adj=0;const bits={};
      if(ent==="moon"&&o.noVc&&x.vc){adj-=x.vc;bits.vc=-x.vc;}
      if(ent==="cpx"&&o.noLoan){if(x.loansIn){adj-=x.loansIn;bits.loanIn=-x.loansIn;}const rep=S.loan2026_repayments[m]||0;if(rep){adj+=rep;bits.rep=rep;}}
      if(o.fullRp&&m>0&&inv&&inv[m-1]!=null){const due=inv[m-1]-(S.roas_usd[m-1]||0)*fx;const paid=I[m].transfer||0;const gap=due-paid;if(ent==="cpx"){adj-=gap;bits.rp=-gap;}else{adj+=gap;bits.rp=gap;}}
      const net=x.netRaw+adj;bal+=net;balA+=x.netRaw;rows.push({label:x.label,isActual:x.isActual,actualNet:x.netRaw,actualClose:x.close,adj,bits,net,close:bal});}
    return rows;};
  const cpx=mk("cpx"),moon=mk("moon");const group=cpx.map((r,i)=>({label:r.label,isActual:r.isActual,actualClose:r.actualClose+moon[i].actualClose,close:r.close+moon[i].close,net:r.net+moon[i].net,adj:r.adj+moon[i].adj,actualNet:r.actualNet+moon[i].actualNet}));
  const stats=rows=>{let lo=null,loL="",neg=null,below=null;rows.forEach((r,i)=>{if(i>lc)return;if(lo==null||r.close<lo){lo=r.close;loL=r.label;}if(neg==null&&r.close<0)neg=r.label;});return{lo,loL,neg,nov:rows[lc].close,novA:rows[lc].actualClose};};
  return{cpx,moon,group,st:{cpx:stats(cpx),moon:stats(moon),group:stats(group)},lc,hasInv:!!inv};}
function renderScenarios(){
  const el=document.getElementById("pg-sc");if(!R){el.innerHTML=blocked("engine not built");return;}
  const o=STATE.ui.sc26;const Z=scenario2026();const lc=Z.lc;
  const tog=(k,label,desc)=>`<span class="pillrow" style="gap:8px;align-items:center;margin:0"><button class="tog ${o[k]?"on":""}" data-sc="${k}" type="button"><span class="knob"></span><span class="tl">${o[k]?"ON":"OFF"}</span></button><span><b>${label}</b><br><span class="asof">${desc}</span></span></span>`;
  const tile=(k,name)=>{const s=Z.st[k];return kpiTile(name+" · closing "+MONTHS_S[lc],`<span class="${s.nov<0?"neg":""}">${money(s.nov)}</span>`,`<span class="chip n">actual ${fK(s.novA)}</span> ${s.neg?`<span class="chip r">below zero from ${s.neg}</span>`:'<span class="chip g">never below zero</span>'}`,"",`lowest ${fK(s.lo)} in ${s.loL}`);};
  const vcTot=Z.moon.reduce((s,r)=>s+(r.bits.vc?-r.bits.vc:0),0),loanTot=Z.cpx.reduce((s,r)=>s+(r.bits.loanIn?-r.bits.loanIn:0),0),repTot=Z.cpx.reduce((s,r)=>s+(r.bits.rep||0),0),rpTot=Z.moon.reduce((s,r)=>s+(r.bits.rp||0),0);
  el.innerHTML=`<div class="hrow"><div><h1>Scenarios · 2026</h1><div class="psub">What happened in 2026, and how each company stayed afloat · actual months Jan–${MONTHS_S[lc]} · switch each support off to see the cash without it</div></div></div>
  <div class="card col12" style="margin-bottom:16px"><div class="grid" style="grid-template-columns:repeat(3,1fr)">
    ${tog("noVc","Without VC money (Moontech)",`removes the VC received in 2026: ${o.noVc?money(vcTot):money(Z.moon.reduce((s,r)=>s+(E=>E)(0),0)+Z.moon.reduce((s,r,i)=>s+(R.entities.moon.months[i].vc||0),0))} Jan–${MONTHS_S[lc]}`)}
    ${tog("noLoan","Without the 2026 loans (ITCAN)",`removes the drawdowns (${money(o.noLoan?loanTot:Z.cpx.reduce((s,r,i)=>s+(R.entities.cpx.months[i].loansIn||0),0))}) and adds back their instalments (${money(o.noLoan?repTot:DATA.config.scenario2026.loan2026_repayments.slice(0,lc+1).reduce((a,b)=>a+b,0))})`)}
    ${tog("fullRp","100% RP settlement to Moontech",`ITCAN pays the full prior-month share: ${o.fullRp?money(rpTot):"—"} more than it did (Feb–${MONTHS_S[lc]})`)}
  </div></div>
  <div class="grid">
    <div class="col12"><div class="ktiles">${tile("group","Group")}${tile("cpx","ITCAN")}${tile("moon","Moontech")}</div></div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Closing balance 2026</div><div class="ctitle">Actual (solid) vs this scenario (dashed) · Group, ITCAN, Moontech</div></div><div class="chartbox tall"><canvas id="ch-sc"></canvas></div></div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Month by month</div><div class="ctitle">Closing balance, actual and scenario</div></div>${scTable(Z)}</div>
    <div class="card col12"><div class="eyebrow">How to read it</div><div class="md" style="font-size:12.5px;line-height:1.5;margin-top:6px">ITCAN stayed afloat in 2026 on two supports: the loans it raised (CBD in January, FlapKap and Beehive in July) and paying Moontech only part of its share. Moontech stayed afloat on VC money (${money(Z.moon.reduce((s,r,i)=>s+(R.entities.moon.months[i].vc||0),0))} Jan–${MONTHS_S[lc]}). Switch a support off and the dashed line shows the cash without it. The share due is the prior month's MoonTech total on the P&amp;L less ROAS (collected by Moontech directly); the loan instalments added back follow the facilities' schedules.${Z.hasInv?"":" <b>P&amp;L Moontech tab not loaded: the RP settlement switch has no effect.</b>"}</div></div>
  </div>`;
  el.querySelectorAll("[data-sc]").forEach(b=>b.addEventListener("click",()=>{const k=b.getAttribute("data-sc");STATE.ui.sc26[k]=!STATE.ui.sc26[k];renderScenarios();}));
  const lab=Z.group.map(x=>x.label);const ds=[];const H=STATE.ui.sc26.hidden;const add=(name,rows,col)=>{const a=name+" · actual",b=name+" · scenario";ds.push({label:a,hidden:!!H[a],data:rows.map((r,i)=>i<=lc?r.actualClose:null),borderColor:col,borderWidth:2.2,pointRadius:2,tension:.25});ds.push({label:b,hidden:!!H[b],data:rows.map((r,i)=>i<=lc?r.close:null),borderColor:col,borderWidth:2,borderDash:[6,4],pointRadius:0,tension:.25});};
  add("Group",Z.group,cssVar("--ink"));add("ITCAN",Z.cpx,cssVar("--blue"));add("Moontech",Z.moon,cssVar("--brand"));
  /* legend clicks are remembered, so flipping a switch keeps the lines you chose */
  const opts=baseOpts({scales:{y:{beginAtZero:false}}});opts.plugins=opts.plugins||{};opts.plugins.legend=Object.assign({},opts.plugins.legend||{},{onClick:(e,item,legend)=>{const c=legend.chart;const i=item.datasetIndex;const vis=c.isDatasetVisible(i);c.setDatasetVisibility(i,!vis);STATE.ui.sc26.hidden[c.data.datasets[i].label]=vis;c.update();}});
  mkChart("ch-sc",{type:"line",data:{labels:lab,datasets:ds},options:opts,plugins:[zeroLinePlugin()]});}
function scTable(Z){const lc=Z.lc;const th=Z.group.slice(0,lc+1).map(x=>`<th class="mo-a-c">${x.label}</th>`).join("");
  const row=(label,rows,get,cls)=>`<tr class="${cls||""}"><td>${label}</td>${rows.slice(0,lc+1).map(r=>{const v=get(r);return`<td class="tnum act ${v!=null&&v<0?"unf":""}">${moneyPlain(v)}</td>`;}).join("")}</tr>`;
  return`<div class="twrap cfwrap"><table class="cf"><thead><tr><th>Line</th>${th}</tr></thead><tbody>
    <tr class="sect"><td colspan="${lc+2}">ITCAN</td></tr>${row("Actual closing",Z.cpx,r=>r.actualClose)}${row("Scenario adjustment",Z.cpx,r=>r.adj||null)}${row("Scenario closing",Z.cpx,r=>r.close,"sum")}
    <tr class="sect"><td colspan="${lc+2}">Moontech</td></tr>${row("Actual closing",Z.moon,r=>r.actualClose)}${row("Scenario adjustment",Z.moon,r=>r.adj||null)}${row("Scenario closing",Z.moon,r=>r.close,"sum")}
    <tr class="sect"><td colspan="${lc+2}">Group</td></tr>${row("Actual closing",Z.group,r=>r.actualClose)}${row("Scenario closing",Z.group,r=>r.close,"sum")}</tbody></table></div>`;}

/* ================================================================ FINANCE CONTROL */
const TODO=[["Mark December 2026 closed on the 2026 live sheet; the 2027 opening then reads from it","Dec close","Finance"],["Review 2027 opening balance (ITCAN and Moontech) against the bank","Dec close","Haseeb"],["Confirm the December 2.68M transfer from ITCAN to Moontech happened and is in both sheets","Dec close","Finance"],["Q1 raise spend on the working sheet as outflows only: $298k by March in the Q4 mix","Jan 2027","Haseeb"],["Type the January $250k on the working sheet as money received in January","Jan 2027","Haseeb"],["First run of the 7th-working-day intercompany pull: confirm the balance matches QuickBooks","11 Jan 2027","Finance"],["Review 2027 VAT (38k/month in the lock vs 82k/month in Oct–Nov 2026)","Dec close","Finance"],["Utilities: cash 25k/month vs P&L 7k/month, decide which is right","Dec close","Finance"],["Identify the 16k/month other collections","Jan 2027","Finance"],["Review Paid % (default 64%) against actual paid ÷ due for Q1","30 Mar 2027","Haseeb"],["Review opex plans and cash spend for April onwards","30 Mar 2027","Haseeb"],["Advisor contracts: confirm 75k/month","Jan 2027","Haseeb"]];
function renderFinControl(){
  const el=document.getElementById("pg-fin");if(!R||!CHECKS){el.innerHTML=blocked("engine not built");return;}
  const cfg=DATA.config;const p=cfg.paid;
  const checks=CHECKS.checks.map(c=>`<div class="check"><span class="pf ${c.pass?"ok":"bad"}">${c.pass?"PASS":"FAIL"}</span><span class="nm">${esc(c.name)}</span><span class="dt">${esc(c.detail)}<br><i>${esc(c.why)}</i></span></div>`).join("");
  const flags=(R.flags||[]).concat(flagsFromMetrics()).map(f=>`<div class="flag"><b>${esc(f.name)}</b> · ${esc(f.owner||"Finance")}<br>${esc(f.detail)}</div>`).join("")||'<div class="csub">No flags.</div>';
  const src=[["2026 actuals and live forecast months","2026 live cash sheet (Group, ITCAN+CPX, Moontech tabs)",STATE.fetchedAt],["2027 plan","data/lock_2027.json · "+(DATA.lock27.meta.version||"")+" · generated "+DATA.lock27.meta.generated+" (working sheet not yet connected)",DATA.lock27.meta.generated],["Paid % (parked until the 2026 lock)","data/config.json · saved "+Math.round(p.pct*100)+"% · "+esc(p.setBy||""),p.setOn],["Balance owed to Moontech","data/config.json · "+esc(cfg.balanceOwed.source),cfg.balanceOwed.asOf],["Floors","data/config.json · Group 1.5M · ITCAN 1.0M · Moontech 0.5M","2026-12-22"],["Loan schedule","data/loans.json ("+esc(DATA.loans.source||"")+") — read live, never a locked file",null],["AI numbers","data/ai.json",DATA.ai&&DATA.ai.generated],["Rules","Finance Control – Version 1 rules (claude.ai doc) · claude/finance-control-part-a.md","2026-12-22"]];
  el.innerHTML=`<div class="hrow"><div><h1>Finance Control</h1><div class="psub">Rules, checks, flags, to-do and sources · ${VERSION} · 2026 method in force</div></div></div>
  <div class="grid">
    <div class="card col12"><div class="eyebrow">Checks · run on every load, before any number is shown</div><div style="margin-top:8px">${checks}</div>
      <div class="csub" style="margin-top:8px">A failed check blocks the tiles and shows the failure in their place. The same checks run in <code>node tools/check.js</code> before every push.</div></div>
    <div class="card col6"><div class="eyebrow">Flags · questions for Finance, not changes</div><div style="margin-top:8px">${flags}</div></div>
    <div class="card col6"><div class="eyebrow">Rules in force</div>
      <div class="md" style="font-size:12.5px;line-height:1.5;margin-top:8px">
      <b>2026 (now)</b><br>
      <b>Cash</b> = closing bank balance of the last closed month, from the 2026 live cash sheet.<br>
      <b>Burn</b> = average net cash of the last 3 closed months, with external financing (VC money, loan drawdowns) taken out. Loan instalments stay in.<br>
      <b>Runway</b> = closing cash ÷ burn. "Cash positive" when burn is not negative.<br>
      <b>Time filter</b> Year (year to date while 2026 is open, full year once closed), Quarter, Month.<br>
      <b>2027</b> shows the locked plans only (P&amp;L Realistic and Target; Realistic cash from the December 2026 closing on the 2026 live sheet). No 2027 metrics until 2026 is locked.<br><br>
      <b>From the 2026 lock (agreed, not yet in force)</b><br>
      Live forecast = working sheet with the Paid % (default 64%, off = 100%); runway counted month by month until cash goes below zero; planned burn = next 3 months ex raise money; floors Group 1.5M · ITCAN 1.0M · Moontech 0.5M; act by; funding needed; continuity test (November runway = December runway + 1).<br>
      <b>AI forecast</b> built by Claude in the background; only its numbers are shown, with the date they were made.</div>
      <div class="csub" style="margin-top:8px">Full document: <a href="https://claude.ai/artifact/9z55shJo5ef415731PfZUL" target="_blank">Finance Control – Version 1 rules</a></div></div>
    <div class="card col6"><div class="eyebrow">Cash to-do</div><div class="twrap" style="margin-top:8px"><table class="txt"><thead><tr><th>#</th><th>Item</th><th>By</th><th>Owner</th></tr></thead><tbody>${TODO.map((t,i)=>`<tr><td>${i+1}</td><td>${esc(t[0])}</td><td>${esc(t[1])}</td><td>${esc(t[2])}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="card col6"><div class="eyebrow">Where each number comes from</div><div class="twrap" style="margin-top:8px"><table class="txt"><thead><tr><th>Number</th><th>Source</th><th>Updated</th></tr></thead><tbody>${src.map(s=>`<tr><td>${esc(s[0])}</td><td>${s[1]}</td><td>${s[2]?fmtD(s[2]):"—"}</td></tr>`).join("")}</tbody></table></div>
      <div class="csub" style="margin-top:8px">Tabs fetched: ${Object.values(STATE.health).map(h=>`${esc(h.label)} ${h.ok?"✓":"✗"}`).join(" · ")}</div></div>
    <div class="card col12"><div class="eyebrow">Saved AI numbers</div><div class="twrap" style="margin-top:8px"><table class="txt"><thead><tr><th>Company</th><th>AI runway</th><th>AI burn / mo</th><th>AI net result · next 3 mo</th><th>Made on</th><th>Note</th></tr></thead><tbody>${["group","cpx","moon"].map(k=>{const a=aiFor(k);return`<tr><td>${entLabel(k)}</td><td>${a&&a.runway!=null?(a.runwayText||a.runway+" mo"):"—"}</td><td>${a?money(a.burn):"—"}</td><td>${a?money(a.pnlNet3):"—"}</td><td>${a?fmtD(a.date):"—"}</td><td>${a?esc(a.note||""):"not yet run"}</td></tr>`;}).join("")}</tbody></table></div></div>
  </div>`;}
function flagsFromMetrics(){const out=[];
  try{const la=CONFIG.LAST_ACTUAL.pnl;const P=STATE.A;const S=(A,k)=>A&&A[k]?split(A[k],la).actual.reduce((s,v)=>s+(v||0),0):null;const gs=S(P.pnl_group,"sales"),ms=S(P.pnl_moon,"sales"),cs=S(P.pnl_cpx,"sales"),gn=S(P.pnl_group,"net"),mn=S(P.pnl_moon,"net"),cn=S(P.pnl_cpx,"net");
    if(gs!=null&&ms!=null&&cs!=null&&Math.abs(gs-ms-cs)>2)out.push({name:"P&L: Group tab ≠ Moontech + ITCAN (YTD sales)",detail:`Group ${Math.round(gs).toLocaleString()} vs Moontech ${Math.round(ms).toLocaleString()} + ITCAN ${Math.round(cs).toLocaleString()} (gap ${Math.round(gs-ms-cs).toLocaleString()})`,owner:"Finance"});
    if(gn!=null&&mn!=null&&cn!=null&&Math.abs(gn-mn-cn)>2)out.push({name:"P&L: Group tab ≠ Moontech + ITCAN (YTD net result)",detail:`Group ${Math.round(gn).toLocaleString()} vs Moontech ${Math.round(mn).toLocaleString()} + ITCAN ${Math.round(cn).toLocaleString()} (gap ${Math.round(gn-mn-cn).toLocaleString()})`,owner:"Finance"});}catch(e){}["group","cpx","moon"].forEach(k=>{const m=M(k);const ai=aiFor(k);if(!m)return;
  const m26=R.entities[k].m2026;if(m26&&m26.runway!=null&&m26.runway<3)out.push({name:entLabel(k)+": runway under 3 months",detail:`cash ${Math.round(m26.cash).toLocaleString()} ÷ burn ${Math.round(-m26.burn).toLocaleString()} / mo = ${m26.runwayText}`,owner:"Haseeb"});
  if(ai&&ai.runway!=null&&m26&&m26.runway!=null&&Math.abs(ai.runway-m26.runway)>1)out.push({name:entLabel(k)+": AI runway differs from runway by more than 1 month",detail:`AI ${ai.runway} mo vs ours ${m26.runwayText}`,owner:"Haseeb"});});return out;}

/* ================================================================ P&L page shell (company + view switches; renderers in pnl.js) */
const PNL_VIEWS=[{k:"cockpit",label:"Overview"},{k:"realistic",label:"vs Realistic"},{k:"target",label:"vs Target"}];
const YEARS_PILLS=[{k:"2026",label:"2026 · live"},{k:"2027",label:"2027 · plan"}];
function renderPnlPage(){const host=document.getElementById("pnl-bar");const ent=STATE.ui.pnlEnt,view=STATE.ui.pnlView;
  host.innerHTML=barRow([seg("Company",ENTS,ent,"pent"),seg("View",PNL_VIEWS,view,"pview")]);bindPills(host,"pent",v=>{STATE.ui.pnlEnt=v;renderPnlPage();});bindPills(host,"pview",v=>{STATE.ui.pnlView=v;renderPnlPage();});
  if(planOnly()){subShow("pnl","pnl-plan");renderPlanPnl3(document.getElementById("pg-pnl-plan"),ent,view);return;}
  if(view==="cockpit"){subShow("pnl",ent==="group"?"pnl-cockpit":(ent==="moon"?"pnl-moontech":"pnl-cpx"));return;}
  if(STATE.ui.varEnt!==ent){STATE.ui.varEnt=ent;renderPnlVarianceBase("pg-var-realistic","realistic");renderPnlVarianceBase("pg-var-target","target");}
  subShow("pnl",view==="realistic"?"var-realistic":"var-target");}
function renderPnlVariance(pageId,scen){renderPnlVarianceBase(pageId,scen);}
function setYear(y){y=parseInt(y,10);if(!CONFIG.YEARS[y])return;STATE.year=y;LOCKED=LOCKED_BY_YEAR[y];window.LOCKED=LOCKED;headerLabels();}
function headerLabels(){const la=document.getElementById("laLabel"),lk=document.getElementById("lockLabel"),sub=document.getElementById("yearSub");if(la)la.textContent=MONTHS[CONFIG.LAST_ACTUAL.pnl]+" 2026"+(CONFIG.LAST_ACTUAL.cash!==CONFIG.LAST_ACTUAL.pnl?" (cash: "+MONTHS_S[CONFIG.LAST_ACTUAL.cash]+")":"");if(lk)lk.textContent=(LOCKED_BY_YEAR[2027]&&LOCKED_BY_YEAR[2027].source.version)+" · "+fmtD(LOCKED_BY_YEAR[2027].source.lockedOn);if(sub)sub.textContent="Finance · "+(STATE.year===2026?"2026 Live":"2027 Plan");}
function planBanner(){return`<div class="note" style="margin:0 0 14px"><b>2027 is the locked plan (v2.2)</b>. The 2027 working sheets are not connected yet — actual months and variances appear once they are published and linked in <code>data/config.json</code>.</div>`;}

/* ================================================================ BOOT */
function rerenderAll(){Object.values(STATE.charts).forEach(c=>{try{c.destroy();}catch(e){}});STATE.charts={};(STATE.renderers||[]).forEach(([n,f])=>{try{f();}catch(e){console.error(n,e);}});}
function initCurrency(){const mk=id=>{const h=document.getElementById(id);if(!h)return;h.innerHTML=`<button class="${STATE.cur==="AED"?"on":""}" data-c="AED">AED</button><button class="${STATE.cur==="USD"?"on":""}" data-c="USD">USD</button>`;h.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{STATE.cur=b.getAttribute("data-c");initCurrency();rerenderAll();}));};mk("curtoggle");mk("curtoggle2");}
function initTheme(){const b=document.getElementById("themebtn");const apply=d=>{document.documentElement.classList.toggle("dark",d);if(b)b.textContent=d?"☼ Light":"☾ Dark";};let d=false;try{d=localStorage.getItem("itcan-theme")==="dark";}catch(e){}apply(d);if(b)b.addEventListener("click",()=>{d=!d;try{localStorage.setItem("itcan-theme",d?"dark":"light");}catch(e){}apply(d);rerenderAll();});}
function initZoom(){let z=1;const apply=()=>{document.documentElement.style.fontSize=(z*100)+"%";const r=document.getElementById("zoom-reset");if(r)r.textContent=Math.round(z*100)+"%";};["zoom-in","zoom-out","zoom-reset"].forEach(id=>{const b=document.getElementById(id);if(!b)return;b.addEventListener("click",()=>{z=id==="zoom-in"?Math.min(1.4,z+.1):id==="zoom-out"?Math.max(.7,z-.1):1;apply();});});}
function initNav(){const links=[...document.querySelectorAll(".nav a")];
  function go(hash){const id=(hash||"#key").replace("#","");document.querySelectorAll(".page").forEach(p=>p.classList.remove("on"));const pg=document.getElementById("pg-"+id);(pg||document.getElementById("pg-key")).classList.add("on");STATE.page=pg?id:"key";document.body.className="page-"+STATE.page;links.forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#"+STATE.page));try{window.scrollTo({top:0});}catch(e){}}
  links.forEach(a=>a.addEventListener("click",e=>{e.preventDefault();try{history.replaceState(null,"",a.getAttribute("href"));}catch(err){}go(a.getAttribute("href"));}));go(location.hash);}
async function getJSON(p){const r=await fetch(p,{cache:"no-store"});if(!r.ok)throw new Error(p+" HTTP "+r.status);return r.json();}
async function sha256(buf){if(!(crypto&&crypto.subtle))return null;const h=await crypto.subtle.digest("SHA-256",buf);return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,"0")).join("");}
async function boot(){
  if(typeof Chart!=="undefined"){Chart.defaults.font.family="'Inter',system-ui,sans-serif";Chart.defaults.color="#6A7382";}
  const lm=document.getElementById("loadmsg");lm.textContent="Loading data…";
  try{
    const [config,lock26,lock27,lock27s,loans,ai]=await Promise.all([getJSON("data/config.json"),getJSON("data/lock_2026.json"),getJSON("data/lock_2027.json"),getJSON("data/lock_2027_summary.json"),getJSON("data/loans.json"),getJSON("data/ai.json").catch(()=>({entities:{}}))]);
    DATA={config,lock26,lock27,lock27s,loans,ai};LOANS=loans;window.LOANS=loans;
    try{const raw=await (await fetch("data/lock_2027.json",{cache:"no-store"})).arrayBuffer();const want=(await (await fetch("data/lock_2027.sha256",{cache:"no-store"})).text()).trim().split(/\s+/)[0];const got=await sha256(raw);DATA.lockCheck={pass:got===want,detail:got===want?"data/lock_2027.json matches the relock hash":"data/lock_2027.json differs from the relock hash ("+String(got).slice(0,8)+" vs "+String(want).slice(0,8)+")"};}catch(e){DATA.lockCheck={pass:false,detail:"lock hash could not be checked: "+e.message};}
    lock26.source=lock26.source||{};LOCKED_BY_YEAR={2026:lock26,2027:lock27s};LOCKED=lock26;window.LOCKED=LOCKED;
  }catch(e){lm.textContent="Data failed to load: "+e.message;console.error(e);return;}
  lm.textContent="Loading sheets…";const keys=Object.keys(CONFIG.TABS);await Promise.all(keys.map(fetchTab));STATE.fetchedAt=new Date().toISOString();
  STATE.laSource={};[["pnl","pnl_group"],["cash","cf_group"]].forEach(([kind,key])=>{const h=STATE.health[key];const det=h&&h.raw?detectLastActual(h.raw):null;if(det){CONFIG.LAST_ACTUAL[kind]=det.idx;STATE.laSource[kind]=det.how+" in "+h.label;}else{STATE.laSource[kind]="CONFIG.LAST_ACTUAL (no Status row found)";}});
  ["pnl_group","pnl_moon","pnl_cpx"].forEach(k=>{STATE.A[k]=STATE.tabs[k]?pnlAnchors(STATE.tabs[k],k):null;});["cf_group","cf_moon","cf_cpx"].forEach(k=>{STATE.A[k]=STATE.tabs[k]?cashAnchors(STATE.tabs[k],k):null;});
  document.getElementById("lastfetch").textContent=new Date().toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});document.getElementById("verLabel").textContent=VERSION;
  const fails=Object.values(STATE.health).filter(h=>!h.ok);if(fails.length){const eb=document.getElementById("errbar");eb.style.display="block";eb.innerHTML=`⚠ ${fails.length} of ${keys.length} tabs didn't load cleanly (${fails.map(f=>esc(f.label)).join("; ")}). See Finance Control.`;}
  buildEngine();
  STATE.renderers=[["key",renderKeyPage],["cockpit",()=>!planOnly()&&renderPnlCockpit()],["moon",()=>!planOnly()&&renderEntityPnl("pg-pnl-moontech","moon","Moontech P&L")],["cpx",()=>!planOnly()&&renderEntityPnl("pg-pnl-cpx","cpx","ITCAN · CPX/MARS P&L")],["varR",()=>!planOnly()&&renderPnlVarianceBase("pg-var-realistic","realistic")],["varT",()=>!planOnly()&&renderPnlVarianceBase("pg-var-target","target")],["pnl",renderPnlPage],["cash",renderCashPage],["sc",renderScenarios],["vc",()=>{try{renderVC();}catch(e){document.getElementById("pg-vc").innerHTML=missingNote("VC Investment","cf_invest");console.error(e);}}],["loans",()=>{STATE.ui.loanYear=STATE.year;renderLoans();}],["fin",renderFinControl]];
  initCurrency();initTheme();initZoom();headerLabels();renderPeriodBar();rerenderAll();initNav();document.getElementById("loader").style.display="none";
  window.R=R;window.CHECKS=CHECKS;window.DATA=DATA;}
function sel(attr,items,cur,label){return`<label class="sel"><span class="lbl">${label}</span><select data-${attr}>${items.map(it=>`<option value="${it.k}" ${it.k===cur?"selected":""}>${it.label}</option>`).join("")}</select></label>`;}
function bindSel(root,attr,fn){root.querySelectorAll(`select[data-${attr}]`).forEach(x=>x.addEventListener("change",()=>fn(x.value)));}
function renderPeriodBar(){const el=document.getElementById("periodbar");if(!el)return;const la=CONFIG.LAST_ACTUAL.pnl;const p=STATE.period;const Y=STATE.year;
  const years=[{k:"2026",label:la>=11?"2026 · full year":"2026 · year to date (Jan–"+MONTHS_S[la]+")"},{k:"2027",label:"2027 · plan"}];
  const quarters=[{k:"all",label:"All quarters"}].concat([0,1,2,3].filter(q=>q*3<=la).map(q=>({k:"q"+q,label:"Q"+(q+1)})));
  const months=[{k:"all",label:"All months"}].concat(MONTHS_S.slice(0,la+1).map((m,i)=>({k:"m"+i,label:MONTHS[i]})));
  const curQ=p.mode==="quarter"?"q"+p.idx:"all",curM=p.mode==="month"?"m"+p.idx:"all";
  el.innerHTML=`<div class="pillrow">${sel("year",years,String(Y),"Year")}${Y===2026?sel("quarter",quarters,curQ,"Quarter")+sel("month",months,curM,"Month"):'<span class="asof">2027 shows the locked plans only</span>'}</div>`;
  bindSel(el,"year",v=>{setYear(v);renderPeriodBar();rerenderAll();});
  bindSel(el,"quarter",v=>{STATE.period=v==="all"?{mode:"ytd",idx:0}:{mode:"quarter",idx:parseInt(v.slice(1),10)};renderPeriodBar();rerenderAll();});
  bindSel(el,"month",v=>{STATE.period=v==="all"?{mode:"ytd",idx:0}:{mode:"month",idx:parseInt(v.slice(1),10)};renderPeriodBar();rerenderAll();});}
window.addEventListener("DOMContentLoaded",boot);
