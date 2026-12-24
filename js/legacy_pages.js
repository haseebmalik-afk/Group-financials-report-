/* legacy_pages.js — VC Investment and Company Loans pages, restored from v5 (24 Dec 2026). Read the Investment Summary tab and data/loans.json. */
function qKey(q){const m=q.match(/Q([1-4]) (\d{4})/);return m?parseInt(m[2],10)*4+parseInt(m[1],10)-1:0;}
function qShort(q){return q.replace(" 20","'");}
function parseUsage(usage,amount){
  if(!usage)return[];const s=String(usage).replace(/\s+/g," ").trim();const parts=s.split(/,/);const out=[];
  const years=s.match(/20\d\d/g);const defaultYear=years?years[years.length-1]:null;
  parts.forEach(p=>{const qm=p.match(/Q\s*([1-4])/i);if(!qm)return;const yq=p.match(/20\d\d/);const am=p.match(/([\d.]+)\s*[Kk]/);
    out.push({q:"Q"+qm[1]+" "+(yq?yq[0]:(defaultYear||"")),amt:am?Math.round(parseFloat(am[1])*1000):null});});
  if(out.length===1&&out[0].amt==null)out[0].amt=amount;
  if(out.length>1){const known=out.reduce((a,o)=>a+(o.amt||0),0);const un=out.filter(o=>o.amt==null);if(un.length&&amount!=null)un.forEach(o=>o.amt=(amount-known)/un.length);}
  return out;}
function tidy(v){if(v==null)return v;const r=Math.round(v/500)*500;return Math.abs(v-r)<=10?r:v;}
function readInvestors(){
  const h=STATE.health.cf_invest;const raw=h&&h.raw;if(!raw)return null;let hdrIdx=-1;raw.forEach((r,i)=>{if(hdrIdx<0&&r.some(c=>/investor name/i.test(c)))hdrIdx=i;});
  const investors=[];if(hdrIdx>=0){for(let i=hdrIdx+1;i<raw.length;i++){const r=raw[i];const name=String(r[0]||"").trim();if(!name)continue;if(/^total/i.test(name))break;
    investors.push({name,amount:num(r[1]),status:String(r[2]||"").trim(),usage:String(r[3]||"").trim(),deploy:num(r[4])});}}
  investors.forEach(v=>{v.cancelled=/cancel/i.test(v.status);v.received=/transferred|received/i.test(v.status);v.alloc=parseUsage(v.usage,v.amount);
    /* walk the reported deployment % through the allocation in quarter order: done / part / none */
    let rem=(v.deploy!=null&&v.amount!=null)?v.amount*(v.deploy/100):0;
    v.alloc.sort((a,b)=>qKey(a.q)-qKey(b.q)).forEach(a=>{if(!a.amt){a.state="none";a.done=0;return;}
      if(rem>=a.amt-1){a.state="done";a.done=a.amt;rem-=a.amt;}else if(rem>=1000){a.state="part";a.done=rem;rem=0;}else{a.state="none";a.done=0;rem=0;}});});
  let sheetTotal=null;raw.forEach(r=>{if(/^total/i.test(String(r[0]||"").trim())&&num(r[1])!=null)sheetTotal=num(r[1]);});investors.sheetTotal=sheetTotal;
  /* quarter axis = every quarter mentioned in column D, in order */
  const qs=new Set();investors.forEach(v=>v.alloc.forEach(a=>{if(/\d{4}/.test(a.q))qs.add(a.q);}));
  investors.quarters=[...qs].sort((a,b)=>qKey(a)-qKey(b));
  return investors;}
