/* ============================ reports ============================ */
/* Dated lists run from the earliest date to the latest. One Reports page for every user group. Each group sees only the reports its role covers; brokers see their own bookings only.
   Activity reports count what happened inside the chosen period (reservation date, reserved date, verified date, cancellation date,
   payment date, release date). Snapshot reports (documents outstanding, inventory) show the state right now. */
const REPORTS=[
  {k:"activity", n:"Sales activity",      roles:["owner","admin"],                  period:true},
  {k:"sales",    n:"Sales",               roles:["owner","admin"],                  period:true},
  {k:"top",      n:"Top brokers",         roles:["owner","admin"],                  period:true},
  {k:"brokers",  n:"Broker performance",  roles:["owner","admin"],                  period:true},
  {k:"collect",  n:"Collections",         roles:["owner","admin","cashier"],        period:true},
  {k:"received", n:"Documents accepted",  roles:["owner","admin"],                  period:true},
  {k:"docs",     n:"Documents",           roles:["owner","admin","docs"],           period:true},
  {k:"reminders",n:"Broker reminders",    roles:["owner","admin","docs"],           period:true},
  {k:"inventory",n:"Inventory",           roles:["owner","admin"],                  period:false},
  {k:"mine",     n:"My sales",            roles:["broker"],                         period:true},
  {k:"mydocs",   n:"Documents submitted", roles:["broker"],                         period:true}
];
const PERIODS=[["today","Today"],["yesterday","Yesterday"],["week","This week"],["month","This month"],["lastmonth","Last month"],["year","This year"],["all","All time"],["custom","Custom dates"]];
const myReports=()=>REPORTS.filter(r=>r.roles.includes(ROLE()));

/* The From / To dates for a quick range; "custom" keeps whatever the viewer typed. */
function presetRange(p){
  const t=today(),y=+t.slice(0,4),m=+t.slice(5,7);
  const iso=(yy,mm,dd)=>yy+"-"+String(mm).padStart(2,"0")+"-"+String(dd).padStart(2,"0");
  const last=(yy,mm)=>new Date(Date.UTC(yy,mm,0)).getUTCDate();
  switch(p||"month"){
    case "lastmonth":{const yy=m===1?y-1:y,mm=m===1?12:m-1;return {from:iso(yy,mm,1),to:iso(yy,mm,last(yy,mm))};}
    case "today":return {from:t,to:t};
    case "yesterday":{const yd=addDays(t,-1);return {from:yd,to:yd};}
    case "week":{const dow=(new Date(t+"T00:00:00").getDay()+6)%7,mon=addDays(t,-dow);return {from:mon,to:addDays(mon,6)};}   // Monday through Sunday
    case "year":return {from:iso(y,1,1),to:iso(y,12,31)};
    case "all":return {from:"",to:""};
    default:return {from:iso(y,m,1),to:iso(y,m,last(y,m))};
  }
}
function reportRange(){
  if(S.f.period!=="custom"){const r=presetRange(S.f.period);S.f.rfrom=r.from;S.f.rto=r.to;}
  let from=S.f.rfrom||"",to=S.f.rto||"";
  if(from&&to&&from>to){const x=from;from=to;to=x;}   // typed backwards: read it the right way round
  return {from,to};
}
const rangeLabel=r=>!r.from&&!r.to?"all dates":(r.from?fmtDate(r.from):"the start")+" to "+(r.to?fmtDate(r.to):"today");
const inRange=(d,r)=>!!d&&(!r.from||d.slice(0,10)>=r.from)&&(!r.to||d.slice(0,10)<=r.to);

/* Bookings this viewer may report on: brokers see their own, everyone else sees all. */
function reportSales(){
  let rows=ROLE()==="broker"?S.sales.filter(inTeam):S.sales.slice();
  if(S.f.rproj&&S.f.rproj!=="all")rows=rows.filter(s=>s.projectId===S.f.rproj);
  if(ROLE()!=="broker"&&S.f.rbroker&&S.f.rbroker!=="all")rows=rows.filter(s=>s.brokerId===S.f.rbroker);
  return rows;
}
const loggedOn=(s,ph)=>((s.phaseLog||{})[ph]||{}).at||"";
const priceOf=s=>Number(s.price)||0;
const sumPrice=list=>list.reduce((a,s)=>a+priceOf(s),0);
const nameOf=id=>id==="system"?"System":((personOf(id)||{}).name||"—");

/* Every dated event on a booking, for the activity lists. */
function saleEvents(sales,r){
  const ev=[];
  sales.forEach(s=>{
    if(inRange(s.heldOn,r))ev.push({d:s.heldOn,e:"Reservation made",s});
    if(inRange(loggedOn(s,"paid"),r))ev.push({d:loggedOn(s,"paid"),e:"Reserved and paid",s});
    if(inRange(loggedOn(s,"verified"),r))ev.push({d:loggedOn(s,"verified"),e:"Documents verified",s});
    if(inRange(loggedOn(s,"sold"),r))ev.push({d:loggedOn(s,"sold"),e:"Sold",s});
    if(s.status==="cancelled"&&inRange(s.cancelledOn,r))ev.push({d:s.cancelledOn,e:"Cancelled",s});
  });
  return ev.sort((a,b)=>String(a.d).localeCompare(String(b.d)));
}

/* A cell is {h: html, v: plain value for CSV}. */
const cell=(v,h)=>({v:v==null?"":v,h:h==null?esc(v==null?"":v):h});
const money=n=>cell(Math.round(n),peso(n));
const EV_CHIP={"Reservation made":"ph-reserved","Reserved and paid":"ph-paid","Documents verified":"ph-verified","Sold":"ph-sold","Cancelled":"bad"};
const evRow=x=>{const l=lotOf(x.s);return {sale:x.s.id,cells:[cell(x.d,fmtDate(x.d)),cell(x.e,'<span class="chip '+(EV_CHIP[x.e]||"")+'">'+esc(x.e)+"</span>"),cell(x.s.buyer&&x.s.buyer.name||"","<b>"+esc(x.s.buyer&&x.s.buyer.name||"—")+"</b>"),cell(lotLabel(l)),cell((projOf(x.s)||{}).name||""),cell(nameOf(x.s.brokerId)),money(priceOf(x.s))]};};
const roBox=(on,label,at,by,note,bad)=>cell(on?(at?fmtDate(at)+" · ":"")+nameOf(by):(note||""),
  '<label class="tick off'+(on?" on":"")+'"><input type="checkbox" disabled'+(on?" checked":"")+"><span>"+label+(on&&at?"<small>"+fmtShort(at)+" · "+esc(nameOf(by))+"</small>":note?'<small'+(bad?' style="color:var(--bad)"':"")+">"+esc(note)+"</small>":"")+"</span></label>");
const EV_COLS=[["Date"],["Event"],["Buyer"],["Unit"],["Property"],["Broker"],["Price","right"]];

