
/* ============================ state ============================ */
const S={raw:{projects:[],lots:[],sales:[],people:[],settings:[]},archivedProjects:[],db:null,me:null,demo:false,view:"dash",projects:[],lots:[],sales:[],people:[],settings:[],ready:0,openSale:null,f:{project:"all",phase:"all",broker:"all",q:"",invProject:null,invMode:"map",rep:null,period:"month",rfrom:"",rto:"",rproj:"all",rbroker:"all",rank:"value",rq:"",dq:null}};
const COLS=["projects","lots","sales","people","settings"], READY=(1<<COLS.length)-1;
/* Timings from DES-2: no hold window. In RESERVED AND PAID every document is due within 21 days of the Reserve Date, with a reminder alert
   to Administration and the Owner on day 18; at day 21 the booking is cancelled automatically (Administration can switch that off per booking).
   Sales Documentation is expected to verify within 5 days (monitored, never cancelled). All adjustable in Setup. */
const DEFAULT_RULES={remindDays:18,complianceDays:21,graceDays:0,reservationFee:20000,verifyDays:2,verificationDays:5,rulesV:2};
const RULES=()=>{const st=byId(S.settings,"main")||{},r=Object.assign({},DEFAULT_RULES,st);
  if(!(st.rulesV>=2)){r.remindDays=DEFAULT_RULES.remindDays;r.complianceDays=DEFAULT_RULES.complianceDays;}   // rules saved before DES-2 used the old 3-day reminder
  r.graceDays=0;return r;};
const LS={   // the preview remembers the sign-in per tab, so a refresh keeps you in and a broker tab and an office tab stay separate
  st(){return S.demo?sessionStorage:localStorage;},
  get(k){try{return LS.st().getItem(k);}catch(e){return null;}},
  set(k,v){try{LS.st().setItem(k,v);}catch(e){}},
  del(k){try{LS.st().removeItem(k);}catch(e){}}
};
const byId=(arr,id)=>arr.find(x=>x.id===id);
const lotOf=s=>byId(S.lots,s.lotId);
const projOf=x=>byId(S.projects,x.projectId);
const personOf=id=>byId(S.people,id);
const lotLabel=l=>l?("Blk "+l.block+" Lot "+l.lot):"—";
const activeSales=()=>S.sales.filter(s=>s.status!=="cancelled");
/* A broker's bookings. A lead broker also sees the bookings made by the agents under them (to follow them up — the agent who booked
   still does the uploads and submissions). ownSales: only the ones booked under this person's own name (reminders, commissions). */
const teamIds=()=>{const me=S.me;if(!me)return [];const ids=[me.id];
  if(me.role==="broker"&&me.btype!=="agent")S.people.forEach(p=>{if(p.btype==="agent"&&p.underBrokerId===me.id)ids.push(p.id);});return ids;};
const inTeam=s=>!!s&&!!S.me&&teamIds().includes(s.brokerId);
const ownSales=()=>activeSales().filter(s=>s.brokerId===S.me.id);
const mySales=()=>activeSales().filter(inTeam);
const agentOfSale=s=>{const a=personOf(s.brokerId);return a&&a.btype==="agent"&&S.me&&s.brokerId!==S.me.id?a:null;};   // the broker is looking at an agent's booking
const scopedSales=()=>S.me.role==="broker"?mySales():activeSales();
const ROLE=()=>S.me?S.me.role:"";
/* Owner carries every Administration permission. */
const isAdmin=()=>ROLE()==="admin"||ROLE()==="owner";
const commLabel=s=>{const c=(s&&s.commission)||{};return c.mode==="amount"?"fixed "+peso(c.amount):((c.rate)||0)+"%";};   // "5%" or "fixed ₱25,000"
const can={
  setup:()=>isAdmin(),
  override:()=>isAdmin(),
  docs:()=>isAdmin()||ROLE()==="docs",
  cashier:()=>isAdmin()||ROLE()==="cashier",
  office:()=>["admin","docs","cashier","owner"].includes(ROLE()),
  edit:()=>isAdmin()||ROLE()==="docs"||ROLE()==="cashier",
  broker:()=>ROLE()==="broker",
  receive:()=>isAdmin(),              // Administration ticks hard copies as received at the office
  brokerRecv:()=>isAdmin()||ROLE()==="docs",   // broker applications and renewals: Sales Documentation may also tick Submitted and Accepted
  verify:()=>ROLE()==="docs",         // Sales Documentation checks each received copy: verified, or returned with the reason
  seeBuyer:s=>ROLE()!=="broker"||inTeam(s)
};