function vcCash2026(){const A=STATE.A.cf_group;if(!A||!A.vcLines||!A.vcLines.length)return null;const la=CONFIG.LAST_ACTUAL.cash;return sum(A.vcLines.map(r=>sum(r.f,0,la)||0));}
function vcCashForecast(){const A=STATE.A.cf_group;if(!A||!A.vcLines||!A.vcLines.length)return null;const la=CONFIG.LAST_ACTUAL.cash;const months=[];let tot=0;A.vcLines.forEach(r=>{for(let m=la+1;m<12;m++)if(r.f[m]){tot+=r.f[m];if(!months.includes(MONTHS_S[m]))months.push(MONTHS_S[m]);}});return{tot,months};}
function qCell(a,q){
  if(!a||!a.amt)return`<span class="qcell"></span>`;
  if(a.state==="done")return`<span class="qcell has done" title="${q}: $${Math.round(a.amt).toLocaleString()} deployed">${fKraw(a.amt)}</span>`;
  if(a.state==="part"){const left=a.amt-a.done;return`<span class="qcell has part" title="${q}: $${Math.round(a.done).toLocaleString()} deployed of $${Math.round(a.amt).toLocaleString()}">${fKraw(a.done)}<small>/${fKraw(a.amt)}</small></span>`;}
  return`<span class="qcell has next" title="${q}: $${Math.round(a.amt).toLocaleString()} planned, not yet deployed">${fKraw(a.amt)}</span>`;}
function qStrip(v,QUARTERS){
  /* an investor whose allocation is split across the quarter boundary (e.g. 65% deployed in Q4'26, 35% in Q1'27) gets the
     deployed slice green in the earlier quarter and the remainder dashed in the next, so the strip reads as the plan does */
  return`<span class="qstrip" style="grid-template-columns:repeat(${QUARTERS.length},52px)">${QUARTERS.map(q=>qCell(v.alloc.find(x=>x.q===q),q)).join("")}</span>`;}
