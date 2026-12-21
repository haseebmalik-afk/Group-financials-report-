/* core.js — CONFIG, CSV parsing, formatters, fetch layer, anchors, chart helpers, UI atoms, variance engine. Extracted from v5 (22 Dec 2026). */
/* ================================================================
   CONFIG — the only block you touch month to month
   ================================================================ */
const CONFIG = {
  // 0-based index of the LAST month with booked actuals (7 = August). Flip monthly.
  LAST_ACTUAL: { pnl: 7, cash: 7 },
  PNL_BASE:  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQfPFBUeCjHeO4nNYzCjakS9WH5PfBrM5N136EiwKKynrG38wbaT-2ReAvO6UuIA8Ue2CdkmJNtXmvl/pub",
  CASH_BASE: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQ_g4Q_5DS_AIsNAtS7RZ0esPY-ntwHLpm1rJ1m1zY8tMcYrXFmb2xj_UaY1ov88Yc235VHdUSHLozg/pub",
  TABS: {
    pnl_group: { base:"pnl",  gid:"2082897314", label:"P&L · Live (Group) 23M" },
    pnl_cpx:   { base:"pnl",  gid:"312525118",  label:"P&L · Live (ITCAN+CPX/MARS)" },
    pnl_moon:  { base:"pnl",  gid:"1487839714", label:"P&L · Live Moontech" },
    cf_invest: { base:"cash", gid:"1232387704", label:"Cashflow · Investment Summary", plain:true },
    cf_group:  { base:"cash", gid:"1922464043", label:"Cashflow · (Group) Live" },
    cf_moon:   { base:"cash", gid:"888714563",  label:"Cashflow · Moontech Live" },
    cf_cpx:    { base:"cash", gid:"1796161324", label:"Cashflow · (ITCAN+CPX) Live" }
  },
  USD_AED: 3.6725,
  NEXT_Q: "Q4 2026"
};

/* ================================================================
   ENGINE — CSV + tab parsing
   ================================================================ */
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTHS_S=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function parseCSV(text){
  const rows=[];let row=[],cur="",inQ=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(inQ){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++;}else inQ=false;}else cur+=c;}
    else{if(c==='"')inQ=true;else if(c===','){row.push(cur);cur="";}else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur="";}else if(c==='\r'){}else cur+=c;}}
  if(cur.length||row.length){row.push(cur);rows.push(row);}return rows;}
function num(s){if(s==null)return null;s=String(s).trim();if(s===""||s==="-")return null;let neg=false;
  if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1);}s=s.replace(/[$,\s%]/g,"").replace(/AED/gi,"");if(s===""||s==="-")return null;
  const v=parseFloat(s);if(isNaN(v))return null;return neg?-v:v;}