/* ============================ booking workflow (DES-2) ============================ */
const phaseIdx=s=>PIDX[s.phase]==null?PIDX.reserved:PIDX[s.phase];
function confirmedPaid(s){return (s.payments||[]).filter(p=>p.status==="confirmed").reduce((a,p)=>a+(Number(p.amount)||0),0);}
function feeProof(s){return (s.payments||[]).find(p=>p.type==="reservation"&&(p.status==="submitted"||p.status==="confirmed"));}
function feeConfirmed(s){return (s.payments||[]).find(p=>p.type==="reservation"&&p.status==="confirmed");}
// The buyer's IDs: uploaded with the reservation (buyerIds), or — on bookings from before DES-2 — ticked on the checklist.
const idsVerified=s=>!!s.idsLegacy||(s.idsCheck||{}).status==="verified";
const idsReturned=s=>(s.idsCheck||{}).status==="returned";   // Administration sent the IDs back; the broker uploads new ones
const idsToVerify=()=>activeSales().filter(s=>(s.buyerIds||[]).length&&!idsVerified(s)&&!idsReturned(s));
const idsIn=s=>(s.buyerIds||[]).length>0||!!s.idsLegacy||["submitted","complete"].includes(((s.reqs||{}).ids_p||{}).status);
// When did this booking enter its current phase?
const phaseEnteredOn=s=>((s.phaseLog||{})[s.phase]||{}).at||s.reserveDate||s.heldOn||today();
// The one running deadline: RESERVED AND PAID documents, Reserve Date + 21 days (or the date Administration set).
function phaseDeadline(s,phase){
  const r=RULES(),ov=s.override||{};
  phase=phase||s.phase;
  if(phase!=="paid")return null;
  if(ov.paid)return phEnd(ov.paid);
  return s.reserveDate?phEnd(addDays(s.reserveDate,r.complianceDays)):null;
}
// Requirement rows with the statuses implied by uploads and payments folded in and the borrower-specific labels resolved.
function reqRows(s){
  const b=s.buyer||{};
  return REQ_TEMPLATE.map(t=>{
    const r=(s.reqs&&s.reqs[t.k])||{};
    let status=r.status||"pending",at=r.at||"",by=r.by||"",n=t.n;
    if(t.k==="fee"){const p=feeProof(s);if(p){status="complete";at=at||p.paidOn||"";by=by||p.submittedBy||"";}else status="pending";}
    if(t.k==="ids_p"){const u=(s.buyerIds||[])[0];if(u){status="complete";at=at||(u.at?dOnly(u.at):"");by=by||u.by||"";}else if(s.idsLegacy||["submitted","complete"].includes(status))status="complete";else status="pending";}
    if(t.k==="cash"){const p=feeConfirmed(s);if(p){status="complete";at=at||p.confirmedOn||"";by=by||p.confirmedBy||"";}else status=feeProof(s)?"submitted":"pending";}
    if(t.k==="emp")n+=" — "+(EMP_DOCS[b.borrowerType]||"set the borrower type in the buyer details to see the exact list");
    if(t.k==="civil"&&b.civil)n=/married/i.test(b.civil)?"PSA Marriage Certificate (married)":/single/i.test(b.civil)?"PSA Birth Certificate & CENOMAR (single)":t.n;
    const dl=phaseDeadline(s,t.phase)||(t.phase==="paid"&&s.reserveDate?phEnd(addDays(s.reserveDate,RULES().complianceDays)):null);
    const due=r.due||(dl?phDate(dl):null);
    // Office checklist: Submitted (broker), Accepted (Administration), Verified (Sales Documentation). Older records only carry at/by.
    const recAt=r.receivedAt||(status==="submitted"||status==="complete"?at:""), recBy=r.receivedBy||(recAt?by:"");
    const verAt=r.verifiedAt||(status==="complete"&&t.who==="broker"&&!t.auto?at:""), verBy=r.verifiedBy||(verAt?by:"");
    const idv=t.k==="ids_p"&&status==="complete"&&(s.idsCheck||{}).status==="verified"?s.idsCheck:null;
    return {...t,n,status,due,note:r.note||"",at,by,recAt,recBy,verAt:idv?idv.at:verAt,verBy:idv?idv.by:verBy,sentAt:r.sentAt||"",sentBy:r.sentBy||"",issues:r.issues||[]};
  });
}
const reqOf=(s,k)=>reqRows(s).find(r=>r.k===k);
const reqDone=r=>!!r&&(r.status==="complete"||r.status==="na");
const reqAccepted=r=>reqDone(r)||r.status==="submitted";                                  // Administration has the document
const reqSubmitted=r=>reqAccepted(r)||r.status==="returned";   // returned = with the office being corrected; the clock stays stopped
function openReqs(s){return reqRows(s).filter(r=>!reqDone(r)&&PIDX[r.phase]<=phaseIdx(s));}
function overdueReqs(s){return openReqs(s).filter(r=>r.who==="broker"&&!r.auto&&r.status==="pending"&&r.due&&daysTo(r.due)<0);}
function dueSoonReqs(s,days){return openReqs(s).filter(r=>r.who==="broker"&&!r.auto&&r.status==="pending"&&r.due&&daysTo(r.due)>=0&&daysTo(r.due)<=(days==null?2:days));}
function pendingDocs(){return activeSales().flatMap(s=>reqRows(s).filter(r=>r.status==="submitted"&&r.who==="broker"&&!r.auto).map(r=>({sale:s,req:r})));}
function returnedDocs(){return activeSales().flatMap(s=>reqRows(s).filter(r=>r.status==="returned").map(r=>({sale:s,req:r})));}
const isOfficeDoc=r=>r.who==="broker"&&!r.auto;
const officeDocs=s=>reqRows(s).filter(r=>isOfficeDoc(r)&&r.phase==="paid");
const awaitingReceipt=r=>(r.status==="pending"||r.status==="returned")&&!!r.sentAt;   // broker has submitted it; on its way to the office
/* Accepted at the office but not verified by Sales Documentation within RULES().verifyDays days. */
const daysWaiting=r=>r.recAt?Math.max(0,dayDiff(today(),r.recAt)):0;
function staleDocs(){return activeSales().flatMap(s=>reqRows(s).filter(r=>isOfficeDoc(r)&&r.status==="submitted"&&daysWaiting(r)>RULES().verifyDays).map(r=>({sale:s,req:r,days:daysWaiting(r)}))).sort((a,b)=>b.days-a.days);}
/* RESERVED AND DOCUMENTED for longer than the expected verification time (5 days) — monitored, never cancelled. */
function slowVerification(){return activeSales().filter(s=>s.phase==="documented").map(s=>({s,days:Math.max(0,dayDiff(today(),phaseEnteredOn(s)))})).filter(x=>x.days>RULES().verificationDays).sort((a,b)=>b.days-a.days);}
/* A broker's bookings that need attention, most urgent first: the documents deadline within 3 days, a reminder for the current phase,
   documents returned for correction, documents overdue / due within 3 days, a reservation fee or IDs still to upload, or a signing date to set. */
