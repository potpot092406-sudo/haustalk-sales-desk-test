/* ============================ constants ============================ */
/* Lot states and booking phases per Design Confirmation Sheet DES-2 (12 Oct 2026).
   Colours: Gray = not yet for sale · White = open for sale · Orange = RFO unit (open) · Yellow = reserved · three greens = paid,
   documented, verified (the broker's part) · two blues = contract signing and sold (the office's part). */
const PHASES=[
 {k:"unavailable", n:"NOT YET FOR SALE",        short:"Not yet for sale", chip:"ph-unavailable", lot:true, d:"Gray — Administration or the Owner opens the unit when it is ready for reservation"},
 {k:"open",        n:"OPEN FOR SALE",           short:"Open",             chip:"ph-open",        lot:true, d:"White — open for reservation by brokers"},
 {k:"rfo",         n:"OPEN · RFO",              short:"RFO",              chip:"ph-rfo",         lot:true, d:"Orange — ready-for-occupancy unit, open for reservation"},
 {k:"reserved",    n:"RESERVED",                short:"Reserved",         chip:"ph-reserved",              d:"Yellow — the broker has uploaded the reservation fee proof and the buyer's IDs; Billing & Collection confirms the payment with the bank"},
 {k:"paid",        n:"RESERVED AND PAID",       short:"Paid",             chip:"ph-paid",                  d:"Light green — reservation fee confirmed. Every document is due within 21 days of the Reserve Date: the broker submits, Administration accepts"},
 {k:"documented",  n:"RESERVED AND DOCUMENTED", short:"Documented",       chip:"ph-documented",            d:"Medium green — Administration has accepted every document; Sales Documentation is verifying them (expected within 5 days)"},
 {k:"verified",    n:"RESERVED AND VERIFIED",   short:"Verified",         chip:"ph-verified",              d:"Dark green — Sales Documentation has verified every document and prepares the contract"},
 {k:"contract",    n:"CONTRACT SIGNING",        short:"Contract",         chip:"ph-contract",              d:"Light blue — contract ready for the buyer's signature; the broker sets the target signing date"},
 {k:"sold",        n:"SOLD",                    short:"Sold",             chip:"ph-sold",                  d:"Dark blue — signed contract received by Sales Documentation"}
];
const PIDX=Object.fromEntries(PHASES.map((p,i)=>[p.k,i]));
const PH=k=>PHASES[PIDX[k]==null?1:PIDX[k]];
const SALE_PHASES=PHASES.filter(p=>!p.lot);              // phases a booking moves through
const isOpenState=k=>k==="open"||k==="rfo";
/* Borrower types decide which employment / income documents are required at Document Compliance. */
const BORROWER_TYPES=[["local","Locally employed"],["ofw_land","OFW — land-based"],["ofw_sea","OFW — seafarer"],["business","Business owner / self-employed"]];
// Two co-borrowers share one Co-Borrower slot on most of the printed forms (only the PAF's extra page has a second slot); joined with " / ".
function coBorrowerJoin(b){return [(b||{}).coBorrower,(b||{}).coBorrower2].filter(x=>x&&!/^\(.*\)$/.test(String(x).trim())).join(" / ");}
const EMP_DOCS={local:"COEC and 2 years of BIR Form 2316",ofw_land:"Certificate of Employment with compensation, job contract, and notarized or consularized SPA",ofw_sea:"Certificate of Sea Service, POEA job contract, and notarized SPA",business:"DTI permit, business permit, BIR 1701 / 1702 / 1701Q with audited financial statements"};
/* Requirements per phase (DES-2). RESERVED: the fee proof and the buyer's IDs are uploaded with the reservation; Billing & Collection confirms the fee.
   RESERVED AND PAID: the document checklist — broker submits, Administration accepts, Sales Documentation verifies.
   who: broker = a document from the broker; docs = a Sales Documentation step; cashier = Billing & Collection; auto = set by an upload or payment record. */