function renderVC(){
  const el=document.getElementById("pg-vc");const investors=readInvestors();
  if(!investors){el.innerHTML=missingNote("VC Investment","cf_invest");return;}
  const QUARTERS=investors.quarters;const YEAR=2026;
  const active=investors.filter(v=>!v.cancelled),cancelled=investors.filter(v=>v.cancelled),received=active.filter(v=>v.received);
  const totReceived=tidy(received.reduce((a,v)=>a+(v.amount||0),0));
  const headline=investors.sheetTotal!=null?investors.sheetTotal:totReceived;const totAED=headline*CONFIG.USD_AED;
  /* usage-plan aggregates */
  const byQ={};QUARTERS.forEach(q=>byQ[q]={});active.forEach(v=>v.alloc.forEach(a=>{if(byQ[a.q])byQ[a.q][v.name]=(byQ[a.q][v.name]||0)+(a.amt||0);}));
  const qTotal=q=>Object.values(byQ[q]||{}).reduce((s,v)=>s+v,0);
  const allocTot=tidy(QUARTERS.reduce((s,q)=>s+qTotal(q),0));
  const committedYear=tidy(QUARTERS.filter(q=>parseInt(q.slice(-4),10)<=YEAR).reduce((s,q)=>s+qTotal(q),0));
  const deployedByStatus=active.reduce((s,v)=>s+((v.deploy!=null&&v.amount!=null)?v.amount*(v.deploy/100):0),0);const freeFunds=tidy(headline-deployedByStatus);
  const nextQ=CONFIG.NEXT_Q;const nextQPlan=Math.round(qTotal(nextQ)/100)*100;const nextQWho=Object.entries(byQ[nextQ]||{}).filter(([,v])=>v>0).map(([n,v])=>`${n} ${fKraw(v)}`);
  const deployedPlan=tidy(active.reduce((s,v)=>s+v.alloc.reduce((t,a)=>t+(a.done||0),0),0));
  const palette=[cssVar("--brand"),cssVar("--ink"),cssVar("--blue"),cssVar("--target"),cssVar("--teal"),cssVar("--brand-mid"),cssVar("--blue-mid"),cssVar("--grey-bar"),"#B08968","#5B8C5A"];
  el.innerHTML=`
  <div class="hrow"><div><h1>VC Investment</h1><div class="psub">Investment Summary · live · USD (AED at ${CONFIG.USD_AED} peg)</div></div></div>
  <div class="grid">
    <div class="col12"><div class="ktiles">
      ${kpiTile("Total VC raised (received)",money(headline,"$"),`<span class="chip g">${received.length} of ${active.length} active investors</span>`,"",`≈ ${money(totAED)}`)}
      ${kpiTile("Committed · to end "+YEAR,money(committedYear,"$"),cancelled.length?`<span class="chip n">${cancelled.length} cancelled excluded</span>`:"","",`all usage allocated to quarters up to Q4 ${YEAR}`,'Sum of every quarterly allocation in the Investment Summary usage column dated '+YEAR+' or earlier (Q4 2025 included). Allocations to later years are excluded.')}
      ${kpiTile("Free funds",money(freeFunds,"$"),`<span class="chip ${freeFunds>0?'b':'n'}">not yet deployed</span>`,"",`raised ${money(headline,"$")} − deployed ${money(tidy(deployedByStatus),"$")}`,'Total raised minus funds deployed per the Deployment Status column (a 65%-deployed ticket contributes its remaining 35%). Tickets with no status count as fully free.')}
      ${kpiTile("Planned · "+nextQ,money(nextQPlan,"$"),nextQWho.length?`<span class="chip o">${nextQWho.join(" · ")}</span>`:'<span class="chip n">nothing planned</span>',"","",'Everything the usage column allocates to '+nextQ+', deployed or not.')}
    </div></div>
    <div class="card p0 col7"><div class="chd"><div class="eyebrow">Deployment plan</div><div class="ctitle">Capital allocated by quarter, stacked by investor</div><div class="csub">${nextQ} highlighted as current quarter.</div></div><div class="chartbox"><canvas id="ch-vcq"></canvas></div></div>
    <div class="card p0 col5"><div class="chd"><div class="eyebrow">Who invested</div><div class="ctitle">Ticket sizes</div></div><div class="chartbox"><canvas id="ch-vcw"></canvas></div></div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Register</div><div class="ctitle">Investor by investor · quarterly allocation</div><div class="csub">Green = deployed · orange = partly deployed (deployed / planned) · dashed = planned, not yet deployed.</div></div>
      <div class="twrap"><table id="tbl-vc"></table></div></div>
  </div>`;
  const names=[...active].sort((a,b)=>(b.amount||0)-(a.amount||0)).map(v=>v.name);
  mkChart("ch-vcq",{type:"bar",data:{labels:QUARTERS,datasets:names.map((n,i)=>({label:n,data:QUARTERS.map(q=>byQ[q][n]||null),backgroundColor:palette[i%palette.length],stack:"q",borderRadius:3}))},
    options:baseOpts({plugins:{tooltip:deepMerge(tip(v=>"$"+Math.round(v).toLocaleString()),{filter:item=>item.parsed.y!=null&&item.parsed.y>0,callbacks:{footer:items=>"Quarter total: $"+Math.round(items.reduce((s,i)=>s+(i.parsed.y||0),0)).toLocaleString()}})},scales:{x:{stacked:true,ticks:{color:QUARTERS.map(q=>q===nextQ?cssVar("--brand"):cssVar("--muted"))}},y:{stacked:true,ticks:{callback:v=>"$"+fKraw(v)}}}})});
  const sorted=[...active].sort((a,b)=>(b.amount||0)-(a.amount||0));
  mkChart("ch-vcw",{type:"bar",data:{labels:sorted.map(v=>v.name),datasets:[{label:"Ticket",data:sorted.map(v=>v.amount),backgroundColor:sorted.map(v=>v.received?cssVar("--brand"):cssVar("--grey-bar")),borderRadius:5}]},
    options:hOpts({plugins:{legend:{display:false},tooltip:tip(v=>"$"+Math.round(v).toLocaleString())},scales:{x:{ticks:{callback:v=>"$"+fKraw(v)}}}})});
  const qhead=`<span class="qhead" style="grid-template-columns:repeat(${QUARTERS.length},52px)">${QUARTERS.map(q=>`<span${q===nextQ?' style="color:var(--brand)"':''}>${qShort(q)}</span>`).join("")}</span>`;
  document.getElementById("tbl-vc").innerHTML=`<thead><tr><th>Investor</th><th>Amount</th><th style="text-align:left">Status</th><th style="text-align:left">${qhead}</th><th>Deployed</th></tr></thead><tbody>`+
    investors.map(v=>{const st=v.cancelled?'<span class="chip r">Cancelled</span>':(v.received?'<span class="chip g">Received</span>':`<span class="chip n">${esc(v.status||"—")}</span>`);
      const dp=v.deploy==null?'<span class="chip n">—</span>':(v.deploy>=100?'<span class="chip g">100%</span>':`<span class="chip o">${v.deploy}%</span>`);
      return`<tr${v.cancelled?' class="muted"':''}><td>${esc(v.name)}</td><td class="tnum">${v.amount!=null?"$"+Math.round(v.amount).toLocaleString():"—"}</td><td style="text-align:left">${st}</td><td style="text-align:left">${v.cancelled?'<span class="chip n">—</span>':qStrip(v,QUARTERS)}</td><td>${dp}</td></tr>`;}).join("")+
    (()=>{const qTot=QUARTERS.map(qTotal);
      const strip=`<span class="qstrip" style="grid-template-columns:repeat(${QUARTERS.length},52px)">${qTot.map((v,i)=>`<span class="qcell ${v?'has':''}" style="${v?'background:rgba(255,255,255,.14);color:#fff':'background:rgba(255,255,255,.06)'}" title="${QUARTERS[i]}: $${Math.round(v).toLocaleString()}">${v?fKraw(v):""}</span>`).join("")}</span>`;
      return`<tr class="band"><td>Total (active) · ${active.length} investors</td><td class="tnum">$${Math.round(headline).toLocaleString()}</td><td style="text-align:left"><span class="chip g">$${Math.round(totReceived).toLocaleString()} received</span></td><td style="text-align:left">${strip}<div style="font-size:.7rem;font-weight:600;margin-top:4px">${QUARTERS.map((q,i)=>qShort(q)+" "+fKraw(qTot[i])).join(" · ")}</div><div style="font-size:.66rem;font-weight:500;opacity:.8;margin-top:2px">allocated $${Math.round(allocTot).toLocaleString()} · free (undeployed) $${Math.round(freeFunds).toLocaleString()}</div></td><td><span class="chip g">$${Math.round(deployedPlan).toLocaleString()} deployed</span></td></tr></tbody>`;})();
  mountInsights(el,insightsVC(active,received,headline,committedYear,allocTot,freeFunds,nextQ,nextQPlan,deployedPlan));}

