/* ============================ modals ============================ */
function modal(title,bodyHTML,onSave,saveLabel){
  const m=$("#modal");
  m.innerHTML="<header><h3>"+esc(title)+'</h3></header><div class="mbody">'+bodyHTML+
    '</div><footer><button class="btn" data-mclose="1">Cancel</button><button class="btn primary" id="m_save">'+esc(saveLabel||"Save")+"</button></footer>";
  m.classList.remove("widemodal");m.classList.add("on");$("#scrim").classList.add("on");
  $("#m_save").onclick=async()=>{const ok=await onSave();if(ok!==false)closeModal();};
  const first=m.querySelector("input,select,textarea");if(first)first.focus();
}
function closeModal(){$("#modal").classList.remove("on");if(!S.openSale)$("#scrim").classList.remove("on");}
/* A yes/no question in the desk's own style instead of the browser's confirm box. It sits above whatever dialog or booking file is
   open and leaves it as it is. Resolves true for the main button, false for Cancel, Esc or a tap outside.
   o: {title, body (text; a blank line starts a new paragraph), ok, cancel (false: a notice with one button), danger} */
function ask(o){
  return new Promise(resolve=>{
    const prev=document.activeElement;
    const w=document.createElement("div");w.className="askwrap";
    const paras=String(o.body||"").split(/\n\s*\n/).map(t=>t.trim()).filter(Boolean);
    w.innerHTML='<div class="askbox" role="alertdialog" aria-modal="true" aria-labelledby="ask_t"><h3 id="ask_t">'+esc(o.title||"Are you sure?")+"</h3>"+
      paras.map(t=>"<p>"+esc(t)+"</p>").join("")+
      '<div class="askbtns">'+(o.cancel===false?"":'<button type="button" class="btn" data-ask="0">'+esc(o.cancel||"Cancel")+'</button>')+
      '<button type="button" class="btn '+(o.danger?"dangerfill":"primary")+'" data-ask="1">'+esc(o.ok||"OK")+"</button></div></div>";
    let closed=false;
    const done=v=>{if(closed)return;closed=true;document.removeEventListener("keydown",key,true);w.classList.remove("on");
      setTimeout(()=>w.remove(),160);try{if(prev&&prev.focus&&document.contains(prev))prev.focus();}catch(e){}resolve(v);};
    const key=e=>{if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();done(false);}};
    w.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("[data-ask]");if(b)done(b.dataset.ask==="1");else if(e.target===w)done(false);});
    document.addEventListener("keydown",key,true);
    document.body.appendChild(w);requestAnimationFrame(()=>w.classList.add("on"));
    const fb=w.querySelector(o.danger?'[data-ask="0"]':'[data-ask="1"]');if(fb)fb.focus();   // a delete or dismiss never happens on a stray Enter
  });
}
const F=(id,label,attrs)=>'<label class="field"><span>'+esc(label)+"</span><input id=\""+id+'" '+(attrs||"")+"></label>";
/* Names are asked as Last name · First name · Middle name · Suffix (the order of HausTalk's printed forms). The parts are stored
   (lastName, firstName, middleName, suffix) and `name` is composed for lists as "First M. Last Suffix". A record from before has only
   `name`: it is split to fill the boxes, and left exactly as it was unless the boxes are changed. */
function nameParts(rec){
  if(rec&&(rec.lastName||rec.firstName))return {last:rec.lastName||"",first:rec.firstName||"",middle:rec.middleName||"",suffix:rec.suffix||""};
  const s=pafSplitName(rec&&rec.name||"");
  const t=String(s.first||"").split(" ");   // "Carmela D." → first "Carmela", middle "D."
  if(t.length>1&&/^[A-Za-zÑñ]\.?$/.test(t[t.length-1])){s.middle=t.pop();s.first=t.join(" ");}
  return {last:s.last||"",first:s.first||"",middle:s.middle||"",suffix:s.suffix||""};
}
const nameCompose=(n)=>{const mi=n.middle?(n.middle.trim().length<=2?n.middle.trim().replace(/\.?$/,"."):n.middle.trim()[0].toUpperCase()+"."):"";
  return [n.first,mi,n.last,n.suffix].map(x=>String(x||"").trim()).filter(Boolean).join(" ");};