function isPctRow(cells){let p=0,n=0;cells.forEach(c=>{c=String(c).trim();if(c){n++;if(c.endsWith("%"))p++;}});return n>0&&p/n>0.6;}
/* month detection: "January", "Jan", "Jan-26", "January 2026", "1/1/2026", "2026-01-01", "01/2026" */
function monthOf(cell){
  const t=String(cell).trim();if(!t)return -1;
  const low=t.toLowerCase();
  let mi=MONTHS.findIndex(m=>m.toLowerCase()===low);if(mi>=0)return mi;
  const w=low.match(/^([a-z]{3,9})[\s\-\/,']*(\d{2,4})?$/);
  if(w){mi=MONTHS.findIndex(m=>m.toLowerCase().startsWith(w[1].slice(0,3))&&(w[1].length<=3||m.toLowerCase().startsWith(w[1])));if(mi>=0)return mi;}
  let d=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(d)return parseInt(d[2],10)-1;
  d=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);if(d)return parseInt(d[1],10)-1; // m/d/y (Google default)
  d=t.match(/^(\d{1,2})\/(\d{4})$/);if(d)return parseInt(d[1],10)-1;
  return -1;}
function findMonthHeader(rows){
  for(let r=0;r<Math.min(rows.length,15);r++){const cols={};(rows[r]||[]).forEach((c,i)=>{const mi=monthOf(c);if(mi>=0&&cols[i]==null)cols[i]=mi;});
    const uniq=new Set(Object.values(cols));if(uniq.size>=6)return{rowIdx:r,cols};}
  return null;}
function parseFinTab(rows){
  const hdr=findMonthHeader(rows);if(!hdr)return{error:"No month header row found",rows:[],layout:"?"};
  const monthCols=hdr.cols;const colIdxs=Object.keys(monthCols).map(Number).sort((a,b)=>a-b);
  let paired=false;const sub=(rows[hdr.rowIdx+1]||[]).map(c=>String(c).trim().toLowerCase());
  if(sub.includes("forecast")&&sub.includes("actual"))paired=true;
  const dataStart=hdr.rowIdx+(paired?2:1);const out=[];
  for(let r=dataStart;r<rows.length;r++){const cells=rows[r]||[];const label=String(cells[0]||"").replace(/\s+/g," ").trim();if(!label)continue;
    const pct=isPctRow(cells.slice(1));const f=new Array(12).fill(null),a=new Array(12).fill(null);
    colIdxs.forEach(ci=>{const mi=monthCols[ci];if(paired){f[mi]=num(cells[ci]);a[mi]=num(cells[ci+1]);}else{f[mi]=num(cells[ci]);}});
    out.push({label,f,a,pct,rowIdx:r});}
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  return{layout:paired?"paired":"single",rows:out,hdrRow:hdr.rowIdx,
    find(label,after){const t=norm(label);const s=after?out.indexOf(after)+1:0;for(let i=s;i<out.length;i++)if(norm(out[i].label)===t)return out[i];return null;},
    findContains(frag,after,before){const t=norm(frag);const s=after?out.indexOf(after)+1:0;const e=before?out.indexOf(before):out.length;for(let i=s;i<e;i++)if(norm(out[i].label).includes(t))return out[i];return null;},
    findStarts(frag,after){const t=norm(frag);const s=after?out.indexOf(after)+1:0;for(let i=s;i<out.length;i++)if(norm(out[i].label).startsWith(t))return out[i];return null;},
    findAny(frags,after,before){for(const fr of frags){const r=this.findContains(fr,after,before);if(r)return r;}return null;},
    between(a,b){const i=out.indexOf(a),j=out.indexOf(b);if(i<0||j<0||j<=i)return[];return out.slice(i+1,j);}};}
/* split a single-column live row into actual (≤la) and live-forward (>la) */
function split(row,la){const actual=new Array(12).fill(null),fwd=new Array(12).fill(null),display=new Array(12).fill(null);
  if(!row)return{actual,fwd,display};
  for(let m=0;m<12;m++){const v=row.f[m];display[m]=v;if(m<=la)actual[m]=v;else fwd[m]=v;}return{actual,fwd,display};}
function sum(arr,from=0,to=11){let s=0,any=false;for(let i=from;i<=to;i++){if(arr&&arr[i]!=null){s+=arr[i];any=true;}}return any?s:null;}
function cum(arr){let s=0;return arr.map(v=>(v==null?null:(s+=v)));}
function cumFill(arr){let s=0;return arr.map(v=>s+=(v||0));}

/* period window: mode ytd|quarter|month; idx = month (0-11) or quarter (0-3) */
function win(la){const p=STATE.period;let from=0,to=la,label="YTD";
  if(p.mode==="month"){from=to=Math.min(p.idx,la);label=MONTHS_S[from];}
  else if(p.mode==="quarter"){from=p.idx*3;to=Math.min(from+2,la);label="Q"+(p.idx+1);}
  const toA=Math.min(to,la);return{from,to,toA,label,months:toA-from+1,isYTD:p.mode==="ytd"};}
function dim(colorArr,W){return colorArr.map((c,i)=>(i>=W.from&&i<=W.to)?c:c+"55");}

/* ================================================================
   FORMATTERS
   ================================================================ */
function curLabel(){return STATE.cur==="USD"?"$":"AED";}
function cv(v){return (v==null||isNaN(v))?v:(STATE.cur==="USD"?v/CONFIG.USD_AED:v);}   /* AED → display currency */
function money(v,cur){if(v==null||isNaN(v))return"—";const x=cur?v:cv(v);const s=(cur||curLabel())+" "+Math.round(Math.abs(x)).toLocaleString("en-US");return x<0?"-"+s:s;}
function moneyPlain(v){if(v==null||isNaN(v))return"—";const x=cv(v);const s=Math.round(Math.abs(x)).toLocaleString("en-US");return x<0?"("+s+")":s;}
function fKraw(v){if(v==null||isNaN(v))return"—";const a=Math.abs(v),sg=v<0?"-":"";if(a>=1e6)return sg+(a/1e6).toFixed(1)+"M";if(a>=1e3)return sg+(a/1e3).toFixed(0)+"K";return sg+Math.round(a);}
function fK(v){return fKraw(cv(v));}
function pct(v,d=0){return(v==null||isNaN(v)||!isFinite(v))?"—":(v*100).toFixed(d)+"%";}
function signCls(v){return v==null?"":(v<0?"neg":"pos");}
function deltaChip(v,goodUp=true,fmt=fK,extra){if(v==null||isNaN(v))return'<span class="chip n">—</span>';const good=goodUp?v>=0:v<=0;const arrow=v>=0?"▲":"▼";return`<span class="chip ${good?'g':'r'}">${arrow} ${fmt(Math.abs(v))}${extra||""}</span>`;}
function costChip(actual,plan,fmt=fK){if(actual==null||plan==null||isNaN(actual)||isNaN(plan))return'<span class="chip n">—</span>';
  const d=Math.abs(actual)-Math.abs(plan);if(Math.abs(d)<0.5)return'<span class="chip g">on plan</span>';
  return d>0?`<span class="chip r">▲ ${fmt(d)} over plan</span>`:`<span class="chip g">▼ ${fmt(-d)} under plan</span>`;}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}

