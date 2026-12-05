
/* ============================ pre-completed forms (REQ-003) ============================ */
function formHTML(s,key){
  if(key==="paf")return pafHTML(s);
  if(key==="annex")return annexHTML(s);
  if(key==="qs")return qsHTML(s);
  if(key==="ra")return raHTML(s);   // HausTalk's Reservation Agreement wording — 54-ra-form.js   // HausTalk's Quotation Sheet layout — 53-qs-form.js   // PAF Annex A (Certification) & B (Data Privacy) — 52-annex-form.js   // HausTalk's official two-page PAF layout (51-paf-form.js)
  const l=lotOf(s)||{},p=projOf(s)||{},b=s.buyer||{},bk=personOf(s.brokerId)||{},r=RULES();
  const v=x=>x?esc(x):'<span class="blank"></span>';
  const row=(k,x)=>'<tr><th>'+esc(k)+"</th><td>"+v(x)+"</td></tr>";
  const sig=(a,b2)=>'<div class="sigs"><div><div class="line"></div>'+esc(a)+'</div><div><div class="line"></div>'+esc(b2)+"</div></div>";
  const head='<div class="hd"><div class="wm">HAUS<em>TALK</em></div><div class="ttl">'+esc(FORMS[key])+'</div><div class="meta">'+esc(p.name||"")+" · "+esc(lotLabel(l))+" · Ref "+esc(s.code||"")+" · "+fmtDate(today())+"</div></div>";
  let body="";
  if(key==="paf")body=
    "<h3>Principal borrower</h3><table>"+row("Full name",b.name)+row("Mobile",b.phone)+row("Email",b.email)+row("Address",b.address)+row("Date of birth",b.birth?fmtDate(b.birth):"")+row("Civil status",b.civil)+row("TIN",b.tin)+row("Valid ID no.",b.idno)+"</table>"+
    "<h3>Spouse · co-borrower · attorney-in-fact</h3><table>"+row("Spouse",b.spouse)+row("Co-borrower",coBorrowerJoin(b))+row("Attorney-in-fact",b.aif)+"</table>"+
    "<h3>Employment / source of income</h3><table>"+row("Borrower type",(BORROWER_TYPES.find(t=>t[0]===b.borrowerType)||["",""])[1])+row("Employer / business",b.employer)+row("Compliance documents",EMP_DOCS[b.borrowerType]||"")+"</table>"+
    "<h3>Unit applied for</h3><table>"+row("Property",p.name)+row("Location",p.location)+row("Block / Lot",lotLabel(l))+row("Lot area",(l.areaSqm||0)+" sqm")+row("House model",l.model)+row("Contract price",peso(s.price))+row("Reservation fee",peso(s.reservationFee))+row("Financing",(TERMS.find(t=>t[0]===s.terms)||["","—"])[1])+"</table>"+
    "<h3>Broker</h3><table>"+row("Name",bk.name)+row("Agency",bk.agency)+row("Mobile",bk.phone)+row("Email",bk.email)+"</table>"+
    "<p class=\"fine\">I apply to purchase the unit above and certify that the information given is true and correct. I understand that the reservation, initial and compliance documents are due within "+RULES().complianceDays+" days of the Reserve Date, failing which the booking may be cancelled.</p>"+sig("Principal borrower's signature over printed name","Broker's signature over printed name");
  if(key==="ra")body=
    "<p>This Reservation Agreement is made on <b>"+fmtDate(s.reserveDate||today())+"</b> between <b>HAUSTALK, Inc.</b> (the Developer) and <b>"+v(b.name)+"</b> of "+v(b.address)+" (the Buyer), through broker <b>"+v(bk.name)+"</b>.</p>"+
    "<table>"+row("Property",p.name)+row("Block / Lot",lotLabel(l))+row("Lot area",(l.areaSqm||0)+" sqm")+row("Contract price",peso(s.price))+row("Reservation fee",peso(s.reservationFee))+row("Financing",(TERMS.find(t=>t[0]===s.terms)||["","—"])[1])+row("Reserve Date",s.reserveDate?fmtDate(s.reserveDate):"")+"</table>"+
    "<ol class=\"terms\"><li>The reservation fee is non-refundable and is applied to the contract price upon full compliance.</li>"+
    "<li>The Buyer submits the originally signed Purchase Application Form, Annex A &amp; B, Quotation Sheet and this Agreement, together with three months' payslips, complete copies of valid IDs (principal, spouse, attorney-in-fact and/or co-borrower) and proof of billing, within <b>"+RULES().complianceDays+" days</b> of the Reserve Date.</li>"+
    "<li>The Buyer submits the compliance documents — verified BIR Form 1904/1905, PSA birth certificate and CENOMAR or PSA marriage certificate, and the employment or income documents for the Buyer's borrower type — within the same <b>"+RULES().complianceDays+" days</b>. The contract is then prepared for the Buyer's signature.</li>"+
    "<li>Should any deadline lapse after reminder without extension by the Developer, the booking is cancelled and the unit is released to the next buyer in queue or returned to open inventory.</li>"+
    "<li>The booking is completed once verified and tagged by Sales Documentation.</li></ol>"+
    sig("Buyer","For HAUSTALK, Inc.");
  if(key==="qs"){const fee=Number(s.reservationFee)||0,price=Number(s.price)||0;
    body="<table>"+row("Buyer",b.name)+row("Property",p.name)+row("Block / Lot",lotLabel(l))+row("Lot area",(l.areaSqm||0)+" sqm")+row("Price per sqm",l.pricePerSqm>0?peso(l.pricePerSqm):(l.areaSqm&&price?peso(price/l.areaSqm):""))+row("House model",l.model)+"</table>"+
      "<h3>Computation</h3><table class=\"num\">"+row("Total contract price",peso(price))+row("Less: reservation fee",peso(fee))+row("Net balance",peso(price-fee))+row("Financing",(TERMS.find(t=>t[0]===s.terms)||["","—"])[1])+row("Down payment (indicative 10%)",peso(price*0.10))+row("Balance for financing (indicative)",peso(price*0.90-fee))+"</table>"+
      "<p class=\"fine\">Indicative computation for the Buyer's guidance; the schedule in the Contract to Sell prevails. Prepared by "+v(bk.name)+", "+fmtDate(today())+".</p>"+sig("Buyer's conformity","Prepared by");}
  return {title:FORMS[key]+" — "+(b.name||""),html:head+body+'<p class="fine" style="margin-top:28px">Generated by the HAUSTALK reservations desk from the reservation file '+esc(s.code||"")+". Pre-filled details are for review before signing.</p>"};
}
/* Forms open inside the app (no pop-up window, which embedded previews block); Print sends only the form to the printer. */
function openForm(saleId,key){
  const s=byId(S.sales,saleId);if(!s||!FORMS[key])return;
  const f=formHTML(s,key),fv=$("#formview");
  $("#fv_title").textContent=f.title;$("#fv_page").innerHTML=f.html;$("#fv_page").classList.toggle("pafmode",["paf","annex","qs","ra"].includes(key));
  fv.hidden=false;document.body.classList.add("printing-form");fv.scrollTop=0;$("#fv_note").hidden=true;fitForm();
}
/* The HausTalk forms are laid out at their printed width (7.8 in); on a narrow screen or panel they are shrunk to fit as a picture of the
   page (transform: scale), so every line stays exactly where it is printed. CSS zoom is not used: on phones (Safari especially) it
   let the browser enlarge the small text again, and the headings ran into each other. */
