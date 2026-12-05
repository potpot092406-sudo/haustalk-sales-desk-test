/* ============================ Purchase Application Form (HausTalk, Inc. official layout) ============================
   Three pages, 8.5 × 13 in (long bond), laid out like HausTalk's printed PAF, one Co-Borrower slot. Details already in
   the booking file are typed in; everything else is left blank for the buyer to complete by hand and sign. */
const PAF_PARTICLES=["de","del","dela","della","delos","de los","de la","san","santa","sta.","sto.","van","von","di","da","du","le","la","los","mc","mac"];
const PAF_SUFFIX=/^(jr\.?|sr\.?|ii|iii|iv|v)$/i;
/* Split a name typed as one line into last / first / middle / suffix.
   "Dela Cruz, Juan P." → last "Dela Cruz"; "Juan & Maria Dela Cruz" → principal Juan, spouse Maria, both Dela Cruz. */
function pafSplitName(full){
  const out={last:"",first:"",middle:"",suffix:""};let n=String(full||"").trim().replace(/\s+/g," ");if(!n)return out;
  if(n.includes(",")){const [l,...r]=n.split(",");out.last=l.trim();let rest=r.join(",").trim().split(" ");
    if(rest.length>1&&PAF_SUFFIX.test(rest[rest.length-1]))out.suffix=rest.pop();out.first=rest.join(" ");return out;}
  let t=n.split(" ");
  if(t.length>1&&PAF_SUFFIX.test(t[t.length-1]))out.suffix=t.pop();
  if(t.length===1){out.first=t[0];return out;}
  let i=t.length-1;   // surname = last word plus any particles before it (Dela Cruz, De los Santos, San Juan)
  while(i>1&&PAF_PARTICLES.includes(t[i-1].toLowerCase()))i--;
  if(i>1&&PAF_PARTICLES.includes((t[i-2]+" "+t[i-1]).toLowerCase()))i-=2;
  out.last=t.slice(i).join(" ");out.first=t.slice(0,i).join(" ");
  return out;
}
/* The booking's buyer field may hold a couple ("Juan & Maria Dela Cruz"). Returns {principal, spouse} name parts. */
function pafNames(b){
  const parts=String(b.name||"").split(/\s*&\s*|\s+and\s+/i).filter(Boolean);
  const spRaw=/^\(.*\)$/.test(String(b.spouse||"").trim())?"":b.spouse;   // "(spouse)" is a placeholder, not a name
  let principal=pafSplitName(parts[0]||""),spouse=pafSplitName(spRaw||"");
  if(parts.length>1){const second=pafSplitName(parts[1]);
    if(!principal.last){principal.last=second.last;}             // "Juan & Maria Dela Cruz": Juan shares the surname
    if(!spRaw)spouse=second.first&&second.last?second:{last:principal.last,first:parts[1],middle:"",suffix:""};}
  ["last","first","middle","suffix"].forEach(k=>{const v=b[k+"Name"];if(v)principal[k]=v;});   // explicit fields win, if a later build stores them
  return {principal,spouse};
}
function pafHTML(s){
  const l=lotOf(s)||{},p=projOf(s)||{},b=s.buyer||{},bk=personOf(s.brokerId)||{};
  const V=x=>x==null||x===""?"":'<span class="fill">'+esc(String(x))+"</span>";
  const mdy=d=>{if(!d)return"";const m=String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[2]+"/"+m[3]+"/"+m[1]:String(d);};
  const rd=(label,on)=>'<span class="rd'+(on?" on":"")+'"><i></i>'+label+"</span>";
  const chk=(label,on)=>'<span class="ck">'+(on?"<b>✓</b>":"__")+label+"</span>";
  const blank=(w)=>'<span class="bl" style="width:'+(w||70)+'px"></span>';
  /* one table row; cells = [colspan, html, class] — classes: b (boxed), lb (bold label), it (italic sub-label), l (left-aligned) */
  const R=(cls,cells)=>'<tr class="'+cls+'">'+cells.map(c=>'<td colspan="'+c[0]+'" class="'+(c[2]||"")+'">'+(c[1]||"")+"</td>").join("")+"</tr>";
  const BAR=t=>'<tr class="bar"><td colspan="8">'+esc(t)+"</td></tr>";
  const SUB=t=>'<tr class="subbar"><td colspan="8">'+esc(t)+"</td></tr>";
  const GAP='<tr class="gap"><td colspan="8"></td></tr>';
  const names=pafNames(b),P=names.principal,SP=names.spouse;
  const cob=pafSplitName(b.coBorrower),cob2=pafSplitName(b.coBorrower2),aif=pafSplitName(b.aif);
  const nameRows=(n)=>R("bx",[[2,V(n.last),"b"],[3,V(n.first),"b"],[2,V(n.middle),"b"],[1,V(n.suffix),"b"]])+
    R("it",[[2,"Last Name"],[3,"First Name"],[2,"Middle Name"],[1,"Suffix"]]);
  const idRows=(d)=>R("lb",[[1,"Date of Birth"],[1,"Place of Birth"],[1,"Civil Status"],[2,"TIN"],[1,"Gender"],[2,"Citizenship"]])+
    R("bx",[[1,V(d.dob),"b"],[1,"","b"],[1,V(d.civil),"b"],[2,V(d.tin),"b"],[1,"","b"],[2,"","b"]])+R("it tiny",[[1,"(MM/DD/YR)","l"],[7,""]]);
  const cityRows=()=>R("bx",[[2,"","b"],[2,"","b"],[2,"","b"],[2,"","b"]])+R("it",[[2,"City/Municipality"],[2,"Province"],[2,"Zip Code"],[2,"Country"]]);
  const residence='<div class="resi">'+chk("Owned")+chk("Rented")+chk("Living w/ relatives")+"</div>";
  const kind=b.borrowerType||"";
  const incomeType=(on)=>R("bx",[[5,'<div class="rds">'+rd("Employed",on==="local")+rd("Self-employed",false)+rd("Business/Proprietor",on==="business")+rd("OFW",on==="ofw_land")+rd("Seafarer",on==="ofw_sea")+"</div>","b l"],[3,"IndustryType: "+blank(120),"b l"]]);
  const officeRows=()=>R("lb",[[2,"Office Tel. No."],[6,"Office Address / Business Address"]])+
    R("bx",[[2,"","b"],[4,"","b"],[2,"","b"]])+R("it",[[2,"Country + Area Code + Number"],[4,"Unit/Building, Street, Village"],[2,"Barangay"]])+cityRows();
  const selfEmp='Gross : ₱ '+blank(56)+' &nbsp; Net of Tax: ₱ '+blank(56);

  const page1='<section class="pafpg">'+
    '<div class="pafhd"><div class="logo"><div class="lg">HausTalk, Inc.</div><div class="tag">Where your stories begin.</div></div>'+
      '<div class="photo">PRINCIPAL<br>1 x 1 ID Picture</div><h1>PURCHASE APPLICATION FORM</h1></div>'+
    '<table class="paft">'+PAF_COLS()+
    R("bx",[[3,'<b>PROCESSED AT:</b> &nbsp;'+rd("Head Office")+rd("Site Office"),"b l"],[1,""],[2,"<b>PAF No.</b>","b l"],[1,'<b>Date</b>',"r"],[1,V(mdy(today())),"b"]])+
    R("it tiny",[[3,""],[1,""],[2,s.code?"Booking ref "+esc(s.code):"","l"],[1,""],[1,"(MM/DD/YR)"]])+
    BAR("PROPERTY INFORMATION")+
    R("lb",[[2,"Project Name"],[1,"Location"],[1,""],[4,"House/Unit Classification"]])+
    R("bx",[[2,V(p.name),"b"],[1,V(p.location),"b"],[1,""],[4,'<div class="rds">'+rd("Single Attached")+rd("Townhouse")+rd("<em>Others (Specify)</em>")+blank(70)+"</div>","l"]])+
    R("lb",[[1,"Phase"],[1,"Block / Building"],[1,"Lot / Unit"],[1,""],[2,"Unit Type"],[2,"Area Size <i>(in sqm)</i>"]])+
    R("bx",[[1,V(l.phase),"b"],[1,V(l.block),"b"],[1,V(l.lot),"b"],[1,""],[2,'<div class="rds c">'+rd("2-BR")+rd("3-BR")+"</div>"],[2,'Lot Area: '+(l.areaSqm?V(l.areaSqm):blank(34))+' &nbsp;Floor Area: '+blank(34)]])+
    BAR("PRINCIPAL BUYER'S INFORMATION")+GAP+
    nameRows(P)+idRows({dob:mdy(b.birth),civil:b.civil,tin:b.tin})+
    R("lb",[[5,"Home Address (Preferred Mailing Address)","l"],[3,"Current Residence is (check one below):"]])+
    R("bx",[[4,V(b.address),"b l"],[1,"","b"],[3,residence,"b"]])+R("it",[[4,"Unit/House, Street, Village"],[1,"Barangay"],[3,""]])+
    cityRows()+
    R("lb",[[2,"Primary Email Address","l"],[2,"Secondary Email Address","l"],[1,""],[3,"Social Media account <i>(FB Name or Link)</i>","l"]])+
    R("bx",[[2,V(b.email),"b l"],[2,"","b"],[1,""],[3,"","b"]])+
    R("lb",[[4,"Primary Contact Numbers","l"],[1,""],[3,"Best Time and Day To Call","l"]])+
    R("bx",[[2,"","b"],[2,V(b.phone),"b"],[1,""],[1,"","b"],[2,"","b"]])+R("it",[[2,"Area Code + Landline Number"],[2,"Mobile Number"],[1,""],[1,"Convenient Time"],[2,"Convenient Day"]])+
    SUB("PRINCIPAL BUYER'S INCOME INFORMATION")+incomeType(kind)+
    R("lb",[[3,"Employer / Business Name"],[2,"Title/Position"],[2,"Department/Field"],[1,"Tenure (yrs)"]])+
    R("bx",[[3,V(b.employer),"b l"],[2,"","b"],[2,"","b"],[1,"","b"]])+
    officeRows()+
    R("lb",[[1,"Rank/Level"],[1,"Monthly Basic Rate"],[1,"Other Earnings"],[2,"Gross Monthly Income"],[3,"Monthly Income <i>(Self-employed)</i>"]])+
    R("bx",[[1,"","b"],[1,"₱","b l"],[1,"₱","b l"],[2,"₱","b l"],[3,selfEmp,"b l"]])+
    R("lb",[[8,"IF BUSINESS PARTNERSHIP / CORPORATION:"]])+
    R("lb",[[1,"Rank/Level","l"],[2,"Position/Job Title"],[2,"Department/Field"],[3,"Type of Industry / Line of Business"]])+
    R("bx",[[1,"","b"],[2,"","b"],[2,"","b"],[3,"","b"]])+
    officeRows()+
    R("lb",[[1,"No. of Years"],[1,"TIN"],[1,"DTI Registration No."],[2,"SEC Registration No."],[3,"Gross Income <i>(Business)</i>"]])+
    R("bx",[[1,"","b"],[1,"","b"],[1,"","b"],[2,"","b"],[3,'Annual : ₱ '+blank(56)+' &nbsp; Monthly: ₱ '+blank(56),"b l"]])+
    BAR("SPOUSE'S INFORMATION")+GAP+
    nameRows(SP)+idRows({})+
    R("bx",[[2,"<b>Contact Number:</b>","b l"],[3,"<b>Email Address:</b>","b l"],[3,"No. of Children: "+blank(26)+" &nbsp; No. of Dependents: "+blank(26),"b l"]])+
    "</table></section>";

  const page2='<section class="pafpg">'+
    '<table class="paft">'+PAF_COLS()+
    BAR("CO-BORROWER'S INFORMATION")+GAP+
    nameRows(cob)+idRows({})+
    R("lb",[[5,"Home Address (Preferred Mailing Address)","l"],[3,"Current Residence is (check one below):"]])+
    R("bx",[[4,"","b"],[1,"","b"],[3,residence,"b"]])+R("it",[[4,"Unit/House, Street, Village"],[1,"Barangay"],[3,"Home Ownership"]])+
    cityRows()+
    R("lb",[[2,"Primary Email Address","l"],[2,"Secondary Email Address","l"],[1,""],[3,"Best Time and Day to Call","l"]])+
    R("bx",[[2,"","b"],[2,"","b"],[1,""],[3,"","b"]])+
    R("lb",[[2,"Mobile Number","l"],[2,"Landline Number","l"],[1,""],[3,"Relationship to Principal Borrower","l"]])+
    R("bx",[[2,"","b"],[2,"","b"],[1,""],[3,"","b"]])+
    SUB("CO-BORROWER'S INCOME INFORMATION")+incomeType("")+
    R("lb",[[3,"Employer Name / Business Name"],[2,"Title/Position"],[2,"Department/Field"],[1,"Tenure (yrs)"]])+
    R("bx",[[3,"","b"],[2,"","b"],[2,"","b"],[1,"","b"]])+
    officeRows()+
    R("lb",[[1,"Rank/Level"],[1,"Monthly Basic Rate"],[1,"Allowances"],[2,"Gross Monthly Income"],[3,"Monthly Income <i>(Self-employed)</i>"]])+
    R("bx",[[1,"","b"],[1,"₱","b l"],[1,"₱","b l"],[2,"₱","b l"],[3,selfEmp,"b l"]])+
    "</table></section>";

  const page3='<section class="pafpg">'+
    '<table class="paft">'+PAF_COLS()+
    BAR("SPECIAL POWER OF ATTY / ATTORNEY-IN-FACT INFORMATION")+GAP+
    nameRows(aif)+idRows({})+
    R("lb",[[8,"Permanent Home Address"]])+
    R("bx",[[4,"","b"],[4,"","b"]])+R("it",[[4,"Unit/House, Street, Village"],[4,"Barangay"]])+
    cityRows()+
    R("lb",[[1,"Date of Birth","l"],[3,"Primary Email Address"],[1,""],[3,"Best Day and Time to Call","l"]])+
    R("bx",[[1,"","b"],[3,"","b"],[1,""],[3,"","b"]])+
    R("lb",[[4,"Primary Contact Number","l"],[1,""],[3,"Relationship to Principal Borrower","l"]])+
    R("bx",[[2,"","b"],[2,"","b"],[1,""],[3,"","b"]])+R("it",[[2,"Mobile Number/s"],[2,"Landline Number"],[4,""]])+
    R("lb",[[8,"PRINCIPAL BUYER'S CHARACTER REFERENCE"]])+
    R("bx",[[2,"","b"],[3,"","b"],[2,"","b"],[1,"","b"]])+R("it",[[2,"Last Name"],[3,"First Name"],[2,"Middle Name"],[1,"Suffix"]])+
    R("lb",[[2,"Relationship to Principal Buyer"],[2,"Contact Numbers"],[2,"Primary Email Address"],[2,"Secondary Email Address"]])+
    R("bx",[[2,"","b"],[1,"","b"],[1,"","b"],[2,"","b"],[2,"","b"]])+R("it",[[2,""],[1,"Mobile Number"],[1,"Direct Line"],[4,""]])+
    '<tr class="cert"><td colspan="8">By executing this Purchase Agreement Form, I/We certify the truthfulness of all information and are voluntarily sharing my/our personal information and consent to its collection, use, storage, sharing, as expressly provided above, and all other forms of processing in connection with the subject purchase application and agreement, and related sales and marketing activities of the Seller, as well as such other collateral services indicated herein.</td></tr>'+
    '<tr class="sigrow"><td colspan="2"><div class="sl"></div>Principal Buyer\'s Signature</td><td colspan="2"><div class="sl"></div>Spouse\'s Signature</td><td colspan="2"><div class="sl"></div>Co-Borrower\'s Signature</td><td colspan="2"><div class="sl"></div>Atty-in-Fact\'s Signature</td></tr>'+
    BAR("BROKER / SALES AGENT INFORMATION")+
    R("lb",[[2,"Seller's Full Name"],[2,"Seller's Signature"],[1,"Seller Code"],[2,"Realty Name"],[1,"Broker's Full Name","nw"]])+
    R("bx",[[2,V(bk.name),"b"],[2,"","b"],[1,V(bk.code),"b"],[2,V(bk.agency),"b"],[1,"","b"]])+
    R("bx",[[4,"<b>Email Address:</b> "+(bk.email?V(bk.email):blank(110))+" &nbsp; <b>Contact No.:</b> "+(bk.phone?V(bk.phone):blank(80)),"b l"],[4,"<b>Email Address:</b> "+blank(110)+" &nbsp; <b>Contact No.:</b> "+blank(80),"b l"]])+
    '<tr class="ip"><td colspan="8">This form is part of Haus Talk Inc.\'s intellectual property, all rights reserved and not for unauthorized distribution.</td></tr>'+
    "</table>"+
    '<div class="pafft">Haus Talk, Inc., Unit 701 Orient Square Building, F. Ortigas Jr. Ave., Ortigas Center, Pasig City<br>Tel. Nos. (02) 86348712, 8635-9398, 8636-6929 &nbsp; &nbsp; Official Website: www.haustalk.com.ph</div>'+
    "</section>";

  // Extra page, not part of HausTalk's printed PAF — printed only when the booking has a second co-borrower, kept off the original 3 pages.
  const page4='<section class="pafpg">'+
    '<table class="paft">'+PAF_COLS()+
    BAR("CO-BORROWER 2'S INFORMATION")+GAP+
    nameRows(cob2)+idRows({})+
    R("lb",[[5,"Home Address (Preferred Mailing Address)","l"],[3,"Current Residence is (check one below):"]])+
    R("bx",[[4,"","b"],[1,"","b"],[3,residence,"b"]])+R("it",[[4,"Unit/House, Street, Village"],[1,"Barangay"],[3,"Home Ownership"]])+
    cityRows()+
    R("lb",[[2,"Primary Email Address","l"],[2,"Secondary Email Address","l"],[1,""],[3,"Best Time and Day to Call","l"]])+
    R("bx",[[2,"","b"],[2,"","b"],[1,""],[3,"","b"]])+
    R("lb",[[2,"Mobile Number","l"],[2,"Landline Number","l"],[1,""],[3,"Relationship to Principal Borrower","l"]])+
    R("bx",[[2,"","b"],[2,"","b"],[1,""],[3,"","b"]])+
    SUB("CO-BORROWER 2'S INCOME INFORMATION")+incomeType("")+
    R("lb",[[3,"Employer Name / Business Name"],[2,"Title/Position"],[2,"Department/Field"],[1,"Tenure (yrs)"]])+
    R("bx",[[3,"","b"],[2,"","b"],[2,"","b"],[1,"","b"]])+
    officeRows()+
    R("lb",[[1,"Rank/Level"],[1,"Monthly Basic Rate"],[1,"Allowances"],[2,"Gross Monthly Income"],[3,"Monthly Income <i>(Self-employed)</i>"]])+
    R("bx",[[1,"","b"],[1,"₱","b l"],[1,"₱","b l"],[2,"₱","b l"],[3,selfEmp,"b l"]])+
    '<tr class="sigrow"><td colspan="2"><div class="sl"></div>Co-Borrower 2\'s Signature</td><td colspan="6"></td></tr>'+
    "</table></section>";
  return {title:"Purchase Application Form — "+(b.name||""),html:'<div class="paf">'+page1+page2+page3+(String(b.coBorrower2||"").trim()?page4:"")+"</div>"};
}
/* Shared column grid of the HausTalk form (eight columns, measured from the original). */
function PAF_COLS(){return "<colgroup>"+[13.2,15.1,14.9,11,11.9,11.2,11.2,11.5].map(w=>'<col style="width:'+w+'%">').join("")+"</colgroup>";}