/* ================================================================
   FETCH LAYER
   ================================================================ */
const STATE={tabs:{},health:{},charts:{},A:{},period:{mode:"ytd",idx:0},cur:"AED",ui:{varEnt:"group",varMetric:"sales",cvEnt:"group",cvBase:"hybrid",scLoanRepay:false,scPreVC:false,keyEnt:"group",pnlEnt:"group",pnlView:"cockpit",cashEnt:"group",cashView:"cockpit",loanYear:2026,sc:{ent:"group",noLoan:false,noLoanRepay:true,noVC:false,mtFull:false,loan27:false,vc27:false,noRepay27:false,loanAmt:0,loanMonth:0,vcAmt:0,vcMonth:0}}};
function tabURL(key){const t=CONFIG.TABS[key];return`${t.base==="pnl"?CONFIG.PNL_BASE:CONFIG.CASH_BASE}?gid=${t.gid}&single=true&output=csv`;}
async function fetchTab(key){
  const url=tabURL(key);const h={key,label:CONFIG.TABS[key].label,url,ok:false,rows:0,layout:"—",anchors:[],missing:[],err:null};
  try{const res=await fetch(url,{redirect:"follow"});if(!res.ok)throw new Error("HTTP "+res.status);const text=await res.text();
    if(/<html/i.test(text.slice(0,300)))throw new Error("Got an HTML page, not CSV — is 'Publish to web → Entire document' enabled?");
    const grid=parseCSV(text);h.raw=grid;
    if(CONFIG.TABS[key].plain){h.ok=grid.length>1;h.rows=grid.length;h.layout="table";STATE.tabs[key]=null;}
    else{const tab=parseFinTab(grid);h.ok=!tab.error;h.rows=tab.rows.length;h.layout=tab.layout;h.err=tab.error||null;STATE.tabs[key]=tab;}
  }catch(e){h.err=e.message;STATE.tabs[key]=null;}
  STATE.health[key]=h;return h;}

/* ================================================================
   METRIC DEFINITIONS + ANCHORS
   ================================================================ */
const PNL_METRICS=[
  {k:"sales",label:"Sales",good:"up",headline:true},
  {k:"cos",label:"Cost of sales",good:"down",headline:true},
  {k:"gp",label:"Gross profit",good:"up",headline:true},
  {k:"totExp",label:"Total expenses",good:"down",headline:true},
  {k:"net",label:"Net earnings",good:"up",headline:true},
  {k:"payroll",label:"Employee expenses (payroll)",good:"down"},
  {k:"legal",label:"Legal & professional",good:"down"},
  {k:"systems",label:"System expenses",good:"down"},
  {k:"marketing",label:"Marketing & branding",good:"down"},
  {k:"productDev",label:"Product development",good:"down"},
  {k:"freelancers",label:"Freelancer expenses",good:"down"}];
