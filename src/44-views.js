/* Email sign-in release (Dec 5, 2026): renewal and My Agents wording refer to email sign-in. */

/* ============================ dashboard (REQ-004 / REQ-005) ============================ */
const expiryChip=s=>{if(saleOnHold(s))return '<span class="chip idle" title="The broker\'s account has ended. This booking is not cancelled while they renew; the days on hold are added to its deadline.">on hold · broker renewing</span>';
  const e=expiryInfo(s);if(!e)return "";
  return '<span class="chip '+(e.late?"bad":e.hours<8*24?"warn":"idle")+'" title="'+esc("Documents due "+fmtDT(e.due)+(e.noCancel?" · automatic cancellation switched off by Administration":""))+'">'+
    (e.late?(e.noCancel?"overdue · auto-cancel off":"cancelling"):"docs due in "+hoursTxt(e.hours))+(e.overridden?" · extended":"")+(e.noCancel&&!e.late?" · auto-cancel off":"")+"</span>";};
const phaseShort=k=>{const p=PH(k);return '<span class="chip '+p.chip+'" title="'+esc(p.n)+'"><span class="dot"></span>'+esc(p.short)+"</span>";};   // compact phase chip for tables; full name on hover
const submittedChip=s=>{const n=reqRows(s).filter(r=>r.phase===s.phase&&r.who==="broker"&&r.status==="submitted").length;return n?'<span class="chip ph-reserved">'+n+" to verify</span>":"";};
/* Sales Documentation's dashboard: only documents waiting for verification, verified, and returned. */
function viewDocsDash(el){
  const T0=today(), m=presetRange("month"), vd=RULES().verifyDays;
  const docs=activeSales().concat(S.sales.filter(s=>s.status==="cancelled")).flatMap(s=>reqRows(s).filter(isOfficeDoc).map(q=>({s,q})));
  const live=docs.filter(x=>x.s.status!=="cancelled");
  const pend=live.filter(x=>x.q.status==="submitted").sort((a,b)=>String(a.q.recAt).localeCompare(String(b.q.recAt)));
  const late=pend.filter(x=>daysWaiting(x.q)>vd);
  const verToday=docs.filter(x=>x.q.status==="complete"&&x.q.verAt===T0), verMonth=docs.filter(x=>x.q.status==="complete"&&inRange(x.q.verAt,m));
  const ret=live.filter(x=>x.q.status==="returned").sort((a,b)=>String(((a.q.issues||[]).slice(-1)[0]||{}).at||"").localeCompare(String(((b.q.issues||[]).slice(-1)[0]||{}).at||"")));
  const verList=docs.filter(x=>x.q.status==="complete"&&x.q.verAt&&dayDiff(T0,x.q.verAt)<=6).sort((a,b)=>String(a.q.verAt).localeCompare(String(b.q.verAt)));
  const who=s=>'<b>'+esc(s.buyer&&s.buyer.name||"—")+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+"</div>";
  const nm=id=>esc((personOf(id)||{}).name||"");
  const tile=(l,v,sub,alert,k)=>'<div class="tile'+(alert?" alert":"")+(k?" clickable":"")+'"'+(k?' data-goto-docs="'+k+'"':"")+'><div class="lbl">'+esc(l)+'</div><div class="val">'+v+'</div><div class="sub">'+esc(sub)+"</div></div>";
  const card=(title,hint,head,rows,empty)=>'<div class="card"><header><h2>'+title+'</h2><span class="hint">'+hint+'</span></header><div class="tblwrap"><table><thead><tr>'+head+"</tr></thead><tbody>"+(rows||'<tr><td colspan="5" class="empty">'+empty+"</td></tr>")+"</tbody></table></div></div>";
  const pendRows=pend.map(({s,q})=>{const d=daysWaiting(q);return '<tr><td class="clickable" data-sale="'+s.id+'">'+who(s)+"</td><td>"+esc(q.n.split(" — ")[0])+'</td><td class="tiny">'+fmtShort(q.recAt)+" · "+nm(q.recBy)+'</td><td><span class="chip '+(d>vd?"bad":d?"warn":"idle")+'">'+(d?d+" day"+(d===1?"":"s"):"today")+'</span></td><td class="right">'+docTicks(s,q,true)+"</td></tr>";}).join("");
  const retRows=ret.map(({s,q})=>{const i=(q.issues||[]).slice(-1)[0]||{};return '<tr class="clickable" data-sale="'+s.id+'"><td>'+who(s)+"</td><td>"+esc(q.n.split(" — ")[0])+'</td><td class="tiny" style="color:var(--bad)">'+esc(q.note||i.reason||"")+'</td><td class="tiny">'+fmtShort(i.at)+" · "+nm(i.by)+'</td><td class="right">'+(q.sentAt?'<span class="chip warn">Corrected copy submitted</span>':'<span class="chip bad">Waiting for broker</span>')+"</td></tr>";}).join("");
  const verRows=verList.map(({s,q})=>'<tr class="clickable" data-sale="'+s.id+'"><td>'+who(s)+"</td><td>"+esc(q.n.split(" — ")[0])+'</td><td class="tiny">'+fmtShort(q.recAt)+'</td><td class="tiny">'+fmtShort(q.verAt)+" · "+nm(q.verBy)+'</td><td class="right"><span class="chip ok">✓ Verified</span></td></tr>').join("");
  el.innerHTML='<div class="tiles">'+
      tile("Pending verification",pend.length,pend.length?(late.length?late.length+" waiting more than "+vd+" day"+(vd===1?"":"s"):"oldest received "+fmtShort(pend[0].q.recAt)):"Nothing waiting",late.length>0,"verify")+
      tile("Verified today",verToday.length,verToday.filter(x=>x.q.verBy===S.me.id).length+" by you")+
      tile("Verified this month",verMonth.length,verMonth.filter(x=>x.q.verBy===S.me.id).length+" by you")+
      (()=>{const qd=docsBrokerQueue();return '<div class="tile clickable'+(qd.n?" alert":"")+'" data-nav="people"><div class="lbl">Broker applications &amp; renewals</div><div class="val">'+qd.n+'</div><div class="sub">'+(qd.n?"to check, accept or verify":qd.apps.length+" pending application"+(qd.apps.length===1?"":"s")+" · nothing to verify")+"</div></div>";})()+
      tile("Returned",ret.length,ret.length?ret.filter(x=>x.q.sentAt).length+" corrected cop"+(ret.filter(x=>x.q.sentAt).length===1?"y":"ies")+" on the way":"Nothing out for correction",false,"returned")+"</div>"+
    docsTodoCard()+
    card("Pending verification","Accepted at the office, oldest first · tick Verified or return it with the reason","<th>Buyer · lot</th><th>Document</th><th>Accepted</th><th>Waiting</th><th class=\"right\"></th>",pendRows,"Nothing is waiting for verification.")+
    card("Returned","Sent back for correction · the broker sends a corrected copy and Administration receives it again","<th>Buyer · lot</th><th>Document</th><th>Reason</th><th>Returned</th><th class=\"right\">Now</th>",retRows,"No documents are out for correction.")+
    card("Verified","Last 7 days","<th>Buyer · lot</th><th>Document</th><th>Accepted</th><th>Verified</th><th class=\"right\"></th>",verRows,"Nothing verified in the last 7 days.");
}
function viewDash(el){
  if(ROLE()==="docs")return viewDocsDash(el);
  const sales=activeSales();
  const byPhase=k=>sales.filter(s=>s.phase===k);
  const cnt=Object.fromEntries(PHASES.map(p=>[p.k,0]));let soldBefore=0;S.lots.forEach(l=>{const st=lotState(l);cnt[st.k]++;if(st.legacy)soldBefore++;});
  const soldBooked=cnt.sold-soldBefore;   // units sold through a booking here; the rest were sold before this system (price list), with no booking or value on file
  const verified=byPhase("verified"),verVal=verified.reduce((a,s)=>a+(Number(s.price)||0),0);
  const reservedVal=byPhase("paid").concat(byPhase("documented")).reduce((a,s)=>a+(Number(s.price)||0),0);
  const verified2=sales.filter(s=>phaseIdx(s)>=PIDX.verified),ver2Val=verified2.reduce((a,s)=>a+(Number(s.price)||0),0),slow=slowVerification();
  const exp24=expiringSales(24),rem=remindSales();
  const due=sales.reduce((a,s)=>a+commissionDue(s),0),rel=sales.reduce((a,s)=>a+commissionReleased(s),0);
  const q=pendingPays(),dq=pendingDocs();
  const overdue=sales.reduce((a,s)=>a+overdueReqs(s).length,0),soon=sales.reduce((a,s)=>a+dueSoonReqs(s,2).length,0);
  const stale=staleDocs(), vd=RULES().verifyDays;
  const tile=(l,v,s,alert)=>({alert,h:'<div class="arow'+(alert?" alert":v===0||v==="₱0"?" quiet":"")+'"><div class="ainfo"><div class="al">'+esc(l)+'</div><div class="as">'+esc(s)+'</div></div><div class="av">'+v+"</div></div>"});
  const kpi=(ph,l,v,s)=>'<div class="tile kpi" style="--kc:var(--'+ph+'-ln)"><div class="lbl">'+esc(l)+'</div><div class="val">'+v+'</div><div class="sub">'+esc(s)+"</div></div>";
  const noInv=ROLE()==="cashier"||ROLE()==="docs";   // Billing & Collection and Sales Documentation do not see unit inventory
  const kpis=(noInv?"":
    kpi("ph-open","Open for sale",cnt.open+cnt.rfo,cnt.rfo+" RFO · "+cnt.unavailable+" not yet for sale · "+S.lots.length+" units in total"))+
    kpi("ph-reserved","Reserved",cnt.reserved,"Waiting for Billing & Collection to confirm the reservation fee")+
    kpi("ph-paid","Paid and documented",cnt.paid+cnt.documented,"Paid "+cnt.paid+" · documented "+cnt.documented+" · "+pesoShort(reservedVal))+
    kpi("ph-verified","Verified, contract and sold",cnt.verified+cnt.contract+soldBooked,"Verified "+cnt.verified+" · contract signing "+cnt.contract+" · sold "+soldBooked+" · "+pesoShort(ver2Val)+(soldBefore?" · plus "+soldBefore.toLocaleString()+" sold before this system":""));
  const attn=[
    tile("Reminder alerts",rem.length,rem.length?"Day "+RULES().remindDays+" of "+RULES().complianceDays+" — documents still missing":"No booking has reached day "+RULES().remindDays,rem.length>0),
    tile("Payments awaiting Billing & Collection",q.length,q.length?pesoShort(q.reduce((a,x)=>a+(Number(x.pay.amount)||0),0))+" submitted, not yet confirmed":"Every submission has been reviewed",q.length>0),
    tile("Commissions due",pesoShort(due),pesoShort(rel)+" released to date",due>0),
    tile("Verification over "+RULES().verificationDays+" days",slow.length,slow.length?"Documented, not yet verified by Sales Documentation · longest "+slow[0].days+" days":"Sales Documentation is within "+RULES().verificationDays+" days",slow.length>0),
    tile("Documents to verify",dq.length,dq.length?"Accepted at the office, not yet verified by Sales Documentation":"Every received document has been verified",dq.length>0),
    tile("Waiting for verification too long",stale.length,stale.length?"Accepted at the office more than "+vd+" day"+(vd===1?"":"s")+" ago, not yet verified · oldest "+stale[0].days+" days":"Every received document is verified within "+vd+" day"+(vd===1?"":"s"),stale.length>0),
    tile("Deliverables flagged",overdue+soon,(overdue?overdue+" overdue":"none overdue")+" · "+soon+" due within 2 days",overdue>0)
  ].sort((a,b)=>b.alert-a.alert);   // what needs action first; the order is otherwise kept
  const counts=SALE_PHASES.map(p=>{const g=byPhase(p.k);return {p,n:g.length,v:g.reduce((a,s)=>a+(Number(s.price)||0),0)};});
  // pipeline: one segmented bar (widths by bookings, a phase at zero draws nothing) over the six steps in order
  const tot=counts.reduce((a,c)=>a+c.n,0),pct=n=>Math.round(n/Math.max(1,tot)*100);
  const tip=c=>c.p.n+" · "+c.n+" booking"+(c.n===1?"":"s")+" · "+pesoShort(c.v)+" · "+pct(c.n)+"%";
  const funnel='<div class="pipe">'+
    (tot?'<div class="pbar" role="img" aria-label="'+esc(counts.filter(c=>c.n).map(tip).join("; "))+'">'+counts.filter(c=>c.n).map(c=>
      '<span style="flex:'+c.n+';background:var(--'+c.p.chip+');color:var(--'+c.p.chip+'-tx)" title="'+esc(tip(c))+'">'+(pct(c.n)>=8?c.n:"")+"</span>").join("")+"</div>"
      :'<div class="empty" style="padding:8px">No active bookings yet.</div>')+
    '<div class="psteps">'+counts.map(c=>'<div class="pstep'+(c.n?"":" zero")+'" title="'+esc(tip(c))+'"><div class="pn"><i style="background:var(--'+c.p.chip+');box-shadow:inset 0 0 0 1px var(--'+c.p.chip+'-ln)"></i>'+esc(c.p.short)+
      '</div><div class="pc">'+c.n+'</div><div class="pv">'+pesoShort(c.v)+"</div></div>").join("")+"</div></div>";
  const projs=S.projects.map(p=>{
    const lots=S.lots.filter(l=>l.projectId===p.id);
    const g=Object.fromEntries(PHASES.map(x=>[x.k,0]));lots.forEach(l=>{g[lotState(l).k]++;});
    const ps=sales.filter(s=>s.projectId===p.id);
    const val=ps.filter(s=>phaseIdx(s)>=PIDX.verified).reduce((a,s)=>a+(Number(s.price)||0),0);
    const used=PHASES.slice().reverse().filter(x=>g[x.k]);   // sold first; a status with no units draws nothing and leaves the legend
    const seg=used.map(x=>'<span style="flex:'+g[x.k]+';background:var(--'+x.chip+');box-shadow:inset 0 0 0 1px var(--'+x.chip+'-ln)" title="'+esc(x.short+" · "+g[x.k]+" unit"+(g[x.k]===1?"":"s"))+'"></span>').join("");
    return '<div class="proj"><div><div class="ttl">'+esc(p.name)+'</div><div class="loc">'+esc(p.location||"")+"</div></div>"+
      '<div><div class="val">'+pesoShort(val)+'</div><div class="tiny muted">verified · '+(lots.length-g.open-g.rfo-g.unavailable)+" of "+lots.length+" units taken up ("+Math.round((lots.length-g.open-g.rfo-g.unavailable)/Math.max(1,lots.length)*100)+"%)</div></div>"+
      '<div class="stack" role="img" aria-label="'+esc(used.map(x=>x.short+" "+g[x.k]).join(", "))+'">'+seg+"</div>"+
      '<div class="legend">'+used.map(x=>'<span><i style="background:var(--'+x.chip+');box-shadow:inset 0 0 0 1px var(--'+x.chip+'-ln)"></i>'+esc(x.short)+" <b>"+g[x.k]+"</b></span>").join("")+"</div></div>";
  }).join("")||'<div class="empty">No properties yet.</div>';
  const brokers=S.people.filter(p=>p.role==="broker").map(b=>{
    const bs=sales.filter(s=>s.brokerId===b.id);
    return {b,n:bs.length,ver:bs.filter(s=>phaseIdx(s)>=PIDX.verified).length,v:bs.filter(s=>phaseIdx(s)>=PIDX.verified).reduce((a,s)=>a+(Number(s.price)||0),0),
      od:bs.reduce((a,s)=>a+overdueReqs(s).length,0),soon:bs.reduce((a,s)=>a+dueSoonReqs(s,2).length,0),rem:bs.filter(needsReminder).length,
      due:bs.reduce((a,s)=>a+commissionDue(s),0),rel:bs.reduce((a,s)=>a+commissionReleased(s),0)};
  }).sort((x,y)=>y.v-x.v);
  const lead=brokers.length?brokers.map((r,i)=>'<tr class="clickable" data-broker="'+r.b.id+'"><td class="mono muted">'+String(i+1).padStart(2,"0")+
    '</td><td><b>'+esc(r.b.name)+'</b><div class="tiny muted">'+esc(r.b.agency||"Independent")+'</div></td>'+
    '<td class="right num">'+r.n+'</td><td class="right num">'+r.ver+'</td><td class="right num">'+peso(r.v)+'</td>'+
    '<td>'+(r.od?'<span class="chip bad">'+r.od+" overdue</span> ":"")+(r.rem?'<span class="chip warn">'+r.rem+" to remind</span> ":"")+(r.soon?'<span class="chip warn">'+r.soon+" due soon</span>":"")+(!r.od&&!r.soon&&!r.rem?'<span class="chip ok">clear</span>':"")+"</td>"+
    '<td class="right num">'+peso(r.due)+'</td><td class="right num">'+peso(r.rel)+"</td></tr>").join(""):'<tr><td colspan="8" class="empty">No brokers yet.</td></tr>';
  const remRows=rem.sort((a,b)=>(expiryInfo(a).hours)-(expiryInfo(b).hours)).map(s=>{const l=lotOf(s),e=expiryInfo(s);
    return '<tr class="clickable" data-sale="'+s.id+'"><td><b>'+esc(lotLabel(l))+'</b><div class="tiny muted">'+esc((projOf(s)||{}).name||"")+'</div></td><td>'+esc(s.buyer.name)+'<div class="tiny muted">'+esc((personOf(s.brokerId)||{}).name||"")+'</div></td><td>'+phaseChip(s.phase)+'</td>'+
      (()=>{const pend=reqRows(s).filter(r=>r.phase===s.phase&&r.who==="broker"&&r.status==="pending").map(r=>r.n.split(" — ")[0]);   // a count and the first two; the full list is in the tooltip and the booking file
        return '<td title="'+esc(pend.join(", "))+'"><b>'+pend.length+" document"+(pend.length===1?"":"s")+'</b><div class="tiny muted">'+esc(pend.slice(0,2).join(", "))+(pend.length>2?" +"+(pend.length-2)+" more":"")+"</div></td>";})()+
      '<td class="right">'+expiryChip(s)+"</td></tr>";}).join("");
  const expList=can.office()?sales.filter(expiredBooking).sort((a,b)=>(!!a.expiredBooking.reviewedAt-!!b.expiredBooking.reviewedAt)||String(b.expiredBooking.on).localeCompare(String(a.expiredBooking.on))):[];   // not yet checked first, then newest
  const expTodo=expList.filter(s=>!s.expiredBooking.reviewedAt).length;
  if(expList.length)attn.unshift(tile("Booked while account expired",expTodo,expTodo?"Commission still at 0 — check and set it if one applies":expList.length+" checked by the office",expTodo>0));
  attn.sort((a,b)=>b.alert-a.alert);
  const expRows=expList.map(s=>{const c=s.commission||{},amt=commissionTotal(s),rv=s.expiredBooking.reviewedAt;
    return '<tr class="clickable" data-sale="'+s.id+'"><td><b>'+esc(s.buyer.name)+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+'</div></td><td>'+esc((personOf(s.brokerId)||{}).name||"")+'<div class="tiny muted">expired '+esc(fmtDate(s.expiredBooking.expiry||""))+'</div></td><td>'+esc(fmtDate(s.expiredBooking.on))+'</td>'+
      '<td class="right">'+(amt?'<b class="num">'+peso(amt)+'</b><div class="tiny muted">'+(c.mode==="amount"?"fixed amount":esc(String(c.rate))+"%")+"</div>":'<b class="num">₱0</b>')+'<div>'+(rv?'<span class="chip ok">Checked</span>':'<span class="chip warn">To check</span>')+"</div></td></tr>";}).join("");
  const nAttn=attn.filter(a=>a.alert).length;
  el.innerHTML=
    '<div class="dgrid"><div class="dmain">'+
    '<div class="tiles kpis">'+kpis+"</div>"+
    '<div class="card"><header><h2>Bookings by phase</h2><span class="hint">'+tot+" active · Reserved → Sold · every booking sits in exactly one phase</span></header>"+funnel+"</div>"+
    (remRows?'<div class="card"><header><h2>Remind the seller / buyer</h2><span class="hint">Past day '+RULES().remindDays+' · cancelled automatically if the documents are not received</span></header><div class="tblwrap"><table><thead><tr><th>Unit</th><th>Buyer · broker</th><th>Phase</th><th>Still pending</th><th class="right">Deadline</th></tr></thead><tbody>'+remRows+"</tbody></table></div></div>":"")+
    (stale.length?'<div class="card"><header><h2>Accepted, not yet verified</h2><span class="hint">More than '+vd+' day'+(vd===1?"":"s")+' at the office without Sales Documentation verifying it</span><button class="btn sm ghost" data-goreport="received" style="margin-left:auto">See report</button></header><div class="tblwrap"><table><thead><tr><th>Buyer · unit</th><th>Document</th><th>Accepted</th><th class="right">Waiting</th></tr></thead><tbody>'+
      stale.slice(0,10).map(({sale:s,req:q,days})=>'<tr class="clickable" data-sale="'+s.id+'"><td><b>'+esc(s.buyer.name)+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+'</div></td><td>'+esc(q.n.split(" — ")[0])+'</td><td class="tiny">'+fmtShort(q.recAt)+" · "+esc((personOf(q.recBy)||{}).name||"")+'</td><td class="right"><span class="chip bad">'+days+" days</span></td></tr>").join("")+
      (stale.length>10?'<tr><td colspan="4" class="tiny muted">and '+(stale.length-10)+" more in the report</td></tr>":"")+"</tbody></table></div></div>":"")+
    (expRows?'<div class="card"><header><h2>Booked while the broker\'s account had expired</h2><span class="hint">Commission starts at 0 · open the booking → Edit buyer to set a % or a fixed amount</span></header><div class="tblwrap"><table><thead><tr><th>Buyer · unit</th><th>Broker</th><th>Booked</th><th class="right">Commission</th></tr></thead><tbody>'+expRows+"</tbody></table></div></div>":"")+
    (isAdmin()&&idsToVerify().length?'<div class="card"><header><h2>Buyer IDs to verify</h2><span class="hint">Uploaded by the broker with the reservation · open the booking, view the IDs and verify them</span></header><div class="tblwrap"><table><thead><tr><th>Buyer · unit</th><th>Broker</th><th>Uploaded</th><th class="right">Phase</th></tr></thead><tbody>'+
      idsToVerify().sort((a,b)=>String(a.heldAt||"").localeCompare(String(b.heldAt||""))).map(s=>'<tr class="clickable" data-sale="'+s.id+'"><td><b>'+esc(s.buyer.name)+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+'</div></td><td class="tiny">'+esc((personOf(s.brokerId)||{}).name||"")+'</td><td class="tiny">'+fmtShort(dOnly((s.buyerIds||[]).slice(-1)[0].at||s.heldOn||today()))+" · "+(s.buyerIds||[]).length+" file"+((s.buyerIds||[]).length===1?"":"s")+'</td><td class="right">'+phaseChip(s.phase)+"</td></tr>").join("")+"</tbody></table></div></div>":"")+
    '<div class="card"><header><h2>Brokers — bookings, deliverables and commissions</h2><span class="hint">Ranked by verified value</span></header><div class="tblwrap"><table>'+
      '<thead><tr><th>#</th><th>Broker</th><th class="right">Active</th><th class="right">Verified</th><th class="right">Verified value</th><th>Deliverables</th><th class="right">Commission due</th><th class="right">Released</th></tr></thead><tbody>'+lead+"</tbody></table></div></div>"+
    "</div>"+   // end of the main column; the side column holds what to act on and the smaller summaries
    '<aside class="dside">'+
    '<div class="card"><header><h2>Needs attention</h2><span class="hint">'+(nAttn?nAttn+" to act on":"all clear")+"</span></header>"+attn.map(a=>a.h).join("")+"</div>"+
    (noInv?"":'<div><div class="eyebrow" style="margin-bottom:9px">By property</div><div class="projgrid">'+projs+"</div></div>")+
    '<div class="card"><header><h2>Top brokers this month</h2><button class="btn sm ghost" data-goreport="top" style="margin-left:auto">See all</button></header>'+
      '<div class="tiny muted" style="padding:10px 20px 0">By verified sales value · '+esc(rangeLabel(presetRange("month")))+"</div>"+leaderboardHTML(topBrokers(presetRange("month"),"value"),"value",5)+"</div>"+
    "</aside></div>";
}

