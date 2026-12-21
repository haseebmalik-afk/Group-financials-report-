/* pnl.js — P&L pages (cockpit, entity, variance, plan). Extracted from v5 (22 Dec 2026). */
/* Forecast months on the P&L = the Realistic plan (lock / working sheet). No AI is computed on the page. */
function projectPnl(ent){const la=CONFIG.LAST_ACTUAL.pnl;const A=STATE.A[ENT_PNL_TAB[ent]];const R=LOCKED.pnl.realistic[ent];if(!A||!A.sales||!R)return null;
  const S=k=>A[k]?split(A[k],la):null;const sales=S("sales"),cos=S("cos"),totExp=S("totExp"),gp=S("gp"),net=S("net");const Z=new Array(12).fill(null);
  const mk=(act,plan)=>{act=act||Z;const proj=MONTHS_S.map((_,m)=>m<=la?null:(plan[m]||0));return{actual:act,proj,display:act.map((v,i)=>i<=la?v:proj[i])};};
  const out={la,method:"plan"};out.sales=mk(sales?sales.actual:null,R.sales);out.cos=mk(cos?cos.actual:null,R.cos);out.totExp=mk(totExp?totExp.actual:null,R.totExp);out.gp=mk(gp?gp.actual:null,R.gp);out.net=mk(net?net.actual:null,R.net);
  out.fy={sales:sum(out.sales.display),gp:sum(out.gp.display),totExp:sum(out.totExp.display),net:sum(out.net.display)};out.sheetFy={sales:sales?sum(sales.display):null,net:net?sum(net.display):null};return out;}
/* ================================================================
   PAGE: P&L COCKPIT
   ================================================================ */