function buildReport(k,r){
  const sales=reportSales(), active=sales.filter(s=>s.status!=="cancelled");
  const T=(l,v,s,alert,ph)=>({l,v,s,alert,ph});
  if(k==="activity"||k==="mine"){
    const held=sales.filter(s=>inRange(s.heldOn,r)), resv=sales.filter(s=>inRange(loggedOn(s,"paid"),r)), soldP=sales.filter(s=>s.status!=="cancelled"&&inRange(loggedOn(s,"sold"),r));
    const ver=sales.filter(s=>s.status!=="cancelled"&&inRange(loggedOn(s,"verified"),r)), canc=sales.filter(s=>s.status==="cancelled"&&inRange(s.cancelledOn,r));
    const contractP=sales.filter(s=>s.status!=="cancelled"&&inRange(loggedOn(s,"contract"),r));
    const out={tables:[]};
    if(k==="activity"){
      out.tiles=[T("New reservations",held.length,pesoShort(sumPrice(held))+" in contract value",false,"reserved"),T("Reserved and paid",resv.length,pesoShort(sumPrice(resv))+" · reservation fee confirmed",false,"paid"),
        T("Verified",ver.length,pesoShort(sumPrice(ver))+" verified by Sales Documentation",false,"verified"),T("Contract signing",contractP.length,pesoShort(sumPrice(contractP))+" · scheduled for signing in this period",false,"contract"),
        T("Sold",soldP.length,pesoShort(sumPrice(soldP))+" · signed contracts received",false,"sold"),
        T("Cancelled",canc.length,canc.filter(s=>s.lapsed).length+" cancelled automatically after the 21-day deadline",canc.length>0)];
      const projs=S.projects.filter(p=>S.f.rproj==="all"||!S.f.rproj||p.id===S.f.rproj);
      out.tables.push({title:"By property",hint:"Counted by the date each step happened",
        cols:[["Property"],["New reservations","right"],["Paid","right"],["Verified","right"],["Contract signing","right"],["Sold","right"],["Sold value","right"],["Cancelled","right"]],
        rows:projs.map(p=>{const f=x=>x.filter(s=>s.projectId===p.id);return {cells:[cell(p.name,"<b>"+esc(p.name)+"</b>"),cell(f(held).length),cell(f(resv).length),cell(f(ver).length),cell(f(contractP).length),cell(f(soldP).length),money(sumPrice(f(soldP))),cell(f(canc).length)]};}),
        foot:[cell("Total"),cell(held.length),cell(resv.length),cell(ver.length),cell(contractP.length),cell(soldP.length),money(sumPrice(soldP)),cell(canc.length)]});
    }else{
      const earned=ver.reduce((a,s)=>a+commissionTotal(s),0);
      const rel=sales.flatMap(s=>((s.commission&&s.commission.released)||[]).filter(x=>inRange(x.date,r))).reduce((a,x)=>a+(Number(x.amount)||0),0);
      const recv=active.reduce((a,s)=>a+commissionDue(s),0);
      const overdue=active.flatMap(s=>overdueReqs(s).map(q=>({s,q}))).sort((a,b)=>String(a.q.due).localeCompare(String(b.q.due)));
      out.tiles=[T("New reservations",held.length,pesoShort(sumPrice(held))+" in contract value"),T("Bookings verified",ver.length,pesoShort(sumPrice(ver))+" verified"),
        ...(showComm()?[T("Commission earned",pesoShort(earned),"on bookings verified in this period"),T("Released to you",pesoShort(rel),"recorded by Administration in this period"),
        T("Receivable now",pesoShort(recv),recv>0?"Earned, not yet released":"Nothing outstanding",recv>0)]:[T("Commissions","—","Not yet available")]),T("Overdue documents",overdue.length,overdue.length?"Submit these to keep the bookings alive":"Nothing overdue",overdue.length>0)];
      if(overdue.length)out.tables.push({title:"Overdue documents",hint:"Right now, whatever the period",cols:[["Buyer"],["Unit"],["Document"],["Was due"]],
        rows:overdue.map(({s,q})=>({sale:s.id,cells:[cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell(q.n),cell(q.due,'<span style="color:var(--bad)">'+fmtDate(q.due)+"</span>")]}))});
    }
    if(k==="mine"){   // the broker's own sales list, counted by the date they choose
      const by=S.f.saleBy||"held", dateOf=x=>by==="held"?x.heldOn||"":loggedOn(x,by);
      const BY=[["held","Reservation date"],["paid","Paid date"],["verified","Verified date"],["sold","Sold date"]], bn=(BY.find(x=>x[0]===by)||BY[0])[1];
      const list=sales.filter(x=>inRange(dateOf(x),r)&&(by==="held"||x.status!=="cancelled")).sort((a,b)=>String(dateOf(a)).localeCompare(String(dateOf(b))));
      const live=list.filter(x=>x.status!=="cancelled"), canc=list.length-live.length, val=sumPrice(live), paid=live.reduce((a,x)=>a+confirmedPaid(x),0), com=live.reduce((a,x)=>a+commissionTotal(x),0);
      const termN=t=>(TERMS.find(x=>x[0]===t)||[t,t||"—"])[1];
      out.html='<div class="card"><header><h2>My sales</h2><span class="hint">'+list.length+" booking"+(list.length===1?"":"s")+" · counted by "+esc(bn.toLowerCase())+'</span><div class="seg" style="margin-left:auto">'+
        BY.map(([v,n])=>'<button data-saleby="'+v+'" aria-pressed="'+(v===by)+'">'+esc(n)+"</button>").join("")+"</div></header>";
      out.tables.unshift({inCard:true,title:"My sales",cols:[["Date"],["Buyer"],["Lot"],["Property"],["Terms"],["Contract price","right"],["Paid","right"],["Commission","right"],["Status"]],
        rows:list.map(x=>({sale:x.id,cells:[cell(dateOf(x),fmtDate(dateOf(x))),cell(x.buyer&&x.buyer.name||"","<b>"+esc(x.buyer&&x.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(x))),cell((projOf(x)||{}).name||""),cell(termN(x.terms)),
          cell(priceOf(x),x.status==="cancelled"?'<span class="muted" style="text-decoration:line-through">'+peso(priceOf(x))+"</span>":peso(priceOf(x))),money(confirmedPaid(x)),
          cell(x.status==="cancelled"?0:Math.round(commissionTotal(x)),x.status==="cancelled"?'<span class="muted">—</span>':peso(commissionTotal(x))+'<div class="tiny muted">'+commLabel(x)+" · "+(x.phase==="verified"?"earned":"when verified")+"</div>"),
          x.status==="cancelled"?cell("Cancelled "+(x.cancelledOn||""),'<span class="chip bad">Cancelled</span> <span class="tiny muted">'+fmtShort(x.cancelledOn)+"</span>"):cell(PH(x.phase).n,phaseChip(x.phase))]})),
        foot:[cell("Total ("+live.length+" sales)"),cell(""),cell(""),cell(""),cell(""),money(val),money(paid),money(com),cell(canc?canc+" cancelled not counted":"")],
        empty:"No sales in this period."});
      if(!showComm()){const t=out.tables[0],ci=t.cols.findIndex(c=>c[0]==="Commission");if(ci>=0){t.cols.splice(ci,1);t.rows.forEach(r=>r.cells.splice(ci,1));if(t.foot)t.foot.splice(ci,1);}}   // brokers: commissions not shown for now
    }
    const ev=saleEvents(sales,r);
    out.tables.push({title:"Activity",hint:ev.length+" event"+(ev.length===1?"":"s"),cols:EV_COLS,rows:ev.map(evRow),empty:"Nothing happened in this period."});
    return out;
  }
  if(k==="sales"){
    const by=S.f.saleBy||"held", dateOf=s=>by==="held"?s.heldOn||"":loggedOn(s,by);
    const BY=[["held","Reservation date"],["paid","Paid date"],["verified","Verified date"],["sold","Sold date"]];
    const list=sales.filter(s=>inRange(dateOf(s),r)&&(by==="held"||s.status!=="cancelled")).sort((a,b)=>String(dateOf(a)).localeCompare(String(dateOf(b))));
    const live=list.filter(s=>s.status!=="cancelled"), canc=list.filter(s=>s.status==="cancelled");
    const value=sumPrice(live), paid=live.reduce((a,s)=>a+confirmedPaid(s),0);
    const termN=t=>(TERMS.find(x=>x[0]===t)||[t,t||"—"])[1];
    const status=s=>s.status==="cancelled"?cell("Cancelled "+(s.cancelledOn||""),'<span class="chip bad">Cancelled</span> <span class="tiny muted">'+fmtShort(s.cancelledOn)+"</span>"):cell(PH(s.phase).n,phaseChip(s.phase));
    const bn=(BY.find(x=>x[0]===by)||BY[0])[1];
    return {tiles:[T("Sales",live.length,"by "+bn.toLowerCase()+(canc.length?" · "+canc.length+" cancelled, not counted":"")),T("Contract value",pesoShort(value),"active and verified sales"),
        T("Average price",live.length?pesoShort(value/live.length):"—","per sale"),T("Paid so far",pesoShort(paid),"confirmed payments on these sales"+(value?" · "+Math.round(paid/value*100)+"% of value":""))],
      html:'<div class="card"><header><h2>Sales</h2><span class="hint">'+list.length+" booking"+(list.length===1?"":"s")+" · counted by "+esc(bn.toLowerCase())+'</span><div class="seg" style="margin-left:auto">'+
        BY.map(([v,n])=>'<button data-saleby="'+v+'" aria-pressed="'+(v===by)+'">'+esc(n)+"</button>").join("")+"</div></header>",
      tables:[{inCard:true,title:"Sales",cols:[["Date"],["Buyer"],["Lot"],["Property"],["Broker"],["Terms"],["Contract price","right"],["Paid","right"],["Status"]],
        rows:list.map(s=>({sale:s.id,cells:[cell(dateOf(s),fmtDate(dateOf(s))),cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell((projOf(s)||{}).name||""),cell(nameOf(s.brokerId)),cell(termN(s.terms)),
          cell(priceOf(s),s.status==="cancelled"?'<span class="muted" style="text-decoration:line-through">'+peso(priceOf(s))+"</span>":peso(priceOf(s))),money(confirmedPaid(s)),status(s)]})),
        foot:[cell("Total ("+live.length+" sales)"),cell(""),cell(""),cell(""),cell(""),cell(""),money(value),money(paid),cell(canc.length?canc.length+" cancelled not counted":"")],
        empty:"No sales in this period."}]};
  }
  if(k==="top"){
    const m=S.f.rank||"value";
    let rows=topBrokers(r,m,S.f.rproj);   // ranks computed over everyone first, so a filter afterward keeps a broker's real rank
    if(S.f.rbroker&&S.f.rbroker!=="all")rows=rows.filter(x=>x.b.id===S.f.rbroker);
    const lead=rows[0], active=rows.filter(x=>x[m]>0);
    const tied=lead&&lead[m]>0?rows.filter(x=>x.rank===1).length-1:0;
    const mn=(RANKS.find(x=>x[0]===m)||RANKS[0])[1];
    return {tiles:[T("Top broker",lead&&lead[m]>0?esc(lead.b.name):"—",lead&&lead[m]>0?rankFmt(lead,m)+(tied?" · tied with "+tied+" other"+(tied===1?"":"s"):lead.b.agency?" · "+lead.b.agency:""):"Nobody has a result in this period yet"),
        T("Brokers with results",active.length,"of "+rows.length+" brokers, by "+mn.toLowerCase()),
        T("Team total",m==="value"?pesoShort(rows.reduce((a,x)=>a+x.value,0)):rows.reduce((a,x)=>a+x[m],0),mn+" in this period")],
      html:'<div class="card"><header><h2>Leaderboard</h2><span class="hint">Ranked by '+esc(mn.toLowerCase())+' · equal results share a place</span>'+
        '<div class="seg" style="margin-left:auto">'+RANKS.map(([v,n])=>'<button data-rank="'+v+'" aria-pressed="'+(v===m)+'">'+esc(n)+"</button>").join("")+"</div></header>"+leaderboardHTML(rows,m)+"</div>",
      tables:[{csvOnly:true,title:"Top brokers — by "+mn.toLowerCase(),cols:[["Rank"],["Broker"],["Agency"],["Verified value","right"],["Verified bookings","right"],["New reservations","right"],["Reserved value","right"]],
        rows:rows.map(x=>({cells:[cell(x.rank||""),cell(x.b.name),cell(x.b.agency||""),money(x.value),cell(x.count),cell(x.res),money(x.resVal)]}))}]};
  }
  if(k==="brokers"){
    const brokers=S.people.filter(p=>p.role==="broker"&&(!S.f.rbroker||S.f.rbroker==="all"||p.id===S.f.rbroker));
    const rows=brokers.map(b=>{
      const mine=sales.filter(s=>s.brokerId===b.id);
      const held=mine.filter(s=>inRange(s.heldOn,r)),ver=mine.filter(s=>s.status!=="cancelled"&&inRange(loggedOn(s,"verified"),r)),canc=mine.filter(s=>s.status==="cancelled"&&inRange(s.cancelledOn,r));
      const rel=mine.flatMap(s=>((s.commission&&s.commission.released)||[]).filter(x=>inRange(x.date,r))).reduce((a,x)=>a+(Number(x.amount)||0),0);
      const due=mine.filter(s=>s.status!=="cancelled").reduce((a,s)=>a+commissionDue(s),0);
      const overdue=mine.filter(s=>s.status!=="cancelled").reduce((a,s)=>a+overdueReqs(s).length,0);
      const typeSub=b.btype==="agent"&&b.underBrokerId?"Agent of "+(nameOf(b.underBrokerId)||"—"):(b.agency||"");
      return {b,vv:sumPrice(ver),cells:[cell(b.name,"<b>"+esc(b.name)+'</b><div class="tiny muted">'+esc(typeSub)+"</div>"),cell(personTypeLabel(b)),cell(accredStatus(b),accredChip(b)),cell(held.length),cell(ver.length),money(sumPrice(ver)),cell(canc.length),
        money(ver.reduce((a,s)=>a+commissionTotal(s),0)),money(rel),cell(Math.round(due),due>0?'<b style="color:var(--gold)">'+peso(due)+"</b>":'<span class="muted">—</span>'),
        cell(overdue,overdue?'<span style="color:var(--bad)">'+overdue+"</span>":'<span class="muted">0</span>')]};
    }).sort((a,b)=>b.vv-a.vv);
    const tv=rows.reduce((a,x)=>a+x.vv,0),agents=brokers.filter(b=>b.btype==="agent").length;
    const accCounts=ACCRED_STATUS.map(([k2,n2])=>n2+": "+brokers.filter(b=>accredStatus(b)===k2).length).join(" · ");
    return {tiles:[T("Brokers",brokers.length-agents,agents+" agent"+(agents===1?"":"s")+" · "+brokers.filter(b=>b.active!==false).length+" active in all"),T("Verified value",pesoShort(tv),"across every broker and agent in this period"),
        T("Accreditation",brokers.filter(b=>accredStatus(b)==="accredited").length+" accredited",accCounts),
        T("Top broker",rows[0]&&rows[0].vv>0?esc(rows[0].b.name):"—",rows[0]&&rows[0].vv>0?pesoShort(rows[0].vv)+" verified":"No verified bookings in this period")],
      tables:[{title:"Standings",hint:"Ranked by verified value · commission due and overdue documents are as of today",
        cols:[["Broker / agent"],["Type"],["Accreditation"],["Reservations","right"],["Verified","right"],["Verified value","right"],["Cancelled","right"],["Commission earned","right"],["Released","right"],["Due now","right"],["Overdue docs","right"]],
        rows:rows.map(x=>({cells:x.cells})),empty:"No brokers set up yet."}]};
  }
  if(k==="collect"){
    // Reviewed payments are dated by the day Billing & Collection confirmed or discarded them; waiting ones are as of today.
    const all=sales.flatMap(s=>(s.payments||[]).map(p=>({s,p})));
    const rev=all.filter(x=>(x.p.status==="confirmed"||x.p.status==="rejected")&&inRange(x.p.confirmedOn,r)).sort((a,b)=>String(a.p.confirmedOn).localeCompare(String(b.p.confirmedOn))||String(a.p.reviewedAt||"").localeCompare(String(b.p.reviewedAt||"")));
    const wait=all.filter(x=>x.p.status==="submitted").sort((a,b)=>String(a.p.paidOn).localeCompare(String(b.p.paidOn)));
    const conf=rev.filter(x=>x.p.status==="confirmed"),disc=rev.filter(x=>x.p.status==="rejected"), amt=list=>list.reduce((a,x)=>a+(Number(x.p.amount)||0),0);
    const me=ROLE()==="cashier", mine=list=>list.filter(x=>x.p.confirmedBy===S.me.id);
    const typeN=t=>(PAY_TYPES.find(x=>x[0]===t)||[t,t])[1], methN=t=>(PAY_METHODS.find(x=>x[0]===t)||[t,t||"—"])[1];
    const who=s=>[cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s)))];
    const result=p=>p.status==="confirmed"?cell("Confirmed",'<span class="chip ok">Confirmed</span>'):cell("Discarded: "+(p.discardReason||""),'<span class="chip bad">Discarded</span>'+(p.discardReason?'<div class="tiny muted">'+esc(p.discardReason)+"</div>":""));
    return {tiles:[T("Confirmed",pesoShort(amt(conf)),conf.length+" payment"+(conf.length===1?"":"s")+(me?" · "+mine(conf).length+" by you":"")),
        T("Discarded",disc.length,disc.length?pesoShort(amt(disc))+" not found in the bank records"+(me?" · "+mine(disc).length+" by you":""):"None discarded",false),
        T("Waiting for confirmation",wait.length,wait.length?pesoShort(amt(wait))+" as of today":"Nothing waiting",wait.length>0)],
      tables:[{title:"Confirmed and discarded",hint:rev.length+" reviewed in this period · dated by the day of review",cols:[["Reviewed on"],["Buyer"],["Lot"],["Type"],["Method"],["Reference"],["Paid on"],["Amount","right"],["Result"],["By"]],
          rows:rev.map(({s,p})=>({sale:me?null:s.id,cells:[cell(p.confirmedOn,fmtDate(p.confirmedOn))].concat(who(s),[cell(typeN(p.type)),cell(methN(p.method)),cell(p.ref||""),cell(p.paidOn,fmtDate(p.paidOn)),money(Number(p.amount)||0),result(p),cell(nameOf(p.confirmedBy))])})),
          foot:[cell("Confirmed total"),cell(""),cell(""),cell(""),cell(""),cell(""),cell(""),money(amt(conf)),cell(conf.length+" confirmed · "+disc.length+" discarded"),cell("")],
          empty:"No payments were confirmed or discarded in this period."},
        {title:"By payment type",hint:"Confirmed in this period",cols:[["Type"],["Confirmed","right"],["Amount","right"],["Discarded","right"]],
          rows:PAY_TYPES.filter(([t])=>rev.some(x=>x.p.type===t)).map(([t,n])=>{const c=conf.filter(x=>x.p.type===t);return {cells:[cell(n),cell(c.length),money(amt(c)),cell(disc.filter(x=>x.p.type===t).length)]};}),
          foot:[cell("Total"),cell(conf.length),money(amt(conf)),cell(disc.length)],empty:"No payments reviewed in this period."},
        {title:"Waiting for confirmation",hint:"As of today, whatever the period",cols:[["Paid on"],["Buyer"],["Lot"],["Type"],["Method"],["Reference"],["Amount","right"]],
          rows:wait.map(({s,p})=>({sale:me?null:s.id,cells:[cell(p.paidOn,fmtDate(p.paidOn))].concat(who(s),[cell(typeN(p.type)),cell(methN(p.method)),cell(p.ref||""),money(Number(p.amount)||0)])})),empty:"Nothing is waiting for confirmation."}]};
  }
  if(k==="docs"){
    const ver=active.filter(s=>inRange(loggedOn(s,"verified"),r));
    const daysOf=s=>Math.max(0,dayDiff(loggedOn(s,"verified"),s.heldOn||loggedOn(s,"verified")));
    const days=ver.map(daysOf);
    const avg=days.length?Math.round(days.reduce((a,b)=>a+b,0)/days.length):null;
    const open=active.filter(s=>s.phase!=="verified").map(s=>{const rq=openReqs(s);return {s,sub:rq.filter(q=>q.status==="submitted").length,pend:rq.filter(q=>q.status==="pending"&&q.who==="broker").length,ret:rq.filter(q=>q.status==="returned").length,od:overdueReqs(s),next:rq.filter(q=>q.due&&q.status==="pending").map(q=>q.due).sort()[0]||""};})
      .filter(x=>x.sub||x.pend||x.ret||x.od.length).sort((a,b)=>b.od.length-a.od.length||String(a.next).localeCompare(String(b.next)));
    const awaiting=pendingDocs().filter(x=>S.f.rproj==="all"||!S.f.rproj||x.sale.projectId===S.f.rproj).length;
    const overdueN=open.reduce((a,x)=>a+x.od.length,0);
    // Document-level work in the period: each hard copy verified, returned with an issue, or accepted at the office.
    const docRows=sales.flatMap(s=>reqRows(s).filter(isOfficeDoc).map(q=>({s,q})));
    const dVer=docRows.filter(x=>x.q.status==="complete"&&inRange(x.q.verAt,r)).sort((a,b)=>String(a.q.verAt).localeCompare(String(b.q.verAt)));
    const dRet=docRows.flatMap(x=>(x.q.issues||[]).filter(i=>inRange(i.at,r)).map(i=>({...x,i}))).sort((a,b)=>String(a.i.at).localeCompare(String(b.i.at)));
    const dRec=docRows.filter(x=>inRange(x.q.recAt,r)).length+dRet.length;   // a returned copy was received before it went back
    const byMe=list=>list.filter(x=>(x.i?x.i.by:x.q.verBy)===S.me.id).length;
    const docCell=(s,q)=>[cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell(q.n.split(" — ")[0])];
    const full={tiles:[T("Documents verified",dVer.length,ROLE()==="docs"?byMe(dVer)+" by you in this period":"in this period"),
        T("Returned with an issue",dRet.length,ROLE()==="docs"?byMe(dRet)+" by you in this period":"in this period",false),
        T("Accepted at the office",dRec,"hard copies in this period"),T(ROLE()==="docs"?"Awaiting your verification":"Awaiting verification",awaiting,"Accepted at the office, as of today",awaiting>0),T("Overdue documents",overdueN,"Across "+open.filter(x=>x.od.length).length+" booking(s), as of today",overdueN>0),
        T("Bookings verified",ver.length,"in this period · "+pesoShort(sumPrice(ver))),T("Average time to verify",avg==null?"—":avg+" days","from reservation to verified, for bookings verified in this period")],
      tables:[{title:"Bookings with documents outstanding",hint:"As of today, whatever the period",cols:[["Buyer"],["Unit"],["Phase"],["Broker"],["To verify","right"],["Not yet received","right"],["Returned","right"],["Overdue","right"],["Next due"]],
          rows:open.map(x=>({sale:x.s.id,cells:[cell(x.s.buyer&&x.s.buyer.name||"","<b>"+esc(x.s.buyer&&x.s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(x.s))),cell(PH(x.s.phase).n,phaseChip(x.s.phase)),cell(nameOf(x.s.brokerId)),cell(x.sub),cell(x.pend),cell(x.ret,x.ret?'<span style="color:var(--bad)">'+x.ret+"</span>":'<span class="muted">0</span>'),
            cell(x.od.length,x.od.length?'<b style="color:var(--bad)">'+x.od.length+"</b>":'<span class="muted">0</span>'),cell(x.next,x.next?fmtDate(x.next):"—")]})),empty:"Every booking is up to date."},
        {title:"Documents verified",hint:dVer.length+" document"+(dVer.length===1?"":"s")+" in this period",cols:[["Verified on"],["Buyer"],["Unit"],["Document"],["Accepted on"],["Verified by"]],
          rows:dVer.map(({s,q})=>({sale:s.id,cells:[cell(q.verAt,fmtDate(q.verAt))].concat(docCell(s,q),[cell(q.recAt,q.recAt?fmtDate(q.recAt):"—"),cell(nameOf(q.verBy))])})),empty:"No documents verified in this period."},
        {title:"Returned with an issue",hint:dRet.length+" in this period",cols:[["Returned on"],["Buyer"],["Unit"],["Document"],["Reason"],["Returned by"],["Now"]],
          rows:dRet.map(({s,q,i})=>({sale:s.id,cells:[cell(dOnly(i.at),fmtDate(i.at))].concat(docCell(s,q),[cell(i.reason||""),cell(nameOf(i.by)),
            cell(q.status==="complete"?"Verified":q.status==="submitted"?"Accepted again":q.status==="returned"?(q.sentAt?"Corrected copy submitted":"Waiting for broker"):"Pending",
              q.status==="complete"?'<span class="chip ok">Verified</span>':q.status==="returned"?'<span class="chip bad">'+(q.sentAt?"Corrected copy submitted":"Waiting for broker")+"</span>":'<span class="chip warn">Received again</span>')])})),
          empty:"Nothing was returned in this period."},
        {title:"Bookings verified",hint:ver.length+" booking"+(ver.length===1?"":"s")+" reached RESERVED AND VERIFIED in this period",cols:[["Verified on"],["Buyer"],["Unit"],["Property"],["Broker"],["Days to verify","right"],["Price","right"]],
          rows:ver.sort((a,b)=>loggedOn(a,"verified").localeCompare(loggedOn(b,"verified"))).map(s=>({sale:s.id,cells:[cell(loggedOn(s,"verified"),fmtDate(loggedOn(s,"verified"))),cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell((projOf(s)||{}).name||""),cell(nameOf(s.brokerId)),cell(daysOf(s)),money(priceOf(s))]})),
          empty:"No bookings verified in this period."}]};
    // Sales Documentation sees only its own work: documents verified and documents returned.
    return ROLE()==="docs"?{tiles:full.tiles.slice(0,2),tables:full.tables.filter(t=>t.title==="Documents verified"||t.title==="Returned with an issue")}:full;
  }
  if(k==="mydocs"){
    // The broker's own documents: the copy sent in the period, plus earlier copies the office returned for correction.
    const vd=RULES().verifyDays;
    const rows0=sales.flatMap(s=>reqRows(s).filter(isOfficeDoc).map(q=>({s,q})));
    const cur=rows0.filter(x=>inRange(x.q.sentAt||(!x.q.sentAt&&x.q.recAt?x.q.recAt:""),r)).map(x=>({...x,d:x.q.sentAt||x.q.recAt}));
    const old=rows0.flatMap(x=>(x.q.issues||[]).filter(i=>i.receivedAt&&inRange(i.receivedAt,r)).map(i=>({...x,d:i.receivedAt,i})));
    const list=cur.concat(old).sort((a,b)=>String(a.d).localeCompare(String(b.d)));
    const now=list.filter(x=>!x.i), recv=now.filter(x=>x.q.recAt), ver=now.filter(x=>x.q.status==="complete"), back=now.filter(x=>x.q.status==="returned");
    const sentBox=x=>x.i?roBox(true,"Submitted",x.i.receivedAt?"":"",S.me.id):x.q.sentAt?roBox(true,"Submitted",x.q.sentAt,x.q.sentBy):roBox(true,"Submitted","","","handed in at the office");
    const recBox=x=>x.i?roBox(true,"Accepted",x.i.receivedAt,x.i.receivedBy):x.q.recAt?roBox(true,"Accepted",x.q.recAt,x.q.recBy):roBox(false,"Accepted","","","submitted, not yet accepted");
    const verBox=x=>x.i?roBox(false,"Verified","","","Returned "+fmtShort(x.i.at)+": "+(x.i.reason||""),true)
      :x.q.status==="complete"?roBox(true,"Verified",x.q.verAt,x.q.verBy)
      :x.q.status==="returned"?roBox(false,"Verified","","","Returned: "+(x.q.note||"")+(x.q.sentAt?" · corrected copy submitted":""),true)
      :x.q.recAt?roBox(false,"Verified","","","with Sales Documentation"):roBox(false,"Verified");
    const docC=(s,q)=>[cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell(q.n.split(" — ")[0])];
    return {tiles:[T("Documents submitted",now.length,"in this period"),T("Accepted by the office",recv.length,now.length-recv.length?(now.length-recv.length)+" submitted, not yet accepted":"all received"),
        T("Verified",ver.length,recv.length-ver.length-back.length>0?(recv.length-ver.length-back.length)+" with Sales Documentation":"none waiting"),
        T("Returned for correction",old.length,back.filter(x=>!x.q.sentAt).length?back.filter(x=>!x.q.sentAt).length+" still need a corrected copy from you":"nothing to fix",back.some(x=>!x.q.sentAt))],
      tables:[{title:"Documents submitted",hint:list.length+" in this period · oldest first",cols:[["Date"],["Buyer"],["Lot"],["Document"],["Submitted"],["Accepted"],["Verified"]],
        rows:list.map(x=>({sale:x.s.id,cells:[cell(x.d,fmtDate(x.d))].concat(docC(x.s,x.q),[sentBox(x),recBox(x),verBox(x)])})),empty:"You did not submit any documents in this period."}]};
  }
  if(k==="received"){
    const vd=RULES().verifyDays;
    // every copy received in the period: the current copy, plus earlier copies that Sales Documentation returned
    const docRows=sales.flatMap(s=>reqRows(s).filter(isOfficeDoc).map(q=>({s,q})));
    const cur=docRows.filter(x=>inRange(x.q.recAt,r)).map(x=>({...x,recAt:x.q.recAt,recBy:x.q.recBy,state:x.q.status}));
    const old=docRows.flatMap(x=>(x.q.issues||[]).filter(i=>i.receivedAt&&inRange(i.receivedAt,r)).map(i=>({...x,recAt:i.receivedAt,recBy:i.receivedBy,state:"returned-copy",i})));
    const list=cur.concat(old).sort((a,b)=>String(a.recAt).localeCompare(String(b.recAt)));
    const n=st=>list.filter(x=>x.state===st).length, waiting=list.filter(x=>x.state==="submitted"), late=waiting.filter(x=>daysWaiting(x.q)>vd);
    const docC=(s,q)=>[cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell(q.n.split(" — ")[0])];
    const verBox=x=>x.state==="complete"?roBox(true,"Verified",x.q.verAt,x.q.verBy)
      :x.state==="returned-copy"?roBox(false,"Verified","","","Returned "+fmtShort(x.i.at),true)
      :x.state==="submitted"?(d=>roBox(false,"Verified","","",d?d+" day"+(d===1?"":"s")+" waiting":"waiting since today",d>vd))(daysWaiting(x.q)):roBox(false,"Verified");
    const allLate=staleDocs().filter(x=>!S.f.rproj||S.f.rproj==="all"||x.sale.projectId===S.f.rproj);
    return {tiles:[T("Accepted",list.length,"hard copies accepted in this period"),T("Verified",n("complete"),"of those, verified by Sales Documentation"),
        T("Returned with an issue",n("returned-copy"),"copies sent back for correction"),T("Not yet verified",waiting.length,late.length?late.length+" waiting more than "+vd+" day"+(vd===1?"":"s"):"none waiting too long",late.length>0),
        T("Waiting too long now",allLate.length,"any date · more than "+vd+" day"+(vd===1?"":"s")+" without verification",allLate.length>0)],
      tables:[{title:"Waiting too long",hint:"As of today, whatever the period · accepted more than "+vd+" day"+(vd===1?"":"s")+" ago and not yet verified",cols:[["Accepted on"],["Buyer"],["Unit"],["Document"],["Accepted by"],["Waiting","right"]],
          rows:allLate.map(({sale:s,req:q,days})=>({sale:s.id,cells:[cell(q.recAt,fmtDate(q.recAt))].concat(docC(s,q),[cell(nameOf(q.recBy)),cell(days,'<b style="color:var(--bad)">'+days+" days</b>")])})),empty:"Nothing is waiting too long. Every received document has been verified on time."},
        {title:"Documents accepted",hint:list.length+" in this period",cols:[["Date"],["Buyer"],["Lot"],["Document"],["Accepted"],["Verified"]],
          rows:list.map(x=>({sale:x.s.id,cells:[cell(x.recAt,fmtDate(x.recAt))].concat(docC(x.s,x.q),[roBox(true,"Accepted",x.recAt,x.recBy),verBox(x)])})),empty:"No documents were accepted in this period."}]};
  }
  if(k==="reminders"){
    // One row per reminder recorded on a booking — "system" for the automatic ones, a name for a manual nudge from the office.
    const all=sales.flatMap(s=>(s.reminders||[]).map(x=>({s,x}))).filter(({x})=>inRange(x.at,r)).sort((a,b)=>String(b.x.at).localeCompare(String(a.x.at)));
    const byBroker=new Map();
    all.forEach(({s,x})=>{const id=s.brokerId,row=byBroker.get(id)||{n:0,last:""};row.n++;if(x.at>row.last)row.last=x.at;byBroker.set(id,row);});
    const brokerRows=[...byBroker.entries()].map(([id,row])=>({id,...row})).sort((a,b)=>b.n-a.n);
    const manual=all.filter(({x})=>x.by!=="system").length;
    return {tiles:[T("Reminders sent",all.length,"in this period · "+manual+" manual, "+(all.length-manual)+" automatic"),
        T("Brokers reminded",brokerRows.length,"of "+S.people.filter(p=>p.role==="broker").length+" brokers and agents"),
        T("Most reminded",brokerRows[0]?esc(nameOf(brokerRows[0].id)):"—",brokerRows[0]?brokerRows[0].n+" reminder"+(brokerRows[0].n===1?"":"s"):"No reminders in this period")],
      tables:[{title:"By broker / agent",hint:"Ranked by reminders sent in this period",cols:[["Broker / agent"],["Reminders","right"],["Last reminder"]],
          rows:brokerRows.map(b=>({cells:[cell(nameOf(b.id),"<b>"+esc(nameOf(b.id))+"</b>"),cell(b.n),cell(b.last,b.last?fmtDate(b.last):"—")]})),empty:"No reminders recorded in this period."},
        {title:"Reminders sent",hint:all.length+" in this period · newest first",cols:[["Date"],["Buyer"],["Unit"],["Broker / agent"],["Sent by"],["Note"]],
          rows:all.map(({s,x})=>({sale:s.id,cells:[cell(x.at,fmtDT(new Date(x.at))),cell(s.buyer&&s.buyer.name||"","<b>"+esc(s.buyer&&s.buyer.name||"—")+"</b>"),cell(lotLabel(lotOf(s))),cell(nameOf(s.brokerId)),cell(x.by==="system"?"System":nameOf(x.by)),cell(x.note||"")]})),
          empty:"No reminders recorded in this period."}]};
  }
  if(k==="inventory"){
    const projs=S.projects.filter(p=>S.f.rproj==="all"||!S.f.rproj||p.id===S.f.rproj);
    const tot=Object.fromEntries(PHASES.map(x=>[x.k,0]));let units=0,openVal=0,priced=0;
    const rows=projs.map(p=>{
      const lots=S.lots.filter(l=>l.projectId===p.id),g=Object.fromEntries(PHASES.map(x=>[x.k,0]));
      lots.forEach(l=>{const k2=lotState(l).k;g[k2]++;tot[k2]++;if(isOpenState(k2)&&unitPrice(l)>0){openVal+=unitPrice(l);priced++;}});units+=lots.length;
      const taken=g.reserved+g.paid+g.documented+g.verified+g.contract+g.sold;
      return {cells:[cell(p.name,"<b>"+esc(p.name)+"</b>"),cell(lots.length),cell(g.unavailable),cell(g.open+g.rfo),cell(g.reserved),cell(g.paid+g.documented),cell(g.verified+g.contract),cell(g.sold),cell(lots.length?Math.round(taken/lots.length*100)+"%":"0%")]};
    });
    const sold=tot.reserved+tot.paid+tot.documented+tot.verified+tot.contract+tot.sold;
    return {tiles:[T("Units",units,projs.length+" propert"+(projs.length===1?"y":"ies")),T("Open for sale",tot.open+tot.rfo,tot.rfo+" RFO · "+tot.unavailable+" not yet for sale"),
        T("Taken",sold,units?Math.round(sold/units*100)+"% of units reserved or further · "+tot.sold+" sold":"No units yet"),T("Open stock value",priced?pesoShort(openVal):"—",priced?priced+" priced open units":"Prices not loaded yet")],
      tables:[{title:"By property",hint:"As of today",cols:[["Property"],["Units","right"],["Not yet for sale","right"],["Open (incl. RFO)","right"],["Reserved","right"],["Paid / documented","right"],["Verified / contract","right"],["Sold","right"],["Taken","right"]],
        rows,foot:[cell("Total"),cell(units),cell(tot.unavailable),cell(tot.open+tot.rfo),cell(tot.reserved),cell(tot.paid+tot.documented),cell(tot.verified+tot.contract),cell(tot.sold),cell(units?Math.round(sold/units*100)+"%":"0%")],empty:"No properties yet."}]};
  }
  return {tiles:[],tables:[]};
}