/* ============================ inventory (REQ-002) ============================ */
/* The surveyed lots for a property drawn from the CAD files, as unit records (same ids as the preview build). */
function geoLotDocs(p){
  const G=p&&p.plan&&(window.HT_GEO||{})[p.plan];if(!G)return [];
  if(p.plan==="molavera")return G.lots.map(g=>{const pr=priceLot(MLV_PRICE,g.b,g.n,g.a);return {id:"l_mlv_"+g.b+"_"+g.n,listed:pr.listed,data:{projectId:p.id,block:String(g.b),lot:String(g.n),areaSqm:g.a,pricePerSqm:pr.pricePerSqm,price:pr.price,totalHL:pr.totalHL,model:"Model "+g.m,status:pr.status,legacyStatus:pr.legacyStatus,numberSource:g.src}};});
  if(p.plan==="whistlewood")return G.lots.map(g=>Object.assign({id:"l_wsw_"+g.b+"_"+g.n},wswLot(p.id,g)));
  if(p.plan==="granary")return G.lots.map(g=>{const pr=priceLot(GRN_PRICE,g.b,g.n,g.a,g.dupe);return {id:"l_grn_"+g.b+"_"+g.n+(g.dupe>1?"_"+g.dupe:""),listed:pr.listed,data:{projectId:p.id,block:String(g.b),lot:String(g.n)+(g.dupe>1?" ("+g.dupe+")":""),areaSqm:g.a,pricePerSqm:pr.pricePerSqm,price:pr.price,totalHL:pr.totalHL,model:"",status:pr.status,legacyStatus:pr.legacyStatus,numberSource:g.src}};});
  return [];
}
/* The price list against the units ALREADY saved for a property (loadGeoLots only writes units that are missing, so a
   database loaded before the price list existed keeps its old zero prices until this runs).
   - A unit on the list gets the list's prices, and its status (open / not yet for sale / sold / model unit).
   - A unit with an active booking keeps its status — the booking decides that — and only its prices are refreshed.
   - A unit that is not on the list keeps its prices; with `hold` it is set to NOT YET FOR SALE until the office confirms it.
   Returns the patches to write and what they add up to; nothing is written here. */
function priceListPlan(p,hold){
  const out={patches:[],prices:0,toOpen:0,toSold:0,toModel:0,toNot:0,toHold:0,booked:[],unlisted:0,missing:0,total:0};
  const have=new Map(S.lots.filter(l=>l.projectId===p.id).map(l=>[l.id,l]));
  const booked=new Set(activeSales().map(s=>s.lotId));
  geoLotDocs(p).forEach(d=>{
    const l=have.get(d.id);if(!l){out.missing++;return;}
    out.total++;
    const n=d.data,patch={};
    if(d.listed){
      if(Number(l.pricePerSqm||0)!==n.pricePerSqm||Number(l.price||0)!==n.price||Number(l.totalHL||0)!==n.totalHL){patch.pricePerSqm=n.pricePerSqm;patch.price=n.price;patch.totalHL=n.totalHL;out.prices++;}
      // a property that follows the price list for the unit itself (Whistlewood): lot area, unit type and the drawing's area note
      if(d.details&&(Number(l.areaSqm||0)!==n.areaSqm||(l.model||"")!==n.model||String(l.planArea||"")!==String(n.planArea||""))){
        if(!("price" in patch))out.prices++;
        patch.areaSqm=n.areaSqm;patch.model=n.model;patch.planArea=n.planArea||"";}
      if(booked.has(l.id)){if(n.status==="unavailable")out.booked.push(l);}
      else if(l.status!==n.status||(l.legacyStatus||"")!==n.legacyStatus){
        patch.status=n.status;patch.legacyStatus=n.legacyStatus;
        if(n.status==="open")out.toOpen++;else if(n.legacyStatus==="Sold")out.toSold++;else if(n.legacyStatus)out.toModel++;else out.toNot++;
      }
    }else{
      out.unlisted++;
      if(hold&&!booked.has(l.id)&&l.status!=="unavailable"){patch.status="unavailable";out.toHold++;}
    }
    if(Object.keys(patch).length)out.patches.push({id:l.id,patch});
  });
  return out;
}
const PRICE_LOAD={busy:false,done:0,total:0};
/* Writes the plan. The preview store takes it in one go; the shared database a few units at a time, backing off when asked to slow down.
   Safe to run again after an interruption: a second run only writes what still differs. */