function NAMEF(px,rec,caption){
  const n=nameParts(rec);
  return '<div class="namegrid" data-name0="'+esc(JSON.stringify(n))+'">'+(caption?'<div class="namecap">'+esc(caption)+"</div>":"")+
    F(px+"_last","Last name",'autocomplete="family-name" autocapitalize="words" value="'+esc(n.last)+'"')+F(px+"_first","First name",'autocomplete="given-name" autocapitalize="words" value="'+esc(n.first)+'"')+
    F(px+"_mid","Middle name",'autocomplete="additional-name" autocapitalize="words" placeholder="optional" value="'+esc(n.middle)+'"')+
    F(px+"_suf","Suffix",'placeholder="Jr., III" value="'+esc(n.suffix)+'"')+"</div>";
}
/* {name, lastName, firstName, middleName, suffix} from the boxes, or null (and the boxes marked) when last or first name is missing. */
function nameFrom(px,rec){
  const n={last:val(px+"_last"),first:val(px+"_first"),middle:val(px+"_mid"),suffix:val(px+"_suf")};
  fieldErr(px+"_last",n.last?"":"Last name is required.");fieldErr(px+"_first",n.first?"":"First name is required.");
  if(!n.last||!n.first)return null;
  const box=document.getElementById(px+"_last").closest(".namegrid");let n0={};try{n0=JSON.parse(box.dataset.name0||"{}");}catch(e){}
  const same=["last","first","middle","suffix"].every(k=>(n0[k]||"")===n[k]);
  return {name:same&&rec&&rec.name?rec.name:nameCompose(n),lastName:n.last,firstName:n.first,middleName:n.middle,suffix:n.suffix};
}
function nameLive(px){["last","first"].forEach(k=>liveCheck(px+"_"+k,v=>{const f=document.getElementById(px+"_"+k).closest(".field");return !String(v).trim()&&f.classList.contains("invalid")?(k==="last"?"Last name is required.":"First name is required."):"";}));}
const SEL=(id,label,opts,val)=>'<label class="field"><span>'+esc(label)+'</span><select id="'+id+'">'+opts.map(([v,n])=>'<option value="'+esc(v)+'"'+(String(v)===String(val)?" selected":"")+">"+esc(n)+"</option>").join("")+"</select></label>";
const val=id=>{const e=document.getElementById(id);return e?e.value.trim():"";};
const num=id=>Number(String(val(id)).replace(/[^0-9.\-]/g,""))||0;
// Philippine mobile: exactly 11 digits starting with 09. Accepts +63 / 63 prefixes and spaces or dashes; returns "0917 123 4567" or null.
function phMobile(raw){
  let d=String(raw||"").replace(/[^0-9]/g,"");
  if(d.length===12&&d.startsWith("63"))d="0"+d.slice(2);
  if(d.length===13&&d.startsWith("063"))d="0"+d.slice(3);
  if(!/^09\d{9}$/.test(d))return null;
  return d.slice(0,4)+" "+d.slice(4,7)+" "+d.slice(7);
}
// Inline field errors: the message sits under the field and stays until the value changes.
function fieldErr(id,msg){
  const el=document.getElementById(id);if(!el)return;
  const f=el.closest(".field");if(!f)return;
  let e=f.querySelector(".ferr");if(!e){e=document.createElement("span");e.className="ferr";f.appendChild(e);}
  e.textContent=msg||"";f.classList.toggle("invalid",!!msg);
}
// check(value) returns "" when fine or the message to show. Runs on blur, and again on every keystroke once the field has been flagged.
function liveCheck(id,check){
  const el=document.getElementById(id);if(!el)return;
  const run=()=>fieldErr(id,check(el.value));
  el.addEventListener("blur",run);
  el.addEventListener("input",()=>{if(el.closest(".field").classList.contains("invalid"))run();});
}
const MOBILE_MSG="Mobile number must be 11 digits and start with 09 — e.g. 0917 123 4567.";
const EMAIL_MSG="That doesn't look like an email address — check for a typo such as name@gmail,com.";
const chkMobile=v=>String(v).trim()===""?"Mobile number is required.":(phMobile(v)?"":MOBILE_MSG);
const chkMobileOpt=v=>String(v).trim()===""?"":(phMobile(v)?"":MOBILE_MSG);
const chkEmail=v=>emailOk(v)===null?EMAIL_MSG:"";
// Commission rate as a percentage. A value below 1 was typed as a fraction (0.05 means 5%).
function normRate(r){r=Number(r)||0;if(r>0&&r<1)r=r*100;return Math.round(r*100)/100;}
// Email: one @, a real-looking domain with a dot, no spaces. Returns the address lower-cased, "" when blank, or null when it doesn't look right.
function emailOk(raw){
  const e=String(raw||"").trim().toLowerCase();
  if(!e||/\.\./.test(e)||e.startsWith(".")||e.includes(".@"))return e?null:"";
  return /^[a-z0-9][a-z0-9._%+\-]*@[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(e)?e:null;
}