/* Leaderboard of brokers for a date range. Office groups only (brokers never see other brokers' results). Equal scores share a rank. */
const RANKS=[["value","Verified sales value"],["count","Verified bookings"],["res","New reservations"]];
function topBrokers(r,metric,proj){
  const all=S.sales.filter(s=>!proj||proj==="all"||s.projectId===proj);
  const rows=S.people.filter(p=>p.role==="broker").map(b=>{
    const mine=all.filter(s=>s.brokerId===b.id);
    const ver=mine.filter(s=>s.status!=="cancelled"&&inRange(loggedOn(s,"verified"),r)), res=mine.filter(s=>inRange(s.heldOn,r));
    return {b,value:sumPrice(ver),count:ver.length,res:res.length,resVal:sumPrice(res)};
  });
  const key=metric||"value", tie=key==="value"?"count":"value";
  rows.sort((a,b)=>b[key]-a[key]||b[tie]-a[tie]||a.b.name.localeCompare(b.b.name));
  rows.forEach((x,i)=>{x.rank=!x[key]?null:i&&x[key]===rows[i-1][key]?rows[i-1].rank:i+1;});   // no result, no place
  return rows;
}
const rankFmt=(x,k)=>k==="value"?pesoShort(x.value):k==="count"?x.count+" verified":x.res+" reservation"+(x.res===1?"":"s");
function leaderboardHTML(rows,k,limit){
  const list=limit?rows.filter(x=>x[k]>0).slice(0,limit):rows, max=Math.max(1,...rows.map(x=>x[k]));
  if(!rows.length)return '<div class="empty">No brokers set up yet.</div>';
  if(!list.length)return '<div class="empty">No broker has a verified booking yet in this period.</div>';
  return '<div class="funnel">'+list.map(x=>{
    const zero=!x[k];
    const sub=k==="value"?x.count+" verified · "+x.res+" new":k==="count"?pesoShort(x.value)+" · "+x.res+" new":pesoShort(x.resVal)+" reserved";
    return '<div class="frow lb'+(zero?" zero":"")+'"><div class="fname"><i class="rk'+(!zero&&x.rank<=3?" r"+x.rank:"")+'">'+(x.rank||"–")+'</i><span style="min-width:0"><b>'+esc(x.b.name)+'</b><span class="tiny muted" style="display:block">'+esc(x.b.agency||"Independent")+'</span></span></div>'+
      '<div class="bartrack"><div class="bar" style="width:'+(x[k]/max*100)+'%;background:var(--brand-2)"></div></div>'+
      '<div class="fnum"><b>'+esc(rankFmt(x,k))+'</b><div class="tiny muted">'+esc(sub)+"</div></div></div>";
  }).join("")+"</div>";
}