async function applyPriceList(p,hold,onTick){
  if(PRICE_LOAD.busy||!can.setup())return null;
  const plan=priceListPlan(p,hold),todo=plan.patches;
  Object.assign(PRICE_LOAD,{busy:true,done:0,total:todo.length});
  let failed=null;
  try{
    if(S.db.batch){await S.db.batch(todo.map(t=>({path:"lots/"+t.id,patch:t.patch})));PRICE_LOAD.done=todo.length;}
    else{
      let i=0,last=0;
      const worker=async()=>{
        while(i<todo.length&&!failed){
          const t=todo[i++];
          for(let tries=0;;tries++){
            try{await S.db.doc("lots/"+t.id).update(t.patch);break;}
            catch(e){
              const c=e&&e.code;
              if((c==="resource_exhausted"||c==="unavailable")&&tries<6){await new Promise(r=>setTimeout(r,800*Math.pow(2,tries)+Math.random()*400));continue;}
              failed=c||"unknown";break;
            }
          }
          if(!failed){PRICE_LOAD.done++;if(onTick&&Date.now()-last>400){last=Date.now();onTick(PRICE_LOAD.done,todo.length);}}
        }
      };
      await Promise.all([worker(),worker(),worker(),worker()]);
    }
  }catch(e){failed=(e&&e.code)||"unknown";}
  PRICE_LOAD.busy=false;
  return {plan,done:PRICE_LOAD.done,failed};
}
/* Adds the property record for a site plan that ships with the app, then opens Inventory on it, where its units are loaded from the plan. */
async function addPlanProject(id){
  const x=PLAN_PROJECTS.find(q=>q.id===id);if(!x||!can.setup()||!missingPlanProjects().includes(x))return;
  if(!await ask({title:"Add "+x.body.name+" as a property?",body:"Its "+HT_GEO[x.plan].lots.length+" units are then loaded from the site plan in Inventory, with the price list. Nothing else is changed.",ok:"Add property"}))return;
  if(!await create("projects",x.id,Object.assign({},x.body)))return;
  for(let i=0;i<60&&!byId(S.projects,x.id);i++)await new Promise(r=>setTimeout(r,50));   // the new record reaches the page a moment after it is saved
  S.f.invProject=x.id;S.f.invMode="map";S.view="inv";render();
  toast(x.body.name+" added. Press “Load units from the CAD plan” to bring in its units.");
}
const GEO_LOAD={busy:null,done:0,total:0};
/* Writes only the units that are missing, a few at a time, backing off when the database asks us to slow down. Safe to run again after an interruption. */
async function loadGeoLots(){
  const p=byId(S.projects,S.f.invProject);if(!p||GEO_LOAD.busy||!can.setup())return;
  const have=new Set(S.lots.map(l=>l.id));
  const todo=geoLotDocs(p).filter(d=>!have.has(d.id));if(!todo.length)return;
  Object.assign(GEO_LOAD,{busy:p.id,done:0,total:todo.length});render();
  let failed=null,i=0,last=0;
  const worker=async()=>{
    while(i<todo.length&&!failed){
      const d=todo[i++];
      for(let tries=0;;tries++){
        try{await S.db.collection("lots").doc(d.id).set(d.data);break;}
        catch(e){
          const c=e&&e.code;
          if((c==="resource_exhausted"||c==="unavailable")&&tries<6){await new Promise(r=>setTimeout(r,800*Math.pow(2,tries)+Math.random()*400));continue;}
          failed=c||"unknown";break;
        }
      }
      if(!failed){GEO_LOAD.done++;if(Date.now()-last>700){last=Date.now();if(S.view==="inv")render();}}
    }
  };
  await Promise.all([worker(),worker(),worker()]);
  GEO_LOAD.busy=null;render();
  if(failed==="quota_exceeded")toast("The shared database is full, so not every unit was saved.");
  else if(failed)toast("Stopped after "+GEO_LOAD.done+" units ("+failed+"). Press Load again to finish the rest.");
  else toast("Loaded "+GEO_LOAD.done+" units for "+p.name+".");
}
function viewInv(el){
  if(!S.projects.length){el.innerHTML='<div class="card"><div class="empty">No properties yet. Add one from Setup.</div></div>';return;}
  if(!S.f.invProject||!byId(S.projects,S.f.invProject))S.f.invProject=S.projects[0].id;
  const p=byId(S.projects,S.f.invProject);
  const lots=S.lots.filter(l=>l.projectId===p.id);
  const blocks=[...new Set(lots.map(l=>l.block))].sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true}));
  const tabs=S.projects.map(x=>'<button class="btn'+(x.id===p.id?" primary":"")+' sm" data-proj="'+x.id+'">'+esc(x.name)+"</button>").join(" ");
  const counts=Object.fromEntries(PHASES.map(x=>[x.k,0]));lots.forEach(l=>counts[lotState(l).k]++);
  const body=blocks.map(b=>{
    const bl=lots.filter(l=>l.block===b).sort((x,y)=>String(x.lot).localeCompare(String(y.lot),undefined,{numeric:true}));
    return '<div class="blockhead"><h3>Block '+esc(b)+'</h3><span class="tiny muted">'+bl.filter(l=>isOpenState(lotState(l).k)).length+" of "+bl.length+' open</span></div><div class="lots">'+
      bl.map(l=>{const st=lotState(l),e=st.sale?expiryInfo(st.sale):null;
        return '<button class="lot s-'+st.k+'" data-lot="'+l.id+'" title="'+esc(st.label+(e?" · due in "+hoursTxt(e.hours):"")+" · "+(l.model||""))+'">'+
          '<span class="id">'+esc(l.block)+"-"+esc(l.lot)+'</span><span class="sq">'+(l.areaSqm||0)+' sqm</span><span class="pr">'+(unitPrice(l)>0?pesoShort(unitPrice(l)):"price TBD")+"</span></button>";
      }).join("")+"</div>";
  }).join("")||'<div class="empty">No units encoded for this property yet.</div>';
  const mode=S.f.invMode==="grid"?"grid":"map";
  const seg='<div class="seg"><button data-mode="map" aria-pressed="'+(mode==="map")+'">Site plan</button>'+
            '<button data-mode="grid" aria-pressed="'+(mode==="grid")+'">Unit list</button></div>';
  const legend='<div class="legend" style="gap:6px 16px">'+PHASES.map(x=>'<span><i style="background:var(--'+x.chip+');box-shadow:inset 0 0 0 1px var(--'+x.chip+'-ln)"></i>'+esc(x.n)+" · "+counts[x.k]+"</span>").join("")+"</div>";
  const real=mode==="map"&&p.plan&&(window.HT_GEO||{})[p.plan];
  const geoN=geoLotDocs(p).length, missing=geoN-lots.length;
  const loadNote=!S.demo&&missing>0?'<div class="demoflag">'+(GEO_LOAD.busy===p.id
      ? '<b>Loading units from the CAD plan…</b> '+GEO_LOAD.done+' of '+GEO_LOAD.total+' saved. Keep this page open until it finishes.'
      : can.setup()
        ? '<b>'+missing+' of '+geoN+' units on this plan are not in the shared database yet.</b> Load them once and everyone on the team sees the same inventory. <button class="btn primary sm" data-act="loadgeo">Load '+missing+' units from the CAD plan</button>'
        : '<b>'+missing+' of '+geoN+' units on this plan are not loaded yet.</b> Ask Administration to load them from Inventory.')+'</div>':"";
  el.innerHTML='<div class="filters">'+tabs+'<span style="margin-left:auto">'+seg+"</span></div>"+loadNote+
    '<div class="card"><header><h2>'+esc(p.name)+'</h2><span class="hint">'+esc(p.location||"")+(real?" · surveyed plan":"")+"</span></header>"+
    (real?realPlanSVG(p):'<div class="pad">'+legend+(mode==="map"?planSVG(p.id):body)+"</div>")+"</div>"+
    (mode==="map"&&!real?'<div class="demoflag"><b>Schematic plan.</b> This layout is generated from the unit records — every unit is drawn to its own area and its real phase, but the road pattern is invented. Send the site development plan as a DXF and this becomes your actual survey.</div>':"")+
    (real&&S.demo?'<div class="demoflag"><b>'+esc(p.name)+' is drawn from your CAD file</b> — '+lots.length+' units'+
      (lots.some(l=>!(Number(l.price)>0))?". Some units still have no price, so the contract price is entered at reservation":"")+'. '+
      (HT_GEO[p.plan].summary&&HT_GEO[p.plan].summary.note?esc(HT_GEO[p.plan].summary.note):HT_GEO[p.plan].summary&&HT_GEO[p.plan].summary.check?"Amber lot numbers are the ones still to confirm.":"Every lot number on this plan has been confirmed by the office.")+'</div>':"")+
    (real&&!S.demo&&HT_GEO[p.plan].summary&&HT_GEO[p.plan].summary.note&&can.office()?'<div class="demoflag">'+esc(HT_GEO[p.plan].summary.note)+'</div>':"");
}

/* ============================ bookings ============================ */
function saleRow(s){
  const l=lotOf(s),pr=projOf(s),b=personOf(s.brokerId),paid=confirmedPaid(s);
  const od=overdueReqs(s).length;
  return '<tr class="clickable" data-sale="'+s.id+'">'+
    '<td><b>'+esc(can.seeBuyer(s)?(s.buyer&&s.buyer.name||"—"):"Buyer via another broker")+'</b><div class="tiny muted mono">'+esc(s.code||s.id)+"</div></td>"+
    '<td>'+esc(pr?pr.name:"—")+' <span class="muted">· '+esc(lotLabel(l))+"</span></td>"+
    '<td>'+phaseShort(s.phase)+(s.status==="cancelled"?' <span class="chip bad">cancelled</span>':"")+(od?' <span class="chip bad">'+od+" overdue</span>":"")+" "+submittedChip(s)+" "+expiredChip(s)+"</td>"+
    '<td>'+(s.status==="cancelled"?'<span class="tiny muted">'+fmtShort(s.cancelledOn)+"</span>":expiryChip(s)||'<span class="tiny muted">'+(s.phase==="sold"?"sold":phaseIdx(s)>=PIDX.documented?"documents in":s.phase==="reserved"?"fee to confirm":"—")+'</span>')+"</td>"+
    '<td class="tiny">'+esc(b?b.name:"—")+"</td>"+
    '<td class="right num">'+peso(s.price)+'<div class="tiny muted">'+(paid?peso(paid)+" paid":"nothing paid yet")+"</div></td></tr>";
}
function viewSales(el){
  const f=S.f;
  // property, broker and search narrow the list first; the phase tabs then count and pick within it
  const match=s=>(f.project==="all"||s.projectId===f.project)&&(f.broker==="all"||s.brokerId===f.broker)&&
    (!f.q||[(s.buyer&&s.buyer.name)||"",s.code||"",lotLabel(lotOf(s))].some(x=>x.toLowerCase().includes(f.q.toLowerCase())));
  const live=scopedSales().filter(match),gone=S.sales.filter(s=>s.status==="cancelled"&&(ROLE()!=="broker"||inTeam(s))).filter(match);
  let rows=f.phase==="cancelled"?gone:f.phase==="all"?live:live.filter(s=>s.phase===f.phase);
  // sort: soonest documents deadline first by default; a column header switches the key, a second click reverses it
  const key=f.bsort||"deadline",dir=f.bdir||1,due=s=>{const e=expiryInfo(s);return e?e.hours:Infinity;};
  const by={deadline:s=>due(s),buyer:s=>((s.buyer&&s.buyer.name)||"").toLowerCase(),unit:s=>lotLabel(lotOf(s)),phase:s=>phaseIdx(s),broker:s=>((personOf(s.brokerId)||{}).name||"").toLowerCase(),price:s=>Number(s.price)||0}[key];
  rows.sort((a,b)=>{const x=by(a),y=by(b);return (x<y?-1:x>y?1:0)*dir||phaseIdx(a)-phaseIdx(b)||String(b.heldAt||"").localeCompare(String(a.heldAt||""));});
  const sel=(id,val,opts)=>'<select data-filter="'+id+'">'+opts.map(([v,n])=>'<option value="'+v+'"'+(v===val?" selected":"")+">"+esc(n)+"</option>").join("")+"</select>";
  const tab=(k,n,cnt,chip)=>'<button data-sphase="'+k+'" aria-pressed="'+(f.phase===k)+'">'+(chip?'<i style="background:var(--'+chip+');box-shadow:inset 0 0 0 1px var(--'+chip+'-ln)"></i>':"")+esc(n)+' <span class="muted">'+cnt+"</span></button>";
  const th=(k,n,cls)=>'<th'+(cls?' class="'+cls+'"':"")+'><button class="thsort" data-bsort="'+k+'" aria-sort="'+(key===k?(dir>0?"ascending":"descending"):"none")+'">'+esc(n)+(key===k?(dir>0?" ↑":" ↓"):"")+"</button></th>";
  // one card: the search, filters, new-reservation button and phase tabs sit on top of the list they control
  el.innerHTML='<div class="card bcard"><div class="bhead"><div class="filters btool">'+
    '<input data-filter="q" placeholder="Search buyer, booking code or unit" value="'+esc(f.q)+'">'+
    sel("project",f.project,[["all","All properties"]].concat(S.projects.map(p=>[p.id,p.name])))+
    (ROLE()==="broker"?"":sel("broker",f.broker,[["all","All brokers"]].concat(S.people.filter(p=>p.role==="broker").map(p=>[p.id,p.name]))))+
    (ROLE()==="admin"||ROLE()==="owner"?'<button class="btn primary" data-act="newsale">+ New reservation</button>':"")+"</div>"+
    '<div class="brow"><div class="seg ptabs" role="tablist">'+tab("all","All",live.length)+SALE_PHASES.map(p=>tab(p.k,p.short,live.filter(s=>s.phase===p.k).length,p.chip)).join("")+tab("cancelled","Cancelled",gone.length)+"</div>"+
    '<span class="tiny muted">'+rows.length+" shown</span></div></div>"+
    '<div class="tblwrap"><table><thead><tr>'+th("buyer","Buyer")+th("unit","Unit")+th("phase","Phase")+th("deadline","Deadline")+th("broker","Broker")+th("price","Price","right")+"</tr></thead><tbody>"+
    (rows.length?rows.map(saleRow).join(""):'<tr><td colspan="6" class="empty">Nothing matches those filters.</td></tr>')+"</tbody></table></div></div>";
}