/* ================================================================
   PAGE: FUNDING SCENARIOS
   ================================================================ */
var LENDER_COLORS={"RAK Bank":"#1F2937","Mashreq":"#7F9CC4","CBD":"#2E7D8C","FlapKap":"#B7791F","Beehive":"#4A6FA5"};
function lcol(l){return LENDER_COLORS[l]||"#98A2B3";}
function ymd(s){const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d);}
function todayStr(){const t=new Date();return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");}
function balanceAt(f,dateStr){if(!f.schedule.length)return 0;if(dateStr<f.start)return 0;let b=f.principal;for(const s of f.schedule){if(s.d<=dateStr)b=s.bal;else break;}return b;}
function loanStats(year){const L=LOANS.facilities;const active=L.filter(f=>f.status==="active");const today=todayStr();const yS=year+"-01-01",yE=year+"-12-31";const inY=s=>s.d>=yS&&s.d<=yE;
  const outstandingNow=active.reduce((s,f)=>s+balanceAt(f,today),0);const activeNow=active.filter(f=>balanceAt(f,today)>0.5).length;
  const outstandingYE=active.reduce((s,f)=>s+balanceAt(f,yE),0),outstandingYS=active.reduce((s,f)=>s+balanceAt(f,(year-1)+"-12-31"),0);
  const interestYear=active.reduce((s,f)=>s+f.schedule.filter(inY).reduce((a,x)=>a+x.int,0),0);const principalYear=active.reduce((s,f)=>s+f.schedule.filter(inY).reduce((a,x)=>a+x.prin,0),0);const serviceYear=interestYear+principalYear;
  const ending=active.filter(f=>f.end>=yS&&f.end<=yE).sort((a,b)=>a.end<b.end?-1:1);
  const monthly=MONTHS_S.map((_,m)=>{const ms=year+"-"+String(m+1).padStart(2,"0");const rows=active.map(f=>f.schedule.filter(s=>s.d.slice(0,7)===ms));return{int:rows.reduce((a,r)=>a+r.reduce((x,y)=>x+y.int,0),0),prin:rows.reduce((a,r)=>a+r.reduce((x,y)=>x+y.prin,0),0),bal:active.map(f=>balanceAt(f,ms+"-31"))};});
  return{active,activeNow,outstandingNow,outstandingYE,outstandingYS,interestYear,principalYear,serviceYear,ending,monthly,today};}
function fmtDS(s){if(!s)return"—";return ymd(s).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});}
function monthsLeft(f,today){if(f.end<today)return 0;return f.schedule.filter(s=>s.d>today).length;}
function monthIndex(s){const[y,m]=s.split("-").map(Number);return y*12+(m-1);}
function renderLoans(){
  const el=document.getElementById("pg-loans");const year=STATE.ui.loanYear;const S=loanStats(year);const closed=LOANS.facilities.filter(f=>f.status==="closed");const active=S.active;const today=S.today;const lenders=[...new Set(active.map(f=>f.lender))];
  const t0=Math.min(...active.map(f=>monthIndex(f.start))),t1=Math.max(...active.map(f=>monthIndex(f.end)))+1;const span=t1-t0;const px=s=>((monthIndex(s)-t0)/span*100);const todayPx=((monthIndex(today)+(parseInt(today.slice(8),10)-1)/31-t0)/span*100);
  const yrs=[];for(let y=Math.floor(t0/12);y<=Math.floor((t1-1)/12);y++)yrs.push(y);
  const allIn=active.reduce((s,f)=>s+f.totalInterest+f.fees,0),allP=active.reduce((s,f)=>s+f.principal,0);const lastEnd=active.map(f=>f.end).sort().slice(-1)[0];
  const next30=(()=>{const t=new Date();const lim=new Date(t.getFullYear(),t.getMonth()+1,t.getDate());const ls=lim.getFullYear()+"-"+String(lim.getMonth()+1).padStart(2,"0")+"-"+String(lim.getDate()).padStart(2,"0");let n=0,amt=0;active.forEach(f=>f.schedule.forEach(s=>{if(s.d>today&&s.d<=ls){n++;amt+=s.pay;}}));return{n,amt};})();
  const lanes=active.slice().sort((a,b)=>a.start<b.start?-1:1).map(f=>{const bal=balanceAt(f,today);const rep=f.principal-bal;const paidN=f.schedule.filter(s=>s.d<=today).length;const l=px(f.start),r=px(f.end);const w=r-l;const repW=w*(rep/f.principal);
    const tipT=`${f.name} — repaid ${moneyPlain(rep)} (${paidN} of ${f.schedule.length}); remaining ${moneyPlain(bal)}; ${fmtDS(f.start)} → ${fmtDS(f.end)}`;
    return`<div class="lane"><div><b>${esc(f.name)}</b><div class="csub">${esc(f.lender)} · ${esc(f.kind)} · ${fK(f.principal)} · ${moneyPlain(f.emi)}/mo · ${f.rate!=null?pct(f.rate,f.rate<0.2?2:1):"—"}</div>${f.note?`<div class="csub" style="margin-top:3px">${esc(f.note)}</div>`:""}</div>
      <div class="gbar"><i style="left:${l.toFixed(2)}%;width:${repW.toFixed(2)}%" title="${esc(tipT)}"></i><b style="left:${(l+repW).toFixed(2)}%;width:${(w-repW).toFixed(2)}%" title="${esc(tipT)}"></b><span style="left:calc(${l.toFixed(2)}% + 8px)">${fK(rep)} ${w>14?"repaid ":""}· ${paidN}/${f.schedule.length}</span><em style="left:${todayPx.toFixed(2)}%"></em></div>
      <div class="csub" style="text-align:right"><b style="color:var(--ink)">${fK(bal)}</b> left · ends ${fmtDS(f.end).replace(/^\d+ /,"")}</div></div>`;}).join("");
  const tbl=`<div class="twrap"><table><thead><tr><th>Facility</th><th>Type</th><th>Principal</th><th>Rate</th><th>Monthly</th><th>Start</th><th>Ends</th><th>Left</th><th>Outstanding</th><th>Interest · total</th><th>Fees</th></tr></thead><tbody>
    ${active.map(f=>{const bal=balanceAt(f,today);const ml=monthsLeft(f,today);return`<tr data-l="${f.id}" style="cursor:pointer"><td><span class="sw" style="background:${lcol(f.lender)};margin-right:6px"></span>${esc(f.name)}</td><td style="text-align:left">${esc(f.kind)}</td><td>${moneyPlain(f.principal)}</td><td title="${esc(f.rateNote||"")}">${f.rate!=null?pct(f.rate,f.rate<0.2?2:1):"—"}</td><td>${moneyPlain(f.emi)}</td><td>${fmtDS(f.start)}</td><td>${fmtDS(f.end)}</td><td>${ml} mo</td><td class="${bal>0?"":"fav"}"><b>${moneyPlain(bal)}</b></td><td>${moneyPlain(f.totalInterest)}</td><td title="${esc(f.feeNote||"")}">${moneyPlain(f.fees)}</td></tr>
      <tr class="sched" id="sch-${f.id}" style="display:none"><td colspan="11" style="padding:0;white-space:normal;position:static"><div style="padding:10px 18px 14px;background:var(--line2)"><div class="eyebrow">Schedule · ${esc(f.name)} · ${f.schedule.length} instalments${f.rateNote?" · "+esc(f.rateNote):""}</div><div style="max-height:300px;overflow:auto;margin-top:8px"><table><thead><tr><th>#</th><th>Date</th><th>Instalment</th><th>Interest</th><th>Principal</th><th>Outstanding</th></tr></thead><tbody>${f.schedule.map((s,i)=>`<tr class="${s.d<=today?"":"muted"}"><td>${i+1}</td><td>${fmtDS(s.d)}${s.d<=today?"":' <span class="chip n">due</span>'}</td><td>${moneyPlain(s.pay)}</td><td>${moneyPlain(s.int)}</td><td>${moneyPlain(s.prin)}</td><td>${moneyPlain(s.bal)}</td></tr>`).join("")}</tbody></table></div></div></td></tr>`;}).join("")}
    <tr class="subtot"><td>Total · active</td><td></td><td>${moneyPlain(allP)}</td><td></td><td>${moneyPlain(active.filter(f=>balanceAt(f,today)>0.5).reduce((s,f)=>s+f.emi,0))}</td><td></td><td></td><td></td><td>${moneyPlain(S.outstandingNow)}</td><td>${moneyPlain(active.reduce((s,f)=>s+f.totalInterest,0))}</td><td>${moneyPlain(active.reduce((s,f)=>s+f.fees,0))}</td></tr></tbody></table></div>`;
  el.innerHTML=barRow([seg("Year",[2026,2027,2028].map(y=>({k:String(y),label:String(y)})),String(year),"lyear")])+`
  <div class="hrow"><div><h1>Company Loans · ${year}</h1><div class="psub">ITCAN FZ LLC · as at ${fmtDS(today)} · schedules embedded from <b>Loan schedule.xlsx</b> · ${curLabel()}${STATE.cur==="USD"?" at "+CONFIG.USD_AED:""}</div></div></div>
  <div class="grid">
    <div class="col12"><div class="ktiles">
      ${kpiTile("Outstanding today",money(S.outstandingNow),`<span class="chip n">${S.activeNow} facilities</span>`,"","principal still owed · "+fmtDS(today))}
      ${kpiTile("Next 30 days",money(next30.amt),`<span class="chip n">${next30.n} instalments due</span>`,"","")}
      ${kpiTile("Due in "+year,money(S.serviceYear),`<span class="chip n">${fK(S.principalYear)} principal</span> <span class="chip p">${fK(S.interestYear)} interest</span>`,"","")}
      ${kpiTile("Outstanding · end "+year,money(S.outstandingYE),deltaChip(S.outstandingYS-S.outstandingYE,true)+' <span class="chip n">net change vs start of '+year+'</span>',"","debt-free "+fmtDS(lastEnd).replace(/^\d+ /,"")+" if nothing new is signed")}
      ${kpiTile("Ending in "+year,String(S.ending.length),S.ending.length?S.ending.map(f=>`<span class="chip n">${esc(f.lender)} · ${fmtDS(f.end).replace(/^\d+ /,"")}</span>`).join(" "):'<span class="chip n">none</span>',"","all-in cost of active facilities "+pct(allIn/allP,1))}
    </div></div>
    <div class="card col12 gantt"><div class="eyebrow">Every facility on one time axis</div><div class="csub" style="margin-bottom:12px">dark = principal repaid so far · grey = still to pay · red line = today · hover a bar for the numbers</div>
      <div class="yr"><div></div><div class="scale">${yrs.map(y=>`<span style="left:${((y*12-t0)/span*100).toFixed(2)}%">${y}</span>`).join("")}</div><div></div></div>${lanes}</div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Debt service · ${year}</div><div class="ctitle">Instalments due each month — principal and interest</div></div><div class="chartbox short"><canvas id="ch-l1"></canvas></div></div>
    <div class="card p0 col6"><div class="chd"><div class="eyebrow">Outstanding · ${year}</div><div class="ctitle">Month-end principal by lender</div></div><div class="chartbox short"><canvas id="ch-l2"></canvas></div></div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Active facilities · ${active.length}</div><div class="ctitle">Click a row to open its schedule</div></div>${tbl}</div>
    <div class="card p0 col12"><div class="chd"><div class="eyebrow">Closed facilities · history</div><div class="ctitle">${closed.length} loans · ${fK(closed.reduce((s,f)=>s+f.principal,0))} borrowed · ${fK(closed.reduce((s,f)=>s+f.totalInterest,0))} interest paid</div></div><div class="twrap"><table><thead><tr><th>Facility</th><th>Principal</th><th>Interest paid</th><th>Fees</th><th>All-in cost</th><th>Start</th><th>Closed</th><th style="text-align:left">Note</th></tr></thead><tbody>${closed.map(f=>`<tr><td><span class="sw" style="background:${lcol(f.lender)};margin-right:6px"></span>${esc(f.name)}</td><td>${moneyPlain(f.principal)}</td><td>${moneyPlain(f.totalInterest)}</td><td>${moneyPlain(f.fees)}</td><td>${pct((f.totalInterest+f.fees)/f.principal,1)}</td><td>${fmtDS(f.start)}</td><td>${fmtDS(f.end)}</td><td style="text-align:left;white-space:normal">${esc(f.note||"")}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="col12"><div class="note"><b>How to read this page.</b> Schedules are copied from the loan workbook and embedded. Outstanding = principal still owed after the last instalment that has fallen due. FlapKap is receivables finance: 750,000 advanced, 820,878 repaid over six cheques; the 70,878 difference is treated as interest. Mashreq's sheet notes "ITCAN stops paying" from April 2026 — kept in the totals until confirmed. When a facility changes, send the updated workbook and the page is re-embedded.</div></div>
  </div>`;
  bindPills(el,"lyear",v=>{STATE.ui.loanYear=parseInt(v,10);renderLoans();});
  el.querySelectorAll("tr[data-l]").forEach(tr=>tr.addEventListener("click",()=>{const s=document.getElementById("sch-"+tr.getAttribute("data-l"));s.style.display=s.style.display==="none"?"table-row":"none";}));
  mkChart("ch-l1",{type:"bar",data:{labels:MONTHS_S,datasets:[{label:"Principal",data:S.monthly.map(m=>m.prin),backgroundColor:cssVar("--brand"),stack:"s",borderRadius:2},{label:"Interest",data:S.monthly.map(m=>m.int),backgroundColor:cssVar("--target"),stack:"s",borderRadius:2}]},options:baseOpts({scales:{x:{stacked:true},y:{stacked:true}}})});
  mkChart("ch-l2",{type:"bar",data:{labels:MONTHS_S,datasets:lenders.map(l=>({label:l,data:S.monthly.map(m=>active.reduce((s,f,i)=>s+(f.lender===l?m.bal[i]:0),0)),backgroundColor:lcol(l),stack:"b",borderRadius:2}))},options:baseOpts({scales:{x:{stacked:true},y:{stacked:true}}})});}

function insightsVC(active,received,headline,committedYear,allocTot,freeFunds,nextQ,nextQPlan,deployedPlan){const out=[];const rec=tidy(received.reduce((s,v)=>s+(v.amount||0),0));
  out.push(ins(rec>=headline?"good":"neutral",`$${Math.round(rec).toLocaleString()} of $${Math.round(headline).toLocaleString()} raised has landed`,rec>=headline?"Every active ticket is in the bank.":`${active.length-received.length} ticket(s) still outstanding.`));
  out.push(ins("neutral",`$${Math.round(deployedPlan).toLocaleString()} deployed against the usage plan`,`$${Math.round(committedYear).toLocaleString()} committed through end 2026; $${Math.round(nextQPlan).toLocaleString()} planned for ${nextQ}.`));
  out.push(ins(freeFunds>0?"good":"neutral",`$${Math.round(freeFunds).toLocaleString()} free funds`,freeFunds>0?`Raised but not yet deployed per the deployment status column.`:`The whole raise has been deployed.`));
  return out;}
