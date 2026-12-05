/* Email sign-in release (Dec 5, 2026): log-in and setup wording now say "sign in with your email". */

/* ============================ preloader ============================ */
/* One element: the wordmark is revealed, then moved and scaled onto the login (or sidebar) wordmark, which is shown only when it lands. */
function runPreloader(){
  const pl=$("#preload");if(!pl)return;
  const mark=$("#plmark"),bg=$("#plbg"),tag=$("#pltag"),t0=performance.now();
  let started=false;
  const done=()=>pl.remove();
  if(!mark.animate||matchMedia("(prefers-reduced-motion: reduce)").matches){done();return;}
  mark.animate([{clipPath:"inset(0 100% 0 0)",opacity:0,transform:"translateY(14px)",filter:"blur(8px)"},{clipPath:"inset(0 0 0 0)",opacity:1,transform:"none",filter:"blur(0)"}],
    {duration:1200,easing:"cubic-bezier(.2,.7,.2,1)",fill:"backwards"});
  tag.animate([{opacity:0,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{duration:700,delay:750,easing:"ease-out",fill:"backwards"});
  const target=()=>[".gform .wm",".brandmark .wm"].map(s=>$(s)).find(e=>e&&e.getBoundingClientRect().width>0);
  const ready=()=>!$("#shell").hidden||!!$("#g_go")||!!$("#w_go");   // the desk, the name + PIN page, or the hosted log-in page
  const fly=()=>{
    if(started)return;started=true;
    const t=target();
    if(!t){bg.animate([{opacity:1},{opacity:0}],{duration:500,fill:"forwards"});mark.animate([{opacity:1},{opacity:0}],{duration:400,fill:"forwards"}).onfinish=done;return;}
    // measure the glyphs, not the boxes: the login wordmark is a full-width block with centred text
    const txt=e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect();};
    const b=mark.getBoundingClientRect(),s=txt(mark),r=txt(t),k=r.width/s.width;   // transform-origin is the box's top-left
    const dx=r.left-b.left-k*(s.left-b.left),dy=r.top-b.top-k*(s.top-b.top);
    $("#gate").classList.add("enter");
    tag.animate([{opacity:1},{opacity:0}],{duration:300,fill:"forwards"});
    bg.animate([{opacity:1},{opacity:0}],{duration:900,delay:300,easing:"ease-in-out",fill:"forwards"});
    mark.animate([{transform:"none",color:getComputedStyle(mark).color},
      {transform:"translate("+dx+"px,"+dy+"px) scale("+k+")",color:getComputedStyle(t).color}],
      {duration:1100,easing:"cubic-bezier(.75,0,.2,1)",fill:"forwards"}).onfinish=done;
  };
  const wait=()=>{
    const age=performance.now()-t0;
    if(age>2000&&(ready()||age>8000))(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>requestAnimationFrame(fly));
    else setTimeout(wait,60);
  };
  wait();
}
runPreloader();

/* ============================ sign in ============================ */
let gateApply=false;   // "Apply as a Broker" is its own page within the gate, not a modal
let gateApplied=null;   // set to a brokerApps record (just submitted, or found via "Check my status") — shown as a status page until the applicant goes back to sign in
let gateCheck=false;   // the "check my status" mobile-number lookup, its own page within the gate like Apply
let gateFirst=null;   // a broker's first login: {step:"find",q} → {step:"set",acct:{loginId,name,realty}}
let gateId=false;     // offline preview: the User ID + password form instead of the name + PIN list
let gateNewPw="";     // hosted: an office account still on its temporary password must choose its own first (person id)
/* The public can apply where no account is needed: the offline preview's sign-in, the hosted login page (before logging in), and the
   hosted demo (there everything — applying, checking status, setting up a broker login, agents signing in with a User ID — stays in the
   demo's sample data in this browser, so the whole flow can be tried). Not on the hosted name + PIN screen (already staff). */
const publicApply=()=>!S.web||!S.db;
/* Under the Sign in button: the two ways in for people without a login yet — apply, or (already accredited) set up a broker login. */
function gateActions(){
  if(!publicApply())return "";
  return '<div class="gacts"><button class="btn gbtn2" type="button" data-act="applybroker">Apply as a broker</button><button class="btn gbtn2" type="button" data-act="firstlogin">Set up broker login</button></div>';
}
function gateTabs(active){
  if(!publicApply())return "";
  return '<div class="seg gtabs"><button type="button" data-act="backtosignin" aria-pressed="'+(active==="signin")+'">Sign in</button><button type="button" data-act="applybroker" aria-pressed="'+(active==="apply")+'">Apply as a broker</button></div>';
}
function renderGate(){
  $(".gform").classList.remove("status");
  if(gateNewPw&&(S.authPerson||!S.web)){if(!$("#np_go"))renderNewPassword();return;}   // not redrawn while the person is typing
  if(gateApplied){renderApplyStatus();return;}
  if(gateCheck){renderCheckStatus();return;}
  if(gateApply){renderApplyPage();return;}
  if(gateFirst&&publicApply()){renderFirstLogin();return;}
  $(".gform").classList.remove("wide","applyb");
  const gc=$(".gatecard");if(gc)gc.classList.remove("applying");
  const h1=$("#g_h1"),sub=$("#g_sub");if(h1)h1.innerHTML="Welcome <em>back</em>";if(sub)sub.textContent="Sign in to the sales desk";
  if(S.web&&!S.db){renderLogin();return;}   // hosted desk, not logged in yet: back to the log-in page
  const b=$("#gateBody");
  if(S.web&&S.authPerson){   // a broker's own login never reaches the name + PIN list
    b.innerHTML='<div class="reqbox tiny"><b>This account can\'t be opened right now.</b><p style="margin:8px 0 0">Your record was not found or has been switched off. Please contact the HausTalk office.</p></div>'+
      '<button class="btn primary" data-act="logoutacct">Log out</button>';
    return;
  }
  if(gateId&&publicApply()){renderLogin();return;}
  if(!S.people.length){
    b.innerHTML='<p class="tiny muted">No one is set up yet. Create the first Administration account.</p>'+
      '<label class="field"><span>Full name</span><input id="g_n" placeholder="e.g. Winston Cruz"></label>'+
      '<label class="field"><span>4-digit PIN</span><input id="g_p" inputmode="numeric" maxlength="4" placeholder="0000"></label>'+
      '<div class="err" id="g_e"></div><button class="btn primary" id="g_go">Create account</button>';
    $("#g_go").onclick=async()=>{
      const n=$("#g_n").value.trim(),p=$("#g_p").value.trim();
      if(n.length<2||!/^\d{4}$/.test(p)){$("#g_e").textContent="Enter a name and a 4-digit PIN.";return;}
      const id=uid("p");
      if(await create("people",id,{name:n,role:"admin",pin:p,phone:"",email:"",agency:"HAUSTALK",rate:0,active:true})){
        LS.set("haustalk.me",id);S.me={id,name:n,role:"admin"};enter(true);
      }
    };
    return;
  }
  const order={owner:0,admin:1,docs:2,cashier:3,broker:4};   // in the site's demo an agent (broker role, btype agent) is listed after the brokers
  const pinPeople=S.people.filter(p=>p.active!==false&&(S.webDemo?/^\d{4}$/.test(String(p.pin||"")):!p.loginId));   // brokers with a User ID log in with it instead; the site's demo lists only its sign-ins
  const opts=pinPeople.sort((a,b)=>(order[a.role]-order[b.role])||((a.btype==="agent")-(b.btype==="agent"))||a.name.localeCompare(b.name))
    .map(p=>'<option value="'+p.id+'">'+esc(p.name)+" — "+esc(S.webDemo?personTypeLabel(p):ROLE_N(p.role))+"</option>").join("");
  b.innerHTML='<label class="field"><span>Who is signing in?</span><select id="g_s">'+opts+'</select></label>'+
    '<label class="field"><span>PIN</span><input id="g_p" type="password" inputmode="numeric" maxlength="4" placeholder="••••"></label>'+
    '<div class="err" id="g_e"></div><button class="btn primary" id="g_go">Sign in</button>'+
    (S.webDemo
      ? '<div class="tiny" style="background:var(--gold-soft);color:var(--gold);border-radius:9px;padding:10px 12px;line-height:1.65"><b>Demo — sample data only.</b> Sign in as:<br>'+
        pinPeople.map(p=>'<b>'+esc(personTypeLabel(p))+'</b> '+esc(p.name)+' · PIN <span class="mono">'+esc(p.pin)+"</span>").join("<br>")+
        '<br><a href="#" data-act="demostartover" style="color:inherit">Start over with fresh sample data</a></div>'
      :S.demo
      ? '<div class="tiny" style="background:var(--gold-soft);color:var(--gold);border-radius:9px;padding:10px 12px;line-height:1.65">'+
        '<b>Preview build — sample data.</b> One sign-in per user group:<br>'+
        '<b>Owner</b> Winston Cruz · <span class="mono">1234</span> &nbsp;·&nbsp; <b>Administration</b> Marites Bautista · <span class="mono">2222</span><br>'+
        '<b>Sales Documentation</b> Joel Ramirez · <span class="mono">3333</span> &nbsp;·&nbsp; <b>Billing & Collection</b> Liza Fernandez · <span class="mono">4444</span><br>'+
        '<b>Brokers</b> Angelica Robles · <span class="mono">1111</span>, then 1112–1115 in the order listed.<br>'+
        '<b>Brokers on the accredited list</b> use a User ID: tap <i>Set up broker login</i> below and search “Villareal”, “Lacson”, “Uy” or “Peñaflor”.<br>'+
        '<b>Agents and brokers with a User ID</b> are not in this list: tap <i>Sign in with your email</i> below. A new agent uses their email and the temporary password from their broker.</div>'
      : (RULES().showTestPins
        ? '<div class="tiny" style="background:var(--gold-soft);color:var(--gold);border-radius:9px;padding:10px 12px;line-height:1.7">'+
          '<b>Testing — sign-ins for everyone.</b> Tap a name to fill it in.<br>'+
          pinPeople.sort((a,b)=>(order[a.role]-order[b.role])||a.name.localeCompare(b.name))
            .map(p=>'<a href="#" data-testpin=""'+esc(p.id)+'" style="color:inherit"><b>'+esc(p.name)+'</b></a> · '+esc(ROLE_N(p.role))+' · <span class="mono">'+esc(p.pin||"")+'</span>').join("<br>")+
          '</div>'
        : '')+
        '<p class="tiny muted" style="margin:0">The PIN separates user groups inside your team. It is not a security boundary — everyone here already has access to the workspace.</p>')+
    (publicApply()?gateActions()+'<p class="tiny" style="margin:10px 0 0"><b>Broker or agent?</b> <a href="#" data-act="idlogin">Sign in with your email</a></p>'+
      '<p class="tiny" style="margin:6px 0 0"><a href="#" data-act="checkstatus">Applied as a broker already? Check your status &rarr;</a></p>':"");
  const go=()=>{
    const p=personOf($("#g_s").value);
    if(!p||(p.loginId&&!S.webDemo)||!/^\d{4}$/.test(String(p.pin||""))||String($("#g_p").value)!==String(p.pin)){$("#g_e").textContent="That PIN doesn't match.";return;}
    LS.set("haustalk.me",p.id);S.me=p;enter(true);
  };
  $("#g_go").onclick=go;
  if(S.webDemo)b.insertAdjacentHTML("beforeend",'<p class="tiny muted" style="margin:0">Demo mode · sample data in this browser only · <a href="#" data-act="exitdemo">Leave the demo</a></p>');
  if(S.web)b.insertAdjacentHTML("beforeend",'<p class="tiny muted" style="margin:0">Logged in as '+esc(S.account||"")+' · <a href="#" data-act="logoutacct">Log out</a></p>');
  b.querySelectorAll("[data-testpin]").forEach(a=>a.onclick=e=>{e.preventDefault();const p=personOf(a.dataset.testpin);if(!p)return;$("#g_s").value=p.id;$("#g_p").value=p.pin||"";$("#g_p").focus();});
  $("#g_p").onkeydown=e=>{if(e.key==="Enter")go();};
}
/* An office account's first log-in (or the first after the Owner reset it): the temporary password must be replaced before the desk opens. */
function renderNewPassword(){
  const p=personOf(gateNewPw),h1=$("#g_h1"),sub=$("#g_sub"),b=$("#gateBody");
  $(".gform").classList.remove("wide","applyb");
  const gc=$(".gatecard");if(gc)gc.classList.remove("applying");
  if(!p){gateNewPw="";renderGate();return;}
  if(h1)h1.innerHTML="Choose your <em>password</em>";
  if(sub)sub.textContent="One step before the desk opens";
  b.innerHTML='<div class="flcard"><div><small>'+esc(personTypeLabel(p))+"</small><b>"+esc(p.name)+'</b></div><div class="flcid"><small>'+(officeLogin(p)?"You log in as":"Your User ID")+'</small><b class="mono" style="font-size:'+(officeLogin(p)?14:19)+'px">'+esc(officeLogin(p)?officeMail(p):p.loginId)+"</b></div></div>"+
    '<p class="tiny muted" style="margin:0">You logged in with a temporary password. Choose your own now — from here on only you know it.</p>'+
    '<label class="field"><span>New password</span><input id="np_p1" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>'+
    '<label class="field"><span>Type the password again</span><input id="np_p2" type="password" autocomplete="new-password"></label>'+
    '<label class="flshow tiny"><input type="checkbox" id="np_show"> Show the passwords</label>'+
    '<div class="err" id="np_e"></div><button class="btn primary" id="np_go">Save password and open the desk</button>'+
    '<p class="tiny muted" style="margin:0">Forgot it later? '+(isAgentId(p.loginId)?"Your broker":"The Owner")+' can give you a new temporary password. · <a href="#" data-act="'+(S.web?"logoutacct":"npcancel")+'">Log out</a></p>';
  $("#np_show").onchange=e=>{["np_p1","np_p2"].forEach(id=>{$("#"+id).type=e.target.checked?"text":"password";});};
  const chkPw=v=>String(v).length<8?"Use at least 8 characters.":String(v).length>72?"Use at most 72 characters.":"";
  const chkPw2=v=>v!==$("#np_p1").value?"The two passwords are not the same.":"";
  liveCheck("np_p1",chkPw);liveCheck("np_p2",chkPw2);
  const btn=$("#np_go"),err=$("#np_e");
  const go=async()=>{
    const p1=$("#np_p1").value,p2=$("#np_p2").value;
    fieldErr("np_p1",chkPw(p1));fieldErr("np_p2",chkPw(p1)?"":chkPw2(p2));
    const bad=b.querySelector(".field.invalid input");
    if(bad){bad.focus();err.textContent="";return;}
    btn.disabled=true;btn.textContent="Saving…";err.textContent="";
    const res=await officeSetPassword(p,p1);
    if(!res.ok){btn.disabled=false;btn.textContent="Save password and open the desk";err.textContent=res.msg;return;}
    gateNewPw="";S.me=personOf(p.id)||p;if(!S.web)LS.set("haustalk.me",p.id);enter(true);
    if(!S.me.phone&&!S.me.email)setTimeout(()=>toast("Password saved. Tap your name at the lower left to add your name and mobile, or to change your log-in email."),900);
  };
  btn.onclick=go;
  $("#np_p2").onkeydown=e=>{if(e.key==="Enter")go();};
  $("#np_p1").focus();
}
/* ---------- a broker's first login ----------
   Step 1: type your name → matching brokers with their User ID. Step 2: set your own password (and give your mobile number) — there is
   no temporary password. An account that already has a password cannot be claimed again; the office can reset it. */
function renderFirstLogin(){
  $(".gform").classList.remove("wide","applyb");
  const gc=$(".gatecard");if(gc)gc.classList.remove("applying");
  const h1=$("#g_h1"),sub=$("#g_sub"),b=$("#gateBody");
  if(gateFirst.step==="set"){renderFirstSet();return;}
  if(h1)h1.innerHTML="Set up your <em>broker login</em>";
  if(sub)sub.textContent="For brokers already accredited with HausTalk. Find your name to see your User ID, then set your own password.";
  b.innerHTML='<label class="field"><span>Your name</span><input id="fl_q" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Type your first or last name" value="'+esc(gateFirst.q||"")+'"></label>'+
    '<div id="fl_res" class="flres" aria-live="polite"><p class="tiny muted" style="margin:0">Type at least 3 letters. You can also search by your realty name.</p></div>'+
    '<p class="tiny muted" style="margin:0">Only accredited brokers are on this list. Not accredited yet? <a href="#" data-act="applybroker">Apply as a broker</a> instead. Accredited but can\'t find your name? Contact the HausTalk office.</p>'+
    '<p class="tiny" style="margin:6px 0 0"><a href="#" data-act="backtosignin">&larr; Back to log in</a></p>';
  const box=$("#fl_res"),inp=$("#fl_q");
  let seq=0,timer=null;
  const show=res=>{
    if(res.error){box.innerHTML='<div class="err">'+esc(res.error)+"</div>";return;}
    if(!res.rows.length){box.innerHTML='<p class="tiny muted" style="margin:0"><b>No broker found with that name.</b> Check the spelling, or try your last name or your realty name only.</p>';return;}
    box.innerHTML=res.rows.map((r,i)=>'<button type="button" class="flrow'+(r.ready?" ready":"")+'" data-i="'+i+'"><span class="flwho"><b>'+esc(r.name)+'</b><small>'+esc(r.realty||"")+'</small></span>'+
      '<span class="flid"><span class="mono">'+esc(r.loginId)+'</span><small>'+(r.ready?"Already set up — log in":"This is me")+"</small></span></button>").join("")+
      (res.more?'<p class="tiny muted" style="margin:0">More brokers match — type more of your name to narrow it down.</p>':"");
    box.querySelectorAll(".flrow").forEach(el=>el.onclick=()=>{
      const r=res.rows[Number(el.dataset.i)];
      if(r.ready){if(!S.webDemo)bkStore.set("haustalk.loginId",r.loginId);gateFirst=null;if(!S.web)gateId=true;renderGate();return;}   // has a password already: straight to the log-in form
      gateFirst={step:"set",acct:r,q:inp.value};renderGate();
    });
  };
  const run=async()=>{
    const q=inp.value.trim();gateFirst.q=q;
    if(q.replace(/[^A-Za-z0-9ñÑ]/g,"").length<3){seq++;box.innerHTML='<p class="tiny muted" style="margin:0">Type at least 3 letters. You can also search by your realty name.</p>';return;}
    const my=++seq;box.classList.add("busy");
    const res=await brokerFind(q);
    if(my!==seq||!$("#fl_res"))return;   // a newer search, or they left this page
    box.classList.remove("busy");show(res);
  };
  inp.oninput=()=>{clearTimeout(timer);timer=setTimeout(run,280);};
  inp.onkeydown=e=>{if(e.key==="Enter"){clearTimeout(timer);run();}};
  inp.focus();if(gateFirst.q)run();
}
function renderFirstSet(){
  const a=gateFirst.acct,h1=$("#g_h1"),sub=$("#g_sub"),b=$("#gateBody");
  if(h1)h1.innerHTML="Set your <em>password</em>";
  if(sub)sub.textContent="You'll sign in with your email and the password you choose now.";
  b.innerHTML='<div class="flcard"><div><small>Broker</small><b>'+esc(a.name)+"</b>"+(a.realty?"<span>"+esc(a.realty)+"</span>":"")+'</div><div class="flcid"><small>Your User ID</small><b class="mono">'+esc(a.loginId)+"</b></div></div>"+
    '<p class="tiny" style="margin:0"><a href="#" id="fl_back">&larr; Not you? Search again</a></p>'+
    '<label class="field"><span>New password</span><input id="fl_p1" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>'+
    '<label class="field"><span>Type the password again</span><input id="fl_p2" type="password" autocomplete="new-password"></label>'+
    '<label class="flshow tiny"><input type="checkbox" id="fl_show"> Show the passwords</label>'+
    F("fl_mobile","Your mobile number",'inputmode="tel" autocomplete="tel" placeholder="0917 123 4567"')+
    F("fl_email","Your email",'type="email" inputmode="email" autocomplete="email" autocapitalize="off" placeholder="you@example.com"')+
    '<label class="flshow tiny"><input type="checkbox" id="fl_me"> <span>I am <b>'+esc(a.name)+"</b> and this is my HausTalk broker account.</span></label>"+
    '<div class="err" id="fl_e"></div><button class="btn primary" id="fl_go">Save password and open my account</button>'+
    '<p class="tiny muted" style="margin:0">From now on you sign in with the email above and this password. If you forget your password, the HausTalk office can reset it.</p>';
  $("#fl_back").onclick=e=>{e.preventDefault();gateFirst={step:"find",q:gateFirst.q||""};renderGate();};
  $("#fl_show").onchange=e=>{["fl_p1","fl_p2"].forEach(id=>{$("#"+id).type=e.target.checked?"text":"password";});};
  const chkPw=v=>String(v).length<8?"Use at least 8 characters.":String(v).length>72?"Use at most 72 characters.":"";
  const chkPw2=v=>v!==$("#fl_p1").value?"The two passwords are not the same.":"";
  liveCheck("fl_p1",chkPw);liveCheck("fl_p2",chkPw2);liveCheck("fl_mobile",chkMobile);const chkEmailReq=v=>String(v||"").trim()?chkEmail(v):"Enter your email address.";   // required: the office uses it to reach the broker
  liveCheck("fl_email",chkEmailReq);
  const btn=$("#fl_go"),err=$("#fl_e");
  btn.onclick=async()=>{
    const p1=$("#fl_p1").value,p2=$("#fl_p2").value,mobile=phMobile(val("fl_mobile")),email=emailOk(val("fl_email"));
    fieldErr("fl_p1",chkPw(p1));fieldErr("fl_p2",chkPw(p1)?"":chkPw2(p2));fieldErr("fl_mobile",chkMobile(val("fl_mobile")));fieldErr("fl_email",chkEmailReq(val("fl_email")));
    const bad=b.querySelector(".field.invalid input");
    if(bad){bad.focus();err.textContent="";return;}
    if(!$("#fl_me").checked){err.textContent="Tick the box to confirm this is your account.";return;}
    btn.disabled=true;btn.textContent="Saving…";err.textContent="";
    const back=m=>{btn.disabled=false;btn.textContent="Save password and open my account";err.textContent=m;};
    const res=await brokerActivate(a.loginId,p1,mobile,email);
    if(!res.ok){back(res.msg);return;}
    if(!S.webDemo)bkStore.set("haustalk.loginId",a.loginId);
    const inn=await brokerSignIn(a.loginId,p1);
    gateFirst=null;
    if(!inn.ok){if(!S.web)gateId=true;renderGate();const w=$("#w_err");if(w)w.textContent="Your password is saved. Sign in with your email to continue.";return;}
    if(hostedLogins()){S.freshLogin=true;await startWebStore();}
    else{LS.set("haustalk.me",inn.person.id);S.me=inn.person;enter(true);}
  };
  $("#fl_p1").focus();
}
/* Public lead form, its own page within the gate (no S.me yet). The real accreditation (PRC license, DHSUD, BIR, SEC/incorporation
   papers, notarized forms) happens outside the app per HTI's Broker Accreditation Form — this only routes the applicant's contact
   details to Administration, who sees it under Setup → Users → Broker applications. */
function renderApplyPage(){
  $(".gform").classList.add("wide","applyb");
  const gc=$(".gatecard");if(gc)gc.classList.add("applying");
  const h1=$("#g_h1"),sub=$("#g_sub");if(h1)h1.innerHTML="Apply as a <em>Broker</em>";
  if(sub)sub.textContent="Send your details below, then bring the accomplished Accreditation Form personally to the HausTalk office.";
  const b=$("#gateBody");
  const REQS=BA_REQS.filter(r=>!r[2]).map(r=>r[1]);
  b.innerHTML=NAMEF("ba",null)+
    '<div class="two">'+F("ba_mobile","Mobile",'placeholder="0917 123 4567"')+F("ba_email","Email",'type="email" autocomplete="email" placeholder="juan@example.com"')+"</div>"+
    F("ba_biz","Realty / business name",'autocomplete="organization" placeholder="e.g. JM Realty Services"')+
    SEL("ba_type","Applying as",[["individual","Individual / Sole Proprietor"],["corp","Corporation / Partnership"]],"individual")+
    '<label class="field"><span>Message (optional)</span><textarea id="ba_note" rows="2" placeholder="Focused area, projects you handle, etc."></textarea></label>'+
    '<div class="basteps">'+
      '<div class="bastep s1"><span class="bastep-n">1</span><div class="bastep-b"><b class="bastep-t">Download your Accreditation Form</b>'+
        '<p>Your name, realty, email and mobile from this page are already filled in. Print it, complete the rest by hand, and sign.</p>'+
        '<div class="bastep-a"><button class="btn sm dl" type="button" id="ba_pdf"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>Download my pre-filled form (PDF)</button>'+
        '<a href="#" class="tiny" data-act="brokerform">or the blank form</a></div></div></div>'+
      '<div class="bastep s2"><span class="bastep-n">2</span><div class="bastep-b"><b class="bastep-t">Bring these personally to the HausTalk office</b>'+
        '<ul class="bareqlist">'+REQS.map(r=>'<li>'+esc(r)+'</li>').join("")+'<li id="ba_secchip" style="display:none">SEC/DTI papers</li></ul></div></div>'+
    '</div>'+
    '<div class="err" id="ba_e"></div><button class="btn primary" id="ba_go">Submit application</button>'+
    (publicApply()?'<p class="tiny" style="margin:4px 0 0;text-align:center"><a href="#" data-act="backtosignin">&larr; Back to sign in</a></p>':"");
  const mid=$("#ba_mid");if(mid)mid.placeholder="e.g. Santos";   // required here, and in full (it goes on the Accreditation Form)
  const secChip=$("#ba_secchip");
  const toggleSec=()=>{secChip.style.display=val("ba_type")==="corp"?"":"none";};   // only corporations / partnerships bring SEC/DTI papers
  $("#ba_type").onchange=toggleSec;toggleSec();
  $("#ba_pdf").onclick=async()=>{   // the official form with what is typed so far (nothing is sent to the office by this)
    const n={lastName:val("ba_last"),firstName:val("ba_first"),middleName:val("ba_mid"),suffix:val("ba_suf")};
    if(!n.lastName&&!n.firstName){toast("Type your last and first name first — or download the blank form.");const f=$("#ba_last");if(f)f.focus();return;}
    const btn=$("#ba_pdf"),html=btn.innerHTML;btn.disabled=true;btn.textContent="Preparing…";
    try{await bafDownload(Object.assign(n,{mobile:phMobile(val("ba_mobile"))||val("ba_mobile"),email:val("ba_email"),biz:val("ba_biz"),btype:val("ba_type")}));}
    finally{btn.disabled=false;btn.innerHTML=html;}
  };
  $("#ba_go").onclick=async()=>{
    const nm=nameFrom("ba",null),name=nm?nm.name:"",mobile=phMobile(val("ba_mobile")),email=emailOk(val("ba_email"));
    const midErr=baMidReq(val("ba_mid"));if(nm||midErr)fieldErr("ba_mid",midErr);
    fieldErr("ba_mobile",chkMobile(val("ba_mobile")));fieldErr("ba_email",baEmailReq(val("ba_email")));fieldErr("ba_biz",baBizReq(val("ba_biz")));
    if(!nm||midErr||!mobile||!email||!val("ba_biz")){const bad=$("#gateBody .field.invalid input");if(bad)bad.focus();return;}
    const app={id:uid("ba"),name,lastName:nm.lastName,firstName:nm.firstName,middleName:nm.middleName,suffix:nm.suffix,mobile,email,biz:val("ba_biz"),btype:val("ba_type"),note:val("ba_note"),at:new Date().toISOString(),status:"pending"};
    const btn=$("#ba_go");btn.disabled=true;btn.textContent="Sending…";$("#ba_e").textContent="";
    const res=await submitBrokerApp(app);
    if(res.ok){gateApply=false;gateApplied=res.app;renderGate();return;}
    btn.disabled=false;btn.textContent="Submit application";$("#ba_e").textContent=res.msg;   // nothing was received: say so, never show the status page
  };
  liveCheck("ba_mobile",chkMobile);liveCheck("ba_email",baEmailReq);liveCheck("ba_biz",baBizReq);liveCheck("ba_mid",baMidReq);nameLive("ba");
}
/* Status page — shown right after Submit, and again whenever "Check my status" finds a match by mobile number.
   A simple tracker, since approval/rejection happens off-app once the applicant brings the accomplished form
   and documents personally to the office. */
// Apply as a broker: email and realty / business name are required (they go on the Accreditation Form, and the office uses the email to reach the applicant).
const baEmailReq=v=>String(v||"").trim()?chkEmail(v):"Enter your email address.";
const baBizReq=v=>String(v||"").trim()?"":"Enter your realty or business name.";
// Middle name: required and in full — "S", "S." or "M. S." (initials only) is refused; "Dela Cruz", "De los Santos" are fine.
const baMidReq=v=>{const s=String(v||"").trim();if(!s)return "Middle name is required.";
  const w=s.replace(/\./g,". ").split(/\s+/).filter(Boolean);
  return w.some(x=>/^[A-Za-zÀ-ÿ]\.?$/.test(x))||s.replace(/[^A-Za-zÀ-ÿ]/g,"").length<2?"Full middle name, not the initial.":"";};
function renderApplyStatus(){
  const app=gateApplied,approved=app.status==="approved",dismissed=app.status==="dismissed",open=app.status==="pending";
  const acc=baAccessOf(app.id);
  // this browser has the token: load the full view (file names, the office's notes, the code) once
  if(!app.full&&acc&&acc.token&&!app._loading){app._loading=true;
    viewBrokerApp(app.id,acc.token).then(v=>{if(v&&gateApplied===app){gateApplied=Object.assign(v,{mobile:app.mobile||v.mobile});renderGate();}});}
  /* Its own full-width page, like Apply as a broker: the status steps on the left, the requirements on the right. */
  $(".gform").classList.remove("wide","applyb");$(".gform").classList.toggle("status",!dismissed);
  const gc=$(".gatecard");if(gc)gc.classList.toggle("applying",!dismissed);
  const h1=$("#g_h1"),sub=$("#g_sub");if(h1)h1.innerHTML=dismissed?"Application <em>update</em>":"Application <em>status</em>";
  if(sub)sub.textContent=app.name?(dismissed?"Hi ":"Thanks, ")+app.name+(open&&!baReady(app)?" — upload your documents here so the office can check them before you visit.":" — here's where things stand."):"Here's where your application stands.";
  let body;
  if(dismissed){
    body='<div class="reqbox tiny"><b>This application wasn\'t approved.</b><p style="margin:8px 0 0">Please visit the HausTalk office, or ask Administration, for details on what to correct before re-applying.</p></div>';
  }else{
    const pr=baProgress(app),ready=baReady(app);
    const steps=[
      ["done","Submitted","We received your details.",fmtShort(app.at)],
      [approved||ready?"done":"now","Upload & review",approved||ready?"All "+pr.total+" documents checked.":"Upload a clear photo or PDF of each requirement. Sales & Documentation checks each one and tells you here if something needs fixing.",approved||ready?"":pr.ok+" of "+pr.total+" OK"],
      [approved?"done":ready?"now":"","Ready to pass",ready&&!approved?"Bring the originals to the HausTalk office"+(app.code?" and show your code "+app.code:"")+".":"When all are OK, bring the originals to the HausTalk office.",""],
      [approved?"done":"","Approved",approved?"Approved — you are on the accredited broker list. Tap “Set up broker login” below to choose your password; you then sign in with your email.":"The office adds you to the accredited broker list and gives you your User ID. You then set up your own login.",""]];
    const codeCard=app.full&&app.code&&!approved?'<div class="bacode"><small>Your application code</small><b class="mono">'+esc(app.code)+'</b><p>'+(ready?"Show this code at the office.":"Keep this. On another phone or computer you need your mobile number <i>and</i> this code.")+"</p></div>":"";
    const banner=ready&&!approved?'<div class="baready"><span class="bi">✓</span><div><b>Ready to pass — all your documents are OK</b><p>Bring the <b>originals</b> of the documents below to the HausTalk office'+(app.code?' and show your code <b class="mono">'+esc(app.code)+"</b>":"")+". Below you can follow each original: Submitted, Accepted, then Verified by Sales Documentation.</p></div></div>":"";
    const codeIn=open&&!app.full&&!ready?'<div class="bacodein"><b>Upload your documents online</b><p>Enter your application code to upload files and see the office\'s notes.</p>'+
      '<div class="bacodein-r"><input id="ba_code" class="mono" placeholder="HT-7K3P" autocomplete="off" autocapitalize="characters" maxlength="10" aria-label="Application code"><button class="btn primary sm" type="button" id="ba_codego">Open</button></div>'+
      '<div class="err" id="ba_codee"></div><p class="tiny muted" style="margin:6px 0 0">Lost your code? Ask the HausTalk office — they can see it on your application.</p></div>':"";
    const foot=approved?"":app.full&&open&&!ready?"Photo or PDF, up to 10 MB each. Photos are made smaller automatically. Only HausTalk's office can see your files.":
      ready?"Bring what is not yet ticked to the HausTalk office. This page updates as the office receives, accepts and verifies each one.":"";
    body='<div class="bastat"><div class="bastat-l"><div class="stepper">'+steps.map(([cls,n,d,w],i)=>
      '<div class="step '+cls+'"><div class="mk">'+(cls==="done"?"✓":i+1)+'</div><div><div class="sn">'+esc(n)+'</div><div class="sd">'+esc(d)+'</div></div><div class="sw">'+esc(w)+'</div></div>').join("")+"</div>"+codeCard+"</div>"+
      '<div class="bastat-r">'+banner+codeIn+baChecklistHTML(app,false)+
      (foot?'<p class="tiny muted" style="margin:8px 2px 0">'+esc(foot)+(app.full?' <a href="#" id="ba_refresh">Refresh</a>':"")+"</p>":"")+"</div>"+
      '<div class="bastat-f">'+(app.name&&!approved?'<button class="btn sm" type="button" id="ba_pdf2">Download my pre-filled Accreditation Form (PDF)</button>':'')+
        '<p class="tiny" style="margin:0"><a href="#" data-act="brokerform">Download the blank accreditation form (PDF) &rarr;</a></p>'+
      (approved?'<button class="btn primary" type="button" data-act="firstlogin">Set up broker login &rarr;</button><button class="btn setupbtn" id="ba_back">Back to sign in</button>'
               :'<button class="btn primary" id="ba_back">Back to sign in</button>')+"</div></div>"+   // on a phone this block comes after the requirements
      '<input type="file" id="ba_file" accept="image/*,application/pdf" hidden>';
  }
  $("#gateBody").innerHTML=body+(dismissed?'<button class="btn primary" id="ba_back" style="margin-top:14px">Back to sign in</button>':"");
  $("#ba_back").onclick=()=>{gateApplied=null;renderGate();};
  const pdf2=$("#ba_pdf2");if(pdf2)pdf2.onclick=async()=>{pdf2.disabled=true;try{await bafDownload(app);}finally{pdf2.disabled=false;}};
  const show=v=>{if(v&&gateApplied===app){gateApplied=Object.assign(v,{mobile:app.mobile||v.mobile});renderGate();}};
  const rf=$("#ba_refresh");if(rf)rf.onclick=async e=>{e.preventDefault();const a2=baAccessOf(app.id);show(a2&&await viewBrokerApp(app.id,a2.token));};
  // mobile + code (another phone or computer)
  const cg=$("#ba_codego");
  if(cg){const go=async()=>{const err=$("#ba_codee");err.textContent="";cg.disabled=true;
      const r=await openBrokerApp(app.mobile,val("ba_code"));
      if(!$("#ba_codego"))return;cg.disabled=false;
      if(!r.ok){err.textContent=r.msg;return;}
      const v=await viewBrokerApp(r.id,r.token);if(v)show(v);else err.textContent="Couldn't open your application — try again.";};
    cg.onclick=go;$("#ba_code").onkeydown=e=>{if(e.key==="Enter")go();};}
  // uploads: one hidden file input, opened by each requirement's button
  const fi=$("#ba_file");
  if(fi){
    document.querySelectorAll("#gateBody [data-baup]").forEach(b=>b.onclick=e=>{e.preventDefault();fi.dataset.key=b.dataset.baup;fi.value="";fi.click();});
    fi.onchange=async()=>{
      const key=fi.dataset.key,file=fi.files&&fi.files[0];if(!key||!file)return;
      const a2=baAccessOf(app.id);if(!a2||!a2.token){toast(BA_UP_MSG.no_access);return;}
      const btn=$('#gateBody [data-baup="'+key+'"]'),err=$("#ba_uperr_"+key);if(err)err.textContent="";
      if(btn){btn.disabled=true;btn.textContent="Uploading…";}
      const r=await uploadBrokerDoc(app.id,a2.token,key,file);
      if(r.ok&&r.app){toast("Uploaded — Sales & Documentation will check it.");show(r.app);return;}
      if(btn){btn.disabled=false;btn.textContent="Try again";}
      if(err)err.textContent=r.msg||"Couldn't upload — try again.";else toast(r.msg);
    };
  }
}
const BA_UPICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V8m0 0-4.5 4.5M12 8l4.5 4.5M5 5h14"/></svg>';
const baFileIcon=f=>'<span class="bafic'+(/pdf$/i.test((f&&(f.type||f.name))||"")?" pdf":"")+'"></span>';
let baFixOpen=null;   // "appId|key" while the office is writing a "needs fixing" note
/* The requirements checklist of one application, in two stages.
   1. Online (until every requirement is cleared): applicant uploads; the office Views it and marks ✓ OK or ✗ Needs fixing (with a note).
   2. Originals at the office, as before: Submitted → Accepted (Administration or Sales Documentation) → Verified (Sales Documentation).
   The office always sees both; the applicant sees stage 1 until "Ready to pass", then the Submitted / Accepted / Verified progress. */
function baChecklistHTML(app,office){
  const list=baReqList(app),pr=baProgress(app),open=app.status==="pending",ready=baReady(app)||app.status==="approved";
  const first=x=>x?" · "+esc(String(x).split(" ")[0]):"";
  const box=(key,step,on,enabled,label,at,by)=>'<label class="tick'+(on?" on":"")+(enabled?"":" off")+'"'+(office&&on&&at?' title="'+esc(label+" "+fmtDate(at)+(by?" by "+by:""))+'"':"")+">"+
    '<input type="checkbox"'+(office?' data-batick="'+esc(app.id)+"|"+key+"|"+step+'"':"")+(on?" checked":"")+(enabled?"":" disabled")+">"+
    "<span>"+label+(on&&at?"<small>"+fmtShort(at)+(office&&by?first(by):"")+"</small>":"")+"</span></label>";
  const physical=(k,q)=>{const st=baReqStep(q);
    return '<div class="baorig">'+(st==="verified"?'<span class="chip ok">✓ Verified</span>':st==="accepted"?'<span class="chip warn">Accepted · for verification</span>':st==="submitted"?'<span class="chip warn">Submitted</span>':'<span class="chip idle">Not submitted</span>')+
      '<span class="ticks">'+box(k,"submitted",!!q.sAt,office&&open&&can.brokerRecv()&&!q.vAt,"Submitted",q.sAt,q.sBy)+
        box(k,"accepted",!!q.aAt,office&&open&&can.brokerRecv()&&!q.vAt,"Accepted",q.aAt,q.aBy)+
        box(k,"verified",!!q.vAt,office&&open&&can.verify()&&!!q.aAt,"Verified",q.vAt,q.vBy)+"</span></div>";};
  const ONL={ok:'<span class="chip ok">✓ OK</span>',handed:'<span class="chip ok">Handed in</span>',fix:'<span class="chip bad">Needs fixing</span>',
    review:'<span class="chip warn">Waiting for review</span>',none:'<span class="chip idle">Not uploaded</span>'};
  const rows=list.map(([k,n])=>{
    const q=baReqOf(app,k),on=baOnline(q),f=q.file,ref=esc(app.id)+"|"+k;
    const showOnline=office||(app.full&&!ready);
    const fileLine=!(office||app.full)?"":f?'<div class="bafile">'+(office?'<a href="#" data-bafile="'+ref+'">'+baFileIcon(f)+esc(f.name||"file")+"</a>":baFileIcon(f)+esc(f.name||"file"))+
        " · "+(office?"":"uploaded ")+esc(fmtShort(f.at))+(office&&on==="review"?' · <b class="banew">new</b>':"")+(!office&&ready&&q.oAt?" · checked online ✓":"")+"</div>":
      '<div class="bafile muted">'+(q.sAt?"Handed in at the office":"Not uploaded yet")+"</div>";
    let acts="",extra="";
    if(office){
      const may=open&&can.brokerRecv();
      if(on==="ok")acts='<span class="chip ok" title="'+esc("OK "+fmtDate(q.oAt)+(q.oBy?" by "+q.oBy:""))+'">✓ OK online · '+esc(fmtShort(q.oAt))+first(q.oBy)+"</span>"+(may&&!q.sAt?'<a href="#" class="tiny" data-bareq="'+ref+'|undo">Undo</a>':"");
      else if(on==="handed")acts="";
      else if(may)acts=(f?'<button class="btn sm" type="button" data-bafile="'+ref+'">View</button>':"")+
          '<button class="btn sm okbtn" type="button" data-bareq="'+ref+'|ok">✓ OK</button>'+
          (f||q.fAt?'<button class="btn sm badbtn'+(baFixOpen===app.id+"|"+k?" on":"")+'" type="button" data-bafix="'+ref+'">✗ Needs fixing</button>':"");
      else acts=ONL[on];
      if(on==="fix"&&q.fNote)extra='<div class="banote">Sent to the applicant '+esc(fmtShort(q.fAt))+first(q.fBy)+": “"+esc(q.fNote)+"”</div>";
      if(may&&baFixOpen===app.id+"|"+k)extra='<div class="bafixbox"><label for="bafixnote">What should they fix? (the applicant sees this)</label>'+
        '<textarea id="bafixnote" rows="2" maxlength="500" placeholder="e.g. Malabo ang picture — paki-upload ulit nang malinaw.">'+esc(on==="fix"?q.fNote||"":"")+"</textarea>"+
        '<div class="row" style="gap:8px;justify-content:flex-end"><button class="btn sm ghost" type="button" data-bafixcancel="1">Cancel</button><button class="btn sm primary" type="button" data-bafixsend="'+ref+'">Send to applicant</button></div></div>';
      extra+=physical(k,q);
    }else if(showOnline){
      const canUp=open&&!q.oAt&&!q.sAt;
      acts=ONL[on]+(!canUp?"":on==="fix"?'<button class="btn sm primary" type="button" data-baup="'+k+'">'+BA_UPICON+"Upload again</button>":
          on==="review"?'<a href="#" class="tiny" data-baup="'+k+'">Replace</a>':'<button class="btn sm dash" type="button" data-baup="'+k+'">'+BA_UPICON+"Upload file</button>");
      if(on==="fix"&&q.fNote)extra='<div class="banote"><b>From Sales &amp; Documentation:</b> '+esc(q.fNote)+"</div>";
      extra+='<div class="err" id="ba_uperr_'+k+'"></div>';
    }else{
      // progress only: before Ready to pass the online state (no files or notes without the code), then the originals as before
      if(ready)extra=physical(k,q);
      else{acts=ONL[on];if(on==="fix")extra='<div class="banote">The office asked for a new file — enter your code above to see why.</div>';}
    }
    return '<div class="req bareq"><div class="bareq-n"><div class="rn">'+esc(n)+"</div>"+fileLine+'</div><div class="bareq-a">'+acts+"</div>"+extra+"</div>";
  }).join("");
  const stage2=ready&&!office;
  const pct=pr.total?Math.round((stage2?pr.verified:pr.ok)/pr.total*100):0;
  const head=stage2?pr.verified+" of "+pr.total+" verified · all OK online":pr.ok+" of "+pr.total+" OK"+(office?" · "+pr.verified+" of "+pr.total+" verified"+(pr.review?" · "+pr.review+" to check":""):"");
  return '<div class="bareqs'+(office?"":" pub")+(stage2?" stage2":"")+'"><div class="bahead"><b>Requirements</b><span>'+head+'</span><div class="bartrack"><div class="bar" style="width:'+pct+'%"></div></div></div>'+rows+"</div>";
}
/* "Check my status" — a mobile-number lookup so an applicant without a sign-in yet can see where their application stands. */
function renderCheckStatus(){
  $(".gform").classList.add("wide");$(".gform").classList.remove("applyb");
  const gc=$(".gatecard");if(gc)gc.classList.add("applying");
  const h1=$("#g_h1"),sub=$("#g_sub");if(h1)h1.innerHTML="Check your <em>status</em>";
  if(sub)sub.textContent="Enter the mobile number you applied with.";
  $("#gateBody").innerHTML=F("cs_mobile","Mobile",'placeholder="0917 123 4567"')+
    '<div class="err" id="cs_e"></div><button class="btn primary" id="cs_go">Check status</button>'+
    '<p class="tiny" style="margin:10px 0 0"><a href="#" data-act="backtosignin">&larr; Back to sign in</a></p>';
  $("#cs_go").onclick=async()=>{
    const mobile=phMobile(val("cs_mobile"));
    if(!mobile){$("#cs_e").textContent=MOBILE_MSG;return;}
    const btn=$("#cs_go");btn.disabled=true;$("#cs_e").textContent="";
    const match=await findBrokerApp(mobile);
    if(!$("#cs_go"))return;   // they left this page while it was looking
    btn.disabled=false;
    if(match&&match.error){$("#cs_e").textContent=match.error;return;}
    if(!match){$("#cs_e").textContent="No application found for that number.";return;}
    gateCheck=false;gateApplied=match;renderGate();
  };
  $("#cs_mobile").onkeydown=e=>{if(e.key==="Enter")$("#cs_go").click();};
}
function enter(animate){
  const vis=animate&&$(".gvis"),r0=vis&&vis.getBoundingClientRect();
  const morph=r0&&r0.width>0&&vis.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(morph)$("#shell").classList.add("arriving");
  else{$("#gate").hidden=true;$("#gate").style.display="none";}
  $("#shell").hidden=false;
  S.view=navItems()[0][0];S.f.dq=null;
  if(S.view==="remind"&&!brokerReminders().length)S.view="mylots";   // brokers land on Reminders only when there is something to act on
  render();runLapses();
  if(S.migrated){toast("Updated to the Sales Booking flow — your data was kept"+(S.migrated.conv?" and "+S.migrated.conv+" records converted":"")+(S.migrated.added?", "+S.migrated.added+" sample records added":"")+".");S.migrated=null;}
  if(morph)morphIntoShell(vis,r0);
}
/* Sign-in transition: the login photo panel becomes the sidebar, then the menu and the page cascade in. */
function morphIntoShell(vis,r0){
  const gate=$("#gate"),shell=$("#shell"),rail=$(".rail"),r1=rail.getBoundingClientRect();
  shell.classList.remove("arriving");const railBg=getComputedStyle(rail).backgroundColor;shell.classList.add("arriving");   // the rail is see-through while arriving
  const el=vis.cloneNode(true),fill=document.createElement("div");
  el.classList.add("morph");fill.className="mfill";fill.style.background=railBg;el.appendChild(fill);
  Object.assign(el.style,{position:"fixed",zIndex:95,margin:0,left:r0.left+"px",top:r0.top+"px",width:r0.width+"px",height:r0.height+"px"});
  document.body.appendChild(el);vis.style.visibility="hidden";
  const ease="cubic-bezier(.65,0,.25,1)",rad=getComputedStyle(vis).borderRadius,clip0=getComputedStyle(vis).clipPath,clipRect="polygon(0 0,100% 0,100% 100%,0 100%)";
  const fade={duration:280,fill:"forwards"},out=[{opacity:1},{opacity:0}];
  el.animate(out,Object.assign({pseudoElement:"::before"},fade));   // the notch and the quote melt away as it moves
  el.querySelectorAll(".cn1,.cn2,.gq").forEach(c=>c.animate(out,fade));
  gate.animate([{opacity:1},{opacity:0}],{duration:450,easing:"ease-out",fill:"forwards"});
  fill.animate([{opacity:0},{opacity:1}],{duration:650,delay:250,easing:"ease-in-out",fill:"forwards"});
  el.animate([{left:r0.left+"px",top:r0.top+"px",width:r0.width+"px",height:r0.height+"px",borderRadius:rad,clipPath:clip0},
              {left:r1.left+"px",top:r1.top+"px",width:r1.width+"px",height:r1.height+"px",borderRadius:"0px",clipPath:clipRect}],
    {duration:950,easing:ease,fill:"forwards"}).onfinish=()=>{
    gate.hidden=true;gate.style.display="none";gate.getAnimations().forEach(a=>a.cancel());vis.style.visibility="";
    shell.classList.remove("arriving");
    const stagger=(sel,base,step)=>document.querySelectorAll(sel).forEach((e,i)=>e.style.animationDelay=(base+i*step)+"s");
    stagger(".shell .brandmark, .shell .nav button, .shell .whoami",0,.045);
    stagger("#topbar, #view > :not(:has(.tile))",.12,.08);
    stagger("#view .tile, #view .dmain > :not(.tiles), #view .dside > *",.2,.05);
    shell.classList.add("arrive");
    el.animate([{opacity:1},{opacity:0}],{duration:200,fill:"forwards"}).onfinish=()=>el.remove();
    setTimeout(()=>shell.classList.remove("arrive"),1800);   // later re-renders must not replay the entrance
  };
}
function signOut(){
  if(S.web&&S.authPerson){logOutAccount();return;}   // a broker's own login: log out of the account, back to the log-in page
  LS.del("haustalk.me");S.me=null;S.openSale=null;closeDrawer();closeModal();   // nothing of the last user stays open on screen
  const shell=$("#shell"),gate=$("#gate"),rail=$(".rail"),r0=rail.getBoundingClientRect();
  gate.classList.remove("enter");   // the preloader's entrance must not replay when the login is shown again
  const showGate=()=>{shell.hidden=true;gate.hidden=false;gate.style.display="grid";renderGate();};
  if(!rail.animate||matchMedia("(prefers-reduced-motion: reduce)").matches){showGate();return;}
  // 1. the page leaves: menu slides out to the left, content fades down
  const outs=[...document.querySelectorAll(".rail > *")].map((e,i)=>e.animate([{opacity:1,transform:"none"},{opacity:0,transform:"translateX(-16px)"}],{duration:260,delay:i*40,easing:"ease-in",fill:"forwards"}))
    .concat($("main").animate([{opacity:1,transform:"none"},{opacity:0,transform:"translateY(10px)"}],{duration:300,easing:"ease-in",fill:"forwards"}));
  Promise.all(outs.map(a=>a.finished)).then(()=>{
    // 2. the login is laid out under the sidebar; the sidebar grows back into its photo panel
    gate.hidden=false;gate.style.display="grid";renderGate();
    gate.getAnimations({subtree:true}).forEach(a=>a.finish());   // CSS entrances restart on display:grid and would shift the target
    const vis=$(".gvis"),r1=vis&&vis.getBoundingClientRect();
    if(!r1||!r1.width){outs.forEach(a=>a.cancel());shell.hidden=true;return;}   // phone layout: no photo panel to grow into
    const el=vis.cloneNode(true),fill=document.createElement("div");
    el.classList.add("morph");fill.className="mfill";fill.style.background=getComputedStyle(rail).backgroundColor;fill.style.opacity=1;el.appendChild(fill);
    Object.assign(el.style,{position:"fixed",zIndex:95,margin:0,visibility:"visible"});
    document.body.appendChild(el);vis.style.visibility="hidden";
    shell.classList.add("arriving");outs.forEach(a=>a.cancel());   // the clone now stands in for the sidebar
    const ease="cubic-bezier(.65,0,.25,1)",rad=getComputedStyle(vis).borderRadius,clip1=getComputedStyle(vis).clipPath,clipRect="polygon(0 0,100% 0,100% 100%,0 100%)",inn=[{opacity:0},{opacity:1}];
    el.animate(inn,{pseudoElement:"::before",duration:200,delay:760,fill:"backwards"});   // the notch comes back as it lands
    el.querySelectorAll(".cn1,.cn2,.gq").forEach(c=>c.animate(inn,{duration:200,delay:760,fill:"backwards"}));
    fill.animate([{opacity:1},{opacity:0}],{duration:650,delay:200,easing:"ease-in-out",fill:"forwards"});
    gate.animate(inn,{duration:450,delay:350,easing:"ease-out",fill:"backwards"});
    document.querySelectorAll(".gform > h1, .gform > .gsub, .gform > .gb").forEach((e,i)=>
      e.animate([{opacity:0,transform:"translateY(18px)"},{opacity:1,transform:"none"}],{duration:700,delay:500+i*90,easing:"cubic-bezier(.2,.7,.2,1)",fill:"backwards"}));
    el.animate([{left:r0.left+"px",top:r0.top+"px",width:r0.width+"px",height:r0.height+"px",borderRadius:"0px",clipPath:clipRect},
                {left:r1.left+"px",top:r1.top+"px",width:r1.width+"px",height:r1.height+"px",borderRadius:rad,clipPath:clip1}],
      {duration:950,easing:ease,fill:"forwards"}).onfinish=()=>{
      vis.style.visibility="";el.remove();
      shell.hidden=true;shell.classList.remove("arriving");
    };
  });
}

/* ============================ chrome ============================ */
/* Menus per user group. Owner and Administration see everything, Setup included; Docs Team and Billing & Collection get their own queues. */
function navItems(){
  const r=ROLE();
  if(r==="cashier")return [["pay","Payments","pay"],["reports","Reports","chart"]];   // Billing & Collection: payments to confirm, and their reports
  if(r==="broker"&&renewLocked(S.me))return [["renew","Renewal","bell"]];   // account ended: only the renewal page until the office renews it
  if(r==="broker")return [["remind","Reminders","bell"],["mylots","My Bookings","buyers"],["inv","Available Units","inv"]]
    .concat(S.me.btype!=="agent"?[["myagents","My Agents","people"]]:[])   // agents don't recruit sub-agents
    .concat([["comm","My Commissions","comm"],["reports","Reports","chart"]]);
  const base=[["dash","Dashboard","dash"]].concat(r==="docs"?[]:[["inv","Inventory","inv"]],[["sales","Bookings","sales"]]);   // Sales Documentation has no Inventory
  if(r==="cashier"||r==="admin"||r==="owner")base.push(["pay","Payments","pay"]);
  if(r==="docs"||r==="admin"||r==="owner")base.push(["docs","Documents","docs"]);
  if(r==="admin"||r==="owner")base.push(["people","Brokers & Agents","people"]);
  if(r==="docs")base.push(["people","Brokers & Agents","people"]);   // Sales Documentation verifies applicants' and renewing brokers' documents
  base.push(["reports","Reports","chart"]);
  if(r==="admin"||r==="owner")base.push(["setup","Setup","gear"]);
  return base;
}
function renderNav(){
  const q=pendingPays().length, dq=can.verify()?pendingDocs().length:can.receive()?sentDocs().length:0, od=scopedSales().reduce((a,s)=>a+overdueReqs(s).length+dueSoonReqs(s,3).length,0);
  const GRP={dash:"Overview",remind:"Overview",inv:"Sales",sales:"Sales",pay:"Sales",docs:"Sales",mylots:"Sales",comm:"Sales",myagents:"Sales",people:"Manage",reports:"Manage",setup:"Manage"};
  let last="";
  $("#nav").innerHTML=navItems().map(([k,label,ic])=>{
    let pip="",g=GRP[k]||"";
    const head=g&&g!==last?'<div class="grp">'+esc(g)+"</div>":"";last=g||last;
    if(k==="pay"&&q)pip='<span class="pipcount">'+q+"</span>";
    if(k==="docs"&&dq)pip='<span class="pipcount">'+dq+"</span>";
    if(k==="mylots"&&od)pip='<span class="pipcount">'+od+"</span>";
    if(k==="remind"){const n=brokerReminders().length;if(n)pip='<span class="pipcount alert">'+n+"</span>";}
    if(k==="comm")pip='<span class="navsoon">Soon</span>';
    if(k==="people"){const n=ROLE()==="docs"?docsBrokerQueue().n:brokerApps().filter(a=>a.status==="pending").length;if(n)pip='<span class="pipcount" title="Pending broker applications">'+n+"</span>";}
    return head+'<button '+(k==="comm"?"disabled":'data-nav="'+k+'"')+' aria-current="'+(S.view===k)+'">'+icon(ic)+"<span>"+esc(label)+"</span>"+pip+"</button>";
  }).join("");
  const mine=officeLogin(S.me);   // an office account with its own log-in: name, mobile, log-in e-mail and password under My details
  $("#whoami").innerHTML='<div class="avatar">'+esc(initials(S.me.name))+'</div>'+(mine?'<button class="mebtn" type="button" data-act="mydetails" title="My details — name, mobile, log-in email, password">':"<div>")+'<div class="nm">'+esc(S.me.name)+
    '</div><div class="rl">'+esc(personTypeLabel(S.me))+'</div>'+(mine?"</button>":"</div>")+'<button class="out" data-act="signout" aria-label="Sign out" title="Sign out">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/></svg></button>';
}
const TITLES={
 dashdocs:["Dashboard","Documents waiting for your verification, verified, and returned for correction."],
 dash:["Dashboard","Reservation levels, verified bookings, deliverables and commissions across every HAUSTALK property."],
 inv:["Inventory","Every unit by status — gray not yet for sale, white open, orange RFO, yellow reserved, greens paid to verified, blues contract signing and sold."],
 sales:["Bookings","Every booking from RESERVED to SOLD, with its documents deadline."],
 pay:["Payments","Customer payment confirmation. Nothing counts until Billing & Collection confirms it against the bank records."],
 docs:["Documents","Submission confirmation, reminders to send, and booking verification by Sales Documentation."],
 people:["Brokers & Agents","Accredited brokers, their agents, and the people who applied to become brokers."],
 myagents:["My Agents","The agents you've added, up to 5. Each signs in with their email and a password you set; HausTalk encodes their accreditation details."],
 setup:["Setup","Properties, units, user groups and the booking rules."],
 remind:["Reminders","Bookings that need you now: deadlines within 3 days, the grace period, office reminders and returned documents."],
 renew:["Renew your account","Your broker account has ended. Bring your renewal documents to the HausTalk office to use the sales desk again."],
 mylots:["My Bookings","Your reservations, what each still needs, and by when."],
 reports:["Reports","Sales, collections, documents and broker results for the period you choose. Download any report as a CSV file."],
 comm:["My Commissions","Earned in full when the booking is verified; released by Administration."]
};
/* The line under "Reports" names only what this user group's reports cover. */
function reportsLede(){
  return ({cashier:"Collections you confirmed and discarded, for the period you choose. Download as a CSV file.",
    broker:"Your sales and commissions, and the documents you submitted, for the period you choose. Download as a CSV file.",
    docs:"Documents you verified and returned, for the period you choose. Download as a CSV file."}[ROLE()])||
    "Sales, collections, documents and broker results for the period you choose. Download any report as a CSV file.";
}
function render(){
  if(S.me&&!navItems().some(n=>n[0]===S.view))S.view=navItems()[0][0];   // never show a page the user group's menu does not have
  renderNav();
  const t=S.view==="reports"?["Reports",reportsLede()]:S.view==="dash"&&ROLE()==="docs"?TITLES.dashdocs:S.view==="people"&&ROLE()==="docs"?["Brokers & Agents","Broker applications and renewals — check uploaded documents (OK or Needs fixing), tick originals as they arrive, and see the accredited brokers and agents on record."]:S.view==="inv"&&ROLE()==="broker"?["Available Units","Open units you can reserve for a buyer."]:(TITLES[S.view]||["",""]);
  $("#topbar").innerHTML='<div><h1>'+esc(t[0])+'</h1><div class="lede">'+esc(t[1])+'</div></div><div class="sp"></div>'+topActions();
  const v=$("#view");v.dataset.view=S.view;   // lets the stylesheet size a page by name
  ({dash:viewDash,inv:viewInv,sales:viewSales,pay:viewPay,docs:viewDocs,people:viewPeople,setup:viewSetup,mylots:viewMyLots,comm:viewComm,myagents:viewMyAgents,reports:viewReports,remind:viewReminders,renew:viewRenewLock}[S.view]||viewDash)(v);
  bindPlan();
  if(S.demo)v.insertAdjacentHTML("afterbegin",
    '<div class="demoflag"><b>Preview build.</b> The sample bookings, buyers and brokers are invented examples, placed on real Molavera units. '+
    (S.persisted?'What you change is kept in this browser and shared across its tabs, so a broker window and an office window stay in step — but it does not reach other computers or phones. That needs the hosted version.'
                :'This browser is blocking storage, so changes live in this tab only.')+'</div>');
  if(ROLE()==="broker"&&S.me.btype!=="agent"&&accredExpiry(S.me)&&!renewLocked(S.me)){   // agents: no renewal of their own   // the account's "valid until" date: shown from 15 days before, and after it has passed
    const left=accredDaysLeft(S.me),until=fmtDate(accredExpiry(S.me));
    const pr=renewProgress(S.me),btn='<button class="btn sm" data-act="myrenewal">What to bring for renewal'+(pr.submitted?" · "+pr.verified+" of "+pr.total+" verified":"")+"</button>";
    if(left<0)v.insertAdjacentHTML("afterbegin",'<div class="acctnote bad"><div><b>Your broker account expired on '+esc(until)+'.</b> You can still reserve units, but please renew as soon as possible: bring your renewal documents to the HausTalk office.</div>'+btn+"</div>");
    else if(left<=RENEW_DUE_DAYS)v.insertAdjacentHTML("afterbegin",'<div class="acctnote"><div><b>Your broker account is valid until '+esc(until)+"</b> ("+(left===0?"today is the last day":left===1?"1 day left":left+" days left")+'). Renew with the HausTalk office before then to keep reserving units — a renewal is valid for one year.</div>'+btn+"</div>");
  }
  if(ROLE()==="broker"&&S.me.btype==="agent"&&accredExpired(S.me)){   // an agent runs on their broker's account: tell them, without a checklist of their own
    const bk=personOf(S.me.underBrokerId);
    v.insertAdjacentHTML("afterbegin",'<div class="acctnote bad"><div><b>Your broker\'s account expired on '+esc(fmtDate(accredExpiry(S.me)))+'.</b> You can still reserve units — please ask '+esc(bk?bk.name:"your broker")+' to renew with the HausTalk office as soon as possible.</div></div>');
  }
  if(S.view==="dash")v.insertAdjacentHTML("afterbegin",   // greet the person by name, with their account and today's date (above the preview note)
    '<div class="greet"><h2>Welcome back, <em>'+esc(S.me.name.split(" ")[0])+'</em></h2><div class="lede"><span class="chip acct">'+esc(personTypeLabel(S.me))+"</span> "+
    esc(S.me.name)+" · "+esc(new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"}))+"</div></div>");
}
function topActions(){
  const r=ROLE();
  if(S.view==="inv"&&r==="broker"&&accredStatus(S.me)==="suspended")return '<span class="chip bad">Accreditation suspended — you can\'t reserve new units</span>';
  if(S.view==="inv"&&(r==="broker"||r==="admin"||r==="owner"))return '<button class="btn primary" data-act="newsale">Reserve a unit</button>';
  if(S.view==="setup")return S.demo?'<button class="btn ghost" data-act="resetdemo">Reset sample data</button>':"";
  if(S.view==="docs"&&can.docs()){   // broker applicants' requirements: Administration accepts, Sales Documentation verifies
    if(hostedApps()&&S.db&&Date.now()-BA.at>20000){BA.at=Date.now();loadBrokerApps().then(()=>{if(S.view==="docs")render();});}
    const pend=brokerApps().filter(a=>a.status==="pending"),wait=pend.filter(a=>baReqList(a).some(q=>{const x=baReqOf(a,q[0]);return x.aAt&&!x.vAt;})).length;
    const apps=pend.length?'<button class="btn" data-act="brokerapps">Broker applications <span class="muted">'+pend.length+"</span>"+(wait&&can.verify()?' <span class="chip warn" style="margin-left:6px">'+wait+" to verify</span>":"")+"</button>":"";
    const rn=S.people.filter(p=>p.role==="broker"&&p.active!==false&&renewalStarted(p)),rv=rn.reduce((a,p)=>a+renewToVerify(p),0);
    const ren=rn.length||can.setup()?'<button class="btn" data-act="renewals">Broker renewals <span class="muted">'+rn.length+"</span>"+(rv&&can.verify()?' <span class="chip warn" style="margin-left:6px">'+rv+" to verify</span>":"")+"</button>":"";
    if(apps||ren)return apps+ren;
  }
  return "";
}
