/* Email sign-in release (Dec 5, 2026): agent and broker dialogs show the email they sign in with; one email per account. */

const RATE_MSG=r=>"Commission of "+r+"% looks wrong — rates are usually 3–8%. Enter e.g. 5 for five percent.";
/* Reserve a unit (broker / Administration). Only units currently open for sale can be reserved. */
function mNewSale(preLot){
  if(ROLE()==="broker"&&accredStatus(S.me)==="suspended"){toast("Your accreditation is suspended, so you can't reserve new units. Your existing bookings still work — please contact Administration.");return;}
  // an expired account can still reserve: the booking is tagged and starts with no commission (see below)
  const avail=S.lots.filter(l=>isOpenState(lotState(l).k)).sort((a,b)=>{
    const pa=(projOf(a)||{}).name||"",pb=(projOf(b)||{}).name||"";
    return pa.localeCompare(pb)||String(a.block).localeCompare(String(b.block),undefined,{numeric:true})||String(a.lot).localeCompare(String(b.lot),undefined,{numeric:true});
  });
  if(!avail.length){toast("No units are open for sale.");return;}
  const lotOpts=avail.map(l=>{const st=lotState(l);
    return [l.id,((projOf(l)||{}).name||"")+" — "+lotLabel(l)+" · "+(l.areaSqm||0)+"sqm · "+(unitPrice(l)>0?pesoShort(unitPrice(l)):"price TBD")+(st.k==="rfo"?" · RFO":"")];});
  const brokerOpts=S.people.filter(p=>p.role==="broker"&&p.active!==false&&!accredBlocked(p)).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name+(p.btype==="agent"?" (Agent)":"")]);   // no new bookings for a suspended or expired broker or agent
  const isBroker=can.broker();
  const firstHere=avail.find(l=>l.projectId===S.f.invProject&&isOpenState(lotState(l).k))||avail.find(l=>isOpenState(lotState(l).k))||avail[0];
  // The lot's own `price` is the land only; where the sheet prices a house-and-lot package, quote and suggest that total instead.
  const priceSuggest=unitPrice;
  modal("Reserve a unit",
    SEL("n_lot","Unit",lotOpts,preLot||firstHere.id)+
    NAMEF("n",null,"Principal borrower")+
    '<div class="two">'+F("n_phone","Mobile number",'inputmode="numeric" placeholder="09XX XXX XXXX" maxlength="16"')+F("n_email","Email",'type="email" inputmode="email" autocapitalize="off" placeholder="name@example.com"')+"</div>"+
    F("n_addr","Address")+
    '<div class="two">'+SEL("n_btype","Borrower type",[["","— choose —"]].concat(BORROWER_TYPES),"")+SEL("n_civil","Civil status",[["","— choose —"],["Single","Single"],["Married","Married"],["Widowed","Widowed"],["Separated","Separated"]],"")+"</div>"+
    '<div class="two">'+SEL("n_terms","Financing",TERMS,"bank")+F("n_fee","Reservation fee",'inputmode="numeric" value="'+RULES().reservationFee+'"')+"</div>"+
    '<div class="two">'+F("n_price","Contract price",'inputmode="numeric" value="'+(preLot?(priceSuggest(byId(S.lots,preLot))||""):"")+'" placeholder="e.g. 1,250,000"')+
      (isBroker?'<div></div>':SEL("n_broker","Broker",brokerOpts.length?brokerOpts:[["","No brokers yet"]],""))+"</div>"+
    (isBroker?"":F("n_rate","Commission %",'inputmode="decimal" placeholder="e.g. 5" value="'+((brokerOpts.length&&personOf(brokerOpts[0][0])||{}).rate||"")+'"'))+
    '<div id="n_uploads" style="display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);padding-top:10px">'+
      '<div class="two">'+F("n_paid","Date the fee was paid",'type="date" value="'+today()+'" max="'+today()+'"')+SEL("n_method","Payment method",PAY_METHODS,"online")+"</div>"+
      F("n_ref","Reference / OR number",'placeholder="optional"')+
      '<label class="field"><span>Proof of payment of the reservation fee — JPEG, PNG or PDF (screenshot or photo of the deposit slip)</span><input type="file" id="n_proof" accept=".jpg,.jpeg,.jfif,.png,.webp,.pdf,image/jpeg,image/png,image/webp,image/*,application/pdf"></label>'+
      '<label class="field"><span>Buyer\'s valid ID — JPEG, PNG or PDF of the front only (add more files only if there is more than one ID)</span><input type="file" id="n_ids" accept=".jpg,.jpeg,.jfif,.png,.webp,.pdf,image/jpeg,image/png,image/webp,image/*,application/pdf" multiple></label>'+
    "</div>"+
    '<div class="tiny" id="n_preview" style="background:var(--surface-3);border-radius:8px;padding:8px 11px;line-height:1.5"></div>'+
    '<p class="tiny muted" style="margin:0">With the proof of payment and the buyer\'s IDs uploaded, the unit is <b>RESERVED</b>. Billing &amp; Collection confirms the fee with the bank, the booking becomes <b>RESERVED AND PAID</b>, and every document is then due within <b>'+RULES().complianceDays+' days</b> of the date the fee was paid. The pre-filled Purchase Application Form, Reservation Agreement Form and Quotation Sheet are ready to print from the booking.</p>',
    async()=>{
      const lotId=val("n_lot"),l=byId(S.lots,lotId);
      const nm=nameFrom("n",null);
      fieldErr("n_phone",chkMobile(val("n_phone")));fieldErr("n_email",chkEmail(val("n_email")));
      if(!isBroker)fieldErr("n_rate",normRate(num("n_rate"))>15?RATE_MSG(normRate(num("n_rate"))):"");
      fieldErr("n_price",(num("n_price")||priceSuggest(l))>0?"":"Enter the contract price for this unit.");
      fieldErr("n_fee",num("n_fee")>0?"":"Enter the reservation fee.");
      fieldErr("n_proof","");fieldErr("n_ids","");
      let proof=null,ids=[];
      try{proof=await readAttachment(document.getElementById("n_proof"));}catch(err){fieldErr("n_proof",err.message);}
      try{ids=await readAttachments(document.getElementById("n_ids"));}catch(err){fieldErr("n_ids",err.message);}
      if(!proof&&!document.querySelector("#n_proof").closest(".field").classList.contains("invalid"))fieldErr("n_proof","Upload the proof of payment of the reservation fee.");
      if(!ids.length&&!document.querySelector("#n_ids").closest(".field").classList.contains("invalid"))fieldErr("n_ids","Upload the buyer's valid IDs.");
      const bad=document.querySelector("#modal .field.invalid input");
      if(!l||bad){if(bad)bad.focus();toast("Please fix the highlighted fields.");return false;}
      // someone else may have reserved this unit since the form was opened: ask the database, not only this screen
      if(S.db&&S.db.unitTaken&&await S.db.unitTaken(l.id)){await unitTakenNotice();return false;}
      const brokerId=isBroker?S.me.id:val("n_broker"),bk=personOf(brokerId);
      const exp=accredExpired(bk);   // the broker's (or, for an agent, their broker's) account has ended: book anyway, tagged, no commission
      const rate=exp?0:normRate(isBroker?(bk||{}).rate||0:(num("n_rate")||(bk&&bk.rate)||0));
      const price=num("n_price")||priceSuggest(l);
      const id=uid("s");
      const paidOn=val("n_paid")||today();
      const pay={id:uid("pay"),type:"reservation",amount:num("n_fee"),method:val("n_method"),ref:val("n_ref"),paidOn,status:"submitted",submittedBy:S.me.id,note:"",attachment:proof};
      const ok=await create("sales",id,newSaleBody({lot:l,brokerId,price,terms:val("n_terms"),fee:num("n_fee"),reserveDate:paidOn,payments:[pay],buyerIds:ids.map(a=>Object.assign(a,{by:S.me.id})),
        buyer:{name:nm.name,lastName:nm.lastName,firstName:nm.firstName,middleName:nm.middleName,suffix:nm.suffix,phone:phMobile(val("n_phone")),email:emailOk(val("n_email")),address:val("n_addr"),borrowerType:val("n_btype"),civil:val("n_civil")},by:S.me.id,rate,expiredBooking:exp?{on:today(),expiry:accredExpiry(bk),reviewedAt:""}:{}}));
      if(ok){toast(lotLabel(l)+" is RESERVED — Billing & Collection will confirm the fee with the bank.");openSale(id);}
      return ok;
    },"Reserve unit");
  liveCheck("n_phone",chkMobile);liveCheck("n_email",chkEmail);nameLive("n");
  ["n_proof","n_ids"].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener("change",()=>fieldErr(id,""));});
  liveCheck("n_rate",v=>{const r=normRate(Number(String(v).replace(/[^0-9.]/g,""))||0);return r>15?RATE_MSG(r):"";});
  liveCheck("n_price",v=>(Number(String(v).replace(/[^0-9.]/g,""))||0)>0?"":"Enter the contract price for this unit.");
  const preview=()=>{
    const pv=document.getElementById("n_preview");if(!pv||!S.me)return;   // the dialog may still be in the page after signing out
    const price=num("n_price");
    const bId=isBroker?S.me.id:val("n_broker"),bk=personOf(bId);
    const rate=normRate(isBroker?((bk||{}).rate||0):(num("n_rate")||((bk||{}).rate||0)));
    const up=document.getElementById("n_uploads");if(up)up.hidden=false;
    const xp=!isBroker&&bk&&accredExpired(bk);   // the office sees why the commission is 0 before reserving
    const xn=xp?'<div style="color:var(--bad);margin-top:5px"><b>'+esc(bk.name)+'\'s account expired on '+esc(fmtDate(accredExpiry(bk)))+'.</b> The booking will be tagged "Booked while expired" with no commission; you can set one later under Edit buyer.</div>':"";
    pv.innerHTML=!showComm()?(price>0?'<b>'+peso(price)+'</b> contract price · reservation fee <b>'+peso(num("n_fee"))+'</b>':'<span class="muted">Enter the contract price.</span>')
      :price>0
      ? '<b>'+peso(price)+'</b> contract price · <b>'+rate+'%</b> commission for '+esc(bk?bk.name:"—")+' = <b>'+peso(price*rate/100)+'</b><span class="muted"> — earned in full once Sales Documentation has verified the documents.</span>'
      : '<span class="muted">Enter the contract price to see the commission this reservation will carry.</span>';
    if(xp)pv.innerHTML=(price>0?'<b>'+peso(price)+'</b> contract price · <b>0%</b> commission':'<span class="muted">Enter the contract price.</span>')+xn;
  };
  ["n_price","n_rate","n_broker","n_lot","n_fee"].forEach(id=>{const el=document.getElementById(id);if(el){el.addEventListener("input",preview);el.addEventListener("change",preview);}});
  const selB=document.getElementById("n_broker");
  if(selB)selB.addEventListener("change",()=>{const bk=personOf(selB.value),f=document.getElementById("n_rate");if(bk&&f)f.value=bk.rate||"";preview();});
  const selLot=document.getElementById("n_lot");
  if(selLot)selLot.addEventListener("change",()=>{const l=byId(S.lots,selLot.value),f=document.getElementById("n_price");if(l&&f)f.value=priceSuggest(l)||"";});
  preview();
}
/* Attachments: a photo or screenshot is resized in the browser (max 1400 px, JPEG) so the file stays small; a PDF is kept as is up to 1.5 MB.
   Images are decoded without blob: links (embedded previews often block them): createImageBitmap first, then a data: URL;
   if the browser cannot decode at all, a genuine JPEG/PNG up to 2.5 MB is kept as it is rather than refused. */