/* ============================ payments (REQ-006) ============================ */
function viewPay(el){
  const q=pendingPays();
  const recent=S.sales.flatMap(s=>(s.payments||[]).filter(p=>p.status!=="submitted").map(p=>({sale:s,pay:p})))
    .sort((a,b)=>String(b.pay.confirmedOn||b.pay.paidOn||"").localeCompare(String(a.pay.confirmedOn||a.pay.paidOn||"")));
  const line=(x,pending)=>{
    const s=x.sale,p=x.pay,l=lotOf(s),b=personOf(s.brokerId);
    const holdsLot=p.type==="reservation"&&s.phase==="reserved";
    return '<tr'+(pending?"":' class="clickable" data-sale="'+s.id+'"')+'>'+
      '<td><b>'+esc(s.buyer&&s.buyer.name||"")+'</b><div class="tiny muted">'+esc((projOf(s)||{}).name||"")+" · "+esc(lotLabel(l))+"</div></td>"+
      '<td><div class="tiny">'+esc((PAY_TYPES.find(t=>t[0]===p.type)||["","Other"])[1])+(holdsLot&&pending?' <span class="chip ph-reserved" title="Discarding this proof cancels the booking">holds the unit</span>':"")+'</div><div class="tiny muted">'+esc((PAY_METHODS.find(t=>t[0]===p.method)||["","—"])[1])+" · "+esc(p.ref||"no ref")+(p.note?" · "+esc(p.note):"")+"</div></td>"+
      '<td class="tiny">'+fmtDate(p.paidOn)+'<div class="tiny muted">by '+esc((personOf(p.submittedBy)||b||{}).name||"office")+"</div>"+(p.attachment?'<button class="btn sm ghost" data-proof="'+s.id+"|"+p.id+'" style="margin-top:4px">View proof</button>':'<div class="tiny muted">no attachment</div>')+"</td>"+
      '<td>'+phaseShort(s.phase)+'</td><td class="right num"><b>'+peso(p.amount)+"</b></td>"+
      "<td class=\"right\">"+(pending
        ? (can.cashier()?'<button class="btn primary sm" data-confirm="'+s.id+"|"+p.id+'">Confirm</button> <button class="btn sm danger" data-reject="'+s.id+"|"+p.id+'">Discard</button>':'<span class="chip warn">for Billing & Collection</span>')
        : '<span class="chip '+(p.status==="confirmed"?"ok":"bad")+'" title="'+esc(p.discardReason||"")+'">'+(p.status==="confirmed"?"Confirmed ":"Discarded ")+fmtShort(p.confirmedOn)+"</span>"+(p.discardReason?'<div class="tiny muted">'+esc(p.discardReason)+"</div>":""))+"</td></tr>";
  };
  const confirmedTotal=S.sales.flatMap(s=>s.payments||[]).filter(p=>p.status==="confirmed").reduce((a,p)=>a+(Number(p.amount)||0),0);
  if(ROLE()==="cashier"){   // Billing & Collection: only what is waiting for confirmation; their history is in Reports → Collections
    const mine=S.sales.flatMap(s=>s.payments||[]).filter(p=>p.confirmedBy===S.me.id&&p.confirmedOn===today());
    const c=mine.filter(p=>p.status==="confirmed"),d=mine.filter(p=>p.status==="rejected");
    el.innerHTML='<div class="tiles"><div class="tile'+(q.length?" alert":"")+'"><div class="lbl">For confirmation</div><div class="val">'+q.length+'</div><div class="sub">'+pesoShort(q.reduce((a,x)=>a+(Number(x.pay.amount)||0),0))+" to check against the bank records</div></div>"+
      '<div class="tile"><div class="lbl">Confirmed today</div><div class="val">'+c.length+'</div><div class="sub">'+pesoShort(c.reduce((a,p)=>a+(Number(p.amount)||0),0))+" by you</div></div>"+
      '<div class="tile"><div class="lbl">Discarded today</div><div class="val">'+d.length+'</div><div class="sub">not found in the bank records</div></div></div>'+
      '<div class="card"><header><h2>Payments for confirmation</h2><span class="hint">Check each against the bank records, then confirm it or discard it with the reason</span></header>'+
      '<div class="tblwrap"><table><thead><tr><th>Buyer</th><th>Payment</th><th>Dated · proof</th><th>Phase</th><th class="right">Amount</th><th class="right">Action</th></tr></thead><tbody>'+
      (q.length?q.sort((a,b)=>String(a.pay.paidOn).localeCompare(String(b.pay.paidOn))).map(x=>line(x,true)).join(""):'<tr><td colspan="6" class="empty">Nothing waiting. Every submitted payment has been reviewed.</td></tr>')+"</tbody></table></div></div>";
    return;
  }
  el.innerHTML=
    '<div class="tiles"><div class="tile'+(q.length?" alert":"")+'"><div class="lbl">Awaiting confirmation</div><div class="val">'+q.length+'</div><div class="sub">'+pesoShort(q.reduce((a,x)=>a+(Number(x.pay.amount)||0),0))+" submitted</div></div>"+
      '<div class="tile"><div class="lbl">Confirmed to date</div><div class="val">'+pesoShort(confirmedTotal)+'</div><div class="sub">All properties</div></div>'+
      '<div class="tile"><div class="lbl">Reservation fees holding units</div><div class="val">'+q.filter(x=>x.pay.type==="reservation").length+'</div><div class="sub">Discarding one cancels its booking</div></div></div>'+
    payList(q,recent,line);
}
/* Payments for the office: one list with tabs (awaiting first), a search, and the table scrolling inside the card */
function payList(q,recent,line){
  const f=S.f,hit=x=>!f.pq||[(x.sale.buyer&&x.sale.buyer.name)||"",x.pay.ref||"",lotLabel(lotOf(x.sale)),(projOf(x.sale)||{}).name||""].some(v=>v.toLowerCase().includes(f.pq.toLowerCase()));
  const groups={pending:q.filter(hit),confirmed:recent.filter(x=>x.pay.status==="confirmed").filter(hit),discarded:recent.filter(x=>x.pay.status!=="confirmed").filter(hit)};
  groups.all=groups.pending.concat(recent.filter(hit));
  const tabk=f.payTab&&groups[f.payTab]?f.payTab:(q.length?"pending":"all");
  const tab=(k,n)=>'<button data-paytab="'+k+'" aria-pressed="'+(tabk===k)+'">'+esc(n)+' <span class="muted">'+groups[k].length+"</span></button>";
  const rows=tabk==="all"?groups.pending.map(x=>line(x,true)).concat(groups.all.slice(groups.pending.length).map(x=>line(x,false))):groups[tabk].map(x=>line(x,tabk==="pending"));
  const hint={pending:"Confirming a reservation fee with the bank moves the booking to Reserved and paid and starts its "+RULES().complianceDays+"-day documents deadline",
    confirmed:"Matched against the bank records by Billing & Collection",discarded:"Not found in the bank records — the reason is under each one",all:"Every payment, newest first, with what is still waiting on top"}[tabk];
  return '<div class="card bcard"><div class="bhead"><div class="filters btool">'+
    '<input data-filter="pq" placeholder="Search buyer, reference or unit" value="'+esc(f.pq||"")+'">'+'<span class="tiny muted" style="margin-left:auto">'+esc(hint)+"</span></div>"+
    '<div class="brow"><div class="seg ptabs" role="tablist">'+tab("pending","Awaiting confirmation")+tab("confirmed","Confirmed")+tab("discarded","Discarded")+tab("all","All")+"</div>"+
    '<span class="tiny muted">'+rows.length+" shown</span></div></div>"+
    '<div class="tblwrap"><table><thead><tr><th>Buyer</th><th>Payment</th><th>Dated · proof</th><th>Phase</th><th class="right">Amount</th><th class="right">'+(tabk==="pending"?"Action":"Status")+"</th></tr></thead><tbody>"+
    (rows.length?rows.join(""):'<tr><td colspan="6" class="empty">'+(tabk==="pending"?"Nothing waiting. Every submitted payment has been reviewed.":"Nothing here"+(f.pq?" for that search.":" yet."))+"</td></tr>")+"</tbody></table></div></div>";
}

/* ============================ documents (REQ-007) ============================ */
function viewDocs(el){
  const sales=activeSales();
  const rem=remindSales().sort((a,b)=>expiryInfo(a).hours-expiryInfo(b).hours);
  const toTag=sales.filter(s=>s.phase==="verified"||s.phase==="contract");
  const flagged=sales.flatMap(s=>overdueReqs(s).concat(dueSoonReqs(s,2)).map(r=>({sale:s,req:r}))).sort((a,b)=>String(a.req.due).localeCompare(String(b.req.due)));
  const who=s=>'<b>'+esc(s.buyer.name)+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+" · "+esc((personOf(s.brokerId)||{}).name||"")+"</div>";
  const act=(s,r,label)=>can.docs()?'<button class="btn primary sm" data-reqset="'+s.id+"|"+r.k+"|complete"+'">'+label+"</button>":'<span class="chip warn">for Sales Documentation</span>';
  // Hard-copy documents asked for so far on every active booking (current phase and earlier), N/A left out.
  // Upcoming-phase documents join the list once the broker sends them (or the office has handled them).
  const items=sales.flatMap(s=>reqRows(s).filter(r=>isOfficeDoc(r)&&r.status!=="na"&&(PIDX[r.phase]<=phaseIdx(s)||r.sentAt||r.status!=="pending")).map(r=>({sale:s,req:r,ahead:PIDX[r.phase]>phaseIdx(s)})));
  const T=today();
  const groups={receive:x=>awaitingReceipt(x.req),verify:x=>x.req.status==="submitted",returned:x=>x.req.status==="returned"&&!x.req.sentAt,today:x=>x.req.recAt===T&&x.req.status!=="returned",all:()=>true};
  const count=k=>items.filter(groups[k]).length;
  if(!S.f.dq||!groups[S.f.dq])S.f.dq=can.verify()?"verify":"receive";
  const dq=S.f.dq, shown=items.filter(groups[dq]);
  const DQ=[["all","All"],["receive","To accept"],["verify","To verify"],["returned","Returned"],["today","Accepted today"]];
  const seg='<div class="seg" role="tablist">'+DQ.map(([k,n])=>'<button data-dq="'+k+'" aria-pressed="'+(k===dq)+'">'+esc(n)+' <span class="muted">'+count(k)+"</span></button>").join("")+"</div>";
  const hint={receive:"Brokers have marked these as submitted. Tick Accepted when the hard copy arrives. A copy that arrives without the broker ticking Submitted is accepted from its booking (Bookings → open the booking).",verify:"Accepted at the office and waiting for Sales Documentation. Tick Verified, or return it with the reason.",
    returned:"Sent back by Sales Documentation. The broker sends a corrected copy, then you tick Accepted again.",today:"Hard copies accepted today. Hand them to Sales Documentation at the end of the day.",all:"Every hard-copy document asked for so far on active bookings."}[dq];
  let last="";
  const rows=shown.sort((a,b)=>String(a.sale.buyer&&a.sale.buyer.name).localeCompare(String(b.sale.buyer&&b.sale.buyer.name))||REQ_TEMPLATE.indexOf(REQ_BY_KEY[a.req.k])-REQ_TEMPLATE.indexOf(REQ_BY_KEY[b.req.k])).map(({sale:s,req:r})=>{
    const head=s.id!==last?'<tr class="grp clickable" data-sale="'+s.id+'"><td colspan="3">'+who(s)+'</td><td class="right">'+phaseShort(s.phase)+" "+expiryChip(s)+"</td></tr>":"";last=s.id;
    const d=r.due?daysTo(r.due):null,late=!r.recAt&&r.status!=="complete"&&d!=null&&d<0;
    const issue=r.status==="returned"?'<div class="tiny" style="color:var(--bad);margin-top:2px"><b>Issue:</b> '+esc(r.note||"")+" · returned "+fmtShort(((r.issues||[]).slice(-1)[0]||{}).at||r.at)+" by "+esc(((personOf(((r.issues||[]).slice(-1)[0]||{}).by)||{}).name)||"Sales Documentation")+"</div>":"";
    return head+'<tr class="doc"><td>'+esc(r.n.split(" — ")[0])+'<div class="tiny muted">'+esc(r.grp)+(PIDX[r.phase]>phaseIdx(s)?" · submitted ahead, for "+esc(PH(r.phase).short):"")+"</div>"+issue+'</td><td class="tiny'+(late?" over":"")+'">'+(r.due&&r.status!=="complete"?"Due "+fmtShort(r.due)+(late?" · "+Math.abs(d)+"d late":""):"")+'</td><td colspan="2" class="right">'+docTicks(s,r,true)+"</td></tr>";
  }).join("");
  const remRows=rem.map(s=>{const e=expiryInfo(s),last2=(s.reminders||[]).filter(x=>x.phase===s.phase).slice(-1)[0];
    const pend=reqRows(s).filter(r=>r.phase===s.phase&&r.who==="broker"&&r.status==="pending").map(r=>r.n.split(" — ")[0]);   // a count and the first two; the full list on hover and in the booking file
    return '<tr><td>'+who(s)+'</td><td title="'+esc(pend.join(", "))+'">'+phaseShort(s.phase)+' <b style="margin-left:6px">'+pend.length+" document"+(pend.length===1?"":"s")+'</b><div class="tiny muted" style="margin-top:4px">'+esc(pend.slice(0,2).join(", "))+(pend.length>2?" +"+(pend.length-2)+" more":"")+'</div></td>'+
      '<td class="tiny">'+(last2?"Reminded "+fmtDT(new Date(last2.at))+" by "+esc((personOf(last2.by)||{}).name||"the system"):'<span class="chip warn">not yet reminded</span>')+'</td><td>'+expiryChip(s)+'</td><td class="right">'+(can.edit()?'<button class="btn primary sm" data-remind="'+s.id+'">Record reminder</button> ':"")+'<button class="btn sm ghost" data-sale="'+s.id+'">File</button></td></tr>';}).join("");
  const tagRows=toTag.map(s=>{const k=s.phase==="verified"?"contract":"signed",t=reqOf(s,k),sg=s.signing&&s.signing.date;
    return '<tr><td>'+who(s)+'</td><td class="tiny">'+phaseShort(s.phase)+(s.phase==="contract"?'<div style="margin-top:4px">'+(sg?"Target signing date <b>"+fmtDate(sg)+"</b> (set by the broker)":'<span class="muted">The broker has not set a signing date yet</span>')+"</div>":"")+'</td><td class="right">'+act(s,t,s.phase==="verified"?"Mark contract ready":"Signed contract received")+' <button class="btn sm ghost" data-sale="'+s.id+'">File</button></td></tr>';}).join("");
  const flagRows=flagged.slice(0,40).map(({sale:s,req:r})=>{const d=daysTo(r.due);return '<tr class="clickable" data-sale="'+s.id+'"><td>'+who(s)+'</td><td>'+esc(r.n)+'<div class="tiny muted">'+esc(PH(r.phase).short)+'</div></td><td>'+phaseShort(s.phase)+'</td><td class="right"><span class="chip '+(d<0?"bad":"warn")+'">'+(d<0?Math.abs(d)+"d past deadline":d===0?"due today":"due in "+d+"d")+"</span></td></tr>";}).join("");
  // one workspace: section tabs on top (each with its count), one table at a time, scrolling inside the card
  const open=count("receive")+count("verify")+count("returned");
  const SECS={
    check:{n:"Checklist",cnt:open,hint,sub:true,head:'<th>Document</th><th>Due</th><th colspan="2" class="right">Submitted · Accepted · Verified</th>',rows,cls:"checklist",
      empty:{receive:"Nothing is on its way from brokers right now.",verify:"Nothing is waiting for verification.",returned:"No returned documents are waiting for the broker.",today:"No documents received today yet.",all:"No hard-copy documents asked for yet."}[dq]},
    contract:{n:"Contract signing",cnt:toTag.length,hint:"Mark the contract ready once everything is verified, then record the signed contract when it comes back",head:'<th>Buyer · unit</th><th>Status</th><th class="right">Action</th>',rows:tagRows,empty:"No booking is waiting for a contract."},
    remind:{n:"Reminders",cnt:rem.length,hint:"Past day "+RULES().remindDays+" with documents still missing — cancelled automatically if they are not received",head:'<th>Buyer · unit</th><th>Phase · pending</th><th>Last reminder</th><th>Deadline</th><th class="right">Action</th>',rows:remRows,empty:"Nobody needs a reminder right now."},
    flag:{n:"Flagged",cnt:flagged.length,hint:"Past the deadline first, then due within 2 days",head:'<th>Buyer · unit</th><th>Deliverable</th><th>Phase</th><th class="right">Due</th>',rows:flagRows,empty:"No deliverable is past its deadline or due within 2 days."}};
  const sk=SECS[S.f.dsec]?S.f.dsec:(Object.keys(SECS).find(k=>SECS[k].cnt)||"check"),X=SECS[sk];   // until a tab is picked, open the first one holding something
  el.innerHTML='<div class="card bcard"><div class="bhead">'+
    '<div class="brow"><div class="seg ptabs dsecs" role="tablist">'+Object.entries(SECS).map(([k,v])=>'<button data-dsec="'+k+'" aria-pressed="'+(k===sk)+'">'+esc(v.n)+(v.cnt?' <span class="badge">'+v.cnt+"</span>":' <span class="muted">0</span>')+"</button>").join("")+"</div>"+
    '<span class="tiny muted dhint">'+esc(X.hint)+"</span></div>"+
    (X.sub?'<div class="brow">'+seg+"</div>":"")+"</div>"+
    '<div class="tblwrap"><table'+(X.cls?' class="'+X.cls+'"':"")+"><thead><tr>"+X.head+"</tr></thead><tbody>"+(X.rows||'<tr><td colspan="5" class="empty">'+esc(X.empty)+"</td></tr>")+"</tbody></table></div></div>";
}