function fitPaf(pg){
  const f=pg&&pg.querySelector(".paf");if(!f)return;
  let w=f.parentElement;if(!w.classList.contains("pafwrap")){w=document.createElement("div");w.className="pafwrap";f.parentNode.insertBefore(w,f);w.appendChild(f);}
  f.style.transform="";f.style.zoom="";w.style.height="";
  const cs=getComputedStyle(pg),avail=pg.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  const z=Math.max(0.3,Math.min(1,avail/f.offsetWidth));
  if(z<0.995){f.style.transform="scale("+z+")";w.style.height=Math.ceil(f.offsetHeight*z)+"px";w.classList.add("scaled");}else w.classList.remove("scaled");
}
function fitForm(){
  const pg=$("#fv_page");fitPaf(pg);
  if(pg)pg.querySelectorAll("img").forEach(im=>{if(!im.complete)im.addEventListener("load",()=>fitPaf(pg),{once:true});});   // the logo can change the height once it loads
}
window.addEventListener("resize",()=>{const fv=$("#formview");if(fv&&!fv.hidden)fitForm();});
function openStatement(){
  const me=S.me,rows=ownSales().slice().sort((x,y)=>phaseIdx(y)-phaseIdx(x));
  const total=rows.reduce((t,s)=>t+commissionTotal(s),0),earned=rows.reduce((t,s)=>t+commissionEarned(s),0),rel=rows.reduce((t,s)=>t+commissionReleased(s),0);
  const hist=rows.flatMap(s=>((s.commission&&s.commission.released)||[]).map(r=>({s,r}))).sort((x,y)=>String(x.r.date).localeCompare(String(y.r.date)));
  const tr=(...c)=>"<tr>"+c.map((x,i)=>'<td'+(i>=2?' style="text-align:right;font-variant-numeric:tabular-nums"':"")+">"+x+"</td>").join("")+"</tr>";
  const html='<div class="hd"><div class="wm">HAUS<em>TALK</em></div><div class="ttl">Broker commission statement</div><div class="meta">'+esc(me.name)+" · "+esc(me.agency||"")+" · as of "+fmtDate(today())+"</div></div>"+
    "<h3>Summary</h3><table class=\"num\">"+"<tr><th>On the book (if all verified)</th><td>"+peso(total)+"</td></tr><tr><th>Earned — verified bookings</th><td>"+peso(earned)+"</td></tr><tr><th>Released to date</th><td>"+peso(rel)+"</td></tr><tr><th>Receivable</th><td><b>"+peso(Math.max(0,earned-rel))+"</b></td></tr></table>"+
    "<h3>Bookings</h3><table><thead><tr><th style=\"width:auto\">Buyer · unit</th><th style=\"width:auto\">Phase</th><th style=\"width:auto;text-align:right\">Contract price</th><th style=\"width:auto;text-align:right\">Rate</th><th style=\"width:auto;text-align:right\">Commission</th><th style=\"width:auto;text-align:right\">Released</th><th style=\"width:auto;text-align:right\">Due</th></tr></thead><tbody>"+
    rows.map(s=>tr(esc(s.buyer.name)+"<br><span style=\"color:#5c6b7d\">"+esc(lotLabel(lotOf(s)))+" · "+esc((projOf(s)||{}).name||"")+"</span>",esc(PH(s.phase).n),peso(s.price),commLabel(s),peso(commissionTotal(s)),peso(commissionReleased(s)),commissionDue(s)>0?"<b>"+peso(commissionDue(s))+"</b>":"—")).join("")+"</tbody></table>"+
    "<h3>Releases</h3>"+(hist.length?"<table><thead><tr><th style=\"width:auto\">Date</th><th style=\"width:auto\">Booking</th><th style=\"width:auto;text-align:right\">Reference</th><th style=\"width:auto;text-align:right\">Amount</th></tr></thead><tbody>"+hist.map(({s,r})=>tr(fmtDate(r.date),esc(s.buyer.name)+" · "+esc(lotLabel(lotOf(s))),esc(r.ref||"—"),peso(r.amount))).join("")+"</tbody></table>":"<p class=\"fine\">No releases recorded yet.</p>")+
    "<p class=\"fine\" style=\"margin-top:24px\">Commission is earned in full once Sales Documentation has verified every document (RESERVED AND VERIFIED); releases are recorded by Administration. Generated from the HAUSTALK reservations desk.</p>";
  $("#fv_title").textContent="Commission statement — "+me.name;$("#fv_page").innerHTML=html;$("#fv_page").classList.remove("pafmode");
  $("#formview").hidden=false;document.body.classList.add("printing-form");$("#formview").scrollTop=0;
}
/* Blank, printable reproduction of HTI's Broker Accreditation Form — applicants fill it by hand and submit it with the physical
   documents (PRC license, DHSUD ID, etc.); the app never collects or stores those documents itself. Works pre-login, from the gate's
   Apply-as-a-Broker page, since #formview sits outside #gate/#shell like #modal does. */
