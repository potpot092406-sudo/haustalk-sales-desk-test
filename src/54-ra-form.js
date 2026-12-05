/* ============================ Reservation Agreement (HausTalk, Inc. official wording and layout) ============================
   Three pages on 8.5 × 13 in, laid out like the Word original (Book Antiqua 9 pt). Types in what the booking knows:
   date, applicant, spouse or co-borrower, address, unit, lot area, house model, subdivision, reservation fee, total price,
   the broker who submits it, and the signatories' names in the notarial acknowledgement. Everything else stays blank. */
function raHTML(s){
  const l=lotOf(s)||{},p=projOf(s)||{},b=s.buyer||{},bk=personOf(s.brokerId)||{};
  const names=pafNames(b),full=n=>[n.first,n.middle,n.last,n.suffix].filter(Boolean).join(" ");
  const named=x=>x&&!/^\(.*\)$/.test(String(x).trim())?String(x):"";
  const applicant=full(names.principal)||named(b.name);
  const spouse=full(names.spouse)||named(b.spouse);
  const second=spouse||named(coBorrowerJoin(b));
  const amt=x=>Number(x)>0?Number(x).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
  const whole=x=>Number(x)>0?Math.floor(Number(x)).toLocaleString("en-PH"):"";
  const mdy=d=>{const m=String(d||"").match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[2]+"/"+m[3]+"/"+m[1]:"";};
  const U=(w,v,al)=>'<span class="ru" style="min-width:'+w+'px'+(al?";text-align:"+al:"")+'">'+(v?'<span class="fill">'+esc(String(v))+"</span>":"")+"</span>";
  const foot=n=>'<div class="rafoot">Page <b>'+n+"</b> of <b>3</b><br>Reservation Agreement</div>";
  const ref=s.code?'<div class="raref">'+esc(b.name||"")+" · "+esc((p.name||"")+" "+lotLabel(l))+" · Ref "+esc(s.code)+"</div>":"";
  const sigBox=(name,cap,role)=>'<div class="rasig"><div class="rasn">'+(name?'<span class="fill">'+esc(name)+"</span>":"")+'</div><div class="rasl"></div><i>'+cap+"</i><div>"+role+"</div></div>";

  const page1='<section class="pafpg rapg">'+
    "<h2>RESERVATION AGREEMENT</h2>"+
    '<div class="rameta">Date '+U(80,mdy(s.reserveDate||today()))+"<br>No. &nbsp;"+U(80,"")+"</div>"+
    '<p class="raintro">I, '+U(250,applicant)+" of legal age, single / married to "+U(240,spouse)+" Filipino/s, with residence and postal address at "+U(260,b.address)+
      " (the “Applicant”), hereby reserve to purchase from <b>HAUS TALK, INC</b>. (the “Developer”), a house and lot more particularly described as follows:</p>"+
    '<table class="ratbl">'+[["Block No.",l.block],["Lot No.",l.lot],["Lot Area",l.areaSqm?l.areaSqm+" sq.m.":""],["House Model",l.model],["Floor Area",""],["Subdivision",p.name]]
      .map(r=>"<tr><td>"+r[0]+"</td><td>"+(r[1]?'<span class="fill">'+esc(String(r[1]))+"</span>":"")+"</td></tr>").join("")+"</table>"+
    '<p class="raind">This reservation shall be subject to the following terms and conditions:</p>'+
    '<ol class="raol">'+
    "<li><p><b>Reservation Fee</b> - The following fee shall be paid upon the execution of this Agreement:<br>Reservation Fee amount: &nbsp;P"+U(90,whole(s.reservationFee),"right")+".00</p>"+
      "<p>The Reservation Fee is absolutely NON-REFUNDABLE AND NON-TRANSFERRABLE, provided that if the Applicant decides to purchase of the Property, the Reservation Fee shall form part of the Down Payment.</p>"+
      "<p>The Developer’s receipt of the Reservation Fee shall be without prejudice to its right to reject this Reservation or the Applicant, or otherwise modify the terms hereof following the completion of a credit investigation on the Applicant.</p></li>"+
    "<li><p><b>Consideration</b> – The Total Consideration for the Property is:</p>"+
      '<table class="ratbl in">'+[["Lot Price","PhP",""],["House Price","PhP",""],["Processing Fee","Php",""],["Total","PhP",amt(s.price)]]
        .map(r=>"<tr><td>"+r[0]+"</td><td>"+r[1]+(r[2]?' <span class="fill">'+esc(r[2])+"</span>":"")+"</td></tr>").join("")+"</table>"+
      "<p>The Total Consideration shall be payable as follows:</p>"+
      '<ol class="raal">'+
      "<li><span>(a)</span><p>Down Payment or Equity, starts thirty (30) days from the date hereof, and from which the Reservation Fee shall be deducted.</p></li>"+
      "<li><span>(b)</span><div><p>Equity Payments shall be paid in "+U(56,"")+" ("+U(24,"")+") equal monthly installments of PhP"+U(170,"")+", in accordance with the payment schedule hereto attached as <b><i>Annex “A”.</i></b></p>"+
        "<p>The Down Payment shall be covered by post-dated checks to be delivered by the Applicant to the Developer within fifteen (15) days from the execution of this Agreement or within such period directed by the Developer.</p></div></li>"+
      "<li><span>(c)</span><p>The remaining balance (which includes the consideration for the House Construction) may be financed in-house by the Developer or through housing loans from any bank or financial institution accredited by or acceptable to the Developer.</p></li>"+
      "<li><span>(d)</span><p>All payments shall be made on or before due dates without the necessity of prior notice or demand, otherwise, the Applicant shall be liable to pay penalty at the rate of 2.5% per month, without prejudice to the right of the Developer to cancel this Agreement and/or the purchase and sale of the Property.</p></li>"+
      "</ol></li>"+
    "<li><p><b>Documents Required</b> - Within fifteen (15) days from the execution of this Agreement, the Applicant shall submit to the Developer the following documents: <i>(If married, both Principal and SPOUSE/Co-borrower MUST submit):</i> (i) proof of income (latest Income Tax Return/Bank Statement/Certificate of Employment &amp; Compensation/ latest one-month Payslip); (ii) Latest Community Tax Certificate; (iii) any Government ID (eg. Passport, Driver’s License, SSS/GSIS/HDMF ID); (iv) Copy of TIN ID Card; (v) BIR Form 1904 with TIN verification; (vi) Marriage Contract (if married) or Birth Certificate (if single); (vii) Special Power of Attorney, duly notarized and authenticated by the Philippine consulate at the place of execution (for Overseas Workers or persons based abroad), if applicable; and (viii) such other documents as may be required by the Developer.</p>"+
      "<p>Any additional documents and/or information which may be required by the Developer shall be submitted by the Applicant within five (5) days from receipt of notice.</p></li>"+
    "</ol>"+foot(1)+"</section>";

  const page2='<section class="pafpg rapg">'+
    '<p class="racont">Within twenty-one (21) days from the date hereof, the Applicant and the Developer shall execute the Contract to Sell, all other contracts and documents related to the purchase and sale of the Property. Pending the execution of the CTS, this Agreement shall govern the contractual relationship of the parties. This notwithstanding, the Developer has the right to cancel and rescind the purchase and sale of the Property, for any reason whatsoever, by giving a written notice of its intention to do so and subject only to the full refund of all payments made by the Applicant, without interest.</p>'+
    '<ol class="raol" start="4">'+
    "<li><p><b>Replacement of Property</b> – In the event that the Property referred to above becomes unavailable for sale for whatever reason, the Applicant agrees that the Developer may replace the Property with another house and lot of equal area or value, within the same location, or at the option of the Developer, cancel the reservation and/or the purchase and sale of the Property, subject only to refund of all payments made by the Applicant, without interest.</p></li>"+
    "<li><p><b>Cancellation; Forfeiture of Reservation Fee and Downpayment</b> – This Agreement shall be deemed cancelled, for all intents and purposes, without need of demand and prior notice and court order, and the Reservation Fee and Down Payment paid (if any) shall be forfeited in favor of the Developer, as liquidated damages and penalty, if: (i) the Applicant fails to pay on the scheduled dates and all payments made as per Paragraph 2(a); or (ii) the Applicant, for any reason, decides to no longer continue with his/her purchase of the Property; or (iii) the Applicant fails to sign all contracts and pertinent documents within the prescribed period; or (iv) the Applicant fails to submit the documents enumerate in Paragraph 3 within the prescribed period, or submit other additional documents or information which may be required by the Developer.</p></li>"+
    "<li><p><b>Broker’s Representations</b> – The Developer shall not, in any way, be bound by nor be held liable for any representations or statements made by brokers and/or agents acting in connection with this transaction, unless the Developer grants written authority for said representation or warranty to be made.</p></li>"+
    "<li><p><b>Issuance of Official Receipts</b> – The Applicant shall provide the following information prior to issuance of all official receipts/sales invoice: (i) active contact number/s; (ii) active e-mail address; (iii) Tax Identification Number (TIN) ID; and (iv) BIR Form 1904 with TIN Verification.</p></li>"+
    "<li><p><b>Non-transferability</b> – The Applicant’s rights and obligations herein shall not be assigned to a third party without the written consent and approval of the Developer and subject to payment of applicable Transfer Fees imposed by the Developer. Any transfer made without the consent and approval of the Developer, is void and shall not be binding upon the Developer, and shall be a ground from the cancellation of this Agreement. The Applicant, however, acknowledges that the Developer may assign its rights and interest under this Agreement or in the Property at any time without need of notice to the Applicant.</p></li>"+
    "<li><p><b>Plans and Specifications of the Property</b> – The Applicant acknowledges and agrees that the Developer has the right to revise the architectural and floor plans and construction methodology of the Property at any time without need of Applicant’s consent; or that the area or technical description of the Property may change after the actual survey and/or finalization of the subdivision plans. In case of discrepancy in the area of the Property as a result thereof, the Applicant agrees to pay the corresponding increase in the purchase price of the Property, or in case of decrease in the area, the Developer shall adjust the purchase price corresponding to the decrease, or refund to the Applicant the corresponding payments made, as the case may be. Any adjustment in the purchase price as determined by the Developer shall be binding and conclusive upon the Applicant absent any manifest error in the re-computation or adjustment.</p></li>"+
    "<li><p><b>Consent to Electronic Notices and Correspondence</b> – The Applicant fully and voluntarily agrees to receive, by electronic means, any or all correspondence, information, forms, and other legally required notices and letters, and the same shall be valid and binding upon the Applicant, whether actually received or not, and shall be sufficient compliance with the requirements on notice under this Agreement and purchase and sale contracts, and under the law.</p></li>"+
    "<li><p><b>Consent to the Collection, Processing and Disclosure of Information</b> – The Applicant consents to the collection, use, storage, processing, retention and disclosure by the Developer of all the personal information that the Applicant may have provided to the Developer, including all documents that the Applicant may hereafter execute or submit, in connection with the purchase of the Property, specifically consenting to the disclosure by the Developer of all such information or documents to the Developer’s subsidiaries or affiliates, or to any banks, financial institutions and third party service utility providers, for purposes related to the purchase and sale of the Property and for the Applicant’s ownership, use and enjoyment of the Property.</p></li>"+
    "</ol>"+
    '<p class="raind">Signed this '+U(150,"")+" in "+U(190,"")+".</p>"+
    '<div class="rasigs">'+sigBox(applicant,"(Signature over Printed Name)","Applicant")+sigBox(second,"(Signature over Printed Name)","Spouse/Co-Borrower")+"</div>"+
    foot(2)+"</section>";

  const page3='<section class="pafpg rapg">'+
    '<div class="rasigs top"><div class="rasig"><div class="racap">Submitted by:</div><div class="rasn">'+(bk.name?'<span class="fill">'+esc(bk.name)+"</span>":"")+'</div><div class="rasl"></div><i>(Signature over Printed Name)</i><div>Sales Agent/Broker-Realty</div>'+(bk.agency?'<div class="fill sm">'+esc(bk.agency)+"</div>":"")+"</div>"+
      '<div class="rasig"><div class="racap">Reservation Accepted by:</div><div style="margin-top:12px">HAUS TALK, INC.<br>By:</div><div class="rasn"></div><div class="rasl"></div><i>(Signature over Printed Name)</i><div class="rasn sm"></div><div class="rasl"></div><i>(Position)</i></div></div>'+
    '<h3 class="raack">A C K N O W L E D G E M E N T</h3>'+
    '<p class="raind0">REPUBLIC OF THE PHILIPPINES }<br>'+U(160,"")+"] S.S.</p>"+
    '<p class="raind0"><b>BEFORE ME,</b> this '+U(26,"")+" day of "+U(100,"")+", in "+U(110,"")+", City personally appeared:</p>"+
    '<table class="ranot"><tr><th>Name</th><th>Valid Identification</th><th>Date</th><th>Place Issued</th></tr>'+
      [applicant,second].map(n=>"<tr><td>"+(n?'<span class="fill">'+esc(n)+"</span>":"")+"</td><td></td><td></td><td></td></tr>").join("")+"</table>"+
    '<p class="raind0 just">known to me and to me known to be the same persons who executed the foregoing Reservation Agreement, which consists of three (3) pages, including this page, which is signed by the parties herein, and they acknowledged to me that the same is their free and voluntary act and deed, as well as that of the corporation represented herein.</p>'+
    '<p class="raind0" style="margin-top:22px"><b>WITNESS MY HAND AND SEAL</b>, on the date and at the place first written above.</p>'+
    '<p class="raind0">Doc. No.'+U(46,"")+";<br>Page No."+U(46,"")+";<br>Book No."+U(40,"")+";<br>Series of "+U(40,"")+".</p>"+
    ref+foot(3)+"</section>";
  return {title:"Reservation Agreement — "+(b.name||""),html:'<div class="paf ragree">'+page1+page2+page3+"</div>"};
}
