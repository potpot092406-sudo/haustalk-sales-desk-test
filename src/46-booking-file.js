
/* ============================ drawer: booking file ============================ */
/* On the hosted desk a booking just saved reaches the page a moment after the save, so wait for it (up to 3 s) before opening its file —
   opening it at once left an empty panel over half the screen. */
function openSale(id){if(ROLE()==="cashier")return;
  if(!byId(S.sales,id)){let n=0;const t=setInterval(()=>{const here=!!byId(S.sales,id);if(here||++n>60){clearInterval(t);if(here)openSale(id);}},50);return;}
  S.openSale=id;renderDrawer();$("#drawer").classList.add("on");$("#scrim").classList.add("on");$("#drawer").setAttribute("aria-hidden","false");}
function closeDrawer(){S.openSale=null;$("#drawer").classList.remove("on");$("#scrim").classList.remove("on");$("#drawer").setAttribute("aria-hidden","true");}
function renderDrawer(){
  const s=byId(S.sales,S.openSale);
  if(!s){closeDrawer();return;}
  const l=lotOf(s),p=projOf(s),b=personOf(s.brokerId),i=phaseIdx(s);
  const own=s.brokerId===S.me.id,active=s.status==="active";
  const paid=confirmedPaid(s),bal=(Number(s.price)||0)-paid,e=expiryInfo(s);
  const hideBuyer=!can.seeBuyer(s);
  const r=RULES();
  const steps=SALE_PHASES.map((ph,k)=>{
    const idx=PIDX[ph.k],log=(s.phaseLog||{})[ph.k];
    const cls=idx<i?"done":idx===i?"now":"";
    return '<div class="step '+cls+'"><div class="mk" style="'+(idx<=i?"background:var(--"+ph.chip+");border-color:var(--"+ph.chip+"-ln);color:var(--"+ph.chip+"-tx)":"")+'">'+(idx<i?"✓":k+1)+'</div><div><div class="sn">'+esc(ph.n)+'</div><div class="sd">'+esc(ph.d)+"</div></div>"+
      '<div class="sw">'+(log?fmtShort(log.at)+"<br>"+esc((personOf(log.by)||{}).name||(log.by==="system"?"automatic":"")):"")+"</div></div>";
  }).join("");
  let lastGrp="",lastPhase="";
  const reqs=reqRows(s).map(rq=>{
    const d=rq.due?daysTo(rq.due):null,late=!reqSubmitted(rq)&&d!=null&&d<0,cur=rq.phase===s.phase,past=PIDX[rq.phase]<i;
    let act="";
    const docLive=active&&isOfficeDoc(rq)&&i<=PIDX.documented;   // the checklist stays open from RESERVED until every document is verified
    if(isOfficeDoc(rq)){
      act=rq.status==="na"?"":docTicks(s,rq,docLive);
      if(docLive&&rq.form&&(own||can.office()))act+=' <button class="btn sm ghost" data-form="'+s.id+"|"+rq.k+'">Print form</button>';
    }else if(active&&cur){
      if(rq.who==="docs"){
        if(can.docs()&&rq.status!=="complete"){   // a step button: what it records, and where the booking goes next
          const nx=rq.k==="contract"?["Contract ready","CONTRACT SIGNING"]:["Signed contract received","SOLD"];
          act='<button class="btn primary stepbtn" data-reqset="'+s.id+"|"+rq.k+'|complete"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span><b>'+nx[0]+'</b><small>Moves the booking to '+nx[1]+' →</small></span></button>';
        }
      }else if(rq.k==="fee"&&(own||can.cashier())&&rq.status!=="complete")act='<button class="btn sm primary" data-act="addpay">Upload proof</button>';
      else if(rq.k==="ids_p"&&(own||can.office())&&rq.status!=="complete")act='<button class="btn sm primary" data-act="uploadids">Upload IDs</button>';
      else if(rq.k==="cash"&&rq.status==="submitted")act='<span class="tiny muted">with Billing & Collection</span>';
    }
    if(rq.k==="ids_p"&&(s.buyerIds||[]).length&&(own||can.office()))act+=' <button class="btn sm ghost" data-act="viewids">View IDs ('+s.buyerIds.length+')</button>';
    if(rq.k==="ids_p"&&(s.buyerIds||[]).length&&active&&isAdmin())act+=idsVerified(s)||idsReturned(s)?' <button class="btn sm ghost" data-act="unverifyids">Undo</button>':' <button class="btn sm primary" data-act="verifyids">Verify IDs</button> <button class="btn sm ghost" data-act="returnids">Return with issue</button>';
    if(rq.k==="ids_p"&&idsReturned(s)&&active&&(own||can.office()))act=' <button class="btn sm primary" data-act="uploadids">Upload new IDs</button>'+act;
    if(rq.who==="docs"&&rq.status==="complete"&&can.docs()&&active&&PIDX[rq.enters]===i)act='<button class="btn sm ghost" data-reqset="'+s.id+"|"+rq.k+'|pending">Undo</button>';
    let head="";
    if(rq.phase!==lastPhase){head+='<div class="reqhead">'+phaseChip(rq.phase)+'<span class="tiny muted">'+esc(rq.phase==="reserved"?"uploaded with the reservation · confirmed by Billing & Collection":rq.phase==="paid"?"due within "+r.complianceDays+" days of the Reserve Date · broker submits, Administration accepts, Sales Documentation verifies":"Sales Documentation")+"</span></div>";lastGrp="";}
    if(rq.grp!==lastGrp)head+='<div class="reqgrp">'+esc(rq.grp)+"</div>";
    lastPhase=rq.phase;lastGrp=rq.grp;
    const early=isOfficeDoc(rq)&&PIDX[rq.phase]>i;   // checklist documents submitted while the booking is still RESERVED
    const st=isOfficeDoc(rq)?(rq.status==="returned"?'<span class="chip bad">Returned</span>':rq.status==="na"?'<span class="chip idle">N/A</span>':!rq.recAt&&!past?'<span class="chip '+(late?"bad":"idle")+'">'+(late?"Overdue":"Not accepted")+"</span>":""):rq.k==="ids_p"&&idsReturned(s)?'<span class="chip bad">Returned</span>':rq.status==="complete"?'<span class="chip ok">✓ '+(rq.who==="docs"?"Done":rq.k==="fee"?(feeConfirmed(s)?"Confirmed":"Uploaded"):rq.k==="ids_p"?(idsVerified(s)?"Verified":"Uploaded"):"Confirmed")+"</span>":rq.status==="submitted"?'<span class="chip warn">'+(rq.k==="cash"?"Waiting for Billing &amp; Collection":"Submitted")+"</span>":rq.status==="na"?'<span class="chip idle">N/A</span>':past?'<span class="chip idle">—</span>':'<span class="chip '+(late?"bad":"idle")+'">Pending</span>';
    return head+'<div class="req'+(cur||(isOfficeDoc(rq)&&i<=PIDX.documented)||(early&&(rq.sentAt||rq.recAt||rq.status!=="pending"))?"":" dim")+'"><div><div class="rn">'+esc(rq.n)+'</div><div class="rm"><span>'+esc(rq.k==="fee"?"Broker uploads with the reservation":rq.k==="ids_p"?"Broker uploads with the reservation · Administration verifies":rq.k==="cash"?"Billing & Collection · set when the fee is confirmed with the bank":rq.who==="broker"?"Broker submits · Administration accepts · Sales Documentation verifies":"Sales Documentation")+"</span>"+
      (rq.due&&!past?'<span class="'+(late?"over":"")+'">Due '+fmtShort(rq.due)+(late?" · "+Math.abs(d)+" days past":"")+"</span>":"")+
      (isOfficeDoc(rq)?(rq.status==="returned"&&rq.note?'<span class="over">Issue: '+esc(rq.note)+"</span>":""):
        (rq.k==="ids_p"&&idsReturned(s)?'<span class="over">Issue: '+esc(s.idsCheck.reason||"")+" · returned "+fmtShort(s.idsCheck.at)+" by "+esc(nameOrSys(s.idsCheck.by))+"</span>":"")+
        (rq.k==="ids_p"&&idsVerified(s)&&(s.idsCheck||{}).at?"<span>Verified "+fmtShort(s.idsCheck.at)+" by "+esc(nameOrSys(s.idsCheck.by))+"</span>":"")+
        (rq.k!=="ids_p"&&rq.at?"<span>"+(rq.status==="submitted"?"Submitted ":"Marked ")+fmtShort(rq.at)+(rq.by?" by "+esc((personOf(rq.by)||{}).name||""):"")+"</span>":"")+(rq.note?"<span>"+esc(rq.note)+"</span>":""))+"</div></div>"+
      (act.includes("stepbtn")?'<div class="stepact">'+(st?'<div class="stepst"><span class="tiny muted">Status</span>'+st+"</div>":"")+act+"</div></div>"   // status on top, the step button under it
        :'<div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">'+st+act+"</div></div>");
  }).join("");
  const pays=(s.payments||[]).slice().sort((a,b)=>String(b.paidOn||"").localeCompare(String(a.paidOn||""))).map(p2=>{
    const chip=p2.status==="confirmed"?'<span class="chip ok">Confirmed</span>':p2.status==="rejected"?'<span class="chip bad" title="'+esc(p2.discardReason||"")+'">Discarded</span>'+(p2.discardReason?'<div class="tiny muted">'+esc(p2.discardReason)+"</div>":""):'<span class="chip warn">For Billing & Collection</span>';
    return "<tr><td>"+fmtShort(p2.paidOn)+'<div class="tiny muted">'+esc((PAY_TYPES.find(t=>t[0]===p2.type)||["","Other"])[1])+"</div></td>"+
      '<td class="tiny muted">'+esc((PAY_METHODS.find(t=>t[0]===p2.method)||["","—"])[1])+"<br>"+esc(p2.ref||"")+"</td>"+
      '<td class="right num"><b>'+peso(p2.amount)+"</b></td><td class=\"right\">"+chip+
      (p2.attachment?'<div style="margin-top:5px"><button class="btn sm ghost" data-proof="'+s.id+"|"+p2.id+'">View proof</button></div>':'<div class="tiny muted" style="margin-top:4px">no attachment</div>')+
      (can.cashier()&&p2.status==="submitted"&&active?'<div style="margin-top:5px"><button class="btn primary sm" data-confirm="'+s.id+"|"+p2.id+'">Confirm</button> <button class="btn sm danger" data-reject="'+s.id+"|"+p2.id+'">Discard</button></div>':"")+"</td></tr>";
  }).join("")||'<tr><td colspan="4" class="empty">No payments yet.</td></tr>';
  const rel=((s.commission&&s.commission.released)||[]).map(x=>"<tr><td>"+fmtShort(x.date)+'</td><td class="tiny muted">'+esc(x.ref||"")+'</td><td class="right num">'+peso(x.amount)+"</td></tr>").join("");
  const reminders=(s.reminders||[]).slice().reverse().map(x=>'<div class="tiny muted">'+fmtDT(new Date(x.at))+" · "+esc(PH(x.phase).n)+" · "+esc((personOf(x.by)||{}).name||"automatic")+(x.note?" — "+esc(x.note):"")+"</div>").join("");
  const deadlineTile=!e?"":
    '<div class="tile'+(e.late||e.hours<=72?" alert":"")+'" style="border-color:var(--'+PH(s.phase).chip+'-ln)"><div class="lbl">Documents deadline · day '+daysSinceReserve(s)+" of "+r.complianceDays+'</div><div class="val" style="font-size:17px">'+(e.late&&!e.noCancel?"Cancelling…":fmtDT(e.due))+'</div>'+
      '<div class="sub">'+(e.noCancel?"Automatic cancellation switched off by Administration — monitored manually.":e.late?"The next check cancels this booking and the unit goes to NOT YET FOR SALE.":
         hoursTxt(e.hours)+" left"+(e.overridden?" — date set by Administration":"")+". Every document must be accepted by the office by then; Administration and the Owner are alerted on day "+r.remindDays+".")+"</div>"+
      '<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">'+(can.override()?'<button class="btn sm" data-act="override">Change deadline / auto-cancel</button>':"")+(can.edit()&&needsReminder(s)?'<button class="btn sm primary" data-remind="'+s.id+'">Record reminder sent</button>':"")+"</div></div>";
  // CONTRACT SIGNING: the broker picks the target signing date; Sales Documentation sees it in the portal.
  const sg=s.signing||{};
  const signingCard=active&&(s.phase==="contract"||s.phase==="verified"||sg.date)?
    '<div class="card"><header><h2>Contract signing</h2><span class="hint">'+(sg.date?"Target date set by "+esc(nameOrSys(sg.by))+" "+fmtShort((sg.at||"").slice(0,10)):"set by the broker once the contract is ready")+"</span></header>"+
    '<div class="pad row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">'+
      (own&&s.phase==="contract"?'<label class="field" style="margin:0"><span>Target signing date with the buyer</span><input type="date" id="sg_date" value="'+esc(sg.date||"")+'" min="'+today()+'"></label><button class="btn primary sm" data-act="savesigning">Save date</button>'
        :'<div><div class="eyebrow">Target signing date</div><div style="font-size:15px;font-weight:600">'+(sg.date?fmtDate(sg.date):"Not set yet")+"</div></div>")+
      (s.phase==="verified"?'<span class="tiny muted">Sales Documentation is preparing the contract.</span>':"")+"</div></div>":"";
  $("#drawer").innerHTML=
    '<header><div style="flex:1"><div class="eyebrow">'+esc(s.code||"")+'</div><h2>'+esc(hideBuyer?"Buyer via another broker":(s.buyer&&s.buyer.name||"—"))+"</h2>"+
      '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">'+phaseChip(s.phase)+(active?expiryChip(s)+submittedChip(s):'<span class="chip bad">Cancelled '+fmtShort(s.cancelledOn)+"</span>")+expiredChip(s)+'</div>'+
      '<div class="tiny muted" style="margin-top:4px">'+esc((p&&p.name)||"")+" · "+esc(lotLabel(l))+" · "+((l&&l.areaSqm)||0)+" sqm"+(l&&l.model?" · "+esc(l.model):"")+(l&&l.rfo?" · RFO":"")+"</div></div>"+
      '<button class="btn ghost sm dclose" data-act="closedrawer" aria-label="Close" title="Close">✕</button></header><div class="body">'+
    '<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(132px,1fr))">'+
      '<div class="tile"><div class="lbl">Contract price</div><div class="val" style="font-size:18px">'+peso(s.price)+'</div><div class="sub">'+esc((TERMS.find(t=>t[0]===s.terms)||["","—"])[1])+"</div></div>"+
      '<div class="tile"><div class="lbl">Confirmed paid</div><div class="val" style="font-size:18px">'+peso(paid)+'</div><div class="sub">'+(Number(s.price)?Math.round(paid/s.price*100):0)+"% of price · balance "+pesoShort(bal)+"</div></div>"+
      '<div class="tile"><div class="lbl">Reserve Date</div><div class="val" style="font-size:18px">'+(s.reserveDate?fmtShort(s.reserveDate):"—")+'</div><div class="sub">'+(s.reserveDate?"the 21-day documents deadline counts from here":"the date the reservation fee was paid")+" · inquiry "+fmtShort(s.heldOn)+"</div></div>"+
    "</div>"+deadlineTile+signingCard+
    '<div class="card"><header><h2>Booking flow</h2><span class="hint">'+esc(PH(s.phase).n)+"</span></header><div class=\"pad\"><div class=\"stepper\">"+steps+"</div>"+
      (active?'<div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">'+
        (own&&s.phase==="reserved"?'<button class="btn sm danger" data-act="cancelhold">Cancel my reservation</button>':"")+
        (can.setup()?'<button class="btn sm danger" data-act="cancelsale" style="margin-left:auto">Cancel booking</button>':"")+"</div>":"")+
      (!active?'<div class="chip bad" style="margin-top:12px">Cancelled '+fmtShort(s.cancelledOn)+" · "+esc(s.cancelReason||"")+"</div>":"")+"</div></div>"+
    '<div class="card"><header><h2>Requirements</h2><span class="hint">'+officeDocs(s).filter(x=>x.status==="pending").length+" document"+(officeDocs(s).filter(x=>x.status==="pending").length===1?"":"s")+" not yet accepted · "+overdueReqs(s).length+" past deadline</span></header><div class=\"reqs\">"+reqs+"</div></div>"+
    (reminders?'<div class="card"><header><h2>Reminders</h2></header><div class="pad" style="display:flex;flex-direction:column;gap:5px">'+reminders+"</div></div>":"")+
    '<div class="card"><header><h2>Payments</h2>'+(active&&(own||can.cashier())?'<button class="btn primary sm" data-act="addpay" style="margin-left:auto">'+(can.cashier()?"Record a payment":"Upload proof of payment")+"</button>":"")+"</header>"+
      '<div class="tblwrap"><table><thead><tr><th>Date</th><th>Method</th><th class="right">Amount</th><th class="right">Status</th></tr></thead><tbody>'+pays+"</tbody></table></div></div>"+
    (showComm()?    '<div class="card"><header><h2>Commission</h2><span class="hint">'+esc(commLabel(s))+" · "+esc(b?b.name:"unassigned")+" · 100% once verified</span></header>"+
      '<div class="pad" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="flex-wrap:wrap;gap:16px">'+
      '<div><div class="eyebrow">Full</div><div class="num" style="font-size:16px;font-weight:600">'+peso(commissionTotal(s))+"</div></div>"+
      '<div><div class="eyebrow">Earned</div><div class="num" style="font-size:16px;font-weight:600">'+peso(commissionEarned(s))+"</div></div>"+
      '<div><div class="eyebrow">Released</div><div class="num" style="font-size:16px;font-weight:600">'+peso(commissionReleased(s))+"</div></div>"+
      '<div><div class="eyebrow">Due</div><div class="num" style="font-size:16px;font-weight:600;color:var(--gold)">'+peso(commissionDue(s))+"</div></div>"+
      (can.setup()&&phaseIdx(s)>=PIDX.verified?'<button class="btn sm" data-act="release" style="margin-left:auto;align-self:center">Record release</button>':"")+"</div>"+
      (rel?'<div class="tblwrap"><table><thead><tr><th>Date</th><th>Reference</th><th class="right">Amount</th></tr></thead><tbody>'+rel+"</tbody></table></div>":'<div class="tiny muted">No releases recorded yet.</div>')+"</div></div>":"")+
    '<div class="card"><header><h2>Buyer &amp; broker</h2>'+((can.setup()||own)&&active?'<button class="btn sm" data-act="editbuyer" style="margin-left:auto">Edit</button>':"")+"</header>"+
      '<div class="pad tiny" style="display:grid;grid-template-columns:1fr 1fr;gap:10px 18px">'+
      (hideBuyer?kv("Buyer","Details belong to the other broker"):kv("Principal borrower",(s.buyer&&s.buyer.name)||"—")+kv("Mobile",(s.buyer&&s.buyer.phone)||"—")+kv("Email",(s.buyer&&s.buyer.email)||"—")+kv("Address",(s.buyer&&s.buyer.address)||"—")+
        kv("Borrower type",(BORROWER_TYPES.find(t=>t[0]===(s.buyer||{}).borrowerType)||["","— not set"])[1])+kv("Civil status",(s.buyer&&s.buyer.civil)||"—")+kv("Spouse",(s.buyer&&s.buyer.spouse)||"—")+kv("Co-borrower / attorney-in-fact",[coBorrowerJoin(s.buyer||{}),(s.buyer||{}).aif].filter(Boolean).join(" · ")||"—"))+
      kv("Broker",b?b.name:"—")+kv("Financing",(TERMS.find(t=>t[0]===s.terms)||["","—"])[1])+
      kv("Inquiry / reservation",fmtDate(s.heldOn))+kv("Reservation fee",peso(s.reservationFee))+
      "</div>"+(!hideBuyer?'<div class="pad" style="padding-top:0;display:flex;gap:6px;flex-wrap:wrap"><span class="tiny muted" style="align-self:center">Pre-filled forms:</span>'+Object.keys(FORMS).map(k=>'<button class="btn sm ghost" data-form="'+s.id+"|"+k+'">'+esc(FORMS[k])+"</button>").join(" ")+"</div>":"")+"</div></div>";
}
const nameOrSys=id=>id==="system"?"the system":((personOf(id)||{}).name||"—");
function kv(k,v){return '<div><div class="eyebrow">'+esc(k)+'</div><div style="font-size:13px">'+esc(v)+"</div></div>";}