const CASH_METRICS=[
  {k:"inflow",label:"Total inflows",good:"up"},
  {k:"outflow",label:"Total outflows",good:"down"},
  {k:"net",label:"Net cashflow",good:"up"},
  {k:"closing",label:"Closing balance",good:"up",noSum:true}];
const ENT_LABEL={group:"Group",moon:"Moontech",cpx:"ITCAN · CPX/MARS"};
const ENT_PNL_TAB={group:"pnl_group",moon:"pnl_moon",cpx:"pnl_cpx"};
const ENT_CASH_TAB={group:"cf_group",moon:"cf_moon",cpx:"cf_cpx"};

function pnlAnchors(tab,healthKey){
  if(!tab||tab.error)return null;const h=STATE.health[healthKey];const A={};
  A.sales=tab.findAny(["sales","revenue"]);A.cos=tab.findAny(["cost of sales","cogs"]);A.gp=tab.findAny(["gross profit"]);
  A.moonRev=tab.findAny(["moontech total"]);A.cpxRev=tab.findAny(["cpx mars total total","cpx mars total"]);
  A.moonCost=A.cos?tab.findAny(["moontech total"],A.cos):null;A.cpxCost=A.cos?tab.findAny(["cpx mars total"],A.cos):null;
  A.expHdr=A.gp?tab.find("Expenses",A.gp):null;
  A.totExp=tab.findAny(["total expenses","total opex"],A.gp);A.net=tab.findAny(["net earnings","net profit","net income"],A.gp);
  const g=A.gp;
  A.payroll=tab.findAny(["employee expenses"],g);A.legal=tab.findAny(["legal and professional"],g);A.systems=tab.findAny(["system expenses","systems expenses"],g);
  A.marketing=tab.findAny(["marketing and branding"],g);A.productDev=tab.findAny(["product development"],g);A.freelancers=tab.findAny(["freelancer expenses"],g);
  PNL_METRICS.forEach(m=>{if(A[m.k])h.anchors.push(m.label);else h.missing.push(m.label);});
  return A;}
function cashAnchors(tab,healthKey){
  if(!tab||tab.error)return null;const h=STATE.health[healthKey];const A={};
  A.net=tab.findAny(["net cashflow","net cash flow","net movement"]);A.opening=tab.findAny(["opening cash balance","opening balance","opening cash"]);
  A.closing=tab.findAny(["closing balance","closing cash","ending balance"]);A.inflow=tab.findAny(["total inflows","total inflow","total receipts"]);
  A.outflow=tab.findAny(["total outflows","total outflow","total payments"]);
  A.inflowHdr=tab.findAny(["inflows"]);A.outflowHdr=tab.findAny(["outflows"],A.inflowHdr);
  A.finIn=A.inflow?tab.findAny(["cashflow from financing","financing"],A.inflowHdr,A.inflow):null;
  A.collections=A.inflow?(tab.findAny(["revenue collections","client collections"],A.inflowHdr,A.inflow)||tab.findAny(["cashflow from operations"],A.inflowHdr,A.inflow)):null;
  A.finLines=(A.finIn&&A.inflow)?tab.between(A.finIn,A.inflow).filter(r=>r.f.some(v=>v!=null)):[];
  A.vcLines=A.finLines.filter(r=>/\bvc\b|angel|invest/i.test(r.label));A.loanLines=A.finLines.filter(r=>/loan/i.test(r.label));
  A.loanRepay=tab.findAny(["loan installment","loan repayment"],A.outflowHdr);
  CASH_METRICS.forEach(m=>{if(A[m.k])h.anchors.push(m.label);else h.missing.push(m.label);});
  if(A.finIn)h.anchors.push("Financing inflows ("+A.finLines.length+" lines)");
  return A;}

/* actual series for a metric from a live tab */
function liveSeries(kind,ent,k){
  const la=kind==="pnl"?CONFIG.LAST_ACTUAL.pnl:CONFIG.LAST_ACTUAL.cash;
  const tabKey=kind==="pnl"?ENT_PNL_TAB[ent]:ENT_CASH_TAB[ent];const A=STATE.A[tabKey];
  if(!A||!A[k])return null;return split(A[k],la);}