function openBrokerForm(){
  const f=bafHTML();
  $("#fv_title").textContent=f.title;$("#fv_page").innerHTML=f.html;$("#fv_page").classList.add("pafmode");
  $("#formview").hidden=false;document.body.classList.add("printing-form");$("#formview").scrollTop=0;$("#fv_note").hidden=true;fitForm();
}
/* Re-draw whichever application dialog is open after a change. */
const baRerender=id=>{if($("#modal [data-bapp1]"))mBrokerApp(id);else if($("#modal [data-bapps]"))mBrokerApps();else if(S.me)render();};
function closeForm(){$("#formview").hidden=true;document.body.classList.remove("printing-form");}
/* The official Broker Accreditation Form (PDF, BAF_PDF_B64). bafDownload(app) saves it blank, or pre-filled with what the applicant typed
   on "Apply as a broker": realty name, broker name, email and contact number, in the Individual or the Corporation/Partnership section.
   Everything else (addresses, PRC, DHSUD, TIN, checkboxes, signature) is completed by hand. Filling uses pdf-lib, loaded only when needed. */
const BAF_PDF_NAME="HausTalk-Broker-Accreditation-Form-2026.pdf";
const bafBytes=()=>Uint8Array.from(atob(BAF_PDF_B64),c=>c.charCodeAt(0));
function saveBytes(bytes,name){
  const blob=new Blob([bytes],{type:"application/pdf"}),u=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},2000);
}
function loadPdfLib(){
  if(window.PDFLib)return Promise.resolve(window.PDFLib);
  return new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
    s.onload=()=>window.PDFLib?res(window.PDFLib):rej(new Error("pdf-lib"));s.onerror=()=>rej(new Error("pdf-lib"));document.head.appendChild(s);});
}
async function bafDownload(app){
  const parts=app?nameParts(app):null;
  if(!parts||!(parts.last||parts.first)){saveBytes(bafBytes(),BAF_PDF_NAME);return true;}
  let L;
  try{L=await loadPdfLib();}catch(e){toast("Couldn't prepare the filled-in form (check your internet) — the blank form was downloaded instead.");saveBytes(bafBytes(),BAF_PDF_NAME);return false;}
  const doc=await L.PDFDocument.load(bafBytes()),font=await doc.embedFont(L.StandardFonts.Helvetica),[p1,p2]=doc.getPages(),H=1008,ink=L.rgb(.05,.12,.3);
  const clean=s=>String(s||"").replace(/[^\x20-\x7E\u00A0-\u00FF]/g,"").replace(/\s+/g," ").trim();
  // text sitting on a printed line: top = the line's distance from the top of the page (pt), x0..x1 = the line's ends
  const put=(pg,txt,x0,x1,top,center)=>{txt=clean(txt);if(!txt)return;let size=10;while(size>6&&font.widthOfTextAtSize(txt,size)>x1-x0-6)size-=.5;
    const w=font.widthOfTextAtSize(txt,size);pg.drawText(txt,{x:center?x0+(x1-x0-w)/2:x0+3,y:H-top+2.6,size,font,color:ink});};
  const corp=app.btype==="corp",y=corp?{realty:559.3,name:614.5,email:707.0,phone:734.6}:{realty:180.5,name:235.7,email:329.9,phone:357.5};
  put(p1,app.biz||(app.accred&&app.accred.realty)||"",110.3,339.4,y.realty);
  put(p1,parts.last,110.3,255.4,y.name,true);put(p1,parts.first,275.6,387.7,y.name,true);put(p1,parts.middle,402.4,483.9,y.name,true);put(p1,parts.suffix,504.6,575.5,y.name,true);
  put(p1,app.email,440.8,575.5,y.email);put(p1,app.mobile||app.phone,440.8,575.5,y.phone);
  put(p2,[parts.first,parts.middle,parts.last,parts.suffix].filter(Boolean).join(" "),441,575,698.5,true);   // printed name, to sign over
  const bytes=await doc.save();
  saveBytes(bytes,"HausTalk-Broker-Accreditation-Form-"+(clean(parts.last)||"filled").replace(/[^A-Za-z0-9]+/g,"-")+".pdf");
  return true;
}
/* A real print dialog holds the page until it is closed. If print() comes straight back, the browser ignored it — embedded previews
   (such as an app's side panel) block printing — so say so and offer the download instead of failing silently. */