function brokerReminders(){
  return ownSales().map(s=>{   // only what this person can act on: the agent gets the reminders of their own bookings
    const e=expiryInfo(s), rq=reqRows(s);
    const returned=rq.filter(r=>isOfficeDoc(r)&&r.status==="returned"&&!r.sentAt);
    const due=rq.filter(r=>isOfficeDoc(r)&&r.phase==="paid"&&PIDX[s.phase]<=PIDX.paid&&r.status==="pending"&&!r.sentAt);
    const notes=(s.reminders||[]).filter(x=>x.phase===s.phase);
    const late=overdueReqs(s).length, soon=dueSoonReqs(s,3).length;
    const uploads=(s.phase==="reserved"&&(!feeProof(s)||!idsIn(s)))||idsReturned(s);
    const signing=s.phase==="contract"&&!(s.signing&&s.signing.date);
    const urgent=!!e&&e.hours<=72;
    if(!(urgent||notes.length||returned.length||late||soon||needsReminder(s)||uploads||signing))return null;   // uploads includes IDs returned by Administration
    return {s,e,returned,due:PIDX[s.phase]<=PIDX.paid?due:[],notes,uploads,signing,score:(e?e.hours:1e6)-(returned.length?1e5:0)-(uploads?2e5:0)};
  }).filter(Boolean).sort((a,b)=>a.score-b.score);
}
function sentDocs(){return activeSales().flatMap(s=>reqRows(s).filter(r=>isOfficeDoc(r)&&awaitingReceipt(r)).map(r=>({sale:s,req:r})));}
function pendingPays(){return activeSales().flatMap(s=>(s.payments||[]).filter(p=>p.status==="submitted").map(p=>({sale:s,pay:p})));}
// Has the office got every document of the checklist? (accepted, or returned and being corrected). This is what stops the 21-day clock.
function phaseSubmitted(s){const need=officeDocs(s);return need.length>0&&need.every(reqSubmitted);}
// DES-2 phase gates: each is checked in turn and the booking moves on automatically, except the two Sales Documentation steps at the end.
const GATES={
  reserved:s=>!!feeProof(s)&&idsIn(s)&&!!feeConfirmed(s),            // Billing & Collection confirmed the fee → RESERVED AND PAID
  paid:s=>officeDocs(s).every(reqAccepted),                           // Administration accepted every document → RESERVED AND DOCUMENTED
  documented:s=>officeDocs(s).every(reqDone),                         // Sales Documentation verified every document → RESERVED AND VERIFIED
  verified:s=>reqDone(reqOf(s,"contract")),                           // Sales Documentation: contract ready → CONTRACT SIGNING
  contract:s=>reqDone(reqOf(s,"signed"))                              // Sales Documentation: signed contract received → SOLD
};
function phaseGateMet(s){const g=GATES[s.phase];return !!g&&g(s);}
function progressPatch(s,by){
  const cur=Object.assign({},s);const patch={};let moved=false;
  for(let guard=0;guard<8;guard++){
    const i=phaseIdx(cur);if(i>=PIDX.sold)break;
    if(!phaseGateMet(cur))break;
    if(cur.phase==="reserved"&&!cur.reserveDate){const p=feeProof(cur);cur.reserveDate=(p&&p.paidOn)||today();patch.reserveDate=cur.reserveDate;}
    const nk=PHASES[i+1].k;
    cur.phase=nk;patch.phase=nk;
    cur.phaseLog=Object.assign({},cur.phaseLog||{},{[nk]:{at:today(),by:by||"system"}});patch.phaseLog=cur.phaseLog;
    moved=true;
  }
  return moved?patch:null;
}
/* Bookings saved before DES-2 carry the old phases; read them as the new ones and move them on as far as their records allow.
   The converted phase is written back once by runLapses (the record is marked phaseV 2). */