function baseline(kind,scen,ent,k){const b=LOCKED[kind]&&LOCKED[kind][scen]&&LOCKED[kind][scen][ent];return b?b[k]:null;}

/* ================================================================
   PROJECTION — code-side FY outlook: booked actuals + plan seasonality scaled by YTD performance ratio
   ================================================================ */
function perfRatio(actual,plan,la){const A=sum(actual,0,la),P=sum(plan,0,la);if(A==null||!P)return 1;const r=A/P;return isFinite(r)?Math.max(0,Math.min(r,3)):1;}
/* trailing window: last N booked months */
const TRAIL=3;
function trailAvg(arr,la){const v=[];for(let m=Math.max(0,la-TRAIL+1);m<=la;m++)if(arr&&arr[m]!=null)v.push(arr[m]);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null;}
function projectPnlBase(ent){
  const la=CONFIG.LAST_ACTUAL.pnl;const tabKey=ENT_PNL_TAB[ent];const A=STATE.A[tabKey];const R=LOCKED.pnl.realistic[ent];if(!A||!A.sales||!R)return null;
  const S=k=>A[k]?split(A[k],la):null;const sales=S("sales"),cos=S("cos"),totExp=S("totExp"),gp=S("gp"),net=S("net");
  const mk=(act,proj)=>({actual:act,proj,display:act.map((v,i)=>i<=la?v:proj[i])});
  /* Group = bottom-up sum of the unit projections; booked months from the Group tab */
  if(ent==="group"){const M=projectPnl("moon"),C=projectPnl("cpx");
    if(M&&C){const add=(k)=>MONTHS_S.map((_,m)=>m<=la?null:((M[k].proj[m]||0)+(C[k].proj[m]||0)));
      const out={la,bottomUp:true,method:"trailing",ratios:{moon:M.ratios,cpx:C.ratios}};
      out.sales=mk(sales.actual,add("sales"));out.cos=mk(cos?cos.actual:new Array(12).fill(null),add("cos"));out.totExp=mk(totExp?totExp.actual:new Array(12).fill(null),add("totExp"));
      out.gp=mk(gp?gp.actual:new Array(12).fill(null),add("gp"));out.net=mk(net?net.actual:new Array(12).fill(null),add("net"));
      out.fy={sales:sum(out.sales.display),gp:sum(out.gp.display),totExp:sum(out.totExp.display),net:sum(out.net.display)};out.sheetFy={sales:sum(sales.display),net:net?sum(net.display):null};
      return out;}}
  /* Unit projection — trailing 3-month run-rate × the locked plan's seasonal shape:
       revenue[m]  = trailing actual revenue avg × (plan revenue[m] ÷ plan revenue avg over the same trailing months)
       cost of sales[m] = revenue[m] × trailing gross-margin complement (trailing CoS ÷ trailing revenue)
       opex[m]     = trailing actual opex avg, flat (opex is not seasonal)
       GP and net derived. */
  const tS=trailAvg(sales.actual,la),tSP=trailAvg(R.sales,la);const tC=cos?trailAvg(cos.actual,la):null;const tE=totExp?trailAvg(totExp.actual,la):null;
  const cosRatio=(tS&&tC!=null)?tC/tS:(sum(R.cos,0,la)/sum(R.sales,0,la));
  const pS=MONTHS_S.map((_,m)=>m<=la?null:(tS!=null&&tSP?tS*((R.sales[m]||0)/tSP):(R.sales[m]||0)));
  const pC=pS.map((v,m)=>v==null?null:v*cosRatio);const pE=MONTHS_S.map((_,m)=>m<=la?null:(tE!=null?tE:(R.totExp[m]||0)));
  const pG=pS.map((v,m)=>v==null?null:v-pC[m]),pN=pG.map((v,m)=>v==null?null:v-pE[m]);
  const out={la,method:"trailing",ratios:{sales:(tS&&tSP)?tS/tSP:1,cos:cosRatio,totExp:(tE!=null&&trailAvg(R.totExp,la))?tE/trailAvg(R.totExp,la):1},trailing:{sales:tS,cos:tC,totExp:tE,months:MONTHS_S.slice(Math.max(0,la-TRAIL+1),la+1).join("–")}};
  out.sales=mk(sales.actual,pS);out.cos=mk(cos?cos.actual:new Array(12).fill(null),pC);out.totExp=mk(totExp?totExp.actual:new Array(12).fill(null),pE);
  out.gp=mk(gp?gp.actual:sales.actual.map((v,i)=>v!=null&&cos&&cos.actual[i]!=null?v-cos.actual[i]:null),pG);out.net=mk(net?net.actual:new Array(12).fill(null),pN);
  out.fy={sales:sum(out.sales.display),gp:sum(out.gp.display),totExp:sum(out.totExp.display),net:sum(out.net.display)};out.sheetFy={sales:sum(sales.display),net:net?sum(net.display):null};
  return out;}