const REQ_TEMPLATE=[
 {k:"fee",      n:"Reservation fee — proof of payment",                        phase:"reserved", who:"broker", auto:true, grp:"Uploaded with the reservation"},
 {k:"ids_p",    n:"Buyer's valid IDs",                                          phase:"reserved", who:"broker", auto:true, grp:"Uploaded with the reservation"},
 {k:"cash",     n:"Billing & Collection confirms the reservation fee with the bank", phase:"reserved", who:"cashier", auto:true, grp:"Payment confirmation"},
 {k:"paf",      n:"Purchase Application Form — originally signed",             phase:"paid", who:"broker", form:"paf", grp:"Reservation documents"},
 {k:"annex",    n:"Annex A & B — originally signed",                           phase:"paid", who:"broker", form:"annex", grp:"Reservation documents"},
 {k:"qs",       n:"Quotation Sheet — originally signed",                       phase:"paid", who:"broker", form:"qs",  grp:"Reservation documents"},
 {k:"ra",       n:"Reservation Agreement Form — originally signed",            phase:"paid", who:"broker", form:"ra",  grp:"Reservation documents"},
 {k:"payslip",  n:"3 months' payslips",                                        phase:"paid", who:"broker", grp:"Initial documents"},
 {k:"ids_all",  n:"Complete copies of valid IDs — Principal, Spouse, Attorney-in-Fact and/or Co-Borrower", phase:"paid", who:"broker", grp:"Initial documents"},
 {k:"billing",  n:"Proof of billing statement",                                phase:"paid", who:"broker", grp:"Initial documents"},
 {k:"bir",      n:"Verified BIR Form 1904 / 1905",                             phase:"paid", who:"broker", grp:"Compliance documents"},
 {k:"civil",    n:"PSA Birth Certificate & CENOMAR (single) or PSA Marriage Certificate (married)", phase:"paid", who:"broker", grp:"Compliance documents"},
 {k:"emp",      n:"Employment / income documents",                             phase:"paid", who:"broker", grp:"Compliance documents"},
 {k:"contract", n:"Contract prepared — ready for the buyer's signature",       phase:"verified", who:"docs", grp:"Contract", enters:"contract"},
 {k:"signed",   n:"Signed contract received",                                  phase:"contract", who:"docs", grp:"Contract", enters:"sold"}
];
const REQ_BY_KEY=Object.fromEntries(REQ_TEMPLATE.map(t=>[t.k,t]));
const PAY_TYPES=[["reservation","Reservation fee"],["downpayment","Down payment"],["monthly","Monthly amortization"],["fullpayment","Full payment / loan takeout"],["other","Other"]];
const PAY_METHODS=[["bank","Bank deposit / transfer"],["cash","Cash"],["check","Check"],["online","Online / e-wallet"],["loan","Loan proceeds"]];
const TERMS=[["bank","Bank financing"],["pagibig","Pag-IBIG"],["inhouse","In-house financing"],["cash","Cash / spot"]];
const ROLES=[["owner","Owner"],["admin","Administration"],["docs","Sales Documentation"],["cashier","Billing & Collection"],["broker","Broker"]];
const ROLE_N=r=>(ROLES.find(x=>x[0]===r)||["","?"])[1];
/* Commissions are not shown to brokers and agents for now (HausTalk is reworking them): their screens say "Not yet available".
   Set to true to bring the amounts back on the broker screens. The office always sees them. */
const BROKER_COMMISSIONS=false;
const showComm=()=>BROKER_COMMISSIONS||!S.me||S.me.role!=="broker";
const COMM_NA='<span class="muted" style="font-weight:500">Not yet available</span>';
/* An Agent is a Broker-role account (same sign-in, same reserve/commission rights) tagged as working under a
   licensed Broker — for "per broker and agent" reporting, not a separate permission level. */
const personTypeLabel=p=>p&&p.btype==="agent"?"Agent":ROLE_N(p&&p.role);
/* Accreditation standing, separate from the "active" sign-in flag — set by Administration once the Accreditation Form
   and documents are checked. Defaults to Pending for a broker/agent with nothing recorded yet. */
const ACCRED_STATUS=[["pending","Pending","warn"],["accredited","Accredited","ok"],["suspended","Suspended","bad"]];
const accredStatus=p=>(p&&p.accred&&p.accred.status)||"pending";
/* A broker account may carry a "valid until" date (accred.expiry, YYYY-MM-DD). After that day the broker can still sign in and work on the
   bookings they already have, but cannot reserve new units until Administration renews the account (sets a later date). */
const accredExpiry=p=>{   // an agent has no renewal of their own: their account runs with their broker's
  if(p&&p.btype==="agent"&&p.underBrokerId){const b=personOf(p.underBrokerId);return (b&&b.accred&&b.accred.expiry)||"";}
  return (p&&p.accred&&p.accred.expiry)||"";};