const LEGACY_PHASE={reservation:"reserved",reserved:"reserved",compliance:"paid",verified:"verified"};
function normSale(s){
  if(s.phaseV>=2)return s;
  const old=s.phase,n=Object.assign({},s,{phase:LEGACY_PHASE[old]||old||"reserved",phaseV:2});
  if(old&&old!=="reservation")n.idsLegacy=true;   // past the old RESERVATION step the IDs were already in
  const lg=Object.assign({},n.phaseLog||{});if(!lg[n.phase]&&lg[old])lg[n.phase]=lg[old];n.phaseLog=lg;
  if(!n.reserveDate&&n.phase!=="reserved"){const p=feeProof(n);n.reserveDate=(p&&p.paidOn)||n.heldOn||"";}
  const adv=n.status==="active"?progressPatch(n,"system"):null;
  if(adv)Object.assign(n,adv);
  const conv={phase:n.phase,phaseV:2,phaseLog:n.phaseLog||{},reserveDate:n.reserveDate||"",idsLegacy:!!n.idsLegacy};
  // A converted booking whose 21-day deadline has already passed (or is under 3 days away) gets 7 days from today instead of being cancelled on upgrade.
  if(n.status==="active"&&n.phase==="paid"){const dl=phaseDeadline(n);if(dl&&dl.getTime()-Date.now()<3*864e5){
    const to=addDays(today(),7);n.override=Object.assign({},n.override||{},{paid:to});
    n.overrideLog=(n.overrideLog||[]).concat([{phase:"paid",at:new Date().toISOString(),by:"system",note:"Deadline reset when the desk moved to the DES-2 workflow",to}]);
    conv.override=n.override;conv.overrideLog=n.overrideLog;}}
  n._convert=conv;
  return n;
}
async function saveSale(s,patch,by){
  const merged=Object.assign({},s,patch);
  const adv=progressPatch(merged,by||(S.me&&S.me.id));
  const ok=await save("sales/"+s.id,Object.assign({},patch,adv||{}));
  if(ok&&adv&&adv.phase)toast(lotLabel(lotOf(s))+" is now "+PH(adv.phase).n+".");
  return ok;
}
/* The 21-day documents deadline in RESERVED AND PAID. No grace day. A booking whose documents are all at the office no longer expires.
   noCancel: Administration has switched off the automatic cancellation for this booking. */
