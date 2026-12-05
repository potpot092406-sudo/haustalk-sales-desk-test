/* ============================ Quotation Sheet (HausTalk, Inc. official layout) ============================
   One page, 8.5 × 13 in. Types in what the booking file knows (buyer, date, financing, unit, lot area, contract price,
   reservation fee, preparer); the price breakdown, down payment and payment schedule are left for the broker to fill in. */
function qsHTML(s){
  const l=lotOf(s)||{},p=projOf(s)||{},b=s.buyer||{},bk=personOf(s.brokerId)||{};
  const pn=pafNames(b).principal,principal=[pn.first,pn.middle,pn.last,pn.suffix].filter(Boolean).join(" ")||b.name||"";
  const amt=x=>Number(x)>0?Number(x).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
  const mdy=d=>{const m=String(d||"").match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[2]+"/"+m[3]+"/"+m[1]:"";};
  /* a blank line of a given width, with the value typed on it when known */
  const U=(w,v,al)=>'<span class="qu" style="width:'+w+'px'+(al?";text-align:"+al:"")+'">'+(v!=null&&v!==""?'<span class="fill">'+esc(String(v))+"</span>":"")+"</span>";
  const P=(v)=>'<span class="qp">₱ '+U(170,v,"right")+"</span>";
  const box=on=>'<span class="qbox">'+(on?"✓":"")+"</span>";
  const lotAmt=l.pricePerSqm>0&&l.areaSqm?l.pricePerSqm*l.areaSqm:0;
  const row=(label,right)=>'<div class="qrow"><span>'+label+"</span>"+(right||"")+"</div>";
  const sched=Array.from({length:5}).map(()=>'<div class="qrow qsch"><span>'+U(104)+" month (Date: "+U(104)+")</span>"+P("")+"</div>").join("");
  const html='<section class="pafpg qspg">'+
    '<div class="qslogo">HausTalk, Inc.</div><div class="qsaddr">Unit 701 Orient Square Bldg., F. Ortigas Jr. Road, Ortigas Center, Pasig City</div>'+
    '<h2 class="qsttl">QUOTATION SHEET</h2>'+
    '<div class="qsec"><b>A.</b><b>GENERAL INFORMATION:</b></div><div class="qbody">'+
      '<div class="qrow"><span>Name of Principal Buyer '+U(270,principal)+"</span><span>Date "+U(110,mdy(today()))+"</span></div>"+
      '<div class="qline">Financing: &nbsp;'+box(s.terms==="bank")+" Bank &nbsp; &nbsp; "+box(s.terms==="pagibig")+" PAG-IBIG Fund &nbsp; &nbsp; "+box(s.terms==="inhouse")+" In-house"+(s.terms==="cash"?' &nbsp; &nbsp; <span class="fill">(Cash / spot)</span>':"")+"</div>"+
      '<div class="qline">Project Name: '+U(240,p.name)+" &nbsp;Blk. No.: "+U(70,l.block)+" &nbsp;Lot No.: "+U(76,l.lot)+"</div>"+
      row("Lot Area: "+U(100,l.areaSqm||"")+" sq.m. &nbsp;₱ "+U(100,amt(l.pricePerSqm)),P(amt(lotAmt)))+
      row("House Area: "+U(88,"")+" sq.m. &nbsp;₱ "+U(100,""),P(""))+
      row("Total House &amp; Lot Price",P(""))+
      row("Processing Fee (VAT inc.)",P(""))+
      row("Total Contract Price",P(amt(s.price)))+
      '<div class="qgap"></div>'+
      row("Total Down payment ( "+U(40,"")+" %)",P(""))+
      row("Balance ( "+U(40,"")+" %)",P(""))+
    "</div>"+
    '<div class="qsec"><b>B.</b><b>PAYMENT SCHEME:</b></div><div class="qbody">'+
      row("Reservation Fee",P(amt(s.reservationFee)))+
      row("NET Down payment",P(""))+
      '<div class="qline">No. of months:</div><div class="qgap"></div><div class="qsched">'+sched+"</div>"+
    "</div>"+
    '<div class="qsec"><b>C.</b><b>IN-HOUSE FINANCING:</b></div>'+
    '<p class="qpara">In the case of in-house financing, the outstanding balance shall be payable over a period of ten (10) years at an interest rate of '+U(34)+" % per annum. The buyer shall issue "+U(34)+" post-dated checks for the monthly amortization of ₱ "+U(130)+".</p>"+
    '<div class="qsec"><b>D.</b><b>OTHER PROVISIONS:</b></div><ol class="qol">'+
      "<li>The processing fee shall cover costs necessary for the performance of the Project, such as but not limited to: costs of building permit, occupancy permit, any such other administrative costs and expenses mandated by the pertinent government agencies and/or private institutions, including banks and financial institutions.</li>"+
      "<li>In the event that the approved loan amount is lower than the amount applied for, the buyer shall be required to settle the deficiency on or before the completion of the unit.</li>"+
      "<li>The spot cash and spot down payment discount shall apply only if payment is made within thirty (30) days from the date of reservation.</li>"+
      "<li>The reservation is valid for thirty (30) days from the date of reservation payment and is non-refundable.</li>"+
      "<li>The down payment starts thirty (30) days from the reservation date and is non-refundable.</li>"+
      "<li>A verified TIN is required from the buyer for the issuance of Official Receipts.</li>"+
      "<li>An active email address and current contact numbers must be provided by the buyer.</li>"+
      "<li>The buyer is required to issue twelve (12) post-dated checks before the start of the house construction.</li>"+
      "<li>Monthly amortization shall commence thirty (30) days after the completion of the house.</li>"+
      "<li>All improvements, permanent or otherwise, aesthetic, recreational or otherwise, including but not limited to extension, renovation, modification, alteration, installation, and similar undertakings, shall be with prior consent of and exclusively or solely contracted with <b>HTI</b>.</li>"+
    "</ol>"+
    '<div class="qsigs"><div><b>CONFORME:</b><div class="qsn">'+(principal?'<span class="fill">'+esc(principal)+"</span>":"")+'</div><div class="qsl"></div>Buyer</div>'+
      '<div><b>PREPARED BY:</b><div class="qsn">'+(bk.name?'<span class="fill">'+esc(bk.name)+"</span>":"")+'</div><div class="qsl"></div>'+(bk.agency?esc(bk.agency):"")+"</div></div>"+
    (s.code?'<div class="qsref">'+esc(b.name||"")+" · "+esc((p.name||"")+" "+lotLabel(l))+" · Ref "+esc(s.code)+"</div>":"")+
    "</section>";
  return {title:"Quotation Sheet — "+(b.name||""),html:'<div class="paf qsheet">'+html+"</div>"};
}