const accredExpired=p=>{const e=accredExpiry(p);return !!e&&e<today();};
const accredDaysLeft=p=>{const e=accredExpiry(p);return e?Math.round((calMs(e)-calMs(today()))/86400000):null;};
const accredBlocked=p=>accredStatus(p)==="suspended";   // no new reservations (an expired account can still book: the booking is tagged instead)
const accredChip=p=>{if(accredExpired(p)&&accredStatus(p)!=="suspended")return '<span class="chip bad">Expired</span>';
  const d=ACCRED_STATUS.find(x=>x[0]===accredStatus(p))||ACCRED_STATUS[0];return '<span class="chip '+d[2]+'">'+esc(d[1])+"</span>";};
/* Properties whose surveyed site plan ships with the app (window.HT_GEO[plan]). In the shared database a property is a record; where a
   plan has no record yet, Setup → Properties offers to add it, and Inventory then loads its units from the plan. */
const PLAN_PROJECTS=[
  {id:"j_wsw",plan:"whistlewood",body:{name:"Whistlewood",code:"WSW",location:"19 blocks · 6 phases · 84,122 sqm",notes:"Geometry from the Site Development Plan CAD (Final SDP, 15 Sept 2026). Price list loaded 26 Nov 2026 (partial — see Inventory).",plan:"whistlewood"}}
];
const missingPlanProjects=()=>PLAN_PROJECTS.filter(x=>(window.HT_GEO||{})[x.plan]&&!(S.raw.projects||[]).some(p=>p.id===x.id||p.plan===x.plan));
/* What a broker applicant brings to the office. Each requirement moves through three steps, the same as a booking's documents:
   Submitted (the office has the paper) → Accepted (Administration) → Verified (Sales Documentation). Kept on the application as
   reqs[key]={sAt,sBy,aAt,aBy,vAt,vBy} (dates as ISO strings, "by" a staff name). SEC/DTI papers apply to corporations/partnerships only. */
const BA_REQS=[["baf","Accomplished Broker Accreditation Form"],["prc","PRC REB license"],["dhsud","DHSUD ID"],["bir","BIR COR & Service Invoice"],
  ["amla","AMLA certificate"],["photos","1×1 ID photos"],["sec","SEC/DTI papers",true]];
const baReqList=app=>BA_REQS.filter(r=>!r[2]||(app&&app.btype==="corp"));
const baReqOf=(app,k)=>((app&&app.reqs)||{})[k]||{};
const baReqStep=q=>q.vAt?"verified":q.aAt?"accepted":q.sAt?"submitted":"none";
/* Applications (online upload, Dec 2026) — two stages per requirement:
   1. Online: the applicant uploads `file`; the office marks it OK (oAt) or Needs fixing (fAt + fNote, they upload again).
   2. Originals at the office, as before: Submitted (sAt) → Accepted (aAt) → Verified (vAt).
   A requirement is cleared online when it is OK, or already handed in at the office. All cleared → "Ready to pass". */
const baOnline=q=>q.oAt?"ok":q.sAt?"handed":q.fAt?"fix":q.file?"review":"none";
const baCleared=q=>!!(q.oAt||q.sAt);
const baReady=app=>{const l=baReqList(app);return l.length>0&&l.every(r=>baCleared(baReqOf(app,r[0])));};
const baProgress=app=>{const list=baReqList(app),Q=r=>baReqOf(app,r[0]);return {total:list.length,
  ok:list.filter(r=>baCleared(Q(r))).length,review:list.filter(r=>baOnline(Q(r))==="review").length,fix:list.filter(r=>baOnline(Q(r))==="fix").length,
  verified:list.filter(r=>Q(r).vAt).length,accepted:list.filter(r=>Q(r).aAt).length,submitted:list.filter(r=>Q(r).sAt).length};};
/* One tick or untick. Accepting also marks it submitted; verifying needs it accepted; unticking a step clears the steps after it.
   Returns the requirement's new record, or null when the change is not allowed. (The database function broker_app_req does the same.) */
function baApplyStep(q,step,on,by){
  const now=new Date().toISOString(),r=Object.assign({},q);
  if(on){
    if(step==="submitted"){if(!r.sAt){r.sAt=now;r.sBy=by;}}
    else if(step==="accepted"){if(!r.sAt){r.sAt=now;r.sBy=by;}r.aAt=now;r.aBy=by;}
    else if(step==="ok"){r.oAt=now;r.oBy=by;r.fAt="";r.fBy="";r.fNote="";}   // checked online: clears a "needs fixing" note
    else if(step==="verified"){if(!r.aAt)return null;r.vAt=now;r.vBy=by;}
  }else{
    if(step==="ok"){r.oAt="";r.oBy="";return r;}
    if(step==="submitted"){r.sAt="";r.sBy="";}
    if(step==="submitted"||step==="accepted"){r.aAt="";r.aBy="";}
    r.vAt="";r.vBy="";
  }
  return r;
}
/* Renewal of a broker's accreditation (HausTalk, 27 Nov 2026): every application document again, EXCEPT the BIR Certificate and the
   Service Invoice, and the PRC ID only when it has expired. A renewal makes the account valid for one year from the day it is renewed.
   The first accounts from the accredited list are valid for 15 days — that is the window to renew. Same ticks as an application:
   Administration marks Submitted / Accepted, Sales Documentation marks Verified; Owner or Administration then presses Renew. */