/* ============================ brokers ============================ */
/* ---------- long tables: 20 rows a page ---------- */
const PAGE_SIZE=20;
/* The current page of a list; the page number is kept in S.f[key] and pulled back into range when the list shrinks. */
function pageOf(list,key){
  const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE)),pg=Math.min(Math.max(1,Number(S.f[key])||1),pages);S.f[key]=pg;
  const from=(pg-1)*PAGE_SIZE;return {rows:list.slice(from,from+PAGE_SIZE),from,pages,pg,total:list.length};
}
function pagerHTML(key,P){
  if(!P.total)return "";
  if(P.total<=PAGE_SIZE)return '<div class="pager"><span>'+P.total+" in total</span></div>";
  return '<div class="pager"><span>Showing '+(P.from+1)+"–"+Math.min(P.from+PAGE_SIZE,P.total)+" of "+P.total+'</span><span class="pgbtns">'+
    '<button class="btn sm" data-page="'+key+'|prev"'+(P.pg<=1?" disabled":"")+'>&lsaquo; Previous</button><span class="pgno">Page '+P.pg+" of "+P.pages+"</span>"+
    '<button class="btn sm" data-page="'+key+'|next"'+(P.pg>=P.pages?" disabled":"")+'>Next &rsaquo;</button></span></div>';
}
/* Brokers: every accredited broker with their login state and standing — searchable, filtered by whether they have logged in, 20 a page.
   (Office users are managed under Setup → Users, not here.) */
/* What waits for Sales Documentation's Verified tick on the broker side: applications (Administration accepted an item) and renewals. */
function docsBrokerQueue(){
  const apps=brokerApps().filter(a=>a.status==="pending");
  const appWait=apps.filter(a=>baReqList(a).some(q=>{const x=baReqOf(a,q[0]);return x.aAt&&!x.vAt;}));
  const ren=S.people.filter(p=>p.role==="broker"&&p.active!==false&&(renewalStarted(p)||renewalDue(p)));
  const renWait=ren.filter(p=>renewToVerify(p)>0);
  const td=docsTodo();
  return {apps,appWait,ren,renWait,n:td.check.length+td.accept.length+td.verify.length};   // people with something to accept or to verify
}
/* Sales Documentation's broker to-do: requirements ticked Submitted but not yet Accepted, and Accepted but not yet Verified —
   one row per applicant or renewing broker, with how long the oldest item has waited (from its Submitted / Accepted tick). */