function viewReports(el){
  const list=myReports();
  if(!list.find(x=>x.k===S.f.rep))S.f.rep=list[0]&&list[0].k;
  const def=list.find(x=>x.k===S.f.rep);
  if(!def){el.innerHTML='<div class="card"><div class="empty">There are no reports for your user group.</div></div>';return;}
  const r=reportRange();
  let rep=buildReport(def.k,r);
  const q=(S.f.rq||"").trim().toLowerCase();
  // the search narrows each table's own rows, read straight off the cell values already shown — tiles stay as totals for the period
  if(q)rep=Object.assign({},rep,{tables:rep.tables.map(t=>Object.assign({},t,{rows:t.rows.filter(row=>row.cells.some(c=>String(c.v).toLowerCase().includes(q)))}))});
  S.lastReport={def,r,rep};
  const sel=(id,val,opts)=>'<select data-filter="'+id+'" aria-label="'+id+'">'+opts.map(([v,n])=>'<option value="'+v+'"'+(v===val?" selected":"")+">"+esc(n)+"</option>").join("")+"</select>";
  // one control card: which report on top, then the period, property and download
  const per=S.f.period||"month";
  const tabs=list.length>1?'<div class="seg ptabs rtabs" role="tablist">'+list.map(x=>'<button data-rep="'+x.k+'" aria-pressed="'+(x.k===def.k)+'">'+esc(x.n)+"</button>").join("")+"</div>":'<h2 style="font-size:15px">'+esc(def.n)+"</h2>";
  const filters='<div class="rtool">'+
    '<input data-filter="rq" placeholder="Search this report’s rows" value="'+esc(S.f.rq||"")+'">'+
    (def.period?'<div class="seg rper" aria-label="Period">'+PERIODS.map(([v,n])=>'<button data-period="'+v+'" aria-pressed="'+(v===per)+'">'+esc(n)+"</button>").join("")+"</div>"+
      (per==="custom"?'<label class="datef"><span>From</span><input type="date" id="rep_from" data-filter="rfrom" value="'+esc(r.from)+'"'+(r.to?' max="'+r.to+'"':"")+'></label>'+
        '<label class="datef"><span>To</span><input type="date" id="rep_to" data-filter="rto" value="'+esc(r.to)+'"'+(r.from?' min="'+r.from+'"':"")+'></label>':""):"")+
    sel("rproj",S.f.rproj||"all",[["all","All properties"]].concat(S.projects.map(p=>[p.id,p.name])))+
    (ROLE()!=="broker"?sel("rbroker",S.f.rbroker||"all",[["all","All brokers & agents"]].concat(S.people.filter(p=>p.role==="broker").sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name+(p.btype==="agent"?" (Agent)":"")]))):"")+
    '<span class="rrange">'+(def.period?"Showing "+esc(rangeLabel(r)):"As of "+fmtDate(today()))+"</span>"+
    ((window.claude||S.web)&&!S.demo?'<button class="btn sm" data-act="repcsv" style="margin-left:auto">Download CSV</button>':"")+"</div>";
  const kc=t=>t.ph?"var(--ph-"+t.ph+"-ln)":t.alert?"var(--gold)":"var(--brand-2)";
  const tiles=rep.tiles.length?'<div class="tiles kpis rkpis">'+rep.tiles.map(t=>'<div class="tile kpi'+(t.alert?" alert":"")+'" style="--kc:'+kc(t)+'"><div class="lbl">'+esc(t.l)+'</div><div class="val">'+t.v+'</div><div class="sub">'+esc(t.s)+"</div></div>").join("")+"</div>":"";
  const tables=(rep.html||"")+rep.tables.filter(t=>!t.csvOnly).map(t=>{
    const inCard=t.inCard;
    const th=t.cols.map(([n,a])=>"<th"+(a?' class="'+a+'"':"")+">"+esc(n)+"</th>").join("");
    const td=(c,i)=>"<td"+(t.cols[i][1]?' class="'+t.cols[i][1]+' num"':"")+">"+c.h+"</td>";
    const body=t.rows.length?t.rows.map(row=>"<tr"+(row.sale?' class="clickable" data-sale="'+row.sale+'"':"")+">"+row.cells.map(td).join("")+"</tr>").join("")
      :'<tr><td colspan="'+t.cols.length+'" class="empty">'+esc(t.empty||"Nothing to show.")+"</td></tr>";
    const foot=t.foot&&t.rows.length?"<tfoot><tr>"+t.foot.map((c,i)=>"<td"+(t.cols[i][1]?' class="'+t.cols[i][1]+' num"':"")+"><b>"+c.h+"</b></td>").join("")+"</tr></tfoot>":"";
    const tbl='<div class="tblwrap"><table><thead><tr>'+th+"</tr></thead><tbody>"+body+"</tbody>"+foot+"</table></div>";
    return inCard?tbl+"</div>":'<div class="card"><header><h2>'+esc(t.title)+'</h2><span class="hint">'+esc(t.hint||"")+"</span></header>"+tbl+"</div>";
  }).join("");
  el.innerHTML='<div class="card rcard"><div class="rhead">'+tabs+"</div>"+filters+"</div>"+tiles+tables;
}