const readAs=(f,how)=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error("Couldn't read the file."));how==="buf"?r.readAsArrayBuffer(f):r.readAsDataURL(f);});
// What the file really is, from its first bytes — names and labels can be wrong (e.g. an iPhone photo saved as ".jpeg").
async function sniff(f){
  try{
    const u=new Uint8Array(await readAs(f.slice(0,16),"buf"));
    const asc=(i,n)=>String.fromCharCode(...u.slice(i,i+n));
    if(u[0]===0xFF&&u[1]===0xD8)return "jpeg";
    if(u[0]===0x89&&asc(1,3)==="PNG")return "png";
    if(asc(0,4)==="%PDF")return "pdf";
    if(asc(0,4)==="RIFF"&&asc(8,4)==="WEBP")return "webp";
    if(asc(0,3)==="GIF")return "gif";
    if(asc(4,4)==="ftyp"){const b=asc(8,4).toLowerCase();return /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(b)?"heic":/^avi/.test(b)?"avif":"other";}
    return "other";
  }catch(e){return "unknown";}
}
async function decodeToCanvas(f,dataUrl){
  const draw=(src,w,h)=>{const max=1400,sc=Math.min(1,max/Math.max(w,h)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*sc));c.height=Math.max(1,Math.round(h*sc));c.getContext("2d").drawImage(src,0,0,c.width,c.height);return c;};
  if(window.createImageBitmap){try{const bm=await createImageBitmap(f);const c=draw(bm,bm.width,bm.height);if(bm.close)bm.close();return c;}catch(e){}}
  return await new Promise(res=>{const img=new Image();img.onload=()=>{try{res(draw(img,img.naturalWidth,img.naturalHeight));}catch(e){res(null);}};img.onerror=()=>res(null);img.src=dataUrl;});
}
async function readAttachment(src){
  const f=src&&src.files?src.files[0]:src;if(!f)return null;
  if(f.size>20*1024*1024)throw new Error("That file is over 20 MB — pick a smaller photo or PDF."); // reject before decoding so a huge picked file can't stall the browser
  const stamp=new Date().toISOString();
  const ext=(String(f.name||"").match(/\.([a-z0-9]+)$/i)||["",""])[1].toLowerCase();
  const real=await sniff(f);
  if(real==="heic"||/^(heic|heif)$/.test(ext)||/hei[cf]/i.test(f.type))throw new Error("That photo is in iPhone HEIC format"+(/^jpe?g$/.test(ext)?" (even though its name ends in ."+ext+")":"")+", which browsers can't open. Take a screenshot of it, or set the iPhone camera to “Most Compatible”, and attach again.");
  const isPdf=real==="pdf"||(real==="unknown"&&(f.type==="application/pdf"||ext==="pdf"));
  if(isPdf){
    if(f.size>1.5e6)throw new Error("That PDF is over 1.5 MB — attach a screenshot or a smaller PDF.");
    const d=await readAs(f,"url");
    return {name:f.name,type:"application/pdf",data:String(d).replace(/^data:[^;,]*/,"data:application/pdf"),size:f.size,at:stamp};
  }
  const isImg=["jpeg","png","webp","gif"].includes(real)||(real!=="other"&&(/^image\//.test(f.type)||/^(jpe?g|jfif|png|webp|gif|bmp)$/.test(ext)));
  if(!isImg)throw new Error("Attach a JPEG, PNG or PDF file"+(real==="avif"?" (AVIF images aren't supported)":"")+".");
  const dataUrl=await readAs(f,"url");
  const c=await decodeToCanvas(f,dataUrl);
  const base=String(f.name||"photo").replace(/\.[^.]+$/,"");
  if(c){
    const data=c.toDataURL("image/jpeg",.72);
    return {name:base+".jpg",type:"image/jpeg",data,size:Math.round(data.length*.75),w:c.width,h:c.height,at:stamp};
  }
  // The browser could not decode it, but the bytes are a real JPEG/PNG: keep the original so the upload is not lost.
  if((real==="jpeg"||real==="png")&&f.size<=2.5e6){
    const mime=real==="png"?"image/png":"image/jpeg";
    return {name:f.name,type:mime,data:String(dataUrl).replace(/^data:[^;,]*/,"data:"+mime),size:f.size,at:stamp,raw:true};
  }
  throw new Error(real==="jpeg"||real==="png"?"That image is over 2.5 MB and this browser can't shrink it — take a screenshot of it and attach the screenshot.":"That file isn't a readable JPEG or PNG — it may be damaged. Try taking a screenshot of it instead.");
}
async function readAttachments(inputEl){
  const files=[...((inputEl&&inputEl.files)||[])];const out=[];
  for(const f of files.slice(0,6)){const one={files:[f]};out.push(await readAttachment(one));}
  return out.filter(Boolean);
}
const kb=n=>n>=1e6?(n/1e6).toFixed(1)+" MB":Math.round(n/1e3)+" KB";
function mAddPay(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  const onHold=s.phase==="reserved"&&!feeProof(s),broker=can.broker();
  modal(onHold?"Upload proof of the reservation fee":"Record a payment",
    '<div class="two">'+SEL("p_type","What is this for",PAY_TYPES,onHold?"reservation":"downpayment")+F("p_amt","Amount",'inputmode="numeric" value="'+(onHold?Math.round(s.reservationFee||RULES().reservationFee):"")+'"')+"</div>"+
    '<div class="two">'+SEL("p_method","Method",PAY_METHODS,"online")+F("p_date","Date paid",'type="date" value="'+today()+'"')+"</div>"+
    F("p_ref","Reference / OR number")+
    '<label class="field"><span>Proof of payment — JPEG, PNG or PDF'+(broker?"":" (optional for the office)")+'</span><input type="file" id="p_file" accept=".jpg,.jpeg,.jfif,.png,.webp,.pdf,image/jpeg,image/png,image/webp,image/*,application/pdf"></label>'+
    '<div id="p_prev" class="proofprev" hidden><img id="p_img" alt=""><div class="tiny muted" id="p_meta"></div></div>'+
    '<label class="field"><span>Note</span><textarea id="p_note" placeholder="e.g. GCash transfer from the buyer\'s account"></textarea></label>'+
    '<p class="tiny muted" style="margin:0">'+(onHold?"The date paid becomes the Reserve Date. Billing &amp; Collection then confirms the fee with the bank and the booking becomes RESERVED AND PAID; if Billing &amp; Collection discards it, the booking is cancelled.":can.cashier()?"You can confirm this immediately from the Payments screen.":"This goes to the Billing & Collection for confirmation. It won't count until confirmed.")+"</p>",
    async()=>{
      const amt=num("p_amt");if(amt<=0){fieldErr("p_amt","Enter an amount.");return false;}
      let att=null;
      try{att=await readAttachment(document.getElementById("p_file"));}catch(e){fieldErr("p_file",e.message);return false;}
      if(!att&&broker){fieldErr("p_file","Attach the proof of payment — a screenshot or photo of the receipt.");return false;}
      const list=(s.payments||[]).concat([{id:uid("pay"),type:val("p_type"),amount:amt,method:val("p_method"),ref:val("p_ref"),
        paidOn:val("p_date")||today(),status:"submitted",submittedBy:S.me.id,note:val("p_note"),attachment:att}]);
      const ok=await saveSale(s,{payments:list});
      if(ok)toast(onHold&&val("p_type")==="reservation"?"Proof received. The Billing & Collection will confirm the fee.":"Submitted to the Billing & Collection for confirmation.");
      return ok;
    },"Submit");
  const fi=document.getElementById("p_file");
  fi.addEventListener("change",async()=>{
    fieldErr("p_file","");const pv=document.getElementById("p_prev"),img=document.getElementById("p_img"),meta=document.getElementById("p_meta");
    try{const att=await readAttachment(fi);if(!att){pv.hidden=true;return;}
      pv.hidden=false;img.hidden=!/^image\//.test(att.type);if(!img.hidden)img.src=att.data;meta.textContent=att.name+" · "+kb(att.size)+(att.w?" · "+att.w+"×"+att.h:"")+" — ready to submit";}
    catch(e){pv.hidden=true;fieldErr("p_file",e.message);}
  });
}
/* Billing & Collection / office view of an attached proof. */
function mProof(saleId,payId){
  const s=byId(S.sales,saleId);const p=s&&(s.payments||[]).find(x=>x.id===payId);if(!p||!p.attachment)return;
  const a=p.attachment,isImg=/^image\//.test(a.type);
  modal("Proof of payment · "+esc((PAY_TYPES.find(t=>t[0]===p.type)||["","Payment"])[1])+" · "+peso(p.amount),
    '<div class="tiny muted" style="margin-bottom:8px">'+esc(s.buyer.name)+" · "+esc(lotLabel(lotOf(s)))+" · "+esc((PAY_METHODS.find(t=>t[0]===p.method)||["","—"])[1])+(p.ref?" · "+esc(p.ref):"")+" · dated "+fmtDate(p.paidOn)+" · submitted by "+esc((personOf(p.submittedBy)||{}).name||"")+(p.note?"<br>“"+esc(p.note)+"”":"")+"</div>"+
    (isImg?'<img class="proofimg" src="'+a.data+'" alt="Proof of payment">':'<iframe class="proofpdf" src="'+a.data+'" title="Proof of payment (PDF)"></iframe>')+
    '<div class="tiny muted" style="margin-top:6px">'+esc(a.name)+" · "+kb(a.size)+(isImg?" · click the image to zoom":"")+"</div>",
    async()=>true,"Close");
  const f=$("#modal").querySelector("footer");const c=f&&f.querySelector("[data-mclose]");if(c)c.remove();
  const closeBtn=document.getElementById("m_save");if(closeBtn)closeBtn.className="btn";
  const im=$("#modal .proofimg");if(im)im.onclick=()=>im.classList.toggle("zoom");
  if(can.cashier()&&p.status==="submitted"&&s.status==="active"){
    const ok=document.createElement("button");ok.className="btn primary";ok.textContent="Confirm this payment";ok.onclick=()=>{closeModal();reviewPay(saleId,payId,"confirmed");};f.insertBefore(ok,f.firstChild);
    const no=document.createElement("button");no.className="btn danger";no.textContent="Discard";no.onclick=()=>{closeModal();mDiscardPay(saleId,payId);};f.insertBefore(no,f.firstChild);
  }
}
function mRelease(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  const payable=commissionDue(s);
  modal("Record commission release",
    '<div class="two">'+F("r_amt","Amount",'inputmode="numeric" value="'+Math.round(payable)+'"')+F("r_date","Date released",'type="date" value="'+today()+'"')+"</div>"+
    F("r_ref","Reference / voucher no.")+
    '<p class="tiny muted" style="margin:0">Due right now: '+peso(payable)+"</p>",
    async()=>{
      const amt=num("r_amt");if(amt<=0){fieldErr("r_amt","Enter an amount.");return false;}
      const c=s.commission||{rate:0,released:[]};
      const ok=await save("sales/"+s.id,{commission:{rate:c.rate||0,released:(c.released||[]).concat([{amount:amt,date:val("r_date")||today(),ref:val("r_ref"),by:S.me.id}])}});
      if(ok)toast("Release recorded.");
      return ok;
    },"Record release");
}
function mEditBuyer(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  const b=s.buyer||{};const adm=can.setup();
  const brokerOpts=S.people.filter(p=>p.role==="broker").map(p=>[p.id,p.name+(p.btype==="agent"?" (Agent)":"")]);
  modal("Buyer details",
    NAMEF("b",b,"Principal borrower")+
    '<div class="two">'+F("b_phone","Mobile number",'inputmode="numeric" placeholder="09XX XXX XXXX" maxlength="16" value="'+esc(b.phone||"")+'"')+F("b_email","Email",'type="email" inputmode="email" autocapitalize="off" value="'+esc(b.email||"")+'"')+"</div>"+
    F("b_addr","Address",'value="'+esc(b.address||"")+'"')+
    '<div class="two">'+F("b_tin","TIN",'value="'+esc(b.tin||"")+'"')+F("b_birth","Date of birth",'type="date" value="'+esc(b.birth||"")+'"')+"</div>"+
    '<div class="two">'+SEL("b_civil","Civil status",[["","— choose —"],["Single","Single"],["Married","Married"],["Widowed","Widowed"],["Separated","Separated"]],b.civil||"")+F("b_spouse","Spouse",'value="'+esc(b.spouse||"")+'"')+"</div>"+
    '<div class="two">'+SEL("b_btype","Borrower type (decides the compliance documents)",[["","— choose —"]].concat(BORROWER_TYPES),b.borrowerType||"")+F("b_employer","Employer / business",'value="'+esc(b.employer||"")+'"')+"</div>"+
    '<div class="two">'+F("b_cob","Co-borrower",'value="'+esc(b.coBorrower||"")+'"')+F("b_cob2","Co-borrower 2",'value="'+esc(b.coBorrower2||"")+'"')+"</div>"+
    '<div class="two">'+F("b_aif","Attorney-in-fact",'value="'+esc(b.aif||"")+'"')+"</div>"+
    F("b_idno","Valid ID no.",'value="'+esc(b.idno||"")+'"')+
    (adm?'<div class="two">'+F("b_price","Contract price",'inputmode="numeric" value="'+(s.price||0)+'"')+SEL("b_terms","Terms",TERMS,s.terms)+"</div>"+
      '<div class="two">'+SEL("b_broker","Broker",brokerOpts,s.brokerId)+SEL("b_cmode","Commission",[["rate","% of the contract price"],["amount","Fixed amount (₱)"]],(s.commission&&s.commission.mode)||"rate")+"</div>"+
      '<div class="two">'+F("b_rate","Commission %",'inputmode="decimal" value="'+((s.commission&&s.commission.rate)||0)+'"')+F("b_camt","Commission amount (₱)",'inputmode="numeric" value="'+((s.commission&&s.commission.amount)||0)+'"')+"</div>"+
      (expiredBooking(s)?'<div class="tiny" style="background:var(--bad-bg);color:var(--bad);border-radius:8px;padding:8px 11px"><b>Booked on '+esc(fmtDate(s.expiredBooking.on))+' while the broker\'s account had expired</b> ('+esc(fmtDate(s.expiredBooking.expiry||""))+'). The commission started at 0. Set a rate or an amount here if one applies — saving marks it as checked.</div>':""):"")+
    '<p class="tiny muted" style="margin:0">These details fill the printed forms and set which compliance documents apply. Fields beyond name and mobile are optional.</p>',
    async()=>{
      const nm=nameFrom("b",b);
      fieldErr("b_phone",chkMobile(val("b_phone")));fieldErr("b_email",chkEmail(val("b_email")));
      const bad=document.querySelector("#modal .field.invalid input");
      if(bad){bad.focus();toast("Please fix the highlighted fields.");return false;}
      const patch={buyer:Object.assign({},b,nm,{phone:phMobile(val("b_phone")),email:emailOk(val("b_email")),address:val("b_addr"),tin:val("b_tin"),birth:val("b_birth"),civil:val("b_civil"),spouse:val("b_spouse"),borrowerType:val("b_btype"),coBorrower:val("b_cob"),coBorrower2:val("b_cob2"),aif:val("b_aif"),employer:val("b_employer"),idno:val("b_idno")})};
      if(adm){
        const rate=normRate(num("b_rate"));
        fieldErr("b_rate",rate>15?RATE_MSG(rate):"");
        if(rate>15){document.getElementById("b_rate").focus();return false;}
        patch.price=num("b_price");patch.terms=val("b_terms");patch.brokerId=val("b_broker");
        const mode=val("b_cmode")==="amount"?"amount":"rate";
        patch.commission={rate,mode,amount:mode==="amount"?num("b_camt"):0,released:((s.commission||{}).released)||[]};
        if(expiredBooking(s))patch.expiredBooking={reviewedAt:new Date().toISOString(),reviewedBy:S.me.name};
      }
      return await save("sales/"+s.id,patch);
    });
  liveCheck("b_phone",chkMobile);liveCheck("b_email",chkEmail);
  const cm=document.getElementById("b_cmode");
  if(cm){const sync=()=>{const amt=cm.value==="amount";const r=document.getElementById("b_rate"),a=document.getElementById("b_camt");if(r)r.closest(".field").hidden=amt;if(a)a.closest(".field").hidden=!amt;};cm.addEventListener("change",sync);sync();}
}
function mPerson(id,pre){
  const p=id?personOf(id):null;
  // Owner can set up any role; Administration can only add/change roles below Administration (Sales Documentation, Billing & Collection, Broker).
  // Hosted: nobody logs in with a PIN. A person added here is a broker who gets a User ID (like an approved application) and uses
  // "Set up broker login"; office logins are the office accounts, and agents are added by their own broker under My Agents.
  const webNew=(hostedLogins()||S.webDemo)&&!id;   // the demo on the site behaves like the real desk
  const officeRoles=ROLES.filter(r=>r[0]!=="broker");
  const roleOpts=webNew?(ROLE()==="owner"?officeRoles:officeRoles.filter(r=>!["owner","admin"].includes(r[0])))
    :ROLE()==="owner"?ROLES:ROLES.filter(r=>!["owner","admin"].includes(r[0]));
  const lockRole=!!p&&ROLE()!=="owner"&&["owner","admin"].includes(p.role);
  const role0=p?p.role:webNew?"docs":"broker";
  const btype0=(p&&p.btype)||"broker";
  const ac=(p&&p.accred)||{};
  const hasLogin=!!(p&&p.loginId);   // from the accredited list: logs in with a User ID and password, so no PIN
  const noPin=hasLogin||hostedLogins()||S.webDemo;   // the hosted desk has no PIN log-in at all
  const office=officeLogin(p);       // one of the four office accounts: logs in with its own e-mail and password, no PIN
  const canResetPw=office&&ROLE()==="owner"&&hostedLogins();
  const canMail=office&&hostedLogins()&&(ROLE()==="owner"||p.id===S.me.id);   // who may change the log-in e-mail
  const PWCHIP={temp:'<span class="chip">Temporary — not changed yet</span>',default:'<span class="chip">Default password — not changed yet</span>',
    own:'<span class="chip ok">Own password set'+(p&&p.activatedAt?" "+esc(fmtShort(p.activatedAt)):"")+"</span>"};
  // Agents are Broker-role accounts tagged as working under a licensed Broker — same sign-in and rights, just for reporting.
  const underOpts=S.people.filter(x=>x.role==="broker"&&x.btype!=="agent"&&(!p||x.id!==p.id)).map(x=>[x.id,x.name]);
  modal(p?"Edit "+p.name:"Add person",
    NAMEF("u",p||pre||null)+
      (lockRole?F("u_role_lbl","User group",'value="'+esc(ROLE_N(p.role))+'" disabled'):SEL("u_role","User group",roleOpts,role0))+
    (webNew?'<p class="tiny" style="margin:0;background:var(--brand-bg,#eef3ee);border-radius:8px;padding:8px 11px">This adds <b>HausTalk office staff</b>. They log in with the <b>e-mail</b> below — no PIN. Saving shows a <b>temporary password once</b>; at their first log-in they choose their own. Brokers join through <i>Apply as a broker</i> (Brokers &amp; Agents → Applications), and agents are added by their broker under <i>My Agents</i>.</p>':"")+
    '<div id="u_agentwrap" class="two"'+(role0==="broker"&&!webNew?"":" hidden")+">"+
      SEL("u_btype","Broker or agent?",[["broker","Broker"],["agent","Agent (under a broker)"]],btype0)+
      '<div id="u_underwrap"'+(btype0==="agent"?"":" hidden")+">"+SEL("u_under","Under which broker",underOpts.length?underOpts:[["","No brokers yet"]],p&&p.underBrokerId||"")+"</div></div>"+
    '<div id="u_accredstatuswrap" class="two"'+(role0==="broker"&&!webNew?"":" hidden")+">"+SEL("u_accredstatus","Accreditation status",ACCRED_STATUS.map(x=>[x[0],x[1]]),ac.status||(webNew?"accredited":"pending"))+
      (btype0==="agent"?'<div class="tiny muted" style="align-self:center">An agent has no renewal of their own: their account runs with their broker\'s'+(accredExpiry(p)?" (valid until "+esc(fmtDate(accredExpiry(p)))+")":"")+".</div>"
        :F("u_expiry","Account valid until",'type="date" value="'+esc(ac.expiry||(webNew?addYears(today(),1):""))+'"'))+"</div>"+

    (office?'<div class="loginrow"><div><small>Logs in with</small><b class="mono" style="font-size:13.5px">'+esc(officeMail(p)||"—")+'</b></div><div><small>Password</small>'+PWCHIP[officePwState(p)]+"</div>"+
      (canResetPw?'<button class="btn sm" type="button" id="u_resetpw">Reset password</button>':"")+"</div>"+
      '<p class="tiny muted" style="margin:0">This account logs in with its email and a password — no PIN. '+(p.id===S.me.id?"You can change your log-in email below, and your password under <i>My details</i> (tap your name at the lower left).":"The person changes their own password under <i>My details</i> (tap their name at the lower left).")+
      " <b>Reset password</b> "+(canResetPw?"gives":"(Owner only) gives")+" a new temporary password; the person chooses their own at the next log-in.</p>"
    :hasLogin&&isAgentId(p.loginId)?'<div class="loginrow"><div><small>User ID</small><b class="mono">'+esc(p.loginId)+'</b></div><div><small>Password</small>'+
      (p.mustChangePassword===true?'<span class="chip">Temporary — not changed yet</span>':'<span class="chip ok">Own password set</span>')+"</div></div>"+
      '<p class="tiny muted" style="margin:0">An agent signs in with their email (above). Their broker gives a new temporary password under <i>My Agents</i> when one is forgotten.</p>'
    :hasLogin?'<div class="loginrow"><div><small>User ID</small><b class="mono">'+esc(p.loginId)+'</b></div><div><small>Login</small>'+
      (p.activatedAt?'<span class="chip ok">Password set '+esc(fmtShort(p.activatedAt))+'</span>':'<span class="chip">Not logged in yet</span>')+"</div>"+
      (p.activatedAt?'<button class="btn sm" type="button" id="u_resetlogin">Reset login</button>':"")+"</div>"+
      '<p class="tiny muted" style="margin:0">'+(p.activatedAt?"This broker signs in with their email (above) and their own password. <b>Reset login</b> removes the password — they then use <i>Set up broker login</i> again."
        :"This broker has not set a password yet. They use <i>Set up broker login</i> on the log-in page: search their name, then set a password.")+
      (accredExpired(p)?' <b style="color:var(--bad)">The account expired on '+esc(fmtDate(ac.expiry))+" — set a later date above to renew it.</b>":"")+"</p>":"")+
    (p&&p.role==="broker"&&p.btype!=="agent"?(()=>{const pr=renewProgress(p);return '<div class="loginrow renewrow"><div><small>Renewal</small><span class="chip '+(pr.verified===pr.total?"ok":pr.submitted?"warn":"idle")+'">'+pr.verified+" of "+pr.total+' verified</span></div>'+
      '<div class="tiny muted" style="max-width:300px">Documents for renewal; renewing makes the account valid for one year.</div><button class="btn sm" type="button" id="u_renewbtn">Renewal checklist</button></div>';})():"")+
    '<div class="two">'+F("u_phone","Mobile",'value="'+esc(p&&p.phone||pre&&pre.phone||"")+'"')+
      (office||webNew?F("u_email","Log-in email",'type="email" autocapitalize="off" value="'+esc(officeMail(p))+'"'+(canMail||webNew?"":" disabled title=\"Only the person or the Owner can change it\""))
        :F("u_email","Email",'value="'+esc(p&&p.email||pre&&pre.email||"")+'"'))+"</div>"+
    (webNew?"":'<div class="two">'+F("u_agency","Agency / team",'value="'+esc(p&&p.agency||"")+'"')+F("u_rate","Commission % (brokers)",'inputmode="decimal" value="'+(p&&p.rate||0)+'"')+"</div>")+
    (noPin?"":F("u_pin","4-digit PIN",'inputmode="numeric" maxlength="4" value="'+esc(p&&p.pin||"")+'"'))+
    '<details id="u_accred"'+(role0==="broker"&&!webNew?"":" hidden")+'><summary class="tiny" style="cursor:pointer;color:var(--brand-2);font-weight:600">Accreditation details (from the Broker Accreditation Form)</summary>'+
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">'+
      '<div class="two">'+F("u_realty","Realty / business name",'value="'+esc(ac.realty||(pre&&pre.biz)||"")+'"')+SEL("u_biztype","Business type",[["individual","Individual / Sole Proprietor"],["corp","Corporation / Partnership"]],ac.bizType||(pre&&pre.btype)||"individual")+"</div>"+
      '<div class="two">'+F("u_prc","PRC REB License No.",'value="'+esc(ac.prc||"")+'"')+F("u_prcval","PRC License validity",'type="date" value="'+esc(ac.prcVal||"")+'"')+"</div>"+
      '<div class="two">'+F("u_dhsud","DHSUD ID No.",'value="'+esc(ac.dhsud||"")+'"')+F("u_tin","Tax Identification No.",'value="'+esc(ac.tin||"")+'"')+"</div>"+
      '<div class="two">'+F("u_dob","Date of birth",'type="date" value="'+esc(ac.dob||"")+'"')+SEL("u_civil","Civil status",[["","— choose —"],["Single","Single"],["Married","Married"],["Widowed","Widowed"],["Separated","Separated"]],ac.civil||"")+"</div>"+
      '<div class="two">'+SEL("u_gender","Gender",[["","— choose —"],["Male","Male"],["Female","Female"]],ac.gender||"")+'<div></div>'+"</div>"+
      '<div class="two">'+F("u_pob","Place of birth",'value="'+esc(ac.pob||"")+'"')+SEL("u_regtype","Type of registration",[["","— choose —"],["VAT","VAT"],["Non-VAT","Non-VAT"]],ac.regType||"")+"</div>"+
      F("u_officeaddr","Office address",'value="'+esc(ac.officeAddr||"")+'"')+
      F("u_homeaddr","Home address",'value="'+esc(ac.homeAddr||"")+'"')+
      '<div class="two">'+F("u_landline","Landline number",'value="'+esc(ac.landline||"")+'"')+F("u_fb","Facebook name",'value="'+esc(ac.fb||"")+'"')+"</div>"+
      F("u_mother","Mother's maiden name",'value="'+esc(ac.motherMaiden||"")+'"')+
      '<div class="two"><label class="field"><span>Focused projects</span><div style="display:flex;gap:14px;padding-top:9px"><label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="u_focus_south" style="width:auto"'+((ac.focusedProjects||[]).includes("South")?" checked":"")+'> South</label><label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="u_focus_east" style="width:auto"'+((ac.focusedProjects||[]).includes("East")?" checked":"")+'> East</label></div></label>'+
        SEL("u_sworn","Sworn declaration on file",[["","— choose —"],["Yes","Yes"],["No","No"]],ac.sworn||"")+"</div>"+
      '<p class="tiny muted" style="margin:0">Encoded from the broker\'s accomplished Accreditation Form once it is received at the office.</p>'+
      "</div></details>"+
    '<p class="tiny muted" style="margin:0">Owner and Administration have full access: they set up properties, opens units and extends deadlines. Sales Documentation confirms documents and tags bookings as verified. Billing & Collection confirms payments. Brokers reserve units and submit.</p>',
    async()=>{
      const nm=nameFrom("u",p),n=nm?nm.name:"",pin=noPin?((p&&p.pin)||""):val("u_pin");
      if(!nm||(!noPin&&!/^\d{4}$/.test(pin))){toast(!nm?"Last name and first name are required.":"A 4-digit PIN is required.");return false;}
      let phone=val("u_phone");
      const rate=normRate(num("u_rate"));
      fieldErr("u_phone",chkMobileOpt(phone));
      const mailTaken=m=>!!m&&S.people.some(x=>x.id!==(p&&p.id)&&[x.email,x.recordEmail,x.loginEmail].some(e=>String(e||"").trim().toLowerCase()===m.trim().toLowerCase()));   // everyone signs in with their own email
      fieldErr("u_email",webNew&&!val("u_email").trim()?"Enter the e-mail they will log in with.":chkEmail(val("u_email"))||(mailTaken(val("u_email"))?"This email is already used by another account — each person signs in with their own email.":""));   // office staff log in with this e-mail
      fieldErr("u_rate",rate>15?RATE_MSG(rate):"");   // checked with the other fields, so a corrected rate clears its own message
      const bad=document.querySelector("#modal .field.invalid input");
      if(bad){bad.focus();toast("Please fix the highlighted fields.");return false;}
      phone=phone?phMobile(phone):"";
      let email=emailOk(val("u_email"));
      if(office){   // the log-in e-mail: changed in the database first, so the record never shows an e-mail they can't log in with
        const cur=officeMail(p);
        if(canMail&&email&&email!==cur){const r=await officeSetLoginEmail(p,email);if(!r.ok){fieldErr("u_email",r.msg);toast(r.msg);return false;}email=r.email;}
        else if(!email||!canMail)email=cur||p.email||"";
      }
      const role=lockRole?p.role:val("u_role");
      const btype=role==="broker"?val("u_btype"):"";
      const body=Object.assign({},nm,{role,btype,underBrokerId:btype==="agent"?val("u_under"):"",phone,email,agency:val("u_agency"),rate,pin,active:true});
      if(office)body.loginEmail=email;
      if(role==="broker"){
        const focusedProjects=["south","east"].filter(k=>document.getElementById("u_focus_"+k)&&document.getElementById("u_focus_"+k).checked).map(k=>k==="south"?"South":"East");
        body.accred={status:val("u_accredstatus"),expiry:val("u_expiry"),realty:val("u_realty"),bizType:val("u_biztype"),prc:val("u_prc"),prcVal:val("u_prcval"),dhsud:val("u_dhsud"),tin:val("u_tin"),dob:val("u_dob"),civil:val("u_civil"),
          suffix:nm.suffix,gender:val("u_gender"),pob:val("u_pob"),regType:val("u_regtype"),motherMaiden:val("u_mother"),focusedProjects,sworn:val("u_sworn"),
          officeAddr:val("u_officeaddr"),homeAddr:val("u_homeaddr"),landline:val("u_landline"),fb:val("u_fb")};
      }
      if(webNew){   // office staff: their own e-mail login, made by the database, with a temporary password shown once
        if(S.webDemo){   // the site's demo: sample data only — a PIN for the sample log-in list, nothing reaches the database
          const demoPin=String(1000+Math.floor(Math.random()*9000));
          const okd=await create("people",uid("p"),Object.assign({},nm,{role,phone,email,loginEmail:email,agency:"HAUSTALK",rate:0,pin:demoPin,active:true}));
          if(okd)toast(n+" added (demo only — sign in from the sample list with PIN "+demoPin+"). On the real desk they log in with "+email+".");
          return okd;
        }
        const r=await officeAddPerson(Object.assign({},nm,{role,email,phone}));
        if(!r.ok){if(r.field)fieldErr(r.field,r.msg);toast(r.msg);return false;}
        setTimeout(()=>{
          modal("Office login ready",
            '<div class="flcard"><div><small>'+esc(ROLE_N(role))+"</small><b>"+esc(n)+'</b><span class="mono">'+esc(r.email)+'</span></div><div class="flcid"><small>Temporary password</small><b class="mono" style="user-select:all">'+esc(r.password)+"</b></div></div>"+
            '<p class="tiny muted" style="margin:0"><b>Shown once.</b> Give it to '+esc(nm.firstName||n)+' now, privately — it is not kept anywhere you can look it up. They log in with <b>'+esc(r.email)+'</b> and this password, then choose their own.</p>',
            async()=>true,"Done — I have noted it");
          const c=$("#modal").querySelector("[data-mclose]");if(c)c.hidden=true;
        },250);
        return true;
      }
      const ok=p?await save("people/"+p.id,body):await create("people",uid("p"),body);
      if(ok&&!p&&pre&&pre.appId){if(await setBrokerAppStatus(pre.appId,"approved"))toast(n+" added — their application is marked approved.");}
      return ok;
    });
  if(!lockRole){const roleSel=document.getElementById("u_role");if(roleSel)roleSel.addEventListener("change",()=>{
    const isBroker=roleSel.value==="broker";
    const d=document.getElementById("u_accred");if(d)d.hidden=!isBroker;
    const w=document.getElementById("u_agentwrap");if(w)w.hidden=!isBroker;
    const s=document.getElementById("u_accredstatuswrap");if(s)s.hidden=!isBroker;
  });}
  const rb=document.getElementById("u_renewbtn");if(rb)rb.onclick=()=>mRenewal(p.id);
  const rp=document.getElementById("u_resetpw");
  if(rp)rp.onclick=async()=>{
    const self=p.id===S.me.id;
    if(!await ask({title:"Give "+p.name+" a new temporary password?",body:officeMail(p)+" — the current password stops working at once."+(self?"\n\nThis is YOUR account — write the new one down before you close the next box.":"")+"\n\nThey choose their own again at the next log-in.",ok:"Give new password"}))return;
    rp.disabled=true;rp.textContent="Resetting…";
    const res=await officePasswordReset(p);
    if(!res.ok){rp.disabled=false;rp.textContent="Reset password";toast(res.msg);return;}
    modal("New temporary password",
      '<div class="flcard"><div><small>'+esc(ROLE_N(p.role))+"</small><b>"+esc(p.name)+'</b><span class="mono">'+esc(officeMail(p))+'</span></div><div class="flcid"><small>Temporary password</small><b class="mono" id="tp_val" style="user-select:all">'+esc(res.password)+"</b></div></div>"+
      '<p class="tiny muted" style="margin:0"><b>Shown once.</b> Write it down or tell the person now — it is not kept anywhere you can look it up. At their next log-in the desk asks them to choose their own password.</p>',
      async()=>true,"Done — I have noted it");
    const c=$("#modal").querySelector("[data-mclose]");if(c)c.hidden=true;
  };
  const rl=document.getElementById("u_resetlogin");
  if(rl)rl.onclick=async()=>{
    if(!await ask({title:"Reset the login of "+p.name+"?",body:"User ID "+p.loginId+". Their password is removed. They will search their name and set a new password under “Set up broker login”.\n\nTheir bookings are not affected.",ok:"Reset login",danger:true}))return;
    rl.disabled=true;rl.textContent="Resetting…";
    const res=await brokerReset(p);
    if(!res.ok){rl.disabled=false;rl.textContent="Reset login";toast(res.msg);return;}
    closeModal();toast("Login reset — "+p.name+" can now set a new password under “Set up broker login”.");
  };
  const btypeSel=document.getElementById("u_btype");
  if(btypeSel)btypeSel.addEventListener("change",()=>{const w=document.getElementById("u_underwrap");if(w)w.hidden=btypeSel.value!=="agent";});
  liveCheck("u_phone",chkMobileOpt);liveCheck("u_email",chkEmail);
  if(p&&can.setup()&&p.id!==S.me.id&&!lockRole&&!office){
    const f=$("#modal").querySelector("footer"),del=document.createElement("button");
    del.className="btn danger";del.textContent="Delete user";del.style.marginRight="auto";
    del.onclick=()=>deletePerson(p.id);f.insertBefore(del,f.firstChild);
  }
}
/* An office account fills in its own name and mobile, and changes its log-in e-mail and password (Sales Documentation and
   Billing & Collection cannot open Setup → Users). The user group stays with the Owner. */
function mMyDetails(){
  const p=S.me;if(!officeLogin(p))return;
  const st=officePwState(p);
  modal("My details",
    '<div class="loginrow"><div><small>User group</small><b>'+esc(ROLE_N(p.role))+'</b></div><div><small>Password</small>'+
      (st==="default"?'<span class="chip">Default — please change it</span>':st==="temp"?'<span class="chip">Temporary</span>':'<span class="chip ok">Your own</span>')+"</div></div>"+
    NAMEF("me",p)+
    '<div class="two">'+F("me_mail","Log-in email",'type="email" inputmode="email" autocapitalize="off" autocomplete="username" value="'+esc(officeMail(p))+'"')+
      F("me_phone","Mobile",'inputmode="tel" placeholder="0917 123 4567" value="'+esc(p.phone||"")+'"')+"</div>"+
    '<p class="tiny muted" style="margin:0">Your name is what others see on bookings, receipts and the activity log. Change the email to your own any time — from then on you log in with the new one.</p>'+
    '<details id="me_pwbox"'+(st==="default"?" open":"")+'><summary class="tiny" style="cursor:pointer;color:var(--brand-2);font-weight:600">Change my password</summary>'+
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:10px"><div class="two">'+
      F("me_p1","New password",'type="password" autocomplete="new-password" placeholder="At least 8 characters"')+
      F("me_p2","Type it again",'type="password" autocomplete="new-password"')+"</div>"+
      '<p class="tiny muted" style="margin:0">Leave both empty to keep your current password.</p></div></details>',
    async()=>{
      const nm=nameFrom("me",p),mail=emailOk(val("me_mail")),p1=$("#me_p1").value,p2=$("#me_p2").value;
      if(!nm){toast("Last name and first name are required.");return false;}
      fieldErr("me_phone",chkMobileOpt(val("me_phone")));fieldErr("me_mail",mail?"":(val("me_mail")?EMAIL_MSG:"You need an email to log in."));
      fieldErr("me_p1",p1&&(p1.length<8||p1.length>72)?"Use 8 to 72 characters.":(!p1&&p2?"Type the new password here too.":""));
      fieldErr("me_p2",p1&&p1.length>=8&&p2!==p1?"The two passwords are not the same.":"");
      const bad=document.querySelector("#modal .field.invalid input");
      if(bad){const d=$("#me_pwbox");if(d&&d.contains(bad))d.open=true;bad.focus();toast("Please fix the highlighted fields.");return false;}
      const btn=$("#m_save");btn.disabled=true;btn.textContent="Saving…";
      const stop=m=>{btn.disabled=false;btn.textContent="Save";toast(m);return false;};
      const before=officeMail(p);let loginEmail=before;
      if(mail!==before){const r=await officeSetLoginEmail(p,mail);if(!r.ok){fieldErr("me_mail",r.msg);return stop(r.msg);}loginEmail=r.email;}
      if(p1){const r=await officeSetPassword(p,p1);if(!r.ok){fieldErr("me_p1",r.msg);const d=$("#me_pwbox");if(d)d.open=true;return stop(r.msg);}}
      const phone=val("me_phone")?phMobile(val("me_phone")):"";
      if(!await save("people/"+p.id,Object.assign({},nm,{phone,email:loginEmail,loginEmail})))return stop("Couldn't save your details.");
      const moved=loginEmail!==before;
      toast(p1&&moved?"Saved — next time log in with "+loginEmail+" and your new password.":p1?"Saved — your new password works from now on.":moved?"Saved — next time log in with "+loginEmail+".":"Your details are saved.");
      return true;
    });
  liveCheck("me_phone",chkMobileOpt);liveCheck("me_mail",chkEmail);
}
/* ---------- broker renewal ---------- */
function renewChecklistHTML(p,office){
  const list=renewList(p),pr=renewProgress(p);
  const box=(k,step,on,enabled,label,at,by)=>'<label class="tick'+(on?" on":"")+(enabled?"":" off")+'"'+(office&&on&&at?' title="'+esc(label+" "+fmtDate(at)+(by?" by "+by:""))+'"':"")+">"+
    '<input type="checkbox"'+(office?' data-rntick="'+esc(p.id)+"|"+k+"|"+step+'"':"")+(on?" checked":"")+(enabled?"":" disabled")+">"+
    "<span>"+label+(on&&at?"<small>"+fmtShort(at)+(office&&by?" · "+esc(String(by).split(" ")[0]):"")+"</small>":"")+"</span></label>";
  const rows=list.map(([k,n])=>{
    const q=renewOf(p,k),st=baReqStep(q);
    const chip=st==="verified"?'<span class="chip ok">✓ Verified</span>':st==="accepted"?'<span class="chip warn">Accepted · for verification</span>':st==="submitted"?'<span class="chip warn">Submitted</span>':'<span class="chip idle">Not submitted</span>';
    return '<div class="req"><div><div class="rn">'+esc(n)+(k==="prc"?' <span class="tiny muted">(expired or no validity date on file)</span>':"")+'</div>'+
      (k==="prc"&&office&&can.brokerRecv()?'<label class="tiny" style="display:flex;gap:6px;align-items:center;margin-top:3px;font-weight:400"><input type="checkbox" data-rnprc="'+esc(p.id)+'" style="width:auto"> Still valid — not needed</label>':"")+
      '</div><div class="row" style="gap:6px;flex-wrap:wrap">'+chip+'<span class="ticks">'+
        box(k,"submitted",!!q.sAt,office&&can.brokerRecv()&&!q.vAt,"Submitted",q.sAt,q.sBy)+
        box(k,"accepted",!!q.aAt,office&&can.brokerRecv()&&!q.vAt,"Accepted",q.aAt,q.aBy)+
        box(k,"verified",!!q.vAt,office&&can.verify()&&!!q.aAt,"Verified",q.vAt,q.vBy)+"</span></div></div>";
  }).join("");
  const prcNote=prcStillValid(p)?'<div class="req"><div><div class="rn" style="color:var(--ink-3)">PRC ID</div><div class="rm"><span>Not needed — '+
    (prcValidTill(p)&&prcValidTill(p)>=today()?"still valid until "+esc(fmtDate(prcValidTill(p))):"marked still valid by the office")+"</span></div></div>"+
    (office&&can.brokerRecv()&&p.renewal&&p.renewal.prcOk===true?'<label class="tiny" style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" data-rnprc="'+esc(p.id)+'" checked style="width:auto"> Still valid — not needed</label>':'<span class="chip ok">Not needed</span>')+"</div>":"";
  const pct=pr.total?Math.round(pr.verified/pr.total*100):0;
  return '<div class="bareqs'+(office?"":" pub")+'"><div class="bahead"><b>Bring for renewal</b><span>'+pr.verified+" of "+pr.total+' verified</span><div class="bartrack"><div class="bar" style="width:'+pct+'%"></div></div></div>'+rows+prcNote+
    '<div class="req"><div><div class="rn" style="color:var(--ink-3)">BIR Certificate · Service Invoice</div><div class="rm"><span>Not needed for renewal</span></div></div><span class="chip ok">Not needed</span></div></div>';
}
function mRenewal(id){
  const p=personOf(id);if(!p||p.btype==="agent")return;   // agents renew with their broker
  const office=can.office()&&ROLE()!=="cashier",mine=!!S.me&&S.me.id===id;
  if(!office&&!mine)return;
  const exp=accredExpiry(p),left=accredDaysLeft(p),pr=renewProgress(p),complete=pr.total>0&&pr.verified===pr.total;
  const until=addYears(today(),RENEW_YEARS),canRenew=office&&can.setup();
  const status=!exp?"No validity date on file yet.":left<0?"Expired on "+fmtDate(exp)+".":"Valid until "+fmtDate(exp)+" · "+(left===0?"today is the last day":left===1?"1 day left":left+" days left")+".";
  const keep=$("#modal [data-renewal]")?($("#modal .mbody")||{}).scrollTop:0;
  modal(office?"Renewal — "+p.name:"Renew your accreditation",
    '<div data-renewal="'+esc(id)+'" style="display:flex;flex-direction:column;gap:12px">'+
    '<div class="loginrow"><div><small>Broker</small><b>'+esc(p.name)+"</b></div>"+(p.loginId?'<div><small>User ID</small><b class="mono">'+esc(p.loginId)+"</b></div>":"")+
      '<div><small>Account</small><b style="font-size:13.5px;color:'+(left!==null&&left<0?"var(--bad)":"inherit")+'">'+esc(status)+"</b></div></div>"+
    (mine?'<p class="tiny" style="margin:0">Bring these personally to the HausTalk office'+(exp&&left>=0?" before <b>"+esc(fmtDate(exp))+"</b>":"")+'. The office ticks each one as it is received, accepted and verified. Once everything is verified, your account is renewed for <b>one year</b>.</p>'
      :'<p class="tiny muted" style="margin:0">Administration or Sales Documentation ticks Submitted and Accepted as the documents come in; Sales Documentation ticks Verified. When all are verified, Owner or Administration renews the account for one year (until '+esc(fmtDate(until))+").</p>")+
    renewChecklistHTML(p,office)+
    ((p.renewHistory||[]).length?'<p class="tiny muted" style="margin:0">Last renewed '+esc(fmtDate(p.renewHistory[p.renewHistory.length-1].on))+" by "+esc(p.renewHistory[p.renewHistory.length-1].by||"the office")+".</p>":"")+
    "</div>",
    async()=>{
      if(!canRenew)return true;
      if(!complete&&!await ask({title:"Renew "+p.name+" anyway?",body:"Not every renewal requirement is verified yet ("+pr.verified+" of "+pr.total+").\n\nThe account is renewed until "+fmtDate(until)+".",ok:"Renew anyway"}))return false;
      return await renewBroker(p);
    },canRenew?"Renew until "+fmtDate(until):"Close");
  $("#modal").classList.add("widemodal");
  if(!canRenew){const c=$("#modal").querySelector("[data-mclose]");if(c)c.remove();}
  else if(!complete){const b=$("#m_save");if(b){b.classList.remove("primary");b.title="Not every requirement is verified yet";}}
  if(keep)$("#modal .mbody").scrollTop=keep;
}
async function setRenewReq(id,key,step,on){
  const p=personOf(id);if(!p)return false;
  const next=baApplyStep(renewOf(p,key),step,on,(S.me&&S.me.name)||"");
  if(!next){toast("This requirement has to be ticked Accepted before it can be verified.");return false;}
  return await save("people/"+id,{renewal:{reqs:{[key]:next}}});
}
async function renewBroker(p){
  const until=addYears(today(),RENEW_YEARS),clear={};
  // bookings that waited while the account had ended: add the days on hold to their documents deadline
  const ended=accredExpiry(p),held=0;   // bookings no longer wait while an account has ended, so there are no days on hold to add
  if(held>0)for(const s of activeSales().filter(x=>x.brokerId===p.id||((personOf(x.brokerId)||{}).underBrokerId===p.id&&(personOf(x.brokerId)||{}).btype==="agent"))){
    if(s.phase!=="paid")continue;const dl=phaseDeadline(s);if(!dl)continue;const due=phDate(dl);if(due<ended)continue;
    const to=addDays(due,held);
    await save("sales/"+s.id,{override:{paid:to},overrideLog:(s.overrideLog||[]).concat([{phase:"paid",at:new Date().toISOString(),by:S.me.id,to,note:"On hold "+held+" day"+(held===1?"":"s")+" while the broker's account was being renewed"}])});
  }
  RENEW_REQS.forEach(([k])=>{clear[k]={sAt:"",sBy:"",aAt:"",aBy:"",vAt:"",vBy:""};});   // the checklist starts empty for the next renewal
  const ok=await save("people/"+p.id,{accred:{expiry:until,renewedAt:today(),renewedBy:S.me.name,status:accredStatus(p)==="suspended"?"suspended":"accredited"},
    renewal:{reqs:clear,prcOk:false},renewHistory:(p.renewHistory||[]).concat([{on:today(),until,by:S.me.name}])});
  if(ok)toast(p.name+" is renewed — valid until "+fmtDate(until)+".");
  return ok;
}
/* Office: every broker whose renewal is under way or due (Documents page and Brokers page). */
function mRenewalList(){
  const list=S.people.filter(p=>p.role==="broker"&&p.active!==false&&(renewalStarted(p)||renewalDue(p)))
    .sort((a,b)=>(renewToVerify(b)-renewToVerify(a))||(renewProgress(b).submitted-renewProgress(a).submitted)||((accredDaysLeft(a)||0)-(accredDaysLeft(b)||0))||a.name.localeCompare(b.name));
  modal("Broker renewals",
    '<p class="tiny muted" style="margin:0 0 10px">Brokers whose account ends within '+RENEW_DUE_DAYS+' days, has ended, or whose renewal documents have started coming in. Click a broker to tick their documents.</p>'+
    (list.length?'<div class="tblwrap"><table><thead><tr><th>Broker</th><th>Account</th><th>Renewal</th></tr></thead><tbody>'+list.map(p=>{const pr=renewProgress(p),left=accredDaysLeft(p),tv=renewToVerify(p);
      return '<tr class="clickable" data-renew="'+esc(p.id)+'"><td><b>'+esc(p.name)+'</b><div class="tiny muted">'+(p.loginId?'<span class="mono">'+esc(p.loginId)+"</span> · ":"")+esc(p.agency||"")+"</div></td><td>"+
        (left===null?'<span class="chip idle">No date</span>':left<0?'<span class="chip bad">Expired '+esc(fmtShort(accredExpiry(p)))+"</span>":'<span class="chip warn">'+(left===0?"Ends today":left+" day"+(left===1?"":"s")+" left")+"</span>")+"</td><td>"+
        '<span class="chip '+(pr.verified===pr.total?"ok":pr.submitted?"warn":"idle")+'">'+pr.verified+" of "+pr.total+" verified</span>"+(tv?' <span class="chip warn">'+tv+" to verify</span>":"")+"</td></tr>";}).join("")+"</tbody></table></div>"
      :'<p class="tiny muted" style="margin:0">No renewals due or under way.</p>'),
    async()=>true,"Close");
  $("#modal").classList.add("widemodal");const c=$("#modal").querySelector("[data-mclose]");if(c)c.remove();
}
const AGENT_LIMIT=5;
const myAgents=()=>S.people.filter(p=>p.btype==="agent"&&p.underBrokerId===S.me.id);
/* A broker manages their own agents (up to AGENT_LIMIT) — name, mobile, email and PIN, all required. Not the commission. Role changes, accreditation
   details and removal stay with Administration, who encodes the rest once the agent's paperwork is in. */
function mAgent(id){
  const p=id?personOf(id):null;
  if(p&&(p.btype!=="agent"||p.underBrokerId!==S.me.id))return;   // a broker only ever touches their own agents
  if(!p&&myAgents().length>=AGENT_LIMIT){toast("You can have up to "+AGENT_LIMIT+" agents. Ask Administration to add more.");return;}
  /* Every agent logs in with a User ID (HTA-0001 …) given automatically, and a temporary password the broker types here. The agent
     chooses their own password at the first log-in. Editing: name, mobile, email; Reset password gives a new temporary one. */
  const hasLogin=!!(p&&p.loginId),needPw=!hasLogin;
  const idShown=hasLogin?p.loginId:nextAgentId();
  const pwFields=(lbl)=>'<div class="two">'+F("ag_p1",lbl,'type="password" autocomplete="new-password" placeholder="At least 8 characters"')+F("ag_p2","Type it again",'type="password" autocomplete="new-password"')+"</div>"+
    '<label class="flshow tiny"><input type="checkbox" id="ag_show"> Show the password</label>';
  modal(p?"Edit "+p.name:"Add an agent",
    '<div class="loginrow"><div><small>User ID</small><b class="mono">'+esc(idShown)+'</b></div><div class="tiny muted" style="max-width:340px">'+
      (hasLogin?(p.mustChangePassword===true?"Still on the temporary password — the agent chooses their own at the first log-in.":"The agent has chosen their own password.")
        :"Given automatically when you save, for the records. The agent signs in with their email.")+"</div>"+
      (hasLogin?'<button class="btn sm" type="button" id="ag_resetbtn">Reset password</button>':"")+"</div>"+
    NAMEF("ag",p)+
    '<div class="two">'+F("ag_phone","Mobile",'inputmode="tel" placeholder="0917 123 4567" value="'+esc(p&&p.phone||"")+'"')+F("ag_email","Email",'type="email" autocapitalize="off" placeholder="name@example.com" value="'+esc(p&&p.email||"")+'"')+"</div>"+
    (needPw?pwFields("Temporary password"):'<div id="ag_pwwrap" hidden>'+pwFields("New temporary password")+"</div>")+
    '<p class="tiny muted" style="margin:0">'+(needPw?"All fields are required. The agent signs in with the email above and this temporary password — at their first sign-in they must change it. ":"")+
      (showComm()?"The agent's commission is set by HausTalk, not here. ":"")+"Administration encodes their accreditation details once the paperwork is received at the office.</p>",
    async()=>{
      const nm=nameFrom("ag",p),n=nm?nm.name:"",phone=val("ag_phone"),mail=val("ag_email");
      const pwOn=needPw||!$("#ag_pwwrap").hidden,p1=pwOn?$("#ag_p1").value:"",p2=pwOn?$("#ag_p2").value:"";
      fieldErr("ag_phone",chkMobile(phone));
      fieldErr("ag_email",!mail?"Email is required.":chkEmail(mail)||(S.people.some(x=>x.id!==(p&&p.id)&&[x.email,x.recordEmail,x.loginEmail].some(e=>String(e||"").trim().toLowerCase()===String(mail).trim().toLowerCase()))?"This email is already used by another account — each person signs in with their own email.":""));
      if(pwOn){fieldErr("ag_p1",!p1?"A temporary password is required.":p1.length<8||p1.length>72?"Use 8 to 72 characters.":"");fieldErr("ag_p2",p1.length>=8&&p2!==p1?"The two passwords are not the same.":"");}
      const bad=document.querySelector("#modal .field.invalid input");
      if(bad){bad.focus();toast("Please fill in all the fields.");return false;}
      const btn=$("#m_save");btn.disabled=true;btn.textContent="Saving…";const stop=m=>{btn.disabled=false;btn.textContent="Save";toast(m);return false;};
      const info=Object.assign({},nm,{phone:phMobile(phone),email:emailOk(mail)});
      if(!hasLogin){   // a new agent, or one added before logins existed: the database gives the User ID and the login
        const r=await agentCreate(info,p1,p?p.id:null);if(!r.ok)return stop(r.msg);
        agentDone(n,r.loginId,"added",info.email);return false;}
      if(!(await save("people/"+p.id,info)))return stop("Couldn't save the agent.");
      if(pwOn){const r=await agentResetPassword(p,p1);if(!r.ok)return stop(r.msg);agentDone(n,p.loginId,"reset",info.email);return false;}
      toast("Saved.");return true;
    });
  const show=$("#ag_show");if(show)show.onchange=()=>["ag_p1","ag_p2"].forEach(i=>{const e=document.getElementById(i);if(e)e.type=show.checked?"text":"password";});
  const rb=document.getElementById("ag_resetbtn");if(rb)rb.onclick=()=>{const w=$("#ag_pwwrap");w.hidden=false;rb.hidden=true;$("#ag_p1").focus();};
  // while typing: wrong formats are shown when leaving a box; "required" only after Save was pressed (then cleared as they type)
  const keepReq=(id,check,msg)=>v=>{if(String(v).trim())return check(v);
    const f=document.getElementById(id),w=f&&f.closest(".field");return w&&w.classList.contains("invalid")?msg:"";};
  nameLive("ag");
  liveCheck("ag_phone",keepReq("ag_phone",chkMobileOpt,"Mobile number is required."));
  liveCheck("ag_email",keepReq("ag_email",chkEmail,"Email is required."));
  liveCheck("ag_p1",keepReq("ag_p1",v=>String(v).length<8?"Use at least 8 characters.":"","A temporary password is required."));
}
/* After adding an agent or resetting their password: what to hand over. The password is the one the broker just typed (not shown again). */
function agentDone(name,loginId,what,mail){
  modal(what==="added"?"Agent added":"Password reset",
    '<div class="flcard"><div><small>Agent · '+esc(loginId)+'</small><b>'+esc(name)+'</b></div><div class="flcid"><small>Signs in with</small><b class="mono" style="font-size:13px">'+esc(mail||"their email")+"</b></div></div>"+
    '<p class="tiny" style="margin:0">Give <b>'+esc(name.split(" ")[0])+"</b> the temporary password you just typed. They sign in on the HausTalk Sales Desk log-in page with this email and must choose their own password before the desk opens.</p>",
    async()=>true,"Done");
  const c=$("#modal").querySelector("[data-mclose]");if(c)c.remove();
}
/* One application, from Brokers & Agents → Applications: details, the requirements checklist, and Approve / Dismiss while pending. */
function mBrokerApp(id){
  const a=brokerApps().find(x=>x.id===id);if(!a)return;
  const pending=a.status==="pending",pr=baProgress(a),keep=$("#modal [data-bapp1]")?($("#modal .mbody")||{}).scrollTop:0;
  const st={pending:'<span class="chip warn">Pending</span>',approved:'<span class="chip ok">Approved</span>',dismissed:'<span class="chip idle">Dismissed</span>'}[a.status]||"";
  const made=S.people.find(p=>p.appId===a.id);
  modal("Application — "+a.name,
    '<div data-bapp1="'+esc(a.id)+'" style="display:flex;flex-direction:column;gap:12px">'+
    '<div class="loginrow"><div><small>Applicant</small><b>'+esc(a.name)+'</b></div><div><small>Mobile</small><b class="mono" style="font-size:13.5px">'+esc(a.mobile)+"</b></div>"+
      (a.email?'<div><small>Email</small><b style="font-size:13.5px">'+esc(a.email)+"</b></div>":"")+(a.code?'<div><small>Application code</small><b class="mono" style="font-size:13.5px">'+esc(a.code)+"</b></div>":"")+'<div><small>Status</small>'+st+"</div></div>"+
    '<p class="tiny muted" style="margin:0">'+(a.btype==="corp"?"Corporation / Partnership":"Individual / Sole Proprietor")+(a.biz?" · "+esc(a.biz):"")+" · applied "+esc(fmtDate(a.at))+(a.note?" · “"+esc(a.note)+"”":"")+"</p>"+
    '<p class="tiny" style="margin:0"><a href="#" data-act="brokerform" data-app="'+esc(a.id)+'">Download the Accreditation Form pre-filled with these details (PDF) &rarr;</a></p>'+
    baChecklistHTML(a,true)+
    (made?'<p class="tiny" style="margin:0">Now an accredited broker: <a href="#" data-person="'+esc(made.id)+'"><b>'+esc(made.name)+"</b> · "+esc(made.loginId||"")+"</a></p>":"")+
    (pending&&can.setup()?'<div class="row" style="gap:8px"><button class="btn sm primary" data-bapp="'+esc(a.id)+'|approve">Approve — give a User ID</button><button class="btn sm ghost" data-bapp="'+esc(a.id)+'|dismiss">Dismiss</button>'+
      (pr.verified<pr.total?'<span class="tiny muted">'+(pr.total-pr.verified)+" requirement"+(pr.total-pr.verified===1?"":"s")+" not verified yet</span>":"")+"</div>":"")+
    "</div>",async()=>true,"Close");
  $("#modal").classList.add("widemodal");const c=$("#modal").querySelector("[data-mclose]");if(c)c.remove();
  if(keep)$("#modal .mbody").scrollTop=keep;
}
/* Administration reviews pending leads from the gate's apply form: Approve opens Add Person prefilled, Dismiss drops it. */
let baOpen=null;   // which application is expanded in the dialog (kept across re-renders)
function mBrokerApps(){
  const apps=brokerApps().filter(a=>a.status==="pending");
  if(baOpen!==""&&!apps.some(a=>a.id===baOpen))baOpen=apps.length===1?apps[0].id:null;   // one application: show it opened ("" = closed on purpose)
  const keepScroll=$("#modal [data-bapps]")?($("#modal .mbody")||{}).scrollTop:0;
  modal("Broker applications",
    '<div data-bapps="1"><p class="tiny" style="margin:0 0 10px"><a href="#" data-act="brokerform">Download the blank accreditation form (PDF) &rarr;</a></p>'+
    (apps.length?apps.map(a=>{const pr=baProgress(a),isOpen=a.id===baOpen;
      return '<div class="baapp'+(isOpen?" open":"")+'"><button type="button" class="baapph" data-baopen="'+esc(a.id)+'" aria-expanded="'+isOpen+'"><span><b>'+esc(a.name)+'</b><small>'+esc(a.mobile)+(a.email?" · "+esc(a.email):"")+(a.biz?" · "+esc(a.biz):"")+" · "+(a.btype==="corp"?"Corporation/Partnership":"Individual")+" · applied "+esc(fmtShort(a.at))+"</small></span>"+
        '<span class="chip '+(pr.verified===pr.total?"ok":pr.submitted?"warn":"idle")+'">'+pr.verified+" of "+pr.total+" verified</span></button>"+
      (isOpen?(a.note?'<div class="tiny" style="padding:0 14px 8px">'+esc(a.note)+"</div>":"")+
        '<div class="tiny" style="padding:0 14px 8px"><a href="#" data-act="brokerform" data-app="'+esc(a.id)+'">Pre-filled Accreditation Form (PDF) &rarr;</a></div>'+baChecklistHTML(a,true)+
        (can.setup()?'<div class="row" style="gap:8px;padding:10px 14px 12px"><button class="btn sm primary" data-bapp="'+a.id+'|approve">Approve</button><button class="btn sm ghost" data-bapp="'+a.id+'|dismiss">Dismiss</button>'+
          (pr.verified<pr.total?'<span class="tiny muted">'+(pr.total-pr.verified)+" requirement"+(pr.total-pr.verified===1?"":"s")+" not verified yet</span>":"")+"</div>":""):"")+"</div>";}).join("")
      :'<p class="tiny muted" style="margin:0">No pending applications.</p>')+
    '<p class="tiny muted" style="margin:10px 0 0">The applicant sees this under <i>Check your status</i> on the log-in page. Sales Documentation (or Administration) marks each uploaded file OK or Needs fixing — the applicant sees the note and uploads again. When all are OK the applicant is told to bring the originals: then Submitted and Accepted, and Sales Documentation ticks Verified.</p></div>',
    async()=>true,"Close");
  $("#modal").classList.add("widemodal");
  const f=$("#modal").querySelector("footer"),cancel=f&&f.querySelector("[data-mclose]");if(cancel)cancel.remove();
  if(keepScroll)$("#modal .mbody").scrollTop=keepScroll;
}
/* Approve opens Add person with the applicant's details; the application only becomes "approved" once that account is actually saved
   (cancelling the dialog leaves it pending). Dismiss marks it right away. */
async function handleBrokerApp(id,act){
  const app=brokerApps().find(a=>a.id===id);if(!app)return;
  if(act==="approve"){
    const pr=baProgress(app);
    if(pr.verified<pr.total&&!await ask({title:"Approve "+app.name+" anyway?",body:(pr.total-pr.verified)+" of "+pr.total+" requirements are not verified yet"+(pr.ok<pr.total?" ("+(pr.total-pr.ok)+" not checked online yet)":"")+".\n\nThey get the next broker User ID and an account valid for one year.",ok:"Approve anyway"}))return;
    if(pr.verified===pr.total&&!await ask({title:"Approve "+app.name+"?",body:"They become an accredited broker, with the next broker User ID and an account valid for one year.",ok:"Approve — give a User ID"}))return;
    const res=await approveBrokerApp(app);if(!res.ok){toast(res.msg);return;}
    modal("Broker approved",
      '<div class="flcard"><div><small>Accredited broker</small><b>'+esc(app.name)+"</b>"+(app.biz?"<span>"+esc(app.biz)+"</span>":"")+'</div><div class="flcid"><small>User ID</small><b class="mono">'+esc(res.loginId)+"</b></div></div>"+
      '<p class="tiny" style="margin:0">Valid until <b>'+esc(fmtDate(res.expiry))+'</b>. Tell '+esc(app.name.split(" ")[0])+' to open the HausTalk Sales Desk and use <b>Set up broker login</b>: they find their name and choose their password, then sign in with their email.</p>'+
      '<p class="tiny muted" style="margin:0">Their commission rate is not set yet — open their record to set it.</p>',
      async()=>{mPerson(res.personId);return false;},"Open their record");
    return;}
  if(!await ask({title:"Dismiss the application from "+app.name+"?",body:"They will see that it wasn't approved when they check their status.",ok:"Dismiss",danger:true}))return;
  if(!await setBrokerAppStatus(id,"dismissed"))return;
  if($("#modal [data-bapp1]")){closeModal();render();}else{closeModal();mBrokerApps();}
}
/* Administration removes a user (e.g. an old test account). A broker with live bookings must have them cancelled or reassigned first. */
async function deletePerson(id){
  const p=personOf(id);if(!p||!can.setup())return;
  if(ROLE()!=="owner"&&["owner","admin"].includes(p.role)){toast("Only Owner can delete an Owner or Administration account.");return;}
  const under=S.people.filter(x=>x.btype==="agent"&&x.underBrokerId===id);
  if(under.length){toast(p.name+" still has "+under.length+" agent"+(under.length===1?"":"s")+" ("+under.slice(0,3).map(x=>x.name).join(", ")+(under.length>3?"…":"")+") — move them under another broker or delete them first.");return;}
  if(officeLogin(p)){toast(p.name+" is one of the four office logins — rename it or reset its password instead of deleting it.");return;}
  const live=activeSales().filter(s=>s.brokerId===id);
  if(live.length){toast(p.name+" has "+live.length+" active booking"+(live.length===1?"":"s")+" — cancel them or assign another broker in each booking file first.");return;}
  const past=S.sales.filter(s=>s.brokerId===id).length;
  if(!await ask({title:"Delete "+p.name+"?",body:"They can no longer sign in."+(past?" Their "+past+" cancelled booking"+(past===1?"":"s")+" stay on file under their name.":"")+"\n\nThere is no undo.",ok:"Delete",danger:true}))return;
  if(isAgentId(p.loginId)){const res=await agentRemove(p);if(!res.ok){toast("Couldn't remove this agent's login — "+res.msg);return;}}
  else if(p.loginId&&p.activatedAt){const res=await brokerReset(p);if(!res.ok){toast("Couldn't remove this broker's login — "+res.msg);return;}}   // their password goes with the record
  try{
    await save("settings/main",{deleted:(RULES().deleted||[]).concat(["people/"+id])});
    await S.db.doc("people/"+id).delete();closeModal();toast(p.name+" deleted.");
  }catch(e){toast("Couldn't delete — "+((e&&e.code)||"unknown"));}
}

/* Lot card. Office users on a held lot go straight to the file; brokers see a read-only lot card if it's taken by someone else. */
function mLot(id){
  const l=byId(S.lots,id);if(!l)return;
  const st=lotState(l);
  if(st.sale){
    if(can.office()){openSale(st.sale.id);return;}
    mLotTaken(l,st);return;
  }
  const legacySold=!!st.legacy,unavailable=st.k==="unavailable"||legacySold,hl=Number(l.totalHL)>0;
  const notSet='<span class="muted" style="font-size:14px;font-weight:500">Not yet set</span>';
  modal(lotLabel(l)+" · "+((projOf(l)||{}).name||""),
    '<div class="row" style="gap:8px;flex-wrap:wrap">'+phaseChip(st.k,legacySold?"":l.legacyStatus)+(l.model?'<span class="chip brand">'+esc(l.model)+"</span>":"")+"</div>"+
    unitTiles(l)+
    (Number(l.planArea)>0?'<div class="tiny muted">Lot area and unit type are from the price list. The site plan drawing labels this lot <b>'+esc(l.planArea)+' sqm</b>.</div>':"")+
    (legacySold?'<div class="tiny muted">Sold per the price list, before this system tracked bookings — so there is no booking file for this unit.</div>'
      :unavailable?'<div class="tiny muted">'+(l.legacyStatus?esc(l.legacyStatus)+" per the price list — not for sale.":"This unit is not yet for sale. Administration opens it when it is ready.")+'</div>':"")+
    (can.setup()?'<details id="k_edit"><summary class="tiny" style="cursor:pointer;color:var(--brand-2);font-weight:600">Edit lot details (Administration)</summary>'+
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">'+
      '<div class="two">'+F("k_area","Area (sqm)",'inputmode="numeric" value="'+(l.areaSqm||0)+'"')+F("k_rate","Price per sqm",'inputmode="numeric" value="'+(l.pricePerSqm||0)+'"')+"</div>"+
      '<div class="two">'+F("k_model","House model",'value="'+esc(l.model||"")+'"')+SEL("k_status","Status",[["open","OPEN — for sale"],["unavailable","NOT YET FOR SALE (gray)"],["sold","SOLD — before this system (no booking file)"]],legacySold?"sold":unavailable?"unavailable":"open")+"</div>"+
      SEL("k_rfo","Ready for occupancy",[["0","No"],["1","Yes — RFO unit (orange on the plan)"]],l.rfo?"1":"0")+
      '<div class="tiny muted">These are the unit record itself — area, price, model and RFO flag — not a booking.</div>'+
      '<div><button class="btn sm" id="k_save">Save lot details</button></div></div></details>':""),
    async()=>true,"Close");
  const f=$("#modal").querySelector("footer");
  const cancelBtn=f&&f.querySelector("[data-mclose]");if(cancelBtn)cancelBtn.remove();
  const closeBtn=document.getElementById("m_save");if(closeBtn)closeBtn.className="btn";
  if(isOpenState(st.k)&&f&&(can.broker()||can.setup())){
    const b=document.createElement("button");b.className="btn primary";b.textContent="Reserve this unit";
    b.onclick=()=>{closeModal();mNewSale(l.id);};
    f.insertBefore(b,f.firstChild);
  }
  const ks=document.getElementById("k_save");
  if(ks)ks.onclick=async()=>{
    const a=num("k_area"),r=num("k_rate");
    // "sold" here is the price-list kind (no booking file): stored as unavailable + legacyStatus, cleared with "" when the unit is opened again.
    const ks2=val("k_status"),legacy=ks2==="sold"?"Sold":ks2==="unavailable"&&l.legacyStatus&&l.legacyStatus!=="Sold"?l.legacyStatus:"";
    if(await save("lots/"+l.id,{areaSqm:a,pricePerSqm:r,price:Math.round(a*r),model:val("k_model"),status:ks2==="open"?"open":"unavailable",legacyStatus:legacy,rfo:val("k_rfo")==="1"})){toast("Unit details saved.");closeModal();}
  };
}
/* The three numbers a broker needs about a unit: lot size, total price (house and lot where the price list has one) and the reservation fee. */
function unitTiles(l){
  const hl=Number(l.totalHL)>0,price=unitPrice(l);
  const t=(lbl,val,sub)=>'<div class="tile"><div class="lbl">'+lbl+'</div><div class="val" style="font-size:18px">'+val+"</div>"+(sub?'<div class="sub">'+sub+"</div>":"")+"</div>";
  return '<div class="tiles unittiles">'+
    t("Lot size",(l.areaSqm||0)+" <small>sqm</small>","")+
    t(hl?"Total house &amp; lot price":"Total price",price>0?peso(price):'<span class="muted" style="font-size:14px;font-weight:500">Not yet set</span>',hl?"":"lot only")+
    t("Reservation fee",peso(RULES().reservationFee),"paid when the unit is reserved")+"</div>";
}
function mLotTaken(l,st){
  const s=st.sale,ex=expiryInfo(s);
  const own=s.brokerId===S.me.id,ag=!own&&inTeam(s)?personOf(s.brokerId):null;
  modal(lotLabel(l)+" · "+((projOf(l)||{}).name||""),
    '<div class="row" style="gap:8px;flex-wrap:wrap">'+phaseChip(st.k)+(l.model?'<span class="chip brand">'+esc(l.model)+"</span>":"")+"</div>"+
    unitTiles(l)+
    (own?'<div class="tiny" style="background:var(--surface-3);border-radius:8px;padding:8px 11px"><b>Your reservation · '+esc(s.buyer&&s.buyer.name||"")+'</b> — '+esc(PH(s.phase).n)+(ex?' · <span style="color:var(--ph-reserved-ln)">due in '+hoursTxt(ex.hours)+'</span>':'')+'.</div>'
      :ag?'<div class="tiny" style="background:var(--surface-3);border-radius:8px;padding:8px 11px"><b>Your agent '+esc(ag.name)+"'s reservation · "+esc(s.buyer&&s.buyer.name||"")+"</b> — "+esc(PH(s.phase).n)+(ex?' · <span style="color:var(--ph-reserved-ln)">due in '+hoursTxt(ex.hours)+"</span>":"")+".</div>"
      :'<div class="tiny muted">This unit is already reserved by another buyer'+(ex&&!ex.noCancel?", with documents due in <b>"+hoursTxt(ex.hours)+"</b> ("+fmtDT(ex.due)+")":"")+'. It becomes available again only if that booking is cancelled.</div>'),
    async()=>true,"Close");
  const f=$("#modal").querySelector("footer");
  const cancelBtn=f&&f.querySelector("[data-mclose]");if(cancelBtn)cancelBtn.remove();
  const closeBtn=document.getElementById("m_save");if(closeBtn)closeBtn.className="btn";
  if(own&&f){const o=document.createElement("button");o.className="btn primary";o.textContent="Open file";o.onclick=()=>{closeModal();openSale(s.id);};f.insertBefore(o,f.firstChild);}
}
function mRules(){
  const r=RULES();
  modal("Booking rules",
    F("r_fee","Default reservation fee",'inputmode="numeric" value="'+r.reservationFee+'"')+
    '<div class="two">'+F("r_comp","Days to complete the documents (RESERVED AND PAID, from the Reserve Date)",'inputmode="numeric" value="'+r.complianceDays+'"')+F("r_remind","Reminder alert to Administration and the Owner on day",'inputmode="numeric" value="'+r.remindDays+'"')+"</div>"+
    '<div class="two">'+F("r_vdays","Expected days for Sales Documentation to verify (flagged after)",'inputmode="numeric" value="'+r.verificationDays+'"')+F("r_verify","Flag an accepted document not verified after (days)",'inputmode="numeric" value="'+r.verifyDays+'"')+"</div>"+
    '<p class="tiny muted" style="margin:0">DES-2 defaults: 21 days, reminder on day 18, verification within 5 days. Administration can still change the deadline or switch off the automatic cancellation on any booking from its file.</p>',
    async()=>{
      const fee=num("r_fee"),cd=num("r_comp"),rd=num("r_remind"),vdays=num("r_vdays"),vd=num("r_verify");
      fieldErr("r_fee",fee>0?"":"Enter the default fee.");
      fieldErr("r_comp",cd>=1&&cd<=180?"":"Enter 1–180 days.");fieldErr("r_remind",rd>=1&&rd<cd?"":"Must be before the last day ("+cd+").");
      fieldErr("r_vdays",vdays>=1&&vdays<=60?"":"Enter 1–60 days.");fieldErr("r_verify",vd>=1&&vd<=30?"":"Enter 1–30 days.");
      if(document.querySelector("#modal .field.invalid"))return false;
      const ok=await save("settings/main",{reservationFee:fee,complianceDays:cd,remindDays:rd,verificationDays:vdays,verifyDays:vd,graceDays:0,rulesV:2});
      if(ok)toast("Rules saved.");return ok;
    });
}
function mCancel(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  const l=lotOf(s);
  modal("Cancel this booking",
    '<p class="tiny" style="margin:0">'+lotLabel(l)+" goes back to open for sale. Payments and documents stay on file.</p>"+
    F("c_reason","Reason",'placeholder="Buyer backed out"'),
    async()=>{
      const ok=await forfeitSale(s,"Cancelled by Administration"+(val("c_reason")?" — "+val("c_reason"):""),S.me.id);
      if(ok)closeDrawer();
      return ok;
    },"Cancel booking");
}
function mCancelHold(){
  const s=byId(S.sales,S.openSale);if(!s||s.phase!=="reserved")return;
  const l=lotOf(s);
  modal("Cancel my reservation",
    '<p class="tiny" style="margin:0">Your reservation of '+lotLabel(l)+" for "+esc(s.buyer.name)+" is cancelled and the unit returns to open for sale.</p>",
    async()=>{const ok=await forfeitSale(s,"Reservation cancelled by the broker (buyer did not proceed)",S.me.id);if(ok)closeDrawer();return ok;},"Cancel reservation");
}
/* Administration override — DES-2: "it is possible for Admin to override the auto-cancel". */
function mOverride(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  const e=expiryInfo(s);if(!e)return;
  const cur=phDate(e.due);
  modal("Documents deadline · "+esc(s.buyer&&s.buyer.name||""),
    '<p class="tiny" style="margin:0">Current deadline <b>'+fmtDT(e.due)+"</b>"+(e.overridden?" (already changed)":"")+" — day "+daysSinceReserve(s)+" of "+RULES().complianceDays+".</p>"+
    F("o_date","New deadline",'type="date" value="'+cur+'"')+
    '<label class="field" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="o_nocancel"'+(s.noAutoCancel?" checked":"")+' style="width:auto"><span style="margin:0">Don\'t cancel this booking automatically — Administration follows it up</span></label>'+
    F("o_note","Reason",'placeholder="e.g. buyer travelling, documents promised next week"'),
    async()=>{
      const d=val("o_date"),nc=document.getElementById("o_nocancel").checked;
      fieldErr("o_date",d?"":"Pick a date.");if(!d)return false;
      const ov=Object.assign({},s.override||{});if(d!==cur)ov.paid=d;
      const log=((s.overrideLog)||[]).concat([{phase:s.phase,at:new Date().toISOString(),by:S.me.id,note:val("o_note"),to:ov.paid||"",noAutoCancel:nc}]);
      const ok=await save("sales/"+s.id,{override:ov,noAutoCancel:nc,overrideLog:log});
      if(ok)toast(nc?"Saved — this booking will not be cancelled automatically.":"Deadline saved.");return ok;
    },"Save");
}
/* Buyer's IDs: upload (broker or office) and view (office or the broker on the booking). */
function mUploadIds(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  modal("Upload the buyer's valid IDs",
    '<label class="field"><span>JPEG, PNG or PDF of the front of each valid ID</span><input type="file" id="u_ids" accept=".jpg,.jpeg,.jfif,.png,.webp,.pdf,image/jpeg,image/png,image/webp,image/*,application/pdf" multiple></label>',
    async()=>{
      let ids=[];try{ids=await readAttachments(document.getElementById("u_ids"));}catch(err){fieldErr("u_ids",err.message);return false;}
      if(!ids.length){fieldErr("u_ids","Pick at least one photo or PDF.");return false;}
      const ok=await saveSale(s,{buyerIds:(s.buyerIds||[]).concat(ids.map(a=>Object.assign(a,{by:S.me.id}))),idsCheck:{status:"",at:"",by:""}});   // new IDs: Administration checks them again
      if(ok)toast("IDs uploaded.");return ok;
    },"Upload");
}
function mViewIds(){
  const s=byId(S.sales,S.openSale);if(!s)return;
  const ids=s.buyerIds||[];
  modal("Buyer's valid IDs · "+esc(s.buyer&&s.buyer.name||""),
    ids.map(a=>(/^image\//.test(a.type)?'<img class="proofimg" src="'+a.data+'" alt="Buyer ID">':'<iframe class="proofpdf" src="'+a.data+'" title="Buyer ID (PDF)"></iframe>')+
      '<div class="tiny muted" style="margin:4px 0 10px">'+esc(a.name||"")+" · "+kb(a.size||0)+(a.at?" · uploaded "+fmtShort(dOnly(a.at)):"")+"</div>").join("")||'<div class="empty">No IDs uploaded yet.</div>',
    async()=>true,"Close");
  const f=$("#modal").querySelector("footer");const c=f&&f.querySelector("[data-mclose]");if(c)c.remove();
  document.querySelectorAll("#modal .proofimg").forEach(im=>im.onclick=()=>im.classList.toggle("zoom"));
}
/* Setup → Properties → Apply price list: bring the units already saved up to the loaded price list (prices, and open / sold / not yet for sale).
   Shows exactly what will change before anything is written. */
function mPriceList(){
  const projs=S.projects.filter(p=>geoLotDocs(p).length);
  if(!projs.length){toast("No property here has a price list.");return;}
  const pid=projs.find(p=>p.id===S.f.invProject)?S.f.invProject:projs[0].id;
  modal("Apply price list",
    SEL("pl_proj","Property",projs.map(p=>[p.id,p.name]),pid)+
    '<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input type="checkbox" id="pl_hold" checked style="width:auto;margin-top:3px"><span>Hold units that are not on the price list as NOT YET FOR SALE, until the office confirms them</span></label>'+
    '<div class="tiny" id="pl_sum" style="background:var(--surface-3);border-radius:8px;padding:10px 12px;line-height:1.6"></div>'+
    '<p class="tiny muted" style="margin:0">Units with an active booking keep their status; only their prices are updated. You can run this again at any time — it only writes what still differs.</p>',
    async()=>{
      const p=byId(S.projects,val("pl_proj")),hold=document.getElementById("pl_hold").checked;if(!p)return false;
      const plan=priceListPlan(p,hold);
      if(!plan.patches.length){toast(p.name+" already matches the price list.");return true;}
      const btn=document.getElementById("m_save"),sum=document.getElementById("pl_sum");
      if(btn){btn.disabled=true;btn.textContent="Applying…";}
      const res=await applyPriceList(p,hold,(d,t)=>{if(sum)sum.innerHTML="<b>Updating "+d+" of "+t+" units…</b> Keep this page open until it finishes.";});
      if(btn){btn.disabled=false;btn.textContent="Apply";}
      if(!res)return false;
      if(res.failed){toast("Stopped after "+res.done+" of "+plan.patches.length+" units ("+res.failed+"). Press Apply again to finish the rest.");upd();return false;}
      toast("Price list applied to "+res.done+" unit"+(res.done===1?"":"s")+" in "+p.name+".");return true;
    },"Apply");
  const upd=()=>{
    const p=byId(S.projects,val("pl_proj")),el=document.getElementById("pl_sum");if(!p||!el)return;
    const x=priceListPlan(p,document.getElementById("pl_hold").checked),row=(n,t)=>n?"<div><b>"+n+"</b> "+t+"</div>":"";
    el.innerHTML=x.patches.length
      ?"<div><b>"+x.patches.length+" of "+x.total+" units will change:</b></div>"+row(x.prices,p.plan==="whistlewood"?"get the price list's prices, lot area and unit type":"get new prices")+row(x.toSold,"become SOLD (sold before this system)")+row(x.toOpen,"become OPEN FOR SALE")+
        row(x.toNot,"become NOT YET FOR SALE")+row(x.toModel,"become NOT YET FOR SALE · Model Unit")+row(x.toHold,"are not on the price list and will be held as NOT YET FOR SALE")+
        (x.booked.length?'<div style="margin-top:6px;color:var(--bad)"><b>'+x.booked.length+" unit"+(x.booked.length===1?" has":"s have")+" an active booking but the price list says sold or not for sale</b> — status left as it is: "+x.booked.slice(0,12).map(l=>esc(lotLabel(l))).join(", ")+(x.booked.length>12?" and "+(x.booked.length-12)+" more":"")+". Check these against the list.</div>":"")+
        (!document.getElementById("pl_hold").checked&&x.unlisted?'<div class="muted">'+x.unlisted+" units are not on the price list and are left as they are.</div>":"")+
        (x.missing?'<div class="muted">'+x.missing+" units on the plan are not saved yet — load them from Inventory first.</div>":"")
      :"<b>"+esc(p.name)+" already matches the price list.</b> Nothing to change."+(x.booked.length?" "+x.booked.length+" booked unit"+(x.booked.length===1?" is":"s are")+" marked sold or not for sale on the list.":"");
  };
  document.getElementById("pl_proj").addEventListener("change",upd);document.getElementById("pl_hold").addEventListener("change",upd);upd();
}
/* One-time setup per property: turn blocks OPEN or UNAVAILABLE in bulk. */
function mOpenLots(){
  if(!S.projects.length){toast("Create a property first.");return;}
  const pid=S.f.invProject||S.projects[0].id;
  const blocksOf=p=>[...new Set(S.lots.filter(l=>l.projectId===p).map(l=>l.block))].sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true}));
  modal("Open / close units",
    SEL("o_proj","Property",S.projects.map(p=>[p.id,p.name]),pid)+
    '<div class="two">'+F("o_blocks","Blocks",'placeholder="all, or 1,2,5"')+SEL("o_status","Set to",[["open","OPEN — for sale (white)"],["rfo","OPEN · RFO — ready for occupancy (orange)"],["unavailable","NOT YET FOR SALE (gray)"]],"open")+"</div>"+
    '<div class="tiny muted" id="o_hint"></div>'+
    '<p class="tiny muted" style="margin:0">Only lots without an active reservation change, and units the price list marks Sold or Model Unit are left as they are. Blocks in this property: <span id="o_list"></span></p>',
    async()=>{
      const proj=val("o_proj"),spec=val("o_blocks").trim().toLowerCase(),status=val("o_status");
      const want=spec===""||spec==="all"?null:spec.split(",").map(x=>x.trim()).filter(Boolean);
      let n=0,kept=0;
      for(const l of S.lots){
        if(l.projectId!==proj)continue;if(want&&!want.includes(String(l.block).toLowerCase()))continue;
        if(lotState(l).sale)continue;
        if(l.status==="unavailable"&&l.legacyStatus){kept++;continue;}   // Sold / Model Unit per the price list: change those one by one from the unit card
        const patch=status==="unavailable"?{status:"unavailable"}:{status:"open",rfo:status==="rfo"};
        if(l.status===patch.status&&(patch.rfo==null||!!l.rfo===patch.rfo))continue;
        if(await save("lots/"+l.id,patch))n++;
      }
      toast(n+" lot"+(n===1?"":"s")+" set to "+status.toUpperCase()+"."+(kept?" "+kept+" sold or model unit"+(kept===1?"":"s")+" left as they are.":""));return true;
    },"Apply");
  const upd=()=>{const el=document.getElementById("o_list");if(el)el.textContent=blocksOf(val("o_proj")).join(", ")||"none";};
  document.getElementById("o_proj").addEventListener("change",upd);upd();
}