function expiryInfo(s){
  if(s.status!=="active"||s.phase!=="paid")return null;
  if(saleOnHold(s))return null;   // the broker's account has ended: the booking waits, untouched, until the renewal
  const due=phaseDeadline(s);if(!due)return null;
  if(phaseSubmitted(s))return null;
  const now=Date.now(),ms=due-now;
  const reminded=(s.reminders||[]).some(x=>x.phase===s.phase);
  return {due,finalDue:due,hours:ms/36e5,late:ms<0,inGrace:false,reminded,grace:0,phase:s.phase,noCancel:!!s.noAutoCancel,overridden:!!(s.override&&s.override.paid)};
}
const expiringSales=(hours)=>activeSales().filter(s=>{const e=expiryInfo(s);return e&&e.hours<(hours==null?24:hours);});
// Reminder alert for Administration and the Owner: day 18 of the 21 (DES-2), documents still missing.
const daysSinceReserve=s=>s.reserveDate?dayDiff(today(),s.reserveDate):0;
const needsReminder=s=>{const e=expiryInfo(s);return !!e&&daysSinceReserve(s)>=RULES().remindDays;};
const remindSales=()=>activeSales().filter(needsReminder);
/* Cancel a booking. A cancellation by the system (the 21-day deadline) puts the unit to NOT YET FOR SALE, as DES-2 requires — Administration
   reopens it. A manual cancellation returns the unit to open for sale. */