/* The two office boxes for a hard-copy document: Received (Administration) and Verified (Sales Documentation), with the date and
   who ticked each, and "Return with issue" for Sales Documentation. live=false shows the record without letting anyone change it. */
function docTicks(s,rq,live){
  const st=rq.status, nm=id=>esc(((personOf(id)||{}).name||"").split(" ")[0]);
  const canSend=live&&s.brokerId===S.me.id&&(st==="pending"||st==="returned");
  const canRecv=live&&can.receive()&&(st==="pending"||st==="returned"||st==="submitted");
  const canVer=live&&can.verify()&&(st==="submitted"||st==="complete");
  const box=(kind,on,enabled,label,at,by)=>'<label class="tick'+(on?" on":"")+(enabled?"":" off")+'" title="'+esc(label+(at?" "+fmtDate(at)+(by?" by "+((personOf(by)||{}).name||""):""):""))+'">'+
    '<input type="checkbox" data-doctick="'+s.id+"|"+rq.k+"|"+kind+'"'+(on?" checked":"")+(enabled?"":" disabled")+">"+
    "<span>"+label+(on&&at?'<small>'+fmtShort(at)+(by?" · "+nm(by):"")+"</small>":"")+"</span></label>";
  return '<span class="ticks">'+box("sent",!!rq.sentAt||!!rq.recAt,canSend&&!rq.recAt,"Submitted",rq.sentAt,rq.sentBy)+box("recv",!!rq.recAt,canRecv,"Accepted",rq.recAt,rq.recBy)+box("ver",st==="complete",canVer,"Verified",rq.verAt,rq.verBy)+
    (live&&can.verify()&&st==="submitted"?'<button class="btn sm ghost" data-docissue="'+s.id+"|"+rq.k+'">Return with issue</button>':"")+"</span>";
}