function docsTodo(){
  const days=iso=>iso?Math.max(0,dayDiff(today(),String(iso).slice(0,10))):0;
  const rows=(kind,who,list,get)=>{const chk=[],acc=[],ver=[];
    list.forEach(([k,n])=>{const q=get(k);if(kind==="app"&&baOnline(q)==="review")chk.push({n,at:q.file.at});
      if(q.sAt&&!q.aAt)acc.push({n,at:q.sAt});else if(q.aAt&&!q.vAt)ver.push({n,at:q.aAt});});
    const mk=(items,step)=>items.length?{kind,who,step,items,oldest:items.reduce((a,x)=>!a||x.at<a?x.at:a,""),days:Math.max(...items.map(x=>days(x.at)))}:null;
    return [mk(chk,"check"),mk(acc,"accept"),mk(ver,"verify")].filter(Boolean);};
  const all=brokerApps().filter(a=>a.status==="pending").flatMap(a=>rows("app",a,baReqList(a),k=>baReqOf(a,k)))
    .concat(S.people.filter(p=>p.role==="broker"&&p.btype!=="agent"&&p.active!==false).flatMap(p=>rows("renew",p,renewList(p),k=>renewOf(p,k))));
  const by=st=>all.filter(r=>r.step===st).sort((a,b)=>b.days-a.days||String(a.who.name).localeCompare(String(b.who.name)));
  return {check:by("check"),accept:by("accept"),verify:by("verify")};
}
/* An application's progress in one line of chips: checked online, files to check, fixes asked, then originals verified. */
function baAppChips(a){
  const pr=baProgress(a),ready=baReady(a);
  return (ready?'<span class="chip ok">Ready to pass</span> <span class="chip '+(pr.verified===pr.total?"ok":pr.submitted?"warn":"idle")+'">'+pr.verified+" of "+pr.total+" verified</span>":
      '<span class="chip '+(pr.ok?"warn":"idle")+'">'+pr.ok+" of "+pr.total+" OK online</span>")+
    (pr.review?' <span class="chip warn">'+pr.review+" to check</span>":"")+(pr.fix?' <span class="chip bad">'+pr.fix+" needs fixing</span>":"");
}
function docsTodoCard(){
  const t=docsTodo(),lim=RULES().verifyDays;
  if(!t.check.length&&!t.accept.length&&!t.verify.length)return "";
  const row=r=>'<tr class="clickable" '+(r.kind==="app"?'data-bappview="'+esc(r.who.id)+'"':'data-renew="'+esc(r.who.id)+'"')+'><td><b>'+esc(r.who.name)+'</b><div class="tiny muted">'+(r.kind==="app"?"New application":"Renewal · "+esc(r.who.loginId||""))+"</div></td>"+
    '<td title="'+esc(r.items.map(x=>x.n).join(", "))+'"><b>'+r.items.length+" item"+(r.items.length===1?"":"s")+'</b><div class="tiny muted">'+esc(r.items.slice(0,2).map(x=>x.n.split(" & ")[0]).join(", "))+(r.items.length>2?" +"+(r.items.length-2)+" more":"")+"</div></td>"+
    '<td class="tiny">'+esc(fmtShort(r.oldest))+'</td><td class="right"><span class="chip '+(r.days>lim?"bad":r.days?"warn":"idle")+'">'+(r.days?r.days+" day"+(r.days===1?"":"s"):"today")+"</span></td></tr>";
  const tbl=(title,hint,list,empty)=>'<div class="todocol"><div class="todohead"><b>'+title+'</b> <span class="pipcount">'+list.length+'</span><span class="tiny muted">'+hint+"</span></div>"+
    (list.length?'<div class="tblwrap"><table><thead><tr><th>Broker</th><th>Items</th><th>Since</th><th class="right">Waiting</th></tr></thead><tbody>'+list.map(row).join("")+"</tbody></table></div>":'<div class="empty" style="padding:14px">'+empty+"</div>")+"</div>";
  return '<div class="card todocard"><header><h2>To do — broker documents</h2><span class="hint">Kept here until done · oldest first · red after '+lim+" day"+(lim===1?"":"s")+" · click a row to open the checklist</span></header>"+
    '<div class="todogrid">'+tbl("Uploaded — to check online","applicant uploaded, not yet OK",t.check,"Nothing to check.")+tbl("Submitted — to accept","ticked Submitted, not yet Accepted",t.accept,"Nothing waiting to be accepted.")+tbl("Accepted — to verify","ticked Accepted, not yet Verified",t.verify,"Nothing waiting to be verified.")+"</div></div>";
}
function viewPeople(el){
  const sales=activeSales();
  const statsFor=b=>{
    const bs=sales.filter(s=>s.brokerId===b.id);
    return {b,n:bs.length,ver:bs.filter(s=>phaseIdx(s)>=PIDX.verified).length,v:bs.filter(s=>phaseIdx(s)>=PIDX.verified).reduce((a,s)=>a+(Number(s.price)||0),0),
      od:bs.reduce((a,s)=>a+overdueReqs(s).length,0),soon:bs.reduce((a,s)=>a+dueSoonReqs(s,2).length,0),
      due:bs.reduce((a,s)=>a+commissionDue(s),0),rel:bs.reduce((a,s)=>a+commissionReleased(s),0)};
  };
  const all=S.people.filter(p=>p.role==="broker"&&p.btype!=="agent").map(statsFor).sort((x,y)=>(y.v-x.v)||(y.n-x.n)||x.b.name.localeCompare(y.b.name));
  const withId=all.filter(r=>r.b.loginId),inN=withId.filter(r=>r.b.activatedAt).length,notN=withId.length-inN;
  const agentRows=S.people.filter(p=>p.role==="broker"&&p.btype==="agent").map(statsFor).sort((x,y)=>(y.v-x.v)||x.b.name.localeCompare(y.b.name));
  const bf=["all","in","notyet","due"].includes(S.f.bf)?S.f.bf:"all",words=bkPlain(S.f.bq||"").split(" ").filter(Boolean);
  const hay=r=>bkPlain(r.b.name+" "+(r.b.agency||"")+" "+(r.b.loginId||"")+" "+(r.b.phone||"")+" "+(r.b.email||""));
  const dueN=all.filter(r=>renewalDue(r.b)||renewalStarted(r.b)).length;
  const shown=all.filter(r=>(bf==="all"||(bf==="due"?(renewalDue(r.b)||renewalStarted(r.b)):bf==="in"?!!(r.b.loginId&&r.b.activatedAt):!!(r.b.loginId&&!r.b.activatedAt)))&&(!words.length||(h=>words.every(x=>h.includes(x)))(hay(r))));
  if(bf==="notyet")shown.sort((x,y)=>x.b.name.localeCompare(y.b.name));
  if(bf==="due")shown.sort((x,y)=>(renewToVerify(y.b)-renewToVerify(x.b))||((accredDaysLeft(x.b)||0)-(accredDaysLeft(y.b)||0))||x.b.name.localeCompare(y.b.name));
  const renewChip=b=>{if(!(renewalDue(b)||renewalStarted(b)))return "";const pr=renewProgress(b);
    return '<button type="button" class="chip '+(pr.verified===pr.total?"ok":pr.submitted?"warn":"idle")+' chipbtn" data-renew="'+esc(b.id)+'" title="Open the renewal checklist">Renewal '+pr.verified+"/"+pr.total+"</button>";};
  const P=pageOf(shown,"bp"),AP=pageOf(agentRows,"ap");
  const login=b=>!b.loginId?"":b.activatedAt?'<span class="chip ok">Logged in · '+esc(fmtShort(b.activatedAt))+"</span>":'<span class="chip idle">Not logged in yet</span>';
  const cols='<th>Account</th><th class="right">Rate</th><th class="right">Active</th><th class="right">Verified</th><th class="right">Verified value</th><th>Deliverables</th><th class="right">Due</th><th class="right">Released</th>';
  const rowHTML=(r,under)=>'<tr class="clickable" data-person="'+r.b.id+'" data-q="'+esc(hay(r))+'"><td><b>'+esc(r.b.name)+'</b><div class="tiny muted">'+
    (r.b.loginId?'<span class="mono">'+esc(r.b.loginId)+"</span> · ":"")+esc(under?"Under "+(nameOf(r.b.underBrokerId)||"—"):(r.b.agency||"Independent"))+
    '</div></td><td class="tiny muted">'+esc(r.b.phone||"—")+"<br>"+esc(r.b.email||"")+'</td><td><div class="acctchips">'+accredChip(r.b)+login(r.b)+renewChip(r.b)+'</div></td><td class="right num">'+(r.b.rate||0)+'%</td><td class="right num">'+r.n+'</td><td class="right num">'+r.ver+
    '</td><td class="right num">'+peso(r.v)+'</td><td>'+(r.od?'<span class="chip bad">'+r.od+" overdue</span> ":"")+(r.soon?'<span class="chip warn">'+r.soon+" due soon</span>":"")+(!r.od&&!r.soon?'<span class="chip ok">clear</span>':"")+'</td><td class="right num">'+peso(r.due)+'</td><td class="right num">'+peso(r.rel)+"</td></tr>";
  const seg='<div class="seg" aria-label="Login state">'+[["all","All",all.length],["in","Logged in",inN],["notyet","Not logged in yet",notN],["due","Renewal",dueN]].map(([k,n,c])=>'<button data-bf="'+k+'" aria-pressed="'+(k===bf)+'">'+n+' <span class="muted">'+c+"</span></button>").join("")+"</div>";
  const none=words.length||bf!=="all"?"No broker matches"+(words.length?" “"+esc(S.f.bq)+"”":"")+(bf==="in"?" among those who have logged in":bf==="notyet"?" among those who have not logged in yet":bf==="due"?" with a renewal due or under way":"")+".":"No brokers yet.";
  // Applications: people who applied online — not accredited yet, so they get a tab of their own
  if(hostedApps()&&S.db&&Date.now()-BA.at>20000){BA.at=Date.now();loadBrokerApps().then(()=>{if(S.view==="people")render();});}
  const apps=brokerApps(),pendN=apps.filter(a=>a.status==="pending").length;
  const tab=["brokers","agents","apps"].includes(S.f.ptab)?S.f.ptab:"brokers";
  const tabs='<div class="seg ptabs dsecs pgtabs" role="tablist">'+[["brokers","Accredited brokers",all.length],["agents","Agents",agentRows.length],["apps","Applications",pendN]]
    .map(([k,n,c])=>'<button data-ptab="'+k+'" aria-pressed="'+(k===tab)+'">'+esc(n)+' <span class="'+(k==="apps"&&c?"pipcount":"muted")+'">'+c+"</span></button>").join("")+"</div>";
  const af=["pending","approved","dismissed"].includes(S.f.af)?S.f.af:"pending";
  const appList=apps.filter(a=>a.status===af).sort((x,y)=>String(y.at).localeCompare(String(x.at)));
  const appsCard='<div class="card"><header><h2>Broker applications</h2><span class="hint">Applied online · not accredited yet. Applicants upload their documents; Sales Documentation marks each one OK or Needs fixing, then ticks Original received when they bring it. Approving gives them a broker User ID.</span></header>'+
    '<div class="ptools"><div class="seg" aria-label="Application status">'+[["pending","Pending"],["approved","Approved"],["dismissed","Dismissed"]].map(([k,n])=>'<button data-af="'+k+'" aria-pressed="'+(k===af)+'">'+n+' <span class="muted">'+apps.filter(a=>a.status===k).length+"</span></button>").join("")+"</div>"+
      (hostedApps()&&BA.at&&!BA.ready?'<span class="tiny muted">Online applications are not switched on in the database yet.</span>':"")+"</div>"+
    '<div class="tblwrap"><table><thead><tr><th>Applicant</th><th>Contact</th><th>Applying as</th><th>Applied</th><th>Requirements</th>'+(af==="approved"?"<th>User ID</th>":"")+"</tr></thead><tbody>"+
    (appList.length?appList.map(a=>{const pr=baProgress(a),made=S.people.find(p=>p.appId===a.id);
      return '<tr class="clickable" data-bappview="'+esc(a.id)+'"><td><b>'+esc(a.name)+"</b>"+(a.biz?'<div class="tiny muted">'+esc(a.biz)+"</div>":"")+'</td><td class="tiny muted">'+esc(a.mobile)+"<br>"+esc(a.email||"")+"</td><td>"+(a.btype==="corp"?"Corporation / Partnership":"Individual")+
        '</td><td class="tiny">'+esc(fmtDate(a.at))+'</td><td>'+baAppChips(a)+"</td>"+
        (af==="approved"?'<td class="mono tiny">'+esc(made&&made.loginId||"—")+"</td>":"")+"</tr>";}).join("")
      :'<tr><td colspan="6" class="empty">'+(af==="pending"?"No pending applications. New ones from “Apply as a broker” on the log-in page appear here.":"None.")+"</td></tr>")+"</tbody></table></div></div>";
  if(ROLE()==="docs"){   // Sales Documentation: applications and renewals only — no broker list, rates or commissions
    const qd=docsBrokerQueue();
    const renRows=qd.ren.slice().sort((a,b)=>(renewToVerify(b)-renewToVerify(a))||((accredDaysLeft(a)||0)-(accredDaysLeft(b)||0))||a.name.localeCompare(b.name)).map(b=>{const pr=renewProgress(b),tv=renewToVerify(b),left=accredDaysLeft(b);
      return '<tr class="clickable" data-renew="'+esc(b.id)+'"><td><b>'+esc(b.name)+'</b><div class="tiny muted">'+(b.loginId?'<span class="mono">'+esc(b.loginId)+"</span> · ":"")+esc(b.agency||"Independent")+'</div></td><td>'+accredChip(b)+'<div class="tiny muted">'+(left==null?"":left<0?"ended "+esc(fmtDate(accredExpiry(b))):"valid until "+esc(fmtDate(accredExpiry(b))))+"</div></td>"+
        '<td><span class="chip '+(pr.verified===pr.total?"ok":pr.submitted?"warn":"idle")+'">'+pr.verified+" of "+pr.total+" verified</span>"+(tv?' <span class="chip warn">'+tv+" to verify</span>":"")+"</td></tr>";}).join("");
    const dtab=["agents","brokers"].includes(S.f.dtab)?S.f.dtab:"apps";
    const dtabs='<div class="seg ptabs dsecs pgtabs" role="tablist">'+[["apps","Applications & renewals",qd.n],["brokers","Accredited brokers",all.length],["agents","Agents",agentRows.length]]
      .map(([k,n,c])=>'<button data-dtab="'+k+'" aria-pressed="'+(k===dtab)+'">'+esc(n)+' <span class="'+(k==="apps"&&c?"pipcount":"muted")+'">'+c+"</span></button>").join("")+"</div>";
    if(dtab==="brokers"){   // read-only list of accredited brokers: User ID, realty, contact, account, renewal, agents, bookings — no rates or commissions
      const bw=bkPlain(S.f.dbq||"").split(" ").filter(Boolean);
      const shownB=all.filter(r=>bw.every(w=>hay(r).includes(w)));
      const BP2=pageOf(shownB,"dbp");
      const nAg=b=>S.people.filter(x=>x.role==="broker"&&x.btype==="agent"&&x.underBrokerId===b.id).length;
      const exp=b=>{const e=accredExpiry(b),l=accredDaysLeft(b);return e?(l<0?'<span style="color:var(--bad)">ended '+esc(fmtDate(e))+"</span>":"valid until "+esc(fmtDate(e))):"";};
      el.innerHTML=dtabs+'<div class="card"><header><h2>Accredited brokers</h2><span class="hint">'+all.length+" broker"+(all.length===1?"":"s")+(withId.length?" · "+inN+" of "+withId.length+" with a User ID have logged in":"")+' · tap a Renewal chip to open the checklist</span></header>'+
        '<div class="ptools"><input data-filter="dbq" class="ppq" type="search" placeholder="Search name, realty, User ID or mobile" aria-label="Search brokers" value="'+esc(S.f.dbq||"")+'"></div>'+
        '<div class="tblwrap"><table><thead><tr><th>Broker</th><th>Contact</th><th>Account</th><th class="right">Agents</th><th class="right">Active</th><th class="right">Verified</th></tr></thead><tbody>'+
        (BP2.rows.length?BP2.rows.map(r=>'<tr><td><b>'+esc(r.b.name)+'</b><div class="tiny muted">'+(r.b.loginId?'<span class="mono">'+esc(r.b.loginId)+"</span> · ":"")+esc(r.b.agency||(r.b.accred&&r.b.accred.realty)||"Independent")+"</div></td>"+
            '<td class="tiny muted">'+esc(r.b.phone||"—")+"<br>"+esc(r.b.email||"")+'</td><td><div class="acctchips">'+accredChip(r.b)+login(r.b)+renewChip(r.b)+'</div><div class="tiny muted">'+exp(r.b)+"</div></td>"+
            '<td class="right num">'+nAg(r.b)+'</td><td class="right num">'+r.n+'</td><td class="right num">'+r.ver+"</td></tr>").join("")
          :'<tr><td colspan="6" class="empty">'+(bw.length?"No broker matches “"+esc(S.f.dbq)+"”.":"No brokers yet.")+"</td></tr>")+"</tbody></table></div>"+pagerHTML("dbp",BP2)+"</div>";
      return;
    }
    if(dtab==="agents"){   // read-only list: who each agent works under, contact, log-in, bookings — no rates or commissions
      const aw=bkPlain(S.f.aq||"").split(" ").filter(Boolean);
      const shownA=agentRows.filter(r=>aw.every(w=>(hay(r)+" "+bkPlain(nameOf(r.b.underBrokerId)||"")).includes(w)));
      const AP2=pageOf(shownA,"dap");
      const lg=b=>!b.loginId?'<span class="chip idle">No log-in yet</span>':b.mustChangePassword===true?'<span class="chip">Temporary password</span>':'<span class="chip ok">Own password set</span>';
      el.innerHTML=dtabs+'<div class="card"><header><h2>Agents</h2><span class="hint">'+agentRows.length+" agent"+(agentRows.length===1?"":"s")+' · added by their own broker, up to '+AGENT_LIMIT+' each · their account runs with their broker\'s</span></header>'+
        '<div class="ptools"><input data-filter="aq" class="ppq" type="search" placeholder="Search agent, broker, User ID or mobile" aria-label="Search agents" value="'+esc(S.f.aq||"")+'"></div>'+
        '<div class="tblwrap"><table><thead><tr><th>Agent</th><th>Under broker</th><th>Contact</th><th>Account</th><th class="right">Active</th><th class="right">Verified</th></tr></thead><tbody>'+
        (AP2.rows.length?AP2.rows.map(r=>{const bk=personOf(r.b.underBrokerId);
          return '<tr data-q="'+esc(hay(r))+'"><td><b>'+esc(r.b.name)+'</b><div class="tiny muted">'+(r.b.loginId?'<span class="mono">'+esc(r.b.loginId)+"</span>":"")+'</div></td>'+
            '<td>'+esc(bk?bk.name:"—")+'<div class="tiny muted">'+(bk&&bk.loginId?'<span class="mono">'+esc(bk.loginId)+"</span> · ":"")+esc(bk&&bk.agency||"")+"</div></td>"+
            '<td class="tiny muted">'+esc(r.b.phone||"—")+"<br>"+esc(r.b.email||"")+'</td><td><div class="acctchips">'+accredChip(r.b)+lg(r.b)+'</div></td>'+
            '<td class="right num">'+r.n+'</td><td class="right num">'+r.ver+"</td></tr>";}).join("")
          :'<tr><td colspan="6" class="empty">'+(aw.length?"No agent matches “"+esc(S.f.aq)+"”.":"No agents yet.")+"</td></tr>")+"</tbody></table></div>"+pagerHTML("dap",AP2)+"</div>";
      return;
    }
    el.innerHTML=dtabs+'<div class="tiles">'+
        '<div class="tile'+(qd.appWait.length?" alert":"")+'"><div class="lbl">Applications to verify</div><div class="val">'+qd.appWait.length+'</div><div class="sub">'+qd.apps.length+" pending application"+(qd.apps.length===1?"":"s")+" in all</div></div>"+
        '<div class="tile'+(qd.renWait.length?" alert":"")+'"><div class="lbl">Renewals to verify</div><div class="val">'+qd.renWait.length+'</div><div class="sub">'+qd.ren.length+" broker"+(qd.ren.length===1?"":"s")+" renewing or due</div></div></div>"+
      appsCard+
      '<div class="card"><header><h2>Broker renewals</h2><span class="hint">Accounts ending within '+RENEW_DUE_DAYS+' days, ended, or with renewal documents coming in · click a broker to tick Verified</span></header><div class="tblwrap"><table><thead><tr><th>Broker</th><th>Account</th><th>Renewal documents</th></tr></thead><tbody>'+
        (renRows||'<tr><td colspan="3" class="empty">No broker is renewing right now.</td></tr>')+"</tbody></table></div></div>";
    // mark which applications wait for this user's Verified tick
    return;
  }
  el.innerHTML=tabs+(tab==="brokers"?    '<div class="card"><header><h2>Accredited brokers</h2><span class="hint">'+all.length+" broker"+(all.length===1?"":"s")+(withId.length?" · "+inN+" of "+withId.length+" with a User ID have logged in":"")+'</span>'+
      (can.setup()?'<button class="btn primary" data-act="newperson" style="margin-left:12px">+ Add person</button>':"")+'</header>'+
    '<div class="ptools">'+(withId.length?seg:"")+'<input id="pp_q" data-filter="bq" class="ppq" type="search" placeholder="Search name, realty, User ID or mobile" aria-label="Search brokers" value="'+esc(S.f.bq||"")+'"></div>'+
    '<div class="tblwrap"><table id="pp_tbl"><thead><tr><th>Broker</th><th>Contact</th>'+cols+'</tr></thead><tbody>'+
    (P.rows.length?P.rows.map(r=>rowHTML(r,false)).join(""):'<tr><td colspan="10" class="empty">'+none+"</td></tr>")+"</tbody></table></div>"+pagerHTML("bp",P)+"</div>":tab==="agents"?    '<div class="card"><header><h2>Agents</h2><span class="hint">Added by their own broker, up to 5 each — "Under" shows which broker they work under</span></header><div class="tblwrap"><table>'+
    '<thead><tr><th>Agent</th><th>Contact</th>'+cols+'</tr></thead><tbody>'+
    (AP.rows.length?AP.rows.map(r=>rowHTML(r,true)).join(""):'<tr><td colspan="10" class="empty">No agents yet.</td></tr>')+"</tbody></table></div>"+pagerHTML("ap",AP)+"</div>":appsCard)+
    (can.setup()?'<p class="tiny muted" style="margin:2px 4px 0">Office users (Owner, Administration, Sales Documentation, Billing &amp; Collection) are under <a href="#" data-goto-users="1">Setup → Users</a>.</p>':"");
}