/* Finance forecast view of cash (option A): the live tab's own forward months, as maintained by Finance */
function forecastCash(ent){const la=CONFIG.LAST_ACTUAL.cash;const A=STATE.A[ENT_CASH_TAB[ent]];if(!A||!A.closing)return null;
  const closing=split(A.closing,la);let cashOut=null;for(let m=la+1;m<12;m++){if(closing.display[m]!=null&&closing.display[m]<0){cashOut=m;break;}}
  const monthsLeft=cashOut!=null?cashOut-la:null;
  return{closing,cashOut,monthsLeft,cashOutLabel:cashOut!=null?MONTHS[cashOut]+" 2026":null,yearEnd:closing.display[11],
    inflow:A.inflow?split(A.inflow,la):null,outflow:A.outflow?split(A.outflow,la):null,net:A.net?split(A.net,la):null};}

/* ================================================================
   AUTO-DETECT booked months from the sheet
   Reads a row labelled "Status" / "A/F" with Actual|Forecast per month, or a cell "Last actual: <month>" / "Booked through <month>".
   ================================================================ */
function detectLastActual(grid){
  if(!grid)return null;const hdr=findMonthHeader(grid);
  const isBooked=v=>/^(a|actual|actuals|booked|closed|updated|done|final)$/i.test(String(v||"").trim());
  const isFct=v=>/^(f|forecast|fcst|projected|plan|planned|open|pending|-)?$/i.test(String(v||"").trim());
  if(hdr){
    /* any row near the header whose month-column cells read Actual/Updated/Booked… (label optional) */
    let best=null;
    for(let r=Math.max(0,hdr.rowIdx-4);r<Math.min(grid.length,hdr.rowIdx+6);r++){if(r===hdr.rowIdx)continue;const row=grid[r]||[];let last=null,hits=0,ok=true;
      Object.entries(hdr.cols).forEach(([ci,mi])=>{const v=row[ci];if(isBooked(v)){hits++;last=last==null?mi:Math.max(last,mi);}else if(!isFct(v))ok=false;});
      if(hits>0&&ok&&(!best||hits>best.hits))best={idx:last,hits,r};}
    if(best)return{idx:best.idx,how:`"${String((grid[best.r]||[])[Object.keys(hdr.cols)[0]]||"Updated").trim()}" markers on row ${best.r+1}`};
    /* labelled Status row anywhere */
    for(const row of grid){const lab=String(row[0]||"").trim().toLowerCase();if(!/^(status|period status|a\s*\/\s*f|actual\s*\/\s*forecast|booked|updated)$/.test(lab))continue;
      let last=null;Object.entries(hdr.cols).forEach(([ci,mi])=>{if(isBooked(row[ci]))last=last==null?mi:Math.max(last,mi);});if(last!=null)return{idx:last,how:"Status row"};}}
  for(const row of grid){for(let i=0;i<row.length;i++){const c=String(row[i]||"");const m=c.match(/(last actual|actuals? through|booked through|updated through)\s*[:\-]?\s*([A-Za-z]+)/i);
    if(m){const mi=monthOf(m[2]);if(mi>=0)return{idx:mi,how:"'"+m[1]+"' cell"};}
    if(/^(last actual|actuals? through|booked through|updated through)/i.test(c)&&row[i+1]){const mi=monthOf(row[i+1]);if(mi>=0)return{idx:mi,how:"'"+c.trim()+"' cell"};}}}
  return null;}