async function forfeitSale(s,reason,by){
  const cur=byId(S.sales,s.id);if(!cur||cur.status!=="active")return false;
  const l=lotOf(s);
  const ok=await save("sales/"+s.id,{status:"cancelled",lapsed:by==="system",cancelledOn:today(),cancelledBy:by||"system",cancelReason:reason,cancelledPhase:s.phase});
  if(!ok||!l)return false;
  if(by==="system"){await save("lots/"+l.id,{status:"unavailable"});toast(lotLabel(l)+" — booking cancelled automatically; the unit is now NOT YET FOR SALE.");return true;}
  toast(lotLabel(l)+" is open for sale again.");
  return true;
}
function newSaleBody(o){
  const l=o.lot,p=projOf(l)||{};
  return {code:"HT-"+(p.code||"XX")+"-"+String(l.block)+String(l.lot)+"-"+String(Date.now()).slice(-4),
    lotId:l.id,projectId:l.projectId,brokerId:o.brokerId||"",price:Number(o.price)||0,terms:o.terms||"bank",reservationFee:Number(o.fee)||0,
    heldOn:today(),heldAt:new Date().toISOString(),reserveDate:o.reserveDate||"",phase:"reserved",phaseV:2,status:"active",source:o.source||"direct",
    buyer:Object.assign({name:"",phone:"",email:"",address:"",borrowerType:"",civil:"",spouse:"",coBorrower:"",coBorrower2:"",aif:""},o.buyer),
    buyerIds:o.buyerIds||[],phaseLog:{reserved:{at:today(),by:o.by}},reqs:{},payments:o.payments||[],override:{},reminders:[],noAutoCancel:false,
    commission:{rate:o.rate||0,mode:"rate",amount:0,released:[]},createdBy:o.by,previousSaleId:o.previousSaleId||"",expiredBooking:o.expiredBooking||{}};
}
let lapseRunning=false;
async function runLapses(){
  if(!S.db||!S.me||lapseRunning)return;lapseRunning=true;
  try{
    for(const s of activeSales().concat(S.sales.filter(x=>x.status==="cancelled"))){
      if(s._convert){const c=s._convert;delete s._convert;await save("sales/"+s.id,c);if(s.status!=="active")continue;}   // write back a pre-DES-2 booking once
      if(s.status!=="active")continue;
      const e=expiryInfo(s);if(!e)continue;
      if(needsReminder(s)&&!e.reminded){   // day 18: record the reminder alert once (Administration and the Owner see it on the Dashboard)
        await save("sales/"+s.id,{reminders:(s.reminders||[]).concat([{phase:s.phase,at:new Date().toISOString(),by:"system",note:"Day "+daysSinceReserve(s)+" of "+RULES().complianceDays+": documents still missing — due "+fmtDate(phDate(e.due))}])});
        continue;
      }
      if(!e.late||e.noCancel)continue;
      await forfeitSale(s,PH(s.phase).n+" documents not complete by "+fmtDate(phDate(e.due))+" — booking cancelled automatically","system");
    }
  }finally{lapseRunning=false;}
}
setInterval(()=>{runLapses();},60000);
/* Commission — 100% once Sales Documentation has verified the documents (RESERVED AND VERIFIED or later); releases recorded by Administration. */
function commissionTotal(s){const c=s.commission||{};if(c.mode==="amount")return Number(c.amount)||0;return (Number(s.price)||0)*((Number(c.rate)||0)/100);}   // a rate of the price, or a fixed amount set by the office
function commissionReleased(s){return ((s.commission&&s.commission.released)||[]).reduce((a,r)=>a+(Number(r.amount)||0),0);}
function commissionEarned(s){return s.status==="cancelled"||phaseIdx(s)<PIDX.verified?0:commissionTotal(s);}
const commissionDue=s=>Math.max(0,commissionEarned(s)-commissionReleased(s));
/* Lot state = the active booking's phase, otherwise the lot's own flag: not yet for sale, open, or open RFO. */
function lotState(l){
  const s=activeSales().find(x=>x.lotId===l.id);
  if(s)return {k:s.phase,label:PH(s.phase).n,sale:s};
  if(isLegacySold(l))return {k:"sold",label:PH("sold").n,legacy:true};   // sold before this system: no booking file behind it
  if(l.status==="unavailable")return {k:"unavailable",label:PH("unavailable").n+(l.legacyStatus?" · "+l.legacyStatus:"")};
  return l.rfo?{k:"rfo",label:"OPEN · RFO"}:{k:"open",label:"OPEN"};
}
const STATE_CHIP=Object.fromEntries(PHASES.map(p=>[p.k,p.chip]));