/* CSV of every table on the current report, offered through the viewer's save dialog. */
async function downloadReportCSV(){
  const L=S.lastReport;if(!L)return;
  const q=v=>{const s=String(v==null?"":v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const lines=[["HAUSTALK Sales Desk — "+L.def.n],[L.def.period?"Period: "+rangeLabel(L.r):"As of "+fmtDate(today())],["Property: "+(S.f.rproj&&S.f.rproj!=="all"?(byId(S.projects,S.f.rproj)||{}).name:"All properties")],
    ["Broker / agent: "+(S.f.rbroker&&S.f.rbroker!=="all"?nameOf(S.f.rbroker):"All")],[]];
  L.rep.tiles.forEach(t=>lines.push([t.l,String(t.v).replace(/<[^>]+>/g,""),t.s]));
  L.rep.tables.forEach(t=>{lines.push([],[t.title]);lines.push(t.cols.map(c=>c[0]));t.rows.forEach(row=>lines.push(row.cells.map(c=>c.v)));if(t.foot&&t.rows.length)lines.push(t.foot.map(c=>c.v));});
  const csv="﻿"+lines.map(l=>l.map(q).join(",")).join("\r\n");
  const name="haustalk-"+L.def.k+"-"+(L.def.period?(L.r.from||"start")+"-to-"+(L.r.to||today()):today())+".csv";
  if(S.web){webDownload(name,csv);toast("Saved "+name);return;}
  let dl=null;try{dl=await window.claude.use("downloads");}catch(e){dl=null;}
  if(!dl){toast("Downloads aren't available in this view. Open the desk from your Claude sidebar.");return;}
  try{await dl.save({filename:name,data:csv});toast("Saved "+name);}
  catch(e){if(e&&e.code==="declined")return;toast(e&&e.code==="rate_limited"?"A save is already waiting for your answer.":"Couldn't save the file ("+((e&&e.code)||"unknown")+").");}
}