const RENEW_REQS=[["baf","Accomplished Broker Accreditation Form"],["prc","PRC ID"],["dhsud","DHSUD ID"],["amla","AMLA certificate"],["photos","1×1 ID photos"],["sec","SEC/DTI papers"]];
const RENEW_DUE_DAYS=15, RENEW_YEARS=1;
const addYears=(iso,n)=>{const t=new Date(calMs(iso));t.setUTCFullYear(t.getUTCFullYear()+n);return t.toISOString().slice(0,10);};
const prcValidTill=p=>(p&&p.accred&&p.accred.prcVal)||"";
const prcStillValid=p=>{const v=prcValidTill(p);return (!!v&&v>=today())||!!(p&&p.renewal&&p.renewal.prcOk===true);};
const renewList=p=>RENEW_REQS.filter(([k])=>k==="sec"?!!(p&&p.accred&&p.accred.bizType==="corp"):k==="prc"?!prcStillValid(p):true);
const renewOf=(p,k)=>((p&&p.renewal&&p.renewal.reqs)||{})[k]||{};
const renewProgress=p=>{const l=renewList(p);return {total:l.length,verified:l.filter(r=>renewOf(p,r[0]).vAt).length,accepted:l.filter(r=>renewOf(p,r[0]).aAt).length,submitted:l.filter(r=>renewOf(p,r[0]).sAt).length};};
const renewalDue=p=>{if(!p||p.btype==="agent")return false;const d=accredDaysLeft(p);return d!==null&&d<=RENEW_DUE_DAYS;};
const renewalStarted=p=>!!p&&p.btype!=="agent"&&renewProgress(p).submitted>0;
/* HausTalk (27 Nov 2026): a broker whose account has ended is locked until renewed — they log in with the same password but see only the
   renewal page. Their reservations are left as they are (no automatic cancellation) until the renewal; the days on hold are then added
   to the documents deadline. Agents work under their broker, so they are locked with them. */
/* An expired account is no longer locked (HausTalk, Dec 2026): the broker and their agents keep booking, and each booking made while
   the account had ended is tagged (expiredBooking) with no commission until the office sets one. Kept as functions so a lock can return. */
const renewLocked=p=>false;
const saleOnHold=s=>false;
const expiredBooking=s=>!!(s&&s.expiredBooking&&s.expiredBooking.on);
const expiredChip=s=>expiredBooking(s)&&can.office()?'<span class="chip bad" title="Booked on '+esc(fmtDate(s.expiredBooking.on))+' while the broker\'s account had expired ('+esc(fmtDate(s.expiredBooking.expiry||""))+'). No commission unless the office sets one.">Booked while expired</span>':"";
const renewToVerify=p=>renewList(p).filter(([k])=>{const q=renewOf(p,k);return q.aAt&&!q.vAt;}).length;
/* Brokers loaded from HausTalk's accredited list sign in with a User ID (loginId, "HTB-0001") and their own password. */
const bkNorm=raw=>{const s=String(raw||"").toUpperCase().replace(/\s+/g,""),m=s.match(/^(?:HTB)?-?(\d{1,4})$/);
  if(m)return "HTB-"+m[1].padStart(4,"0");
  const a=s.match(/^HTA-?(\d{1,5})$/);if(a)return "HTA-"+a[1].padStart(4,"0");   // agents: HTA-0001, given by the database when their broker adds them
  const o=s.match(/^HT[-_]?([A-Z]{3,12})$/);return o?"HT-"+o[1]:null;};   // office accounts: HT-OWNER, HT-ADMIN, HT-DOCS, HT-BILLING