function printForm(){
  const t=Date.now();let threw=false;
  try{window.print();}catch(e){threw=true;}
  if(!threw&&Date.now()-t>400)return;
  let framed=true;try{framed=window.self!==window.top;}catch(e){}
  const n=$("#fv_note");
  n.innerHTML=framed?"<b>Printing is blocked in this preview panel.</b> Click <b>Download</b> to save a print-ready copy, then open it and print — or open the app in your web browser, where this button prints directly."
    :"If the print dialog did not open, press <b>Ctrl+P</b> (<b>⌘P</b> on a Mac), or click <b>Download</b> and print the saved copy.";
  n.hidden=false;
}
/* Saves the open form as a stand-alone HTML file (same styles, its own Print button) — prints the same as from the app. */
function downloadForm(){
  const pg=$("#fv_page").cloneNode(true);pg.querySelectorAll(".paf").forEach(x=>{x.style.zoom="";x.style.transform="";});pg.querySelectorAll(".pafwrap").forEach(x=>{x.style.height="";x.classList.remove("scaled");});
  const title=$("#fv_title").textContent||"Form",css=[...document.querySelectorAll("style")].map(x=>x.textContent).join("\n");
  const doc="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"+esc(title)+"</title><style>"+css+"</style>"+
    "<style>#formview{position:static}</style></head><body class=\"printing-form\"><div class=\"formview\" id=\"formview\"><div class=\"fvbar\"><span>"+esc(title)+"</span><span class=\"sp\"></span>"+
    "<button class=\"btn primary sm\" onclick=\"window.print()\">Print / save as PDF</button></div>"+pg.outerHTML+"</div>"+
    "<script>"+fitPaf.toString()+";var P=document.getElementById('fv_page');fitPaf(P);addEventListener('resize',function(){fitPaf(P)});addEventListener('load',function(){fitPaf(P)});<\/script></body></html>";
  const a=document.createElement("a");let url="";
  try{url=URL.createObjectURL(new Blob([doc],{type:"text/html"}));a.href=url;}catch(e){a.href="data:text/html;charset=utf-8,"+encodeURIComponent(doc);}
  a.download=title.replace(/[—–]/g,"-").replace(/&/g,"and").replace(/[^A-Za-z0-9 .,()'_-]+/g,"").replace(/\s+/g," ").trim()+".html";   // browsers drop names with "—" or "&"
  document.body.appendChild(a);a.click();a.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);
  toast("Saved "+a.download+" — open it and click Print / save as PDF.");
}

/* ============================ actions ============================ */
/* Setup → Archive / Restore a property. */
function mArchiveProject(id){
  const p=byId(S.raw.projects,id);if(!p)return;
  const units=S.raw.lots.filter(l=>l.projectId===id).length,bk=S.raw.sales.filter(s=>s.projectId===id),act=bk.filter(s=>s.status==="active").length;
  modal("Archive "+p.name,
    '<p class="tiny" style="margin:0"><b>'+esc(p.name)+"</b>, its "+units+" unit"+(units===1?"":"s")+" and "+bk.length+" booking"+(bk.length===1?"":"s")+(act?" ("+act+" still active)":"")+
    " disappear from every screen, report and dashboard. Nothing is deleted — Setup → Archived properties → Restore brings everything back.</p>",
    async()=>archiveProject(id,true),"Archive property");
}
async function archiveProject(id,on){
  const p=byId(S.raw.projects,id);if(!p)return false;
  const ok=await save("projects/"+id,on?{archived:true,archivedAt:today(),archivedBy:S.me.id}:{archived:false,archivedAt:"",archivedBy:""});
  if(ok)toast(p.name+(on?" archived.":" restored."));
  return ok;
}
/* Administration checks the buyer's uploaded IDs. */
async function verifyIds(on){
  const s=byId(S.sales,S.openSale);if(!s||!isAdmin())return;
  const ok=await save("sales/"+s.id,{idsCheck:on?{status:"verified",at:today(),by:S.me.id}:{status:"",at:"",by:""}});
  if(ok)toast(on?"Buyer's IDs verified.":"ID verification undone.");
}
/* Administration sends unclear or wrong IDs back to the broker with the reason; the broker uploads new ones. */
function mReturnIds(){
  const s=byId(S.sales,S.openSale);if(!s||!isAdmin())return;
  modal("Return the IDs with an issue",
    '<p class="tiny" style="margin:0">'+esc(s.buyer&&s.buyer.name||"")+" · "+esc(lotLabel(lotOf(s)))+". The broker sees the reason and uploads new IDs; they then come back to you to verify.</p>"+
    '<label class="field"><span>What is wrong with the IDs?</span><textarea id="ri_reason" placeholder="e.g. ID expired; photo too blurry to read; name doesn\'t match the buyer"></textarea></label>',
    async()=>{
      const why=val("ri_reason");fieldErr("ri_reason",why?"":"Write the reason so the broker knows what to fix.");if(!why)return false;
      const hist=(s.idsHistory||[]).concat([{reason:why,at:new Date().toISOString(),by:S.me.id,files:(s.buyerIds||[]).length}]);
      const ok=await save("sales/"+s.id,{idsCheck:{status:"returned",reason:why,at:today(),by:S.me.id},idsHistory:hist});
      if(ok)toast("IDs returned to the broker with the reason.");return ok;
    },"Return to broker");
}
/* CONTRACT SIGNING: the broker's target signing date with the buyer, shown to Sales Documentation in the portal. */
async function saveSigning(){
  const s=byId(S.sales,S.openSale);if(!s||s.brokerId!==S.me.id)return;
  const d=(document.getElementById("sg_date")||{}).value||"";
  if(!d)return toast("Pick the target signing date.");
  const ok=await save("sales/"+s.id,{signing:{date:d,by:S.me.id,at:new Date().toISOString()}});
  if(ok)toast("Signing date "+fmtDate(d)+" sent to Sales Documentation.");
}
async function setReq(saleId,key,status){
  const s=byId(S.sales,saleId);if(!s)return;
  const t=REQ_BY_KEY[key];if(!t)return;
  const own=s.brokerId===S.me.id;
  if(isOfficeDoc(t)&&(status==="submitted"||status==="complete"||status==="pending"))return docAction(saleId,key,status==="submitted"?"receive":status==="complete"?"verify":"unreceive");
  if((status==="complete"||status==="pending")&&!can.docs())return toast("Only Sales Documentation confirms documents.");
  if(t.who==="docs"&&status==="complete"&&s.phase!==t.phase)return toast("This step comes at "+PH(t.phase).n+".");
  if(status==="na"&&!(own||can.docs()))return;
  const reqs=Object.assign({},s.reqs||{});
  const cur=Object.assign({},reqs[key]||{});
  cur.status=status;cur.at=status==="pending"?"":today();cur.by=status==="pending"?"":S.me.id;
  reqs[key]=cur;
  const back=t.who==="docs"&&status==="pending"&&s.phase===t.enters?{phase:t.phase}:{};   // undoing a Sales Documentation step returns the booking to that step
  const ok=await saveSale(s,Object.assign({reqs},back));
  if(ok&&status==="submitted")toast(t.n.split(" — ")[0]+" marked submitted — Sales Documentation will confirm it.");
  if(ok&&status==="complete"){const n2=byId(S.sales,saleId);if(n2&&n2.phase===s.phase)toast(t.n+" confirmed.");}
}
/* Office document checklist. receive / unreceive: Administration. verify / unverify / return: Sales Documentation. */
async function docAction(saleId,key,action,reason){
  const s=byId(S.sales,saleId);if(!s)return false;
  const t=REQ_BY_KEY[key];if(!t||t.who!=="broker"||t.auto)return false;
  const row=reqOf(s,key),st=row.status;
  const reqs=Object.assign({},s.reqs||{}),cur=Object.assign({},reqs[key]||{}),now=today(),me=S.me.id;
  // The shared database merges nested objects, so a removed key would survive: clear fields by blanking them.
  const clearRec=()=>Object.assign(cur,{receivedAt:"",receivedBy:""}), clearVer=()=>Object.assign(cur,{verifiedAt:"",verifiedBy:""}), clearSent=()=>Object.assign(cur,{sentAt:"",sentBy:""});
  if(action==="send"||action==="unsend"){
    if(s.brokerId!==me)return toast("Only the broker on this booking marks documents as submitted."),false;
    if(st!=="pending"&&st!=="returned")return false;
    if(action==="send"){if(row.sentAt)return false;Object.assign(cur,{sentAt:now,sentBy:me});}
    else{if(!row.sentAt)return false;clearSent();}
  }else if(action==="receive"){
    if(!can.receive())return toast("Only Administration records documents accepted at the office."),false;
    if(st!=="pending"&&st!=="returned")return false;
    Object.assign(cur,{status:"submitted",receivedAt:now,receivedBy:me,at:now,by:me});clearVer();if(st==="returned")cur.note="";
  }else if(action==="unreceive"){
    if(!can.receive()||st!=="submitted")return false;
    Object.assign(cur,{status:"pending",at:"",by:""});clearRec();clearVer();
  }else if(action==="verify"){
    if(!can.verify())return toast("Only Sales Documentation verifies documents."),false;
    if(st!=="submitted")return false;
    Object.assign(cur,{status:"complete",receivedAt:row.recAt||now,receivedBy:row.recBy||me,verifiedAt:now,verifiedBy:me,at:now,by:me,note:""});
  }else if(action==="unverify"){
    if(!can.verify()||st!=="complete")return false;
    Object.assign(cur,{status:"submitted",receivedAt:row.recAt||now,receivedBy:row.recBy||me,at:row.recAt||now,by:row.recBy||me});clearVer();
  }else if(action==="return"){
    if(!can.verify()||st!=="submitted"||!reason)return false;
    cur.issues=(row.issues||[]).concat([{reason,at:new Date().toISOString(),by:me,receivedAt:row.recAt||"",receivedBy:row.recBy||""}]);
    Object.assign(cur,{status:"returned",note:reason,returnedAt:now,returnedBy:me,at:now,by:me});clearRec();clearVer();clearSent();
  }else return false;
  reqs[key]=cur;
  const ok=await saveSale(s,{reqs});
  if(ok){const nm=t.n.split(" — ")[0];toast(action==="send"?nm+" marked as submitted — Administration accepts it when it arrives.":action==="unsend"?nm+" no longer marked as submitted.":action==="receive"?nm+" accepted — hand it to Sales Documentation at the end of the day.":action==="verify"?nm+" verified.":action==="return"?nm+" returned to Administration with the reason.":"Updated.");}
  return ok;
}
function mDocIssue(saleId,key){
  const s=byId(S.sales,saleId);if(!s||!can.verify())return;
  const row=reqOf(s,key);
  modal("Return with an issue",
    '<p class="tiny" style="margin:0"><b>'+esc(row.n.split(" — ")[0])+"</b> for "+esc(s.buyer&&s.buyer.name||"")+" · "+esc(lotLabel(lotOf(s)))+
    ". Administration sees the reason and ticks the document received again when the corrected copy comes in.</p>"+
    '<label class="field"><span>What is wrong?</span><textarea id="di_reason" placeholder="e.g. Buyer\'s signature missing on page 2; spouse must also sign"></textarea></label>',
    async()=>{const why=val("di_reason");fieldErr("di_reason",why?"":"Write the reason so Administration knows what to fix.");if(!why)return false;return await docAction(saleId,key,"return",why);},
    "Return to Administration");
}
// Discarding the only reservation-fee proof while the booking is still RESERVED cancels that booking.
const payForfeits=(s,p)=>p&&p.type==="reservation"&&s.phase==="reserved"&&!(s.payments||[]).some(x=>x.id!==p.id&&x.type==="reservation"&&(x.status==="submitted"||x.status==="confirmed"));
async function reviewPay(saleId,payId,status,reason){
  const s=byId(S.sales,saleId);if(!s)return false;
  if(!can.cashier())return toast("Only Billing & Collection confirms payments."),false;
  const p=(s.payments||[]).find(x=>x.id===payId);if(!p||p.status!=="submitted")return false;
  if(status==="rejected"&&!reason){mDiscardPay(saleId,payId);return false;}
  const forfeits=status==="rejected"&&payForfeits(s,p);
  const list=(s.payments||[]).map(x=>x.id===payId?Object.assign({},x,{status,confirmedBy:S.me.id,confirmedOn:today(),reviewedAt:new Date().toISOString(),discardReason:status==="rejected"?reason:""}):x);
  const ok=await saveSale(s,{payments:list});
  if(!ok)return false;
  if(forfeits){await forfeitSale(byId(S.sales,saleId)||s,"Reservation-fee proof discarded by Billing & Collection on "+fmtDate(today())+" ("+reason+") — booking cancelled",S.me.id);if(S.openSale===saleId)closeDrawer();toast("Payment discarded — the reservation is cancelled.");return true;}
  toast(status==="confirmed"?"Payment confirmed.":"Payment discarded.");return true;
}
function mDiscardPay(saleId,payId){
  const s=byId(S.sales,saleId);const p=s&&(s.payments||[]).find(x=>x.id===payId);if(!p||!can.cashier())return;
  const l=lotOf(s),forfeits=payForfeits(s,p);
  modal("Discard this payment",
    '<p class="tiny" style="margin:0"><b>'+peso(p.amount)+"</b> · "+esc((PAY_TYPES.find(t=>t[0]===p.type)||["","Payment"])[1])+" · "+esc(s.buyer&&s.buyer.name||"")+" · "+esc(lotLabel(l))+(p.ref?" · ref "+esc(p.ref):"")+" · dated "+fmtDate(p.paidOn)+"</p>"+
    (forfeits?'<div class="tiny" style="background:var(--bad-bg);color:var(--bad);border-radius:8px;padding:8px 11px;margin-top:10px"><b>This is the only reservation-fee proof for this unit.</b> Discarding it cancels the reservation for '+esc(s.buyer&&s.buyer.name||"this buyer")+" and "+esc(lotLabel(l))+" goes back to open for sale.</div>":"")+
    '<label class="field" style="margin-top:10px"><span>Reason</span><textarea id="dp_reason">Not found in the bank records</textarea></label>',
    async()=>{const why=val("dp_reason");fieldErr("dp_reason",why?"":"Write the reason so the broker knows what to do.");if(!why)return false;return await reviewPay(saleId,payId,"rejected",why);},
    forfeits?"Discard and cancel the reservation":"Discard payment");
}

async function recordReminder(saleId){
  const s=byId(S.sales,saleId);if(!s||!can.edit())return;
  const pend=reqRows(s).filter(r=>r.phase===s.phase&&r.who==="broker"&&r.status==="pending").map(r=>r.n.split(" — ")[0]);
  const ok=await save("sales/"+s.id,{reminders:(s.reminders||[]).concat([{phase:s.phase,at:new Date().toISOString(),by:S.me.id,note:pend.length?"Reminded to submit: "+pend.join(", "):""}])});
  if(ok)toast("Reminder recorded for "+(s.buyer.name)+" · "+((personOf(s.brokerId)||{}).name||"broker")+".");
}

/* ============================ events ============================ */
function toggleMenu(on){const r=$(".rail");if(!r)return;const o=r.classList.toggle("open",on);const b=$(".burger");if(b)b.setAttribute("aria-expanded",String(o));}
document.addEventListener("click",e=>{
  const t=e.target.closest?e.target.closest("[data-nav-apps],[data-bafile],[data-bareq],[data-bafix],[data-bafixsend],[data-bafixcancel],[data-ptab],[data-dtab],[data-af],[data-bappview],[data-renew],[data-nav],[data-act],[data-sale],[data-lot],[data-proj],[data-mode],[data-person],[data-agent],[data-broker],[data-editproj],[data-confirm],[data-reject],[data-reqset],[data-form],[data-proof],[data-remind],[data-mclose],[data-rep],[data-rank],[data-goreport],[data-docissue],[data-dq],[data-saleby],[data-sphase],[data-bsort],[data-paytab],[data-dsec],[data-period],[data-ssec],[data-urole],[data-goto-docs],[data-archiveproj],[data-restoreproj],[data-bapp],[data-baopen],[data-addplan],[data-page],[data-bf],[data-goto-users]"):null;
  if(!t)return;
  const d=t.dataset;
  if(d.renew){e.preventDefault();mRenewal(d.renew);return;}
  if(d.navApps){S.view="people";S.f.ptab="apps";S.f.af="pending";render();return;}
  if(d.ptab){S.f.ptab=d.ptab;render();return;}
  if(d.dtab){S.f.dtab=d.dtab;render();return;}   // Sales Documentation: applications & renewals / agents   // Brokers & Agents: accredited brokers / agents / applications
  if(d.af){S.f.af=d.af;render();return;}
  if(d.bappview){mBrokerApp(d.bappview);return;}
  // an application's uploaded documents (office): open, OK / undo, needs fixing with a note
  if(d.bafile){e.preventDefault();const[id,key]=d.bafile.split("|");openBrokerDoc(id,key);return;}
  if(d.bareq){e.preventDefault();const[id,key,what]=d.bareq.split("|");t.disabled=true;baFixOpen=null;
    setBrokerAppReq(id,key,"ok",what==="ok").then(()=>baRerender(id));return;}
  if(d.bafix){const k=d.bafix.split("|");baFixOpen=baFixOpen===k[0]+"|"+k[1]?null:k[0]+"|"+k[1];baRerender(k[0]);
    setTimeout(()=>{const n=$("#bafixnote");if(n)n.focus();},30);return;}
  if(d.bafixcancel){const id=(baFixOpen||"").split("|")[0];baFixOpen=null;baRerender(id);return;}
  if(d.bafixsend){const[id,key]=d.bafixsend.split("|");const n=$("#bafixnote");t.disabled=true;
    fixBrokerAppReq(id,key,n?n.value:"").then(ok=>{if(ok){baFixOpen=null;toast("Sent — the applicant sees your note and can upload again.");}t.disabled=false;baRerender(id);});return;}   // a broker's renewal checklist (Brokers page chip, renewals list)
  if(d.mclose){closeModal();return;}
  if(d.nav){S.view=d.nav;toggleMenu(false);render();return;}
  if(d.mode){S.f.invMode=d.mode;render();return;}
  if(d.rep){S.f.rep=d.rep;render();return;}
  if(d.rank){S.f.rank=d.rank;render();return;}
  if(d.docissue){const[a,b]=d.docissue.split("|");mDocIssue(a,b);return;}
  if(d.dq){S.f.dq=d.dq;render();return;}
  if(d.saleby){S.f.saleBy=d.saleby;render();return;}
  if(d.sphase){S.f.phase=d.sphase;render();return;}
  if(d.paytab){S.f.payTab=d.paytab;render();return;}
  if(d.bsort){S.f.bdir=(S.f.bsort||"deadline")===d.bsort?-(S.f.bdir||1):1;S.f.bsort=d.bsort;render();return;}
  if(d.archiveproj){if(can.setup())mArchiveProject(d.archiveproj);return;}
  if(d.restoreproj){if(can.setup())archiveProject(d.restoreproj,false);return;}
  if(d.bapp){const[id,act]=d.bapp.split("|");handleBrokerApp(id,act);return;}
  if(d.addplan){addPlanProject(d.addplan);return;}
  if(d.baopen){baOpen=baOpen===d.baopen?null:d.baopen;if(baOpen===null)baOpen="";mBrokerApps();return;}
  if(d.gotoDocs){S.view="docs";S.f.dsec="check";S.f.dq=d.gotoDocs;render();return;}
  if(d.dsec){S.f.dsec=d.dsec;render();return;}
  if(d.period){S.f.period=d.period;render();return;}
  if(d.ssec){S.f.ssec=d.ssec;render();return;}
  if(d.urole){S.f.urole=d.urole;S.f.up=1;render();return;}
  if(d.page){const[k,dir]=d.page.split("|");S.f[k]=(Number(S.f[k])||1)+(dir==="next"?1:-1);render();const tb=document.querySelector("#view .tblwrap");if(tb&&tb.getBoundingClientRect().top<0)tb.scrollIntoView({block:"start"});return;}
  if(d.bf){S.f.bf=d.bf;S.f.bp=1;render();return;}
  if(d.gotoUsers){e.preventDefault();S.view="setup";S.f.ssec="users";render();return;}
  if(d.goreport){S.view="reports";S.f.rep=d.goreport;S.f.period="month";render();return;}
  if(d.confirm){const[a,b]=d.confirm.split("|");reviewPay(a,b,"confirmed");return;}
  if(d.reject){const[a,b]=d.reject.split("|");reviewPay(a,b,"rejected");return;}
  if(d.reqset){const[a,b,c]=d.reqset.split("|");setReq(a,b,c);return;}
  if(d.form){const[a,b]=d.form.split("|");openForm(a,b);return;}
  if(d.proof){const[a,b]=d.proof.split("|");mProof(a,b);return;}
  if(d.remind){recordReminder(d.remind);return;}
  if(d.sale){openSale(d.sale);return;}
  if(d.lot){mLot(d.lot);return;}
  if(d.proj){S.f.invProject=d.proj;render();return;}
  if(d.broker){S.view="sales";S.f.broker=d.broker;render();return;}
  if(d.editproj){if(can.setup())mProject(d.editproj);return;}
  if(d.person){if(can.setup())mPerson(d.person);return;}
  if(d.agent){mAgent(d.agent);return;}
  switch(d.act){
    case "menu":toggleMenu();break;
    case "signout":signOut();break;
    case "mydetails":mMyDetails();break;
    case "loadgeo":loadGeoLots();break;
    case "repcsv":downloadReportCSV();break;
    case "logoutacct":e.preventDefault();logOutAccount();break;
    case "npcancel":e.preventDefault();gateNewPw="";LS.del("haustalk.me");renderGate();break;
    case "exitdemo":e.preventDefault();location.reload();break;
    case "demostartover":e.preventDefault();   // the site's demo: throw away what was done in it and open a fresh sample book
      ask({title:"Start over with fresh sample data?",body:"Everything done in this demo on this browser is cleared and the sample bookings, applications and agents come back as they were.",ok:"Start over"}).then(yes=>{
        if(!yes)return;try{localStorage.removeItem(LAUNCH_KEY);sessionStorage.setItem("ht.autodemo","1");}catch(err){}location.reload();});break;
    case "repclear":S.f.period="all";render();break;
    case "closedrawer":closeDrawer();break;
    case "closeform":closeForm();break;
    case "printform":printForm();break;
    case "dlform":downloadForm();break;
    case "commstatement":if(can.broker())openStatement();break;
    case "newsale":if(can.broker()||can.setup())mNewSale();break;
    case "addpay":mAddPay();break;
    case "release":if(can.setup())mRelease();break;
    case "editbuyer":mEditBuyer();break;
    case "cancelsale":if(can.setup())mCancel();break;
    case "cancelhold":mCancelHold();break;
    case "override":if(can.override())mOverride();break;
    case "uploadids":mUploadIds();break;
    case "verifyids":verifyIds(true);break;
    case "unverifyids":verifyIds(false);break;
    case "returnids":mReturnIds();break;
    case "viewids":mViewIds();break;
    case "savesigning":saveSigning();break;
    case "newperson":if(can.setup())mPerson(null);break;
    case "newagent":if(ROLE()==="broker"&&S.me.btype!=="agent")mAgent(null);break;
    case "applybroker":e.preventDefault();gateApply=true;gateApplied=null;gateCheck=false;gateFirst=null;renderGate();break;
    case "backtosignin":e.preventDefault();gateApply=false;gateApplied=null;gateCheck=false;gateFirst=null;renderGate();break;
    case "firstlogin":e.preventDefault();gateApply=false;gateApplied=null;gateCheck=false;gateFirst={step:"find",q:""};renderGate();break;
    case "idlogin":e.preventDefault();gateId=true;gateFirst=null;renderGate();break;
    case "pinlogin":e.preventDefault();gateId=false;gateFirst=null;renderGate();break;
    case "checkstatus":e.preventDefault();gateCheck=true;gateApplied=null;renderGate();break;
    case "brokerapps":if(can.setup()||can.docs())mBrokerApps();break;
    case "renewals":if(can.setup()||can.docs())mRenewalList();break;
    case "myrenewal":if(S.me)mRenewal(S.me.id);break;
    case "brokerform":e.preventDefault();bafDownload(t.dataset.app?brokerApps().find(a=>a.id===t.dataset.app)||null:null);break;   // the official PDF, blank or filled from an application
    case "newproject":if(can.setup())mProject(null);break;
    case "newlots":if(can.setup())mLots();break;
    case "openlots":if(can.setup())mOpenLots();break;
    case "pricelist":if(can.setup())mPriceList();break;
    case "editrules":if(can.setup())mRules();break;
    case "resetdemo":if(S.db&&S.db.reset)ask({title:"Reset the sample data?",body:"This deletes every reservation, payment and edit made in this browser and reloads the original sample data.\n\nThere is no undo.",ok:"Reset sample data",danger:true}).then(y=>{if(y)S.db.reset();});break;
  }
});
/* Wait (up to 2.5 s) until test() is true — for a saved record to reach the page on the hosted desk. */
async function settle(test,ms){const t0=Date.now();while(Date.now()-t0<(ms||2500)){try{if(test())return true;}catch(e){}await new Promise(r=>setTimeout(r,60));}return false;}
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.rntick){const[id,key,step]=t.dataset.rntick.split("|");const want=t.checked;t.disabled=true;
    setRenewReq(id,key,step,want).then(async ok=>{
      // on the hosted desk the saved record reaches the page a moment later: wait for it, so the checklist shows the new tick
      if(ok){const f={submitted:"sAt",accepted:"aAt",verified:"vAt"}[step];await settle(()=>!!renewOf(personOf(id),key)[f]===want);}
      if($("#modal [data-renewal]"))mRenewal(id);else if(!ok){t.checked=!want;t.disabled=false;}});return;}
  if(t.dataset.rnprc){const id=t.dataset.rnprc,want=t.checked;t.disabled=true;
    save("people/"+id,{renewal:{prcOk:want}}).then(async()=>{await settle(()=>!!((personOf(id)||{}).renewal||{}).prcOk===want);if($("#modal [data-renewal]"))mRenewal(id);});return;}
  if(t.dataset.batick){const[id,key,step]=t.dataset.batick.split("|");const want=t.checked;t.disabled=true;
    setBrokerAppReq(id,key,step,want).then(ok=>{if($("#modal [data-bapp1]"))mBrokerApp(id);else if($("#modal [data-bapps]"))mBrokerApps();else if(!ok){t.checked=!want;t.disabled=false;}});return;}
  if(t.dataset.doctick){const[a,b,c]=t.dataset.doctick.split("|");const want=t.checked;t.disabled=true;
    docAction(a,b,c==="sent"?(want?"send":"unsend"):c==="recv"?(want?"receive":"unreceive"):(want?"verify":"unverify")).then(ok=>{if(!ok){t.checked=!want;t.disabled=false;}});return;}
  if(t.dataset.filter){
    if(["q","pq","rq","bq","uq","aq","dbq"].includes(t.dataset.filter))return;   // search boxes are handled as you type; a second render here (fired when the box is replaced) would collide with that one
    S.f[t.dataset.filter]=t.value;if(t.dataset.filter==="rfrom"||t.dataset.filter==="rto")S.f.period="custom";render();return;}
});
document.addEventListener("input",e=>{
  const t=e.target;
  const k=t.dataset.filter;   // search boxes filter as you type and keep the caret where it was
  if(k==="bq")S.f.bp=1;if(k==="uq")S.f.up=1;if(k==="aq")S.f.dap=1;if(k==="dbq")S.f.dbp=1;   // a new search starts on its first page
  if(k==="q"||k==="pq"||k==="rq"||k==="bq"||k==="uq"||k==="aq"||k==="dbq"){S.f[k]=t.value;const p=t.selectionStart;render();const n=document.querySelector('[data-filter="'+k+'"]');if(n){n.focus();n.setSelectionRange(p,p);}}
});
$("#scrim").addEventListener("click",()=>{if($("#modal").classList.contains("on"))closeModal();else closeDrawer();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#formview").hidden)closeForm();else if($("#modal").classList.contains("on"))closeModal();else if(S.openSale)closeDrawer();}});

boot();