function renderPnlCockpit(){
  const el=document.getElementById("pg-pnl-cockpit");const la=CONFIG.LAST_ACTUAL.pnl;const W=win(la);
  const A=STATE.A.pnl_group;if(!A||!A.sales){el.innerHTML=missingNote("P&L Cockpit","pnl_group");return;}
  const R=LOCKED.pnl.realistic.group,T=LOCKED.pnl.target.group;
  const sales=split(A.sales,la),net=split(A.net,la),gp=split(A.gp,la),totExp=split(A.totExp,la);
  const moonRev=A.moonRev?split(A.moonRev,la):null,cpxRev=A.cpxRev?split(A.cpxRev,la):null,moonCost=A.moonCost?split(A.moonCost,la):null,cpxCost=A.cpxCost?split(A.cpxCost,la):null;
  const ytdRevA=sum(sales.actual,W.from,W.toA),ytdRevR=sum(R.sales,W.from,W.toA),ytdRevT=sum(T.sales,W.from,W.toA);
  const ytdNetA=sum(net.actual,W.from,W.toA),ytdNetR=sum(R.net,W.from,W.toA),ytdNetT=sum(T.net,W.from,W.toA);
  const PJ=projectPnl("group");const fyRevOut=PJ?PJ.fy.sales:sum(sales.display),fyNetOut=PJ?PJ.fy.net:sum(net.display);const fyRevR=sum(R.sales),fyNetR=sum(R.net),fyRevT=sum(T.sales),fyNetT=sum(T.net);
  const ytdGpm=ytdRevA?sum(gp.actual,W.from,W.toA)/ytdRevA:null,ytdGpmR=ytdRevR?sum(R.gp,W.from,W.toA)/ytdRevR:null;
  let accS=0,accN=0;for(let m=W.from;m<=W.toA;m++){if(sales.actual[m]!=null&&R.sales[m]){accS+=Math.abs(sales.actual[m]-R.sales[m])/Math.abs(R.sales[m]);accN++;}}
  const revAcc=accN?1-accS/accN:null;const runRate=ytdRevA!=null?ytdRevA/W.months*12:null;
  let eS=0,eN=0;for(let m=W.from;m<=W.toA;m++){if(totExp.actual[m]!=null&&R.totExp[m]){eS+=Math.abs(totExp.actual[m]-R.totExp[m])/Math.abs(R.totExp[m]);eN++;}}const expAcc=eN?1-eS/eN:null;
  const ytdOpexA=sum(totExp.actual,W.from,W.toA),ytdOpexR=sum(R.totExp,W.from,W.toA);
  const moonYtd=moonRev?sum(moonRev.actual,W.from,W.toA):null,cpxYtd=cpxRev?sum(cpxRev.actual,W.from,W.toA):null;
  const moonR=LOCKED.pnl.realistic.moon,cpxR=LOCKED.pnl.realistic.cpx;
  const moonGpm=(moonRev&&moonCost&&moonYtd)?(moonYtd-sum(moonCost.actual,W.from,W.toA))/moonYtd:null,cpxGpm=(cpxRev&&cpxCost&&cpxYtd)?(cpxYtd-sum(cpxCost.actual,W.from,W.toA))/cpxYtd:null;
  const moonNet=liveSeries("pnl","moon","net"),cpxNet=liveSeries("pnl","cpx","net");
  el.innerHTML=`
  <div class="hrow"><div><h1>P&amp;L Cockpit</h1><div class="psub">Group · Actuals live · baselines locked <span class="chip b">■ Actual — Jan–${MONTHS_S[la]}</span> <span class="chip f">■ Plan (open months) — ${MONTHS_S[la+1]}–Dec</span> <span class="chip n">— Realistic</span> <span class="chip p">— Target</span></div></div></div>
  <div class="grid">
    <div class="card p0 col8"><div class="chd"><div class="eyebrow">Group revenue · month by month</div><div class="ctitle">Actual vs Realistic vs Target, ${curLabel()} · Plan (open months) for open months</div></div>
      <div class="chartbox tall"><canvas id="ch-hero"></canvas></div></div>
    <div class="card col4"><div class="eyebrow">Actual + plan · revenue / net result ${STATE.year}${infoIcon("Booked actuals through "+MONTHS_S[la]+"; open months = the Realistic plan. The AI forecast is saved separately by Claude (Finance Control)ng gross margin; opex at its trailing 3-month average, flat. Group therefore always equals the sum of the two unit pages.")}</div><div class="big sm tnum">${money(fyRevOut)} <span style="font-size:1rem;color:var(--muted);font-weight:500">/</span> <span class="${signCls(fyNetOut)}">${money(fyNetOut)}</span></div>
      <div class="chips" style="flex-direction:row;flex-wrap:wrap">${deltaChip(fyRevOut-fyRevR,true,fK," vs Realistic plan")}${deltaChip(fyNetOut-fyNetR,true,fK," net vs Realistic plan")}${deltaChip(fyRevOut-fyRevT,true,fK," vs Target plan")}</div>
      <div style="margin:12px 0 4px">
        ${[["Group","group"],["Moontech","moon"],["ITCAN · CPX/MARS","cpx"]].map(([n,e])=>{const P=e==="group"?PJ:projectPnl(e);const Re=LOCKED.pnl.realistic[e];return`<div class="statline"><span class="l">${n}</span><span class="v tnum">${money(P?P.fy.sales:null)} / <span class="${signCls(P?P.fy.net:null)}">${money(P?P.fy.net:null)}</span> <span class="chip n">plan ${fK(sum(Re.sales))} / ${fK(sum(Re.net))}</span></span></div>`;}).join("")}
        <div class="statline"><span class="l">Target plan (FY)</span><span class="v tnum">${money(fyRevT)} / <span class="${signCls(fyNetT)}">${money(fyNetT)}</span></span></div></div></div>
    <div class="col12"><div class="ktiles">
      ${kpiTile(`${W.label} revenue (Actual)`,money(ytdRevA),deltaChip(ytdRevA-ytdRevR,true,fK," vs Realistic plan")+deltaChip(ytdRevA-ytdRevT,true,fK," vs Target plan"),"sp-rev")}
      ${kpiTile(`${W.label} net earnings`,`<span class="${signCls(ytdNetA)}">${money(ytdNetA)}</span>`,deltaChip(ytdNetA-ytdNetR,true,fK," vs Realistic plan"),"sp-net")}
      ${kpiTile(`${W.label} gross margin`,pct(ytdGpm),`<span class="chip ${ytdGpm>=ytdGpmR?'g':'r'}">Realistic plan ${pct(ytdGpmR)}</span>`,"sp-gpm")}
      ${kpiTile(`${W.label} opex (Actual)`,money(ytdOpexA),costChip(ytdOpexA,ytdOpexR),"sp-opex")}
      ${kpiTile("Revenue run-rate (annualised)",money(runRate),`<span class="chip ${runRate>=fyRevR?'g':'r'}">Realistic plan ${fK(fyRevR)}</span> <span class="chip ${runRate>=fyRevT?'g':'r'}">Target plan ${fK(fyRevT)}</span>`,"")}
      ${kpiTile(`Revenue forecast accuracy · ${W.label}`,pct(revAcc),'<span class="chip n">vs locked realistic</span>',"","",'1 − average(|actual − plan| ÷ plan) over booked months in the period; 100% = every month landed exactly on the locked realistic plan.')}
      ${kpiTile(`Expense forecast accuracy · ${W.label}`,pct(expAcc),'<span class="chip n">vs locked realistic</span>',"","",'Same formula applied to total expenses: how closely monthly opex tracked the locked realistic plan.')}
    </div></div>
    ${entityCard("Moontech",moonYtd,moonR,moonGpm,moonRev,moonNet,la,ytdRevA,"sp-moon","moon")}
    ${entityCard("ITCAN · CPX/MARS",cpxYtd,cpxR,cpxGpm,cpxRev,cpxNet,la,ytdRevA,"sp-cpx","cpx")}
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Entity mix</div><div class="ctitle">Revenue by entity · YTD actual</div></div><div class="chartbox short"><canvas id="ch-mix"></canvas></div></div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Cumulative net earnings</div><div class="ctitle">Actual + Plan (open months) vs locked plans</div></div><div class="chartbox short"><canvas id="ch-cumnet"></canvas></div></div>
  </div>`;
  const P=cssVar("--target");
  mkChart("ch-hero",{type:"bar",data:{labels:MONTHS_S,datasets:[
    {label:"Actual",data:sales.actual,backgroundColor:dim(moColors(la,cssVar("--brand"),cssVar("--brand")),W),borderRadius:4,order:3,stack:"rev"},{label:"Plan (open months)",data:(PJ?PJ.sales.display:sales.display).map((v,i)=>i>la?v:null),backgroundColor:cssVar("--fct"),borderRadius:4,order:3,stack:"rev"},
    {label:"Realistic",data:R.sales,type:"line",borderColor:cssVar("--faint"),borderWidth:2,pointRadius:0,tension:.3,order:2},
    {label:"Target",data:T.sales,type:"line",borderColor:P,borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.3,order:1}]},options:baseOpts()});
  mkChart("ch-cumnet",{type:"line",data:{labels:MONTHS_S,datasets:[
    {label:"Actual (cum.)",data:cumFill(PJ?PJ.net.display:net.display).map((v,i)=>i<=la?v:null),borderColor:cssVar("--brand"),borderWidth:2.2,pointRadius:0,tension:.25},{label:"Plan (open months) (cum.)",data:cumFill(PJ?PJ.net.display:net.display).map((v,i)=>i>=la?v:null),borderColor:cssVar("--brand"),borderDash:[4,4],borderWidth:2,pointRadius:0,tension:.25},
    {label:"Realistic",data:cumFill(R.net),borderColor:cssVar("--faint"),borderWidth:2,pointRadius:0,tension:.25},
    {label:"Target",data:cumFill(T.net),borderColor:P,borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.25}]},
    options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
  if(moonYtd!=null&&cpxYtd!=null)mkChart("ch-mix",{type:"doughnut",data:{labels:["Moontech","ITCAN · CPX/MARS"],datasets:[{data:[moonYtd,cpxYtd],backgroundColor:[cssVar("--brand"),cssVar("--ink")],borderWidth:0}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:"58%",plugins:{legend:{position:"right",labels:{color:cssVar("--muted"),boxWidth:11}},tooltip:tip()}}});
  sparkline("sp-rev",sales.actual.slice(W.from,W.toA+1),cssVar(ytdRevA>=ytdRevR?"--green":"--red"));sparkline("sp-net",net.actual.slice(W.from,W.toA+1),cssVar(ytdNetA>=0?"--green":"--red"));
  sparkline("sp-gpm",gp.actual.slice(W.from,W.toA+1).map((g,i)=>g&&sales.actual[i]?g/sales.actual[i]:null),cssVar("--brand"));sparkline("sp-opex",totExp.actual.slice(W.from,W.toA+1),cssVar("--muted"));
  if(moonRev)sparkline("sp-moon",moonRev.display,cssVar("--brand"));if(cpxRev)sparkline("sp-cpx",cpxRev.display,cssVar("--ink"));
  mountInsights(el,insightsCockpit());}
function entityCard(name,ytd,R,gpm,rev,netS,la,groupYtd,sparkId,ent){const W=win(la);const PJe=projectPnl(ent);
  const planY=sum(R.sales,W.from,W.toA);const netY=netS?sum(netS.actual,W.from,W.toA):null,netPlanY=sum(R.net,W.from,W.toA);
  return`<div class="card col6"><div class="eyebrow">${name} · performance summary</div><div class="hrow"><div class="big sm tnum">${money(ytd)}</div><span class="chip b">${W.label} revenue</span></div>
    <div style="margin-top:8px"><div class="statline"><span class="l">Revenue vs Realistic plan ${W.label}</span><span class="v">${deltaChip(ytd!=null?ytd-planY:null,true)}</span></div>
    <div class="statline"><span class="l">Net earnings ${W.label}</span><span class="v tnum ${signCls(netY)}">${money(netY)} ${deltaChip(netY!=null?netY-netPlanY:null,true)}</span></div>
    <div class="statline"><span class="l">Gross margin ${W.label}</span><span class="v tnum">${pct(gpm)}</span></div>
    <div class="statline"><span class="l">Actual + plan · revenue / net ${STATE.year}${infoIcon("Booked months as they are; open months = the Realistic plan.")}</span><span class="v tnum">${money(PJe?PJe.fy.sales:null)} <span class="chip n">net ${fK(PJe?PJe.fy.net:null)}</span></span></div>
    <div class="statline"><span class="l">Share of group ${W.label}</span><span class="v tnum">${pct(ytd&&groupYtd?ytd/groupYtd:null)}</span></div></div><div class="spark"><canvas id="${sparkId}"></canvas></div></div>`;}

/* ================================================================
   PAGE: ENTITY P&L
   ================================================================ */
function renderEntityPnl(pageId,ent,title){
  const el=document.getElementById(pageId);const la=CONFIG.LAST_ACTUAL.pnl;const W=win(la);const tabKey=ENT_PNL_TAB[ent];const tab=STATE.tabs[tabKey];
  if(!tab||tab.error){el.innerHTML=missingNote(title,tabKey);return;}
  const A=STATE.A[tabKey];const R=LOCKED.pnl.realistic[ent],T=LOCKED.pnl.target[ent];
  const S=r=>r?split(r,la):null;const sales=S(A.sales),cos=S(A.cos),gp=S(A.gp),totExp=S(A.totExp),net=S(A.net);const cid=pageId.replace(/[^a-z]/g,"");
  const ytdRev=sales?sum(sales.actual,W.from,W.toA):null,ytdGp=gp?sum(gp.actual,W.from,W.toA):null,ytdNet=net?sum(net.actual,W.from,W.toA):null,ytdExp=totExp?sum(totExp.actual,W.from,W.toA):null;
  const PJ=projectPnl(ent);const fyRev=PJ?PJ.fy.sales:(sales?sum(sales.display):null),fyNet=PJ?PJ.fy.net:(net?sum(net.display):null);const gpm=ytdRev&&ytdGp!=null?ytdGp/ytdRev:null;
  el.innerHTML=`
  <div class="hrow"><div><h1>${title}</h1><div class="psub">Live tab · <span class="chip b">■ Actual — Jan–${MONTHS_S[la]}</span> <span class="chip f">■ Plan (open months) — ${MONTHS_S[la+1]}–Dec</span> <span class="chip n">— Realistic</span> <span class="chip p">— Target</span></div></div></div>
  <div class="grid">
    <div class="col12"><div class="ktiles">
      ${kpiTile(`${W.label} revenue`,money(ytdRev),deltaChip(ytdRev!=null?ytdRev-sum(R.sales,W.from,W.toA):null,true,fK," vs Realistic plan")+deltaChip(ytdRev!=null?ytdRev-sum(T.sales,W.from,W.toA):null,true,fK," vs Target plan"),"sp-"+cid+"r")}
      ${kpiTile(`${W.label} gross profit`,`<span class="${signCls(ytdGp)}">${money(ytdGp)}</span>`,`<span class="chip n">margin ${pct(gpm)}</span>`+deltaChip(ytdGp!=null?ytdGp-sum(R.gp,W.from,W.toA):null,true,fK," vs Realistic plan"),"")}
      ${kpiTile(`${W.label} total expenses`,money(ytdExp),costChip(ytdExp,sum(R.totExp,W.from,W.toA)),"")}
      ${kpiTile(`${W.label} net earnings`,`<span class="${signCls(ytdNet)}">${money(ytdNet)}</span>`,deltaChip(ytdNet!=null?ytdNet-sum(R.net,W.from,W.toA):null,true,fK," vs Realistic plan"),"sp-"+cid+"n")}
      ${kpiTile(`Actual + plan · revenue / net result ${STATE.year}`,`${fK(fyRev)} / <span class="${signCls(fyNet)}">${fK(fyNet)}</span>`,deltaChip(fyRev!=null?fyRev-sum(R.sales):null,true,fK," vs Realistic plan")+deltaChip(fyNet!=null?fyNet-sum(R.net):null,true,fK," net vs Realistic plan")+`<span class="chip p">Target plan ${fK(sum(T.sales))} / ${fK(sum(T.net))}</span>`,"","",'Revenue = trailing 3-month run-rate × the locked plan\'s seasonal shape; cost of sales at the trailing gross margin; opex at its trailing 3-month average, flat. GP and net derived. Not the sheet\'s own forecast.')}
    </div></div>
    <div class="card p0 col8"><div class="chd"><div class="eyebrow">${title}</div><div class="ctitle">Revenue vs locked plans, with net earnings</div></div><div class="chartbox tall"><canvas id="ch-${cid}-rev"></canvas></div></div>
    <div class="card p0 col4"><div class="chd"><div class="eyebrow">Composition</div><div class="ctitle">Cost of sales + opex vs revenue</div></div><div class="chartbox tall"><canvas id="ch-${cid}-comp"></canvas></div></div>
  </div>`;
  if(sales)mkChart(`ch-${cid}-rev`,{type:"bar",data:{labels:MONTHS_S,datasets:[
    {label:"Actual",data:sales.actual,backgroundColor:dim(moColors(la,cssVar("--brand"),cssVar("--brand")),W),borderRadius:4,order:4,stack:"rev"},{label:"Plan (open months)",data:(PJ?PJ.sales.display:sales.display).map((v,i)=>i>la?v:null),backgroundColor:cssVar("--fct"),borderRadius:4,order:4,stack:"rev"},
    {label:"Realistic",data:R.sales,type:"line",borderColor:cssVar("--faint"),borderWidth:2,pointRadius:0,tension:.3,order:3},
    {label:"Target",data:T.sales,type:"line",borderColor:cssVar("--target"),borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.3,order:2},
    net?{label:"Net earnings",data:net.actual,type:"line",borderColor:cssVar("--ink"),borderWidth:2,pointRadius:2.5,tension:.3,order:1,spanGaps:false}:null].filter(Boolean)},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
  if(sales&&cos&&totExp)mkChart(`ch-${cid}-comp`,{type:"bar",data:{labels:MONTHS_S,datasets:[
    {label:"Cost of sales",data:PJ?PJ.cos.display:cos.display,backgroundColor:cssVar("--ink"),stack:"s",borderRadius:3},{label:"Opex",data:PJ?PJ.totExp.display:totExp.display,backgroundColor:cssVar("--grey-bar"),stack:"s",borderRadius:3},
    {label:"Revenue",data:PJ?PJ.sales.display:sales.display,type:"line",borderColor:cssVar("--brand"),borderWidth:2,pointRadius:0,tension:.25}]},options:baseOpts({scales:{x:{stacked:true},y:{stacked:true}}})});
  if(sales)sparkline("sp-"+cid+"r",PJ?PJ.sales.display:sales.display,cssVar("--brand"));if(net)sparkline("sp-"+cid+"n",PJ?PJ.net.display:net.display,cssVar(ytdNet>=0?"--green":"--red"));
  mountInsights(el,insightsEntityPnl(ent,title));}
/* ================================================================
   PAGE: P&L VARIANCE (realistic / target)
   ================================================================ */
function renderPnlVarianceBase(pageId,scen){
  const el=document.getElementById(pageId);const la=CONFIG.LAST_ACTUAL.pnl;const W=win(la);const ent=STATE.ui.varEnt;const mk=STATE.ui.varMetric;
  const title=scen==="realistic"?"Variance · Realistic vs Actual":"Variance · Target vs Actual";const bl=scen==="realistic"?"Realistic (locked)":"Target (locked)";
  const rows=PNL_METRICS.map(m=>varianceRow("pnl",scen,ent,m,la));const anyLive=rows.some(r=>r.hasLive);
  const head=rows.filter(r=>r.m.headline);const notable=rows.filter(r=>!r.m.headline);const sel=rows.find(r=>r.m.k===mk)||rows[0];
  const cid=pageId.replace(/[^a-z]/g,"");
  el.innerHTML=`
  <div class="hrow"><div><h1>${title}</h1><div class="psub">Actuals live (Jan–${MONTHS_S[la]}) against the locked ${scen} baseline · variance = Actual − baseline · green = favourable</div></div></div>
  <div class="pillrow"><span class="lbl">Entity</span>${pills([{k:"group",label:"Group"},{k:"moon",label:"Moontech"},{k:"cpx",label:"ITCAN · CPX/MARS"}],ent,"ent")}</div>
  ${anyLive?"":`<div class="note">The live tab for ${ENT_LABEL[ent]} didn't parse — see Data &amp; Method.</div>`}
  <div class="grid">
    <div class="col12"><div class="ktiles">${head.map(r=>kpiTile(r.m.label+" · "+W.label,`<span class="${r.m.k==="net"||r.m.k==="gp"?signCls(r.ytdA):""}">${money(r.ytdA)}</span>`,
      `<span class="chip ${r.fav==null?'n':(r.fav?'g':'r')}">${r.varY==null?"—":(r.varY>=0?"▲":"▼")+" "+fK(Math.abs(r.varY))+(r.varP!=null?" · "+(r.varP>=0?"+":"")+(r.varP*100).toFixed(1)+"%":"")}</span>`,"",`baseline ${money(r.ytdB)}`)).join("")}</div></div>
    <div class="card p0 col8"><div class="chd"><div class="hrow"><div><div class="eyebrow">Monthly · ${ENT_LABEL[ent]}</div><div class="ctitle">${sel.m.label}: Actual vs ${bl}</div></div></div>
      <div style="padding:10px 0 0">${pills(PNL_METRICS.filter(m=>m.headline).map(m=>({k:m.k,label:m.label,o:true})),mk,"metric")}</div></div>
      <div class="chartbox"><canvas id="ch-${cid}-m"></canvas></div></div>
    <div class="card p0 col4"><div class="chd"><div class="eyebrow">Notable expense lines · YTD</div><div class="ctitle">Actual vs baseline</div></div><div class="chartbox"><canvas id="ch-${cid}-n"></canvas></div></div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Variance summary</div><div class="ctitle">${ENT_LABEL[ent]} · Actual vs ${scen} baseline · ${W.label}</div><div class="csub">Green favourable, red unfavourable (costs down = favourable).</div></div><div class="twrap" id="tbl-${cid}"></div></div>
  </div>`;
  bindPills(el,"ent",v=>{STATE.ui.varEnt=v;renderPnlVariance("pg-var-realistic","realistic");renderPnlVariance("pg-var-target","target");});
  bindPills(el,"metric",v=>{STATE.ui.varMetric=v;renderPnlVariance("pg-var-realistic","realistic");renderPnlVariance("pg-var-target","target");});
  const L=MONTHS_S.slice(W.from,W.toA+1);
  mkChart(`ch-${cid}-m`,{type:"bar",data:{labels:L,datasets:[
    {label:"Actual",data:sel.act.slice(W.from,W.toA+1),backgroundColor:cssVar("--brand"),borderRadius:4,order:2},
    {label:bl,data:(sel.base||[]).slice(W.from,W.toA+1),backgroundColor:cssVar("--grey-bar"),borderRadius:4,order:3},
    {label:"Variance",data:sel.v.slice(W.from,W.toA+1),type:"line",borderColor:cssVar("--ink"),borderWidth:2,pointRadius:3,pointBackgroundColor:sel.v.slice(W.from,W.toA+1).map(x=>x==null?cssVar("--ink"):((sel.m.good==="up"?x>=0:x<=0)?cssVar("--green"):cssVar("--red"))),tension:.2,order:1}]},
    options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
  mkChart(`ch-${cid}-n`,{type:"bar",data:{labels:notable.map(r=>r.m.label.replace(" (payroll)","")),datasets:[
    {label:"Actual",data:notable.map(r=>r.ytdA),backgroundColor:cssVar("--brand"),borderRadius:4},{label:bl,data:notable.map(r=>r.ytdB),backgroundColor:cssVar("--grey-bar"),borderRadius:4}]},
    options:hOpts()});
  document.getElementById(`tbl-${cid}`).innerHTML=varTable(rows,la,"pnl");
  mountInsights(el,insightsVariance(rows,ent,scen));}

/* corridor position: 0 = no-funding plan, 1 = acceleration plan */
function corridorPos(actual,nf,ac){if(actual==null||nf==null||ac==null||Math.abs(ac-nf)<1)return null;return(actual-nf)/(ac-nf);}
function posChip(p){if(p==null)return'<span class="chip n">—</span>';const c=Math.max(0,Math.min(1,p));return`<span class="chip ${p<0?'b':(p>1?'r':'o')}">${(p*100).toFixed(0)}% toward acceleration</span>`;}
function corridorBar(p){if(p==null)return"";const c=Math.max(0,Math.min(1,p));return`<div class="corr"><div class="corr-fill" style="width:${(c*100).toFixed(0)}%"></div><div class="corr-dot" style="left:${(c*100).toFixed(0)}%"></div></div>`;}

/* burn metrics from a live cash tab's anchors */
function ins(tone,title,text){return{tone,title,text};}
function entPnlStats(ent,la,W){const A=STATE.A[ENT_PNL_TAB[ent]];const R=LOCKED.pnl.realistic[ent],T=LOCKED.pnl.target[ent];if(!A||!A.sales)return null;
  const g=k=>A[k]?split(A[k],la).actual:null;const s=g("sales"),c=g("cos"),gp=g("gp"),e=g("totExp"),n=g("net");
  const S=x=>sum(x,W.from,W.toA);const rev=S(s),revP=S(R.sales),revT=S(T.sales),gpA=S(gp),exp=S(e),expP=S(R.totExp),net=S(n),netP=S(R.net);
  const gpm=rev&&gpA!=null?gpA/rev:null,gpmP=revP?S(R.gp)/revP:null;
  /* momentum: last booked month vs average of prior booked months in window */
  let mom=null;if(s&&W.toA>W.from){const prior=[];for(let m=W.from;m<W.toA;m++)if(s[m]!=null)prior.push(s[m]);if(prior.length&&s[W.toA]!=null)mom=s[W.toA]/(prior.reduce((x,y)=>x+y,0)/prior.length)-1;}
  const notable=PNL_METRICS.filter(m=>!m.headline).map(m=>{const act=g(m.k);const av=S(act),pv=S(R[m.k]);return{label:m.label,a:av,p:pv,d:(av!=null&&pv!=null)?av-pv:null};}).filter(x=>x.d!=null);
  return{ent,rev,revP,revT,revVar:rev!=null&&revP!=null?rev-revP:null,revVarP:rev!=null&&revP?(rev-revP)/revP:null,tgtGapP:rev!=null&&revT?(rev-revT)/revT:null,gpm,gpmP,exp,expP,expVar:exp!=null&&expP!=null?exp-expP:null,net,netP,netVar:net!=null&&netP!=null?net-netP:null,mom,notable,PJ:projectPnl(ent)};}
function insightsCockpit(){const la=CONFIG.LAST_ACTUAL.pnl,W=win(la);const out=[];
  const G=entPnlStats("group",la,W),M=entPnlStats("moon",la,W),C=entPnlStats("cpx",la,W);if(!G)return out;
  const units=[M&&{n:"Moontech",s:M},C&&{n:"ITCAN · CPX/MARS",s:C}].filter(Boolean).filter(u=>u.s.revVarP!=null);
  if(units.length===2){const score=u=>(u.s.revVarP||0)+((u.s.gpm||0)-(u.s.gpmP||0))*2+(u.s.netVar!=null&&u.s.revP?u.s.netVar/u.s.revP:0);
    units.sort((x,y)=>score(y)-score(x));const b=units[0],w=units[1];
    out.push(ins("good",`Stronger unit · ${b.n}`,`Revenue ${pctS(b.s.revVarP)} vs realistic (${fK(b.s.revVar)}), gross margin ${pct(b.s.gpm)} against a planned ${pct(b.s.gpmP)}, net earnings ${b.s.netVar>=0?"ahead of":"behind"} plan by ${fK(Math.abs(b.s.netVar))}.`));
    const drivers=[];if(w.s.revVarP<0)drivers.push(`revenue ${pctS(w.s.revVarP)} vs plan`);if(w.s.gpm!=null&&w.s.gpmP!=null&&w.s.gpm<w.s.gpmP)drivers.push(`margin ${((w.s.gpm-w.s.gpmP)*100).toFixed(1)} pts below plan`);if(w.s.expVar>0)drivers.push(`opex ${fK(w.s.expVar)} over plan`);
    out.push(ins("bad",`Weaker unit · ${w.n}`,drivers.length?`Held back by ${drivers.join(", ")}. Net earnings ${w.s.netVar>=0?"still ahead of":"behind"} plan by ${fK(Math.abs(w.s.netVar))}.`:`Trailing on the composite score; net earnings ${w.s.netVar>=0?"ahead of":"behind"} plan by ${fK(Math.abs(w.s.netVar))}.`));}
  /* group revenue vs both plans */
  out.push(ins(G.revVarP>=0?"good":"bad",`Group revenue ${G.revVarP>=0?"ahead of":"behind"} realistic by ${pctS(G.revVarP)}`,`${money(G.rev)} in ${W.label} against ${money(G.revP)} realistic and ${money(G.revT)} target (${pctS(G.tgtGapP)} vs target).${G.PJ?` On current run-rate the year projects to ${money(G.PJ.fy.sales)} revenue and ${money(G.PJ.fy.net)} net earnings.`:""}`));
  /* margin */
  if(G.gpm!=null&&G.gpmP!=null)out.push(ins(G.gpm>=G.gpmP?"good":"bad",`Gross margin ${pct(G.gpm)} vs ${pct(G.gpmP)} planned`,G.gpm>=G.gpmP?`Cost of sales is running leaner than the plan assumed — every dirham of revenue is worth ${((G.gpm-G.gpmP)*100).toFixed(1)} pts more.`:`Cost of sales is eating ${((G.gpmP-G.gpm)*100).toFixed(1)} pts more of revenue than planned; that is the first place to look before opex.`));
  /* biggest expense overruns and savings */
  const over=[...G.notable].filter(x=>x.d>0).sort((x,y)=>y.d-x.d).slice(0,2),under=[...G.notable].filter(x=>x.d<0).sort((x,y)=>x.d-y.d).slice(0,2);
  if(over.length)out.push(ins("bad","Expense pressure",`${over.map(x=>`${x.label} ${fK(x.d)} over plan (${pctS(x.p?x.d/x.p:null)})`).join("; ")}. Total opex ${G.expVar>0?fK(G.expVar)+" over":fK(-G.expVar)+" under"} the realistic plan.`));
  if(under.length)out.push(ins("good","Where spend is disciplined",`${under.map(x=>`${x.label} ${fK(-x.d)} under plan`).join("; ")}.`));
  /* momentum */
  if(G.mom!=null)out.push(ins(G.mom>=0?"good":"neutral",`${MONTHS_S[W.toA]} momentum ${pctS(G.mom)}`,`Latest booked month vs the average of the earlier months in ${W.label}${G.mom>=0?" — the trend is up going into the forecast months.":" — the most recent month came in below the running average."}`));
  return out;}
function insightsEntityPnl(ent,title){const la=CONFIG.LAST_ACTUAL.pnl,W=win(la);const s=entPnlStats(ent,la,W);if(!s)return[];const out=[];
  out.push(ins(s.revVarP>=0?"good":"bad",`Revenue ${s.revVarP>=0?"ahead of":"behind"} realistic by ${pctS(s.revVarP)}`,`${money(s.rev)} vs ${money(s.revP)} realistic and ${money(s.revT)} target (${pctS(s.tgtGapP)} vs target).${s.PJ?` Projected FY: ${money(s.PJ.fy.sales)} revenue, ${money(s.PJ.fy.net)} net.`:""}`));
  if(s.gpm!=null)out.push(ins(s.gpm>=s.gpmP?"good":"bad",`Gross margin ${pct(s.gpm)}`,`Planned ${pct(s.gpmP)}; ${s.gpm>=s.gpmP?"a strong point — unit economics better than modelled.":"a weak point — cost of sales is heavier than modelled."}`));
  if(s.netVar!=null)out.push(ins(s.netVar>=0?"good":"bad",`Net earnings ${s.netVar>=0?"ahead of":"behind"} plan by ${fK(Math.abs(s.netVar))}`,`${money(s.net)} vs ${money(s.netP)} planned; opex ${s.expVar>0?fK(s.expVar)+" over":fK(-(s.expVar||0))+" under"} plan.`));
  const over=[...s.notable].filter(x=>x.d>0).sort((x,y)=>y.d-x.d).slice(0,2);if(over.length)out.push(ins("bad","Lines over plan",over.map(x=>`${x.label} +${fK(x.d)}`).join(" · ")));
  const under=[...s.notable].filter(x=>x.d<0).sort((x,y)=>x.d-y.d).slice(0,2);if(under.length)out.push(ins("good","Lines under plan",under.map(x=>`${x.label} −${fK(-x.d)}`).join(" · ")));
  if(s.mom!=null)out.push(ins(s.mom>=0?"good":"neutral",`${MONTHS_S[W.toA]} momentum ${pctS(s.mom)}`,"Latest booked month against the running average of the period."));
  return out;}
function mountInsights(el,items){
  if(!items||!items.length)return;const grid=el.querySelector(".grid");if(!grid)return;
  const hidden=STATE.ui.insightsHidden;
  const card=document.createElement("div");card.className="card col12 insights"+(hidden?" hidden":"");
  card.innerHTML=`<div class="hrow"><div><div class="eyebrow">Insights · auto-generated from the live numbers</div><div class="ctitle" style="font-size:.95rem">${hidden?"Hidden":items.length+" observations"}</div></div><button class="pill ins-toggle">${hidden?"Show insights":"Hide insights"}</button></div>
    <div class="ins-grid">${items.map(i=>`<div class="ins ${i.tone}"><div class="ins-t">${i.title}</div><div class="ins-x">${i.text}</div></div>`).join("")}</div>`;
  grid.insertBefore(card,grid.firstChild);
  card.querySelector(".ins-toggle").addEventListener("click",()=>{STATE.ui.insightsHidden=!STATE.ui.insightsHidden;try{localStorage.setItem("itcan-insights",STATE.ui.insightsHidden?"0":"1");}catch(e){}rerenderAll();});}

function firstNeg(arr){const i=arr.findIndex(v=>v!=null&&v<0);return i<0?null:i;}
function lowPoint(arr){let i=0;arr.forEach((v,j)=>{if(v<arr[i])i=j;});return i;}
function ptsChip(v,suffix){if(v==null||isNaN(v))return'<span class="chip n">—</span>';const p=v*100;return`<span class="chip ${Math.abs(p)<0.05?"n":(p>=0?"g":"r")}">${p>=0?"▲":"▼"} ${Math.abs(p).toFixed(1)} pts${suffix||""}</span>`;}
function opNetSeries(A,la){const finRows=(A.finLines||[]);const repay=A.loanRepay?split(A.loanRepay,la).actual.map(v=>v==null?0:Math.abs(v)):new Array(12).fill(0);const net=A.net?split(A.net,la).actual:new Array(12).fill(null);
  return net.map((v,m)=>v==null?null:v-finRows.reduce((s,r)=>s+(r.f[m]||0),0)+(repay[m]||0));}
function lockedTable3(kind,ent,scens){const metrics=kind==="pnl"?PNL_METRICS:[{k:"inflow",label:"Total inflows"},{k:"opsIn",label:"of which operations"},{k:"outflow",label:"Total outflows"},{k:"loanRepay",label:"of which loan instalments"},{k:"vcIn",label:"VC in"},{k:"net",label:"Net cashflow"},{k:"opening",label:"Opening balance"},{k:"closing",label:"Closing balance"}];
  const tot=k=>/^(net|closing|gp|totExp|inflow|outflow)$/.test(k);
  return`<div class="twrap"><table><thead><tr><th>Line</th>${MONTHS_S.map(m=>`<th class="mo-f">${m}</th>`).join("")}<th>FY</th></tr></thead><tbody>${scens.map(sc=>{const B=LOCKED[kind][sc]&&LOCKED[kind][sc][ent];if(!B)return"";return`<tr class="sect"><td colspan="14">${sc}</td></tr>`+metrics.filter(m=>B[m.k]&&Array.isArray(B[m.k])).map(m=>`<tr class="${tot(m.k)?"subtot":""}"><td>${m.label}</td>${B[m.k].map(v=>`<td class="fct ${v!=null&&v<0?"unf":""}">${moneyPlain(v)}</td>`).join("")}<td>${m.k==="opening"?moneyPlain(B[m.k][0]):m.k==="closing"?moneyPlain(B[m.k][11]):moneyPlain(sum(B[m.k]))}</td></tr>`).join("");}).join("")}</tbody></table></div>`;}
function renderPlanPnl3(el,ent,view){const Y=STATE.year,EN=ENT_LABEL[ent];const R=LOCKED.pnl.realistic[ent],T=LOCKED.pnl.target[ent];const s=k=>({r:sum(R[k]||[]),t:sum(T[k]||[])});const rev=s("sales"),gp=s("gp"),ex=s("totExp"),net=s("net");
  el.innerHTML=`<div class="hrow"><div><h1>${EN} P&amp;L · ${Y} plan</h1><div class="psub"><span class="chip b">■ Realistic</span> <span class="chip p">— Target</span>${view!=="cockpit"?' <span class="chip n">variance needs booked '+Y+' months</span>':""}</div></div></div>`+planBanner()+`
  <div class="grid"><div class="col12"><div class="ktiles">
    ${kpiTile("Revenue · FY",money(rev.r),deltaChip(rev.r-rev.t,true)+' <span class="chip n">vs Target plan '+fK(rev.t)+'</span>',"sp-pp1","realistic")}
    ${kpiTile("Gross profit · FY",money(gp.r),ptsChip(gp.r/rev.r-gp.t/rev.t," margin vs Target plan"),"sp-pp2","margin "+pct(gp.r/rev.r,1))}
    ${kpiTile("Total expenses · FY",money(ex.r),costChip(ex.r,ex.t),"sp-pp3","target carries "+fK(ex.t-ex.r)+" more")}
    ${kpiTile("Net earnings · FY",`<span class="${signCls(net.r)}">${money(net.r)}</span>`,deltaChip(net.r-net.t,true)+' <span class="chip n">vs Target plan '+fK(net.t)+'</span>',"sp-pp4","first profitable month "+(i=>i<0?"none":MONTHS_S[i])(R.net.findIndex(v=>v>0)))}
  </div></div>
  <div class="card p0 col7"><div class="chd"><div class="eyebrow">${EN} P&amp;L</div><div class="ctitle">Revenue and net earnings — realistic vs target</div></div><div class="chartbox"><canvas id="ch-pp1"></canvas></div></div>
  <div class="card p0 col5"><div class="chd"><div class="eyebrow">Composition</div><div class="ctitle">Cost of sales + opex vs revenue · realistic</div></div><div class="chartbox"><canvas id="ch-pp2"></canvas></div></div>
  <div class="card p0 col12"><div class="chd"><div class="eyebrow">Locked plan</div><div class="ctitle">Every tracked line · realistic and target · ${curLabel()}</div></div>${lockedTable3("pnl",ent,["realistic","target"])}</div></div>`;
  sparkline("sp-pp1",R.sales,cssVar("--blue"));sparkline("sp-pp2",R.gp,cssVar("--green"));sparkline("sp-pp3",R.totExp,cssVar("--red"));sparkline("sp-pp4",cumFill(R.net),cssVar("--brand"));
  mkChart("ch-pp1",{type:"bar",data:{labels:MONTHS_S,datasets:[{label:"Revenue · realistic",data:R.sales,backgroundColor:cssVar("--brand"),borderRadius:4,order:5},{label:"Revenue · target",data:T.sales,type:"line",borderColor:cssVar("--target"),borderDash:[5,4],borderWidth:2,pointRadius:0,tension:.25,order:2},{label:"Net · realistic",data:R.net,type:"line",borderColor:cssVar("--ink"),borderWidth:2,pointRadius:2,tension:.25,order:1},{label:"Net · target",data:T.net,type:"line",borderColor:cssVar("--target"),borderWidth:1.5,pointRadius:0,tension:.25,order:3}]},options:baseOpts({scales:{y:{beginAtZero:false}}}),plugins:[zeroLinePlugin()]});
  mkChart("ch-pp2",{type:"bar",data:{labels:MONTHS_S,datasets:[{label:"Cost of sales",data:R.cos,backgroundColor:cssVar("--ink"),stack:"c",borderRadius:2},{label:"Opex",data:R.totExp,backgroundColor:cssVar("--grey-bar"),stack:"c",borderRadius:2},{label:"Revenue",data:R.sales,type:"line",borderColor:cssVar("--blue"),borderWidth:2,pointRadius:0,tension:.25}]},options:baseOpts({scales:{x:{stacked:true},y:{stacked:true}}})});}
function insightsVariance(rows,ent,scen,isCash){const out=[];const live=rows.filter(r=>r.varY!=null);if(!live.length)return out;
  const fav=live.filter(r=>r.fav).sort((x,y)=>Math.abs(y.varY)-Math.abs(x.varY)),unf=live.filter(r=>!r.fav).sort((x,y)=>Math.abs(y.varY)-Math.abs(x.varY));
  const head=live.filter(r=>r.m.headline||isCash);const score=head.filter(r=>r.fav).length;
  out.push(ins(score>=head.length/2?"good":"bad",`${ENT_LABEL[ent]} · ${score} of ${head.length} headline lines favourable vs ${scen}`,`${fav.length?"Favourable: "+fav.slice(0,3).map(r=>`${r.m.label} ${fK(Math.abs(r.varY))}`).join(", ")+".":""} ${unf.length?"Unfavourable: "+unf.slice(0,3).map(r=>`${r.m.label} ${fK(Math.abs(r.varY))}`).join(", ")+".":""}`));
  const big=live.sort((x,y)=>Math.abs(y.varP||0)-Math.abs(x.varP||0))[0];if(big&&big.varP!=null)out.push(ins(big.fav?"good":"bad",`Largest relative swing · ${big.m.label} ${pctS(big.varP)}`,`${moneyPlain(big.ytdA)} Actual vs ${moneyPlain(big.ytdB)} baseline.`));
  return out;}