/* Office accounts with their own User ID (letters after HT-); brokers are HTB- and four digits. */
const isAgentId=id=>/^HTA-\d{4,}$/.test(String(id||""));
const nextAgentId=()=>{const n=S.people.map(p=>/^HTA-(\d+)$/.exec(p.loginId||"")).filter(Boolean).reduce((a,m)=>Math.max(a,+m[1]),0);return "HTA-"+String(n+1).padStart(4,"0");};
const isOfficeId=id=>/^HT-[A-Z]{3,12}$/.test(String(id||""));
const officeLogin=p=>!!(p&&isOfficeId(p.loginId)&&p.role!=="broker");   // HT-… is only the internal id; they log in with their e-mail
const officeMail=p=>(p&&p.loginEmail)||(S.me&&p&&p.id===S.me.id&&String(S.account||"").includes("@")?S.account:"")||"";
const officePwState=p=>p.mustChangePassword===true?"temp":p.defaultPassword===true?"default":"own";
const FORMS={paf:"Purchase Application Form",annex:"Annex A & B",ra:"Reservation Agreement Form",qs:"Quotation Sheet"};
const ICONS={
 dash:'<path d="M3 3h7v7H3zM14 3h7v4h-7zM14 11h7v10h-7zM3 14h7v7H3z"/>',
 inv:'<path d="M3 9l9-6 9 6v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-8h6v8"/>',
 sales:'<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
 pay:'<path d="M2 7h20v11H2z"/><path d="M2 11h20"/><path d="M6 15h4"/>',
 docs:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M9 14l2 2 4-4"/>',
 people:'<path d="M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9.5" cy="7.5" r="3.5"/><path d="M17 11a3 3 0 1 0 0-6"/><path d="M21 20v-1a4 4 0 0 0-3-3.8"/>',
 comm:'<path d="M12 2v20"/><path d="M17 6.5c0-2-2.2-3-5-3s-5 .9-5 2.9 2.4 2.6 5 3.1 5.4 1.1 5.4 3.4-2.4 3.6-5.4 3.6-5.4-1.2-5.4-3.2"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.3a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-2.8-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.5 15H3a2 2 0 1 1 0-4h.2A1.6 1.6 0 0 0 4.3 8.2l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.9 4.4V4a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.3a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.2 1.2z"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
 buyers:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
};

/* ============================ helpers ============================ */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const peso=n=>"₱"+Math.round(Number(n)||0).toLocaleString("en-PH");
const pesoShort=n=>{n=Number(n)||0;if(Math.abs(n)>=1e9)return "₱"+(n/1e9).toFixed(2)+"B";if(Math.abs(n)>=1e6)return "₱"+(n/1e6).toFixed(2)+"M";if(Math.abs(n)>=1e3)return "₱"+Math.round(n/1e3)+"K";return "₱"+Math.round(n);};
/* Dates follow Philippine time whatever the viewer's computer clock says. A date-only value ("2026-10-03") is a Manila calendar day;
   arithmetic on it is pure calendar maths, and a deadline on a day ends at 23:59:59 Manila time. */
const PH_TZ="Asia/Manila";
const PH_FMT=new Intl.DateTimeFormat("en-CA",{timeZone:PH_TZ,year:"numeric",month:"2-digit",day:"2-digit"});
const phDate=d=>PH_FMT.format(d);                                   // instant → Manila calendar day
const dOnly=iso=>String(iso).length>10?phDate(new Date(iso)):String(iso);
const calMs=iso=>Date.parse(dOnly(iso)+"T00:00:00Z");
const phEnd=iso=>new Date(dOnly(iso)+"T23:59:59+08:00");            // last second of that Manila day
const today=()=>phDate(new Date());
const addDays=(iso,d)=>{const t=new Date(calMs(iso));t.setUTCDate(t.getUTCDate()+d);return t.toISOString().slice(0,10);};
const dayDiff=(a,b)=>Math.round((calMs(a)-calMs(b))/864e5);
const fmtDate=iso=>iso?new Date(calMs(iso)).toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}):"—";
const fmtShort=iso=>iso?new Date(calMs(iso)).toLocaleDateString("en-PH",{month:"short",day:"numeric",timeZone:"UTC"}):"—";
const daysTo=iso=>dayDiff(iso,today());
const fmtDT=d=>d.toLocaleString("en-PH",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZone:PH_TZ});
const hoursTxt=h=>h<0?"lapsed":h<1?"under an hour":h<48?Math.round(h)+" h":Math.round(h/24)+" days";
const initials=n=>String(n||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
const uid=p=>p+"_"+Math.random().toString(36).slice(2,9);
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("on");clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove("on"),2800);}
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(ICONS[k]||"")+'</svg>';}
const phaseChip=(k,extra)=>{const p=PH(k);return '<span class="chip '+p.chip+'"><span class="dot"></span>'+esc(p.n)+(extra?" · "+extra:"")+"</span>";};