/* ================================================================
   CHART HELPERS
   ================================================================ */
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
function tip(fmt){return{backgroundColor:"#1A2230",titleColor:"#fff",bodyColor:"#D5DAE2",borderColor:"#2A3240",borderWidth:1,padding:10,cornerRadius:6,titleFont:{weight:"600"},displayColors:true,boxPadding:4,
  callbacks:{label:c=>{const horiz=c.chart&&c.chart.options&&c.chart.options.indexAxis==="y";const v=horiz?c.parsed.x:c.parsed.y;return` ${c.dataset.label!=null?c.dataset.label+": ":""}${(fmt||moneyPlain)(v)}`;}}};}
function hOpts(extra){const o={responsive:true,maintainAspectRatio:false,indexAxis:"y",animation:matchMedia("(prefers-reduced-motion: reduce)").matches?false:{duration:450},interaction:{intersect:false,mode:"index",axis:"y"},
  plugins:{legend:{display:true,position:"bottom",labels:{color:cssVar("--muted"),boxWidth:10,boxHeight:10,padding:14,font:{size:11}}},tooltip:tip()},
  scales:{x:{beginAtZero:true,grid:{color:cssVar("--line2")},border:{display:false},ticks:{color:cssVar("--muted"),callback:v=>fK(v)}},y:{grid:{display:false},ticks:{color:cssVar("--muted"),font:{size:11}}}}};return deepMerge(o,extra||{});}
function baseOpts(extra){const o={responsive:true,maintainAspectRatio:false,animation:matchMedia("(prefers-reduced-motion: reduce)").matches?false:{duration:450},
  interaction:{intersect:false,mode:"index"},plugins:{legend:{display:true,position:"bottom",labels:{color:cssVar("--muted"),boxWidth:10,boxHeight:10,padding:14,font:{size:11}}},tooltip:tip()},
  scales:{x:{grid:{display:false},ticks:{color:cssVar("--muted")}},y:{beginAtZero:true,grid:{color:cssVar("--line2")},border:{display:false},ticks:{color:cssVar("--muted"),callback:v=>fK(v)}}}};
  return deepMerge(o,extra||{});}
function deepMerge(a,b){for(const k in b){if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])){a[k]=deepMerge(a[k]&&typeof a[k]==="object"?a[k]:{},b[k]);}else a[k]=b[k];}return a;}
function mkChartBase(id,cfg){const el=document.getElementById(id);if(!el)return;if(STATE.charts[id]){try{STATE.charts[id].destroy();}catch(e){}}
  const ch=new Chart(el.getContext("2d"),cfg);STATE.charts[id]=ch;return ch;}
function moColors(la,actualColor,fctColor){return MONTHS_S.map((_,i)=>i<=la?actualColor:fctColor);}
function sparkline(id,data,color){const el=document.getElementById(id);if(!el)return;const ctx=el.getContext("2d");const g=ctx.createLinearGradient(0,0,0,34);g.addColorStop(0,color+"44");g.addColorStop(1,color+"00");
  mkChart(id,{type:"line",data:{labels:data.map((_,i)=>i),datasets:[{data,borderColor:color,backgroundColor:g,fill:true,borderWidth:1.6,pointRadius:0,tension:.35,spanGaps:true}]},
    options:{responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{display:false},tooltip:{enabled:false}},scales:{x:{display:false},y:{display:false}}}});}
function zeroLinePlugin(){return{id:"zero",afterDraw(ch){const y=ch.scales.y;if(!y||y.min>0||y.max<0)return;const ctx=ch.ctx;const py=y.getPixelForValue(0);ctx.save();ctx.strokeStyle=cssVar("--ink");ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(ch.chartArea.left,py);ctx.lineTo(ch.chartArea.right,py);ctx.stroke();ctx.restore();}};}

/* ================================================================
   UI ATOMS
   ================================================================ */
function infoIcon(t){return t?`<span class="info" title="${esc(t)}" data-tip="${esc(t)}">i</span>`:"";}
function kpiTile(eyebrow,valueHTML,chipHTML,sparkId,sub,info){return`<div class="card"><div class="eyebrow">${eyebrow}${infoIcon(info)}</div><div class="big sm tnum">${valueHTML}</div>${sub?`<div class="csub">${sub}</div>`:""}<div class="chips">${chipHTML||""}</div>${sparkId?`<div class="spark"><canvas id="${sparkId}"></canvas></div>`:""}</div>`;}
function monthTh(pal,onlyActual){const la=pal==="pnl"?CONFIG.LAST_ACTUAL.pnl:CONFIG.LAST_ACTUAL.cash;
  return MONTHS_S.map((m,i)=>{if(onlyActual&&i>la)return"";const cls=pal==="pnl"?(i<=la?"mo-a":"mo-f"):(i<=la?"mo-a-c":"mo-f-c");return`<th class="${cls}">${m}</th>`;}).join("");}