/* ============================ renewal lock (a broker whose account has ended) ============================ */
function viewRenewLock(el){
  const me=S.me,lead=me.btype==="agent"?personOf(me.underBrokerId):me,exp=accredExpiry(lead),mine=activeSales().filter(s=>s.brokerId===me.id);
  if(me.btype==="agent"){
    el.innerHTML='<div class="card lockcard"><div class="lockhead"><b>The account of '+esc(lead?lead.name:"your broker")+" ended on "+esc(fmtDate(exp))+'.</b><p>You work under this broker, so the sales desk opens again once their accreditation is renewed. Please ask them, or the HausTalk office.</p></div></div>';
    return;}
  const pr=renewProgress(me);
  el.innerHTML='<div class="card lockcard"><div class="lockhead"><span class="chip bad">Account ended '+esc(fmtDate(exp))+'</span>'+
      '<b>Renew your accreditation to use the sales desk again.</b>'+
      '<p>Bring the documents below personally to the HausTalk office. The office ticks each one as it is received, accepted and verified. Once you are renewed, you sign in with the same email and password, and your account is valid for one year.</p></div>'+
      '<div class="lockbody">'+renewChecklistHTML(me,false)+"</div></div>"+
    (mine.length?'<div class="card"><header><h2>Your reservations are on hold</h2><span class="hint">'+mine.length+" booking"+(mine.length===1?"":"s")+'</span></header>'+
      '<p class="tiny" style="margin:0 18px 10px">They stay exactly as they are and will not be cancelled while you renew. After the renewal, their document deadlines continue with the days on hold added.</p>'+
      '<div class="tblwrap"><table><thead><tr><th>Unit</th><th>Buyer</th><th>Stage</th></tr></thead><tbody>'+
      mine.map(s=>{const l=lotOf(s),p=projOf(s);return "<tr><td><b>"+esc(p?p.name:"")+"</b> · "+esc(l?lotLabel(l):s.code||"")+"</td><td>"+esc((s.buyer&&s.buyer.name)||"—")+"</td><td>"+phaseShort(s.phase)+"</td></tr>";}).join("")+
      "</tbody></table></div></div>":"");
}
/* ============================ broker reminders ============================ */
function viewReminders(el){
  const list=brokerReminders();
  if(!list.length){el.innerHTML='<div class="card"><div class="empty"><b>No reminders.</b> All your bookings are on track — nothing is due within 3 days and nothing has been returned.</div></div>';return;}
  el.innerHTML=list.map(({s,e,returned,due,notes,uploads,signing})=>{
    const l=lotOf(s);
    const head='<header><div style="min-width:0"><h2 style="margin:0">'+esc(s.buyer&&s.buyer.name||"—")+'</h2><div class="tiny muted">'+esc(lotLabel(l))+" · "+esc((projOf(s)||{}).name||"")+'</div></div><span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'+phaseChip(s.phase)+" "+expiryChip(s)+"</span></header>";
    const banner=idsReturned(s)
      ?'<div class="tiny remind bad"><b>Buyer\'s IDs returned by Administration:</b> '+esc(s.idsCheck.reason||"")+'. Open the booking and upload new IDs.</div>'
      :uploads
      ?'<div class="tiny remind warn">Upload the '+(!feeProof(s)?"reservation fee proof":"")+(!feeProof(s)&&!idsIn(s)?" and the ":"")+(!idsIn(s)?"buyer's valid IDs":"")+' so Billing &amp; Collection can confirm the reservation.</div>'
      :signing?'<div class="tiny remind warn">The contract is ready. Open the booking and set the <b>target signing date</b> with the buyer so Sales Documentation can prepare.</div>'
      :!e?"":'<div class="tiny remind '+(e.late?"bad":e.hours<=72?"warn":"")+'">Documents due by <b>'+fmtDT(e.due)+'</b> ('+(e.late?"overdue":hoursTxt(e.hours)+' left')+'). '+(e.noCancel?"Administration has switched off the automatic cancellation for this booking.":"The booking is cancelled automatically if they are not all accepted by the office by then.")+'</div>';
    const noteHTML=notes.slice(-2).reverse().map(x=>'<div class="tiny"><b>Reminder</b> <span class="muted">'+fmtDT(new Date(x.at))+" · "+esc(x.by==="system"?"the system":((personOf(x.by)||{}).name||"the office"))+"</span>"+(x.note?" — "+esc(x.note):"")+"</div>").join("");
    const row=(r,extra)=>'<div class="req"><div><div class="rn">'+esc(r.n.split(" — ")[0])+'</div><div class="rm">'+extra+"</div></div>"+docTicks(s,r,true)+"</div>";
    const retHTML=returned.map(r=>row(r,'<span class="over">Returned: '+esc(r.note||"")+'</span><span>Send a corrected copy, then tick Submitted</span>')).join("");
    const dueHTML=due.map(r=>{const d=r.due?daysTo(r.due):null;return row(r,d==null?"<span>Required in this phase</span>":'<span class="'+(d<0?"over":"")+'">'+(d<0?Math.abs(d)+(d===-1?" day":" days")+" past due":d===0?"Due today":"Due "+fmtShort(r.due))+"</span>");}).join("");
    const onway=reqRows(s).filter(r=>isOfficeDoc(r)&&r.phase===s.phase&&r.sentAt&&r.status!=="complete"&&r.status!=="submitted").length;
    return '<div class="card">'+head+'<div class="pad" style="display:flex;flex-direction:column;gap:8px;padding-bottom:6px">'+banner+noteHTML+"</div>"+
      (retHTML?'<div class="reqgrp" style="padding:4px 16px">Returned by Sales Documentation</div>'+retHTML:"")+
      (dueHTML?'<div class="reqgrp" style="padding:4px 16px">Still to send</div>'+dueHTML:"")+
      '<div class="pad tiny muted" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">'+(onway?onway+" submitted, waiting for the office to accept · ":"")+'<button class="btn sm" data-sale="'+s.id+'" style="margin-left:auto">Open booking</button></div></div>';
  }).join("");
}