function rowCells(vals,la,opts={}){return vals.map((v,i)=>{const cls=i<=la?"act":"fct";const txt=opts.pct?pct(v!=null?v/100:null,0):moneyPlain(v);
  const col=opts.signColor&&v!=null?(v<0?' style="color:var(--red)"':(opts.greenPos?' style="color:var(--green)"':"")):"";return`<td class="tnum ${cls}"${col}>${txt}</td>`;}).join("");}
function pills(items,current,attr){return`<div class="pills">${items.map(it=>`<button class="pill ${it.k===current?'on'+(it.o?' o':''):''}" data-${attr}="${it.k}">${it.label}</button>`).join("")}</div>`;}
function bindPills(root,attr,fn){root.querySelectorAll(`[data-${attr}]`).forEach(b=>b.addEventListener("click",()=>fn(b.getAttribute("data-"+attr))));}
function missingNote(title,key){return`<h1>${title}</h1><div class="note">This tab could not be fetched/parsed (${esc(STATE.health[key]&&STATE.health[key].err||"unknown")}). See Data &amp; Method.</div>`;}

/* ================================================================
   VARIANCE ENGINE
   ================================================================ */
function varianceRow(kind,scen,ent,m,la){const W=win(la);
  const live=liveSeries(kind,ent,m.k);const base=baseline(kind,scen,ent,m.k);
  const act=live?live.actual:new Array(12).fill(null);
  const v=MONTHS_S.map((_,i)=>(i>=W.from&&i<=W.toA&&act[i]!=null&&base&&base[i]!=null)?act[i]-base[i]:null);
  const ytdA=m.noSum?(act[W.toA]!=null?act[W.toA]:null):sum(act,W.from,W.toA);
  const ytdB=base?(m.noSum?base[W.toA]:sum(base,W.from,W.toA)):null;
  const varY=(ytdA!=null&&ytdB!=null)?ytdA-ytdB:null;const varP=(varY!=null&&ytdB)?varY/Math.abs(ytdB):null;
  const fav=varY==null?null:(m.good==="up"?varY>=0:varY<=0);
  return{m,act,base,v,ytdA,ytdB,varY,varP,fav,hasLive:!!live};}
function favCls(val,good){if(val==null||Math.abs(val)<0.5)return"";return(good==="up"?val>=0:val<=0)?"fav":"unf";}
function varTable(rows,la,pal){const W=win(la);
  return`<table><thead><tr><th>${curLabel()}</th><th>Actual · ${W.label}</th><th>Baseline</th><th>Variance</th><th>Var %</th><th style="text-align:left;padding-left:18px">Read</th></tr></thead><tbody>${
    rows.map((r,i)=>{const sect=(i===0?'<tr class="sect"><td colspan="6">Headline</td></tr>':(r.m.k==="payroll"?'<tr class="sect"><td colspan="6">Notable expense lines</td></tr>':""));
      const band=r.m.k==="net"?' class="band"':"";const sg=v=>(r.m.k==="outflow"&&v!=null)?-Math.abs(v):v;
      const read=r.fav==null?'<span class="chip n">no data</span>':(r.fav?`<span class="chip g">favourable</span>`:`<span class="chip r">unfavourable</span>`);
      return sect+`<tr${band}><td>${r.m.label}</td><td class="tnum">${moneyPlain(sg(r.ytdA))}</td><td class="tnum">${moneyPlain(sg(r.ytdB))}</td><td class="tnum ${band?"":favCls(r.varY,r.m.good)}">${moneyPlain(r.varY)}</td><td class="tnum ${band?"":favCls(r.varY,r.m.good)}">${r.varP==null?"—":(r.varP>=0?"+":"")+(r.varP*100).toFixed(1)+"%"}</td><td style="text-align:left;padding-left:18px">${read}</td></tr>`;}).join("")}</tbody></table>`;}