/* ============================ broker portal (REQ-003) ============================ */
function viewMyLots(el){
  const rows=mySales().sort((a,b)=>{
    const ae=expiryInfo(a),be=expiryInfo(b);
    if(!!ae!==!!be)return ae?-1:1;
    if(ae&&be)return ae.hours-be.hours;
    return String(b.heldAt||"").localeCompare(String(a.heldAt||""));
  });
  const lapsed=S.sales.filter(s=>s.status==="cancelled"&&inTeam(s)).sort((a,b)=>String(b.cancelledOn).localeCompare(String(a.cancelledOn))).slice(0,5);
  const lapsedCard=lapsed.length?'<div class="card"><header><h2>Cancelled bookings</h2><span class="hint">most recent</span></header><div class="tblwrap"><table><tbody>'+
    lapsed.map(s=>'<tr class="clickable" data-sale="'+s.id+'"><td><b>'+esc(s.buyer.name)+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+'</div></td><td>'+phaseChip(s.cancelledPhase||s.phase)+'</td><td class="tiny muted">'+fmtShort(s.cancelledOn)+" · "+esc(s.cancelReason||"")+"</td></tr>").join("")+"</tbody></table></div></div>":"";
  if(!rows.length){el.innerHTML='<div class="card"><div class="empty">No bookings yet. Open <b>Available Units</b> and pick an open unit.</div></div>'+lapsedCard;return;}
  el.innerHTML=rows.map(s=>{
    const l=lotOf(s),p=projOf(s),e=expiryInfo(s);
    const open=openReqs(s).filter(r=>!(r.k==="cash"&&r.status==="pending"));
    const od=overdueReqs(s).length;
    const chips=open.map(r=>{const d=r.due?daysTo(r.due):null;
      return '<span class="chip '+(r.status==="returned"?"bad":r.status==="submitted"?"ph-reserved":d!=null&&d<0?"bad":d!=null&&d<=2?"warn":"idle")+'">'+esc(r.n.split(" — ")[0])+(r.status==="returned"?(r.sentAt?" · corrected copy submitted":" · returned: "+esc(r.note||"see the booking")):r.status==="submitted"?" · accepted by the office":r.sentAt?" · submitted to the office":r.auto&&r.who==="broker"?" · upload in the booking":r.who!=="broker"?" · "+(r.who==="docs"?"Sales Documentation":"Billing & Collection"):d==null?"":d<0?" · "+Math.abs(d)+"d past deadline":d===0?" · due today":d<=2||!e?" · due "+fmtShort(r.due):"")+"</span>";}).join(" ")
      ||(s.phase==="sold"?'<span class="chip ph-sold">SOLD</span>':phaseIdx(s)>=PIDX.verified?'<span class="chip ph-verified">'+esc(PH(s.phase).n)+(showComm()?' — commission earned':"")+'</span>'+(s.phase==="contract"?(s.signing&&s.signing.date?' <span class="chip idle">Signing '+fmtDate(s.signing.date)+"</span>":' <span class="chip warn">Set the signing date</span>'):""):'<span class="chip ok">Nothing pending from you in this phase</span>');
    const forms=Object.keys(FORMS).map(k=>'<button class="btn sm" data-form="'+s.id+"|"+k+'">'+esc(FORMS[k])+"</button>").join("");
    const banner=idsReturned(s)
      ?'<div class="tiny" style="background:var(--bad-bg);color:var(--bad);border-radius:8px;padding:8px 11px"><b>Buyer\'s IDs returned by Administration:</b> '+esc(s.idsCheck.reason||"")+' — open the booking and upload new IDs.</div>'
      :s.phase==="reserved"&&(!feeProof(s)||!idsIn(s))
      ?'<div class="tiny" style="background:var(--ph-reserved);color:var(--ph-reserved-tx);border-radius:8px;padding:8px 11px">Upload the '+(!feeProof(s)?"reservation fee proof":"")+(!feeProof(s)&&!idsIn(s)?" and the ":"")+(!idsIn(s)?"buyer's valid IDs":"")+' — open the booking to upload.</div>'
      :!e?"":'<div class="tiny" style="background:'+(e.late?"var(--bad-bg);color:var(--bad)":e.hours<=72?"var(--warn-bg);color:var(--warn)":"var(--surface-3)")+';border-radius:8px;padding:8px 11px">Documents due by <b>'+fmtDT(e.due)+'</b> ('+(e.late?"overdue":hoursTxt(e.hours)+' left')+'). '+(e.noCancel?"Administration has switched off the automatic cancellation for this booking.":"If they are not all accepted by the office by then, the booking is cancelled automatically.")+'</div>';
    const pi=phaseIdx(s),mine=reqRows(s).filter(r=>r.who==="broker"&&!r.auto&&PIDX[r.phase]<=pi),acc=mine.filter(reqAccepted).length;
    const step='<div class="bkstep">'+SALE_PHASES.map(p=>'<span class="'+(PIDX[p.k]<pi?"done":PIDX[p.k]===pi?"now":"")+'"><i style="background:var(--'+p.chip+');border-color:var(--'+p.chip+'-ln)"></i>'+esc(p.short)+"</span>").join("")+"</div>";
    const prog=mine.length&&acc<mine.length?'<div class="bkprog"><span class="bar"><i style="width:'+Math.round(acc/mine.length*100)+'%"></i></span><span><b>'+acc+" of "+mine.length+"</b> documents accepted by the office</span></div>":"";
    const money=(lbl,v,sub)=>'<div class="mrow"><span class="eyebrow">'+lbl+'</span><span class="num">'+v+(sub?'<span class="tiny muted"> · '+sub+"</span>":"")+"</span></div>";
    const ag=agentOfSale(s);
    return '<div class="card bkcard"><header><h2>'+esc(s.buyer&&s.buyer.name||"—")+'</h2>'+phaseChip(s.phase)+(ag?'<span class="chip brand">Agent · '+esc(ag.name)+"</span>":"")+(od?'<span class="chip bad">'+od+" overdue</span>":"")+(banner.includes("Documents due by")?"":expiryChip(s))+
      '<span class="hint">'+esc((p&&p.name)||"")+" · "+esc(lotLabel(l))+'</span><button class="btn primary sm" data-sale="'+s.id+'">Open file</button></header>'+step+
      '<div class="bkgrid"><div class="bkmain">'+(ag?'<div class="tiny muted">Booked by your agent <b>'+esc(ag.name)+"</b> — they upload and submit the documents for this booking.</div>":"")+banner+prog+
        (open.length?'<div class="eyebrow">'+(open.some(r=>r.who==="broker")?"Still needed":"With the office")+"</div>":"")+'<div class="row" style="flex-wrap:wrap;gap:6px">'+chips+"</div>"+
        (forms?'<div class="bkforms"><span class="eyebrow">Pre-filled forms</span>'+forms+"</div>":"")+"</div>"+
      '<div class="bkside">'+money("Contract price",peso(s.price))+money("Confirmed paid",peso(confirmedPaid(s)))+
        (showComm()?money(ag?"Agent's commission":"Your commission",peso(commissionTotal(s)),pi>=PIDX.verified?"earned":"when verified"):money("Commission",COMM_NA))+
      "</div></div></div>";
  }).join("")+lapsedCard;
}
function viewComm(el){
  // shortcut: My Commissions parked as "coming soon" at the sales team's request; delete this early return to bring back the real page below.
  el.innerHTML='<div class="card"><div class="empty"><b>Coming soon.</b> We\'re reworking how commissions are shown here. Ask Administration if you need your numbers in the meantime.</div></div>';return;
  const rows=ownSales().slice().sort((a,b)=>phaseIdx(b)-phaseIdx(a)||String(b.heldAt||"").localeCompare(String(a.heldAt||"")));
  const total=rows.reduce((a,s)=>a+commissionTotal(s),0);
  const earned=rows.reduce((a,s)=>a+commissionEarned(s),0);
  const rel=rows.reduce((a,s)=>a+commissionReleased(s),0);
  const recv=Math.max(0,earned-rel);
  // commission value sitting at each phase of the flow
  const byPhase=SALE_PHASES.map(p=>{const g=rows.filter(s=>s.phase===p.k);return {p,n:g.length,v:g.reduce((a,s)=>a+commissionTotal(s),0)};});
  const max=Math.max(1,...byPhase.map(x=>x.v));
  const funnel=byPhase.map(c=>'<div class="frow"><div class="fname"><i class="ph" style="background:var(--'+c.p.chip+');border-color:var(--'+c.p.chip+'-ln)"></i>'+esc(c.p.short)+'</div>'+
    '<div class="bartrack"><div class="bar" style="width:'+(c.v/max*100)+'%;background:var(--'+c.p.chip+'-ln)"></div></div>'+
    '<div class="fnum"><b>'+c.n+"</b> · "+pesoShort(c.v)+"</div></div>").join("");
  // release history, newest first
  const hist=rows.flatMap(s=>((s.commission&&s.commission.released)||[]).map(r=>({s,r}))).sort((x,y)=>String(y.r.date).localeCompare(String(x.r.date)));
  const histRows=hist.map(({s,r})=>'<tr class="clickable" data-sale="'+s.id+'"><td>'+fmtDate(r.date)+'</td><td><b>'+esc(s.buyer.name)+'</b><div class="tiny muted">'+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+'</div></td><td class="tiny muted">'+esc(r.ref||"—")+'</td><td class="tiny muted">'+esc((personOf(r.by)||{}).name||"Administration")+'</td><td class="right num"><b>'+peso(r.amount)+"</b></td></tr>").join("");
  const statusOf=s=>{
    const d=commissionDue(s),e=commissionEarned(s),rl=commissionReleased(s);
    if(phaseIdx(s)>=PIDX.verified){const v=((s.phaseLog||{}).verified||{}).at;
      if(rl>=e&&e>0)return '<span class="chip ok">Released in full</span>';
      if(rl>0)return '<span class="chip warn">Partly released · '+peso(d)+" due</span>";
      return '<span class="chip ph-verified">Earned '+fmtShort(v)+" · due</span>";}
    const pend=reqRows(s).filter(r=>r.phase===s.phase&&r.who==="broker"&&r.status==="pending").length;
    return '<span class="chip idle">'+(pend?pend+" doc"+(pend===1?"":"s")+" to submit":"with the office")+"</span>";
  };
  const perRows=rows.map(s=>{const l=lotOf(s);return '<tr class="clickable" data-sale="'+s.id+'"><td><b>'+esc(s.buyer&&s.buyer.name||"")+'</b><div class="tiny muted">'+esc(lotLabel(l))+" · "+esc((projOf(s)||{}).name||"")+'</div></td><td>'+phaseChip(s.phase)+'</td><td class="right num">'+esc(commLabel(s))+'<div class="tiny muted">of '+pesoShort(s.price)+'</div></td><td class="right num"><b>'+peso(commissionTotal(s))+
      '</b></td><td>'+statusOf(s)+'</td><td class="right num">'+peso(commissionReleased(s))+'</td><td class="right num">'+(commissionDue(s)>0?'<b style="color:var(--gold)">'+peso(commissionDue(s))+"</b>":'<span class="muted">—</span>')+"</td></tr>";}).join("");
  const cancelled=S.sales.filter(s=>s.status==="cancelled"&&s.brokerId===S.me.id).length;
  el.innerHTML='<div class="tiles">'+
    '<div class="tile"><div class="lbl">On the book</div><div class="val">'+pesoShort(total)+'</div><div class="sub">'+rows.length+" active booking"+(rows.length===1?"":"s")+" if every one is verified</div></div>"+
    '<div class="tile"><div class="lbl">Earned</div><div class="val">'+pesoShort(earned)+'</div><div class="sub">'+rows.filter(s=>phaseIdx(s)>=PIDX.verified).length+" verified booking"+(rows.filter(s=>phaseIdx(s)>=PIDX.verified).length===1?"":"s")+" · 100% once verified</div></div>"+
    '<div class="tile"><div class="lbl">Released to you</div><div class="val">'+pesoShort(rel)+'</div><div class="sub">'+hist.length+" release"+(hist.length===1?"":"s")+" recorded by Administration</div></div>"+
    '<div class="tile'+(recv>0?" alert":"")+'"><div class="lbl">Receivable now</div><div class="val">'+pesoShort(recv)+'</div><div class="sub">'+(recv>0?"Earned, not yet released — follow up with Administration":"Nothing outstanding")+"</div></div></div>"+
    '<div class="card"><header><h2>Commission by phase</h2><span class="hint">What each stage of your pipeline is worth once verified</span></header><div class="funnel">'+funnel+"</div></div>"+
    '<div class="card"><header><h2>Per booking</h2><span class="hint">Rate × contract price · earned when Sales Documentation tags the booking verified</span></header><div class="tblwrap"><table><thead><tr><th>Buyer · unit</th><th>Phase</th><th class="right">Rate</th><th class="right">Commission</th><th>Status</th><th class="right">Released</th><th class="right">Due</th></tr></thead><tbody>'+
    (perRows||'<tr><td colspan="7" class="empty">No bookings yet.</td></tr>')+"</tbody></table></div></div>"+
    '<div class="card"><header><h2>Release history</h2><span class="hint">'+(hist.length?pesoShort(rel)+" in total":"no releases yet")+'</span>'+(rows.length?'<button class="btn sm ghost" data-act="commstatement" style="margin-left:8px">Print statement</button>':"")+"</header><div class=\"tblwrap\"><table><thead><tr><th>Date</th><th>Booking</th><th>Voucher / ref</th><th>Recorded by</th><th class=\"right\">Amount</th></tr></thead><tbody>"+
    (histRows||'<tr><td colspan="5" class="empty">Nothing released yet. Releases appear here once Administration records them.</td></tr>')+"</tbody></table></div></div>"+
    (cancelled?'<p class="tiny muted" style="margin:0">'+cancelled+" cancelled booking"+(cancelled===1?"":"s")+" carr"+(cancelled===1?"ies":"y")+" no commission and "+(cancelled===1?"is":"are")+" not shown here.</p>":"");
}
/* ============================ my agents (a broker adds up to AGENT_LIMIT agents under themselves) ============================ */
function viewMyAgents(el){
  const mine=myAgents();
  el.innerHTML='<div class="card"><header><h2>Your agents</h2><span class="hint">'+mine.length+" of "+AGENT_LIMIT+" used</span>"+
    (mine.length<AGENT_LIMIT?'<button class="btn primary sm" data-act="newagent" style="margin-left:auto">+ Add agent</button>'
      :'<span class="tiny muted" style="margin-left:auto">Limit reached — ask Administration to add more.</span>')+
    "</header><div class=\"tblwrap\"><table><thead><tr><th>Name</th><th>Contact</th>"+(showComm()?"<th class=\"right\">Rate</th>":"")+"<th>User ID</th><th></th></tr></thead><tbody>"+
    (mine.length?mine.map(p=>"<tr><td><b>"+esc(p.name)+"</b></td><td class=\"tiny muted\">"+esc(p.phone||"—")+" "+esc(p.email||"")+'</td>'+(showComm()?'<td class="right num">'+(p.rate||0)+"%</td>":"")+"<td class=\"mono tiny muted\">"+(p.loginId?esc(p.loginId)+(p.mustChangePassword===true?'<div class="nologin" style="font-family:var(--sans)">temporary password</div>':""):'<span class="chip warn" style="font-family:var(--sans)">No User ID yet — Edit to give one</span>')+'</td><td class="right"><button class="btn sm" data-agent="'+p.id+'">Edit</button></td></tr>').join("")
      :'<tr><td colspan="'+(showComm()?5:4)+'" class="empty">You haven\'t added any agents yet.</td></tr>')+
    "</tbody></table></div></div>"+
    '<p class="tiny muted" style="margin:0">Agents reserve units and submit documents the same way you do. Administration encodes their full accreditation details (PRC license, DHSUD ID, etc.) once the paperwork is received at the office.</p>';
}
/* ============================ setup (REQ-005) ============================ */
function viewSetup(el){
  const r=RULES(), arch=S.archivedProjects.length;
  // one workspace: section tabs on top, each section carries its own buttons, content scrolls inside the card
  const SECS=[["props","Properties",S.projects.length],["users","Users",S.people.length],["rules","Booking rules",null]].concat(arch?[["arch","Archived",arch]]:[]);
  const sk=SECS.find(x=>x[0]===S.f.ssec)?S.f.ssec:"props";
  const tabs='<div class="seg ptabs dsecs" role="tablist">'+SECS.map(([k,n,c])=>'<button data-ssec="'+k+'" aria-pressed="'+(k===sk)+'">'+esc(n)+(c==null?"":' <span class="muted">'+c+"</span>")+"</button>").join("")+"</div>";
  const tbl=(head,body)=>'<div class="tblwrap"><table><thead><tr>'+head+"</tr></thead><tbody>"+body+"</tbody></table></div>";
  let tools="",hint="",body="";
  if(sk==="props"){
    hint=S.lots.length+" units encoded in total";
    tools=(can.setup()?missingPlanProjects().map(x=>'<button class="btn primary" data-addplan="'+x.id+'">Add '+esc(x.body.name)+' ('+HT_GEO[x.plan].lots.length+' units on its site plan)</button>').join(""):"")+
      '<button class="btn" data-act="newproject" style="margin-left:auto">New project</button><button class="btn" data-act="newlots">Add lots</button>'+(S.projects.some(p=>geoLotDocs(p).length)?'<button class="btn" data-act="pricelist">Apply price list</button>':"")+'<button class="btn primary" data-act="openlots">Open / close units</button>';
    body=tbl('<th>Property</th><th>Location</th><th class="right">Units</th><th class="right">Open</th><th class="right">RFO</th><th class="right">Not yet for sale</th><th style="width:220px">Taken up</th><th></th>',
      S.projects.length?S.projects.map(p=>{const lots=S.lots.filter(l=>l.projectId===p.id),st=lots.map(lotState),tk=st.filter(x=>x.sale||x.legacy).length,pc=lots.length?Math.round(tk/lots.length*100):0;
        return "<tr><td><b>"+esc(p.name)+'</b><div class="tiny muted mono">'+esc(p.code||"")+"</div></td><td>"+esc(p.location||"")+'</td><td class="right num">'+lots.length+
        '</td><td class="right num">'+st.filter(x=>x.k==="open").length+'</td><td class="right num">'+st.filter(x=>x.k==="rfo").length+'</td><td class="right num">'+st.filter(x=>x.k==="unavailable").length+
        '</td><td><div class="stake"><div class="bartrack"><div class="bar" style="width:'+pc+'%"></div></div><span class="num">'+tk+' <span class="tiny muted">· '+pc+'%</span></span></div></td><td class="right" style="white-space:nowrap"><button class="btn sm" data-editproj="'+p.id+'">Edit</button> <button class="btn sm ghost" data-archiveproj="'+p.id+'">Archive</button></td></tr>';}).join("")
        :'<tr><td colspan="8" class="empty">No properties yet.</td></tr>');
  }else if(sk==="users"){
    const ur=ROLES.some(x=>x[0]===S.f.urole)?S.f.urole:"all", uw=bkPlain(S.f.uq||"").split(" ").filter(Boolean);
    const rank={owner:0,admin:1,docs:2,cashier:3,broker:4};
    const list=S.people.filter(p=>(ur==="all"||p.role===ur)&&(!uw.length||(h=>uw.every(x=>h.includes(x)))(bkPlain(p.name+" "+(p.agency||"")+" "+(p.loginId||"")+" "+(p.loginEmail||"")+" "+(p.phone||"")+" "+(p.email||"")))))
      .sort((a,b)=>(rank[a.role]-rank[b.role])||a.name.localeCompare(b.name));
    const UP=pageOf(list,"up");
    const pendingApps=brokerApps().filter(a=>a.status==="pending");
    if(hostedApps()&&Date.now()-BA.at>20000){BA.at=Date.now();loadBrokerApps().then(()=>{if(S.view==="setup")render();});}   // pick up applications sent since this page was opened
    hint="Who can sign in, and what each user group may do"+(hostedApps()&&S.db&&BA.at&&!BA.ready?" · online broker applications are not switched on yet (run docs/supabase-broker-apps.sql in Supabase)":"");
    tools='<div class="seg" aria-label="User group">'+[["all","All"]].concat(ROLES).map(([v,n])=>'<button data-urole="'+v+'" aria-pressed="'+(v===ur)+'">'+esc(n)+' <span class="muted">'+(v==="all"?S.people.length:S.people.filter(p=>p.role===v).length)+"</span></button>").join("")+"</div>"+
      '<input data-filter="uq" class="ppq" type="search" style="margin-left:auto" placeholder="Search name, User ID or mobile" aria-label="Search users" value="'+esc(S.f.uq||"")+'">'+
      (pendingApps.length?'<button class="btn" data-nav-apps="1" style="margin-left:8px">Broker applications <span class="muted">'+pendingApps.length+'</span></button>':'')+
      '<button class="btn primary" data-act="newperson" style="margin-left:8px">+ Add person</button>';
    body=tbl('<th>Name</th><th>User group</th><th>Contact</th><th class="right">Rate</th><th>'+(hostedLogins()||S.webDemo?"User ID / log-in":"PIN / User ID / log-in")+'</th><th></th>',
      UP.rows.length?UP.rows.map(p=>{const agentOf=p.btype==="agent"&&p.underBrokerId?personOf(p.underBrokerId):null;
        return "<tr><td><b>"+esc(p.name)+"</b>"+(agentOf?'<div class="tiny muted">Agent of '+esc(agentOf.name)+"</div>":"")+'</td><td><span class="chip rl rl-'+esc(p.btype==="agent"?"agent":p.role)+'">'+esc(personTypeLabel(p))+"</span>"+(p.role==="broker"?" "+accredChip(p):"")+'</td><td class="tiny muted">'+esc(p.phone||"—")+" "+esc(p.email||"")+'</td><td class="right num">'+(p.role==="broker"?(p.rate||0)+"%":"—")+
        '</td><td class="mono tiny muted">'+esc(officeLogin(p)?(officeMail(p)||p.loginId):(p.loginId||p.pin||""))+(officeLogin(p)?({temp:'<div class="nologin" style="font-family:var(--sans)">temporary password</div>',default:'<div class="nologin" style="font-family:var(--sans)">default password</div>'}[officePwState(p)]||""):p.loginId&&!p.activatedAt?'<div class="nologin" style="font-family:var(--sans)">not logged in yet</div>':"")+'</td><td class="right"><button class="btn sm" data-person="'+p.id+'">Edit</button></td></tr>';}).join("")
        :'<tr><td colspan="6" class="empty">'+(uw.length?"No user matches “"+esc(S.f.uq)+"”.":"No users in this group.")+'</td></tr>')+pagerHTML("up",UP);
  }else if(sk==="arch"){
    hint="Hidden everywhere with their units and bookings · nothing is deleted";
    body=tbl('<th>Property</th><th class="right">Units</th><th class="right">Bookings</th><th>Archived</th><th></th>',
      S.archivedProjects.map(p=>"<tr><td><b>"+esc(p.name)+'</b><div class="tiny muted mono">'+esc(p.code||"")+'</div></td><td class="right num">'+S.raw.lots.filter(l=>l.projectId===p.id).length+'</td><td class="right num">'+S.raw.sales.filter(s=>s.projectId===p.id).length+'</td><td class="tiny">'+(p.archivedAt?fmtShort(p.archivedAt)+" · "+esc(((personOf(p.archivedBy)||{}).name)||""):"")+'</td><td class="right"><button class="btn sm" data-restoreproj="'+p.id+'">Restore</button></td></tr>').join(""));
  }else{
    hint="Design Confirmation Sheet DES-2";
    tools='<span class="tiny muted">The numbers below are the current settings. Every booking follows these steps in order.</span><button class="btn primary" data-act="editrules" style="margin-left:auto">Change</button>';
    const K=(l,v,s)=>'<div class="tile"><div class="lbl">'+esc(l)+'</div><div class="val">'+v+'</div><div class="sub">'+esc(s)+"</div></div>";
    const keys='<div class="tiles rkeys">'+K("Reservation fee",peso(r.reservationFee),"default, paid when the unit is reserved")+
      K("Documents due",r.complianceDays+" days","from the Reserve Date, or the booking is cancelled")+K("Reminder","day "+r.remindDays,"alert to Administration and the Owner")+
      K("Verification",r.verificationDays+" days","expected time for Sales Documentation")+K("Hard copy check",r.verifyDays+" day"+(r.verifyDays===1?"":"s"),"accepted but not verified after this is flagged")+"</div>";
    const STEP={
      reserved:"A broker reserves an open unit and uploads the proof of payment of the reservation fee (default "+peso(r.reservationFee)+") and the buyer's IDs. There is no hold window.",
      paid:"Billing &amp; Collection confirms the fee with the bank. Every document on the checklist (reservation, initial and compliance documents) is due within <b>"+r.complianceDays+" days</b> of the Reserve Date: the broker marks each one Submitted, Administration marks it Accepted. On day <b>"+r.remindDays+"</b> Administration and the Owner get a reminder alert; at day "+r.complianceDays+" the booking is cancelled automatically and the unit goes to NOT YET FOR SALE, unless Administration switched that off for the booking.",
      documented:"Set automatically when every document is Accepted. Sales Documentation verifies them, expected within <b>"+r.verificationDays+" days</b> (flagged after that, never cancelled).",
      verified:"Follows automatically once every document is Verified; commission is earned in full from here.",
      contract:"Sales Documentation marks the contract ready; the broker sets the target signing date with the buyer.",
      sold:"Sales Documentation records the signed contract."};
    body='<div class="tblwrap rules">'+keys+'<ol class="rsteps">'+SALE_PHASES.map((p,i)=>'<li style="--kc:var(--ph-'+p.k+'-ln)"><i>'+(i+1)+'</i><div><span class="chip '+p.chip+'">'+esc(p.n)+"</span><p>"+STEP[p.k]+"</p></div></li>").join("")+"</ol>"+
      '<div class="rnote"><b>Hard copies</b> — the broker ticks Submitted, Administration ticks Accepted, Sales Documentation ticks Verified or returns the document with the reason. A document accepted but not verified after <b>'+r.verifyDays+" day"+(r.verifyDays===1?"":"s")+"</b> is flagged on the Dashboard and in Reports.</div></div>";
  }
  el.innerHTML='<div class="card bcard"><div class="bhead"><div class="brow">'+tabs+'<span class="tiny muted dhint">'+esc(hint)+"</span></div>"+
    (tools?'<div class="brow stool">'+tools+"</div>":"")+"</div>"+body+"</div>";
}
