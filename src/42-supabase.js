/* Email sign-in release (Dec 5, 2026): brokers, agents and office staff sign in with their email — see CHANGES-email-login.md. */
/* ============================ hosted mode: Supabase ============================ */
/* Active only in the hosted build (python3 build.py --web), which loads supabase-js and the public settings in
   web/supabase-config.js. Staff log in with the email and password created in Supabase → Authentication; the name + PIN
   screen then picks the user group as before. Data lives in one table, public.docs (collection, id, data jsonb) —
   see docs/supabase-setup.sql. The store below offers the same small interface the app already uses. */
const WEB=!!(window.HT_SUPABASE&&window.supabase&&window.supabase.createClient);
let SB=null;
const sbErr=e=>{const m=String((e&&(e.message||e.code))||"");const x=new Error(m);
  x.code=/23505|one_active_booking_per_unit|unit_taken/.test(m+(e&&e.code))?"unit_taken":/not_found|P0002/.test(m+(e&&e.code))?"invalid_argument":/JWT|auth|permission|denied|row-level|401|403/i.test(m)?"revoked":"unavailable";return x;};

function supabaseStore(){
  const cache={},subs={},timers={};
  const clone=o=>JSON.parse(JSON.stringify(o));
  const snap=c=>{const docs=Object.keys(cache[c]||{}).map(id=>({id,exists:true,data:()=>clone(cache[c][id])}));return {docs,size:docs.length,empty:!docs.length,docChanges:()=>[]};};
  const fire=c=>{clearTimeout(timers[c]);timers[c]=setTimeout(()=>(subs[c]||[]).forEach(s=>s.fn(snap(c))),40);};   // coalesce bursts into one render
  async function load(c){
    const out={};
    for(let from=0;;from+=1000){
      const {data,error}=await SB.from("docs").select("id,data").eq("collection",c).order("id").range(from,from+999);
      if(error)throw sbErr(error);
      data.forEach(r=>{out[r.id]=r.data;});
      if(data.length<1000)break;
    }
    cache[c]=out;
  }
  // A change notice only says which row changed; read the row itself so large bookings (with proof images) arrive whole.
  async function refresh(c,id){
    const {data,error}=await SB.from("docs").select("data").eq("collection",c).eq("id",id).maybeSingle();
    if(error)return;
    cache[c]=cache[c]||{};
    if(data)cache[c][id]=data.data;else delete cache[c][id];
    fire(c);
  }
  async function resyncAll(){try{await Promise.all(COLS.map(load));COLS.forEach(fire);}catch(e){}}
  let channel=null,lastSync=Date.now(),dropped=false;
  function listen(){
    channel=SB.channel("docs-changes")
      .on("postgres_changes",{event:"*",schema:"public",table:"docs"},p=>{
        const row=p.eventType==="DELETE"?p.old:p.new;if(!row||!row.collection||!row.id)return;
        if(p.eventType==="DELETE"){if(cache[row.collection])delete cache[row.collection][row.id];fire(row.collection);}
        else refresh(row.collection,row.id);
      })
      .subscribe(status=>{
        if(status==="SUBSCRIBED"&&dropped){dropped=false;resyncAll();}          // back after a dropped connection: catch up
        if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED")dropped=true;
      });
    // Coming back to the tab after a while: catch up on anything missed while the computer slept.
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-lastSync>60000){lastSync=Date.now();resyncAll();}});
  }
  const ref=(c,id)=>({id,path:c+"/"+id,
    async get(){const {data}=await SB.from("docs").select("data").eq("collection",c).eq("id",id).maybeSingle();return {id,exists:!!data,data:()=>data?clone(data.data):undefined};},
    async set(o){const {error}=await SB.from("docs").upsert({collection:c,id,data:o,updated_at:new Date().toISOString()},{onConflict:"collection,id"});if(error)throw sbErr(error);await refresh(c,id);},
    async update(o){const {error}=await SB.rpc("merge_doc",{p_collection:c,p_id:id,p_patch:o});if(error)throw sbErr(error);await refresh(c,id);},
    async delete(){const {error}=await SB.from("docs").delete().eq("collection",c).eq("id",id);if(error)throw sbErr(error);await refresh(c,id);}
  });
  return {
    load,listen,refresh,   // refresh: re-read one record that a database function changed (realtime also brings it, a moment later)
    resync:resyncAll,      // re-read everything (after someone else reserved the unit first)
    // Is there already an active booking on this unit in the database (not only on this screen)? id: the booking id, null if none.
    async unitTaken(lotId){try{const {data,error}=await SB.from("docs").select("id").eq("collection","sales").eq("data->>lotId",lotId).neq("data->>status","cancelled").limit(1);
      if(error)return null;return data&&data[0]?data[0].id:null;}catch(e){return null;}},
    doc(p){const a=p.split("/");return ref(a.slice(0,-1).join("/"),a[a.length-1]);},
    collection(c){return {path:c,doc:id=>ref(c,id||uid("d")),
      add:async o=>{const r=ref(c,uid("d"));await r.set(o);return r;},
      onSnapshot(fn,err){const s={fn,err};(subs[c]=subs[c]||[]).push(s);if(cache[c])fire(c);return()=>{subs[c]=(subs[c]||[]).filter(x=>x!==s);};}};}
  };
}

/* ---------- broker applications ----------
   "Apply as a broker" is a public form: on the hosted desk it sits on the login page and needs no account. Applications live in their
   own table, public.broker_apps (docs/supabase-broker-apps.sql): the public can only add one, or look up the status of their own
   mobile number, through two database functions; signed-in staff read and update the table. In the offline preview (and the hosted
   "Try the demo", which never shows the form) they stay in settings/main, in this browser only. */
const BA={list:[],ready:false,at:0};
const hostedApps=()=>!!(S.web&&SB);   // the hosted desk, before or after login
const baRow=r=>({id:r.id,name:r.name,mobile:phMobile(r.mobile)||r.mobile,email:r.email||"",biz:r.biz||"",btype:r.btype||"individual",note:r.note||"",status:r.status||"pending",at:r.created_at,reqs:r.reqs||{},code:r.code||""});
const BA_MSGS=()=>({bad_mobile:MOBILE_MSG,bad_name:"Enter your full name.",too_many:"That mobile number already sent 3 applications today. Please wait for the office to contact you, or check your status.",
  busy:"We're receiving a lot of applications right now. Please try again tomorrow, or visit the HausTalk office."});
function baError(error){
  const m=String((error&&(error.message||error.code))||"");
  const BA_MSG=BA_MSGS(),k=Object.keys(BA_MSG).find(x=>m.includes(x));if(k)return BA_MSG[k];
  if(/PGRST202|Could not find the function|does not exist|schema cache/i.test(m+" "+((error&&error.code)||"")))return "Online applications aren't switched on yet. Please contact the HausTalk office.";
  return "Couldn't send this right now — check your internet connection and try again.";
}
function brokerApps(){return hostedApps()?BA.list:(RULES().brokerApps||[]);}
async function loadBrokerApps(){
  if(!hostedApps()||!S.db)return;
  try{const {data,error}=await SB.from("broker_apps").select("*").order("created_at",{ascending:false}).limit(500);
    if(error)throw error;BA.list=(data||[]).map(baRow);BA.ready=true;}
  catch(e){BA.list=[];BA.ready=false;}
  BA.at=Date.now();
}
function listenBrokerApps(){
  try{SB.channel("broker-apps").on("postgres_changes",{event:"*",schema:"public",table:"broker_apps"},()=>{loadBrokerApps().then(brokerAppsChanged);}).subscribe();}catch(e){}
}
/* The list changed (someone else ticked a requirement, a new application came in): refresh what is on screen. */
function brokerAppsChanged(){
  if(!S.me)return;
  if(S.view==="setup"||S.view==="docs")render();
  if($("#modal").classList.contains("on")&&$("#modal [data-bapps]"))mBrokerApps();
}
/* Ticks or unticks one step of one requirement of an application. true when saved. */
async function setBrokerAppReq(id,key,step,on){
  const by=(S.me&&S.me.name)||"";
  if(hostedApps()){
    try{const {error}=await SB.rpc("broker_app_req",{p_id:id,p_key:key,p_step:step,p_on:!!on,p_by:by});
      if(error){const m=String(error.message||"");
        toast(/bad_req/.test(m)&&step==="ok"?"Online checking isn't switched on in the database yet (run docs/supabase-broker-uploads.sql in Supabase).":/not_accepted/.test(m)?"This requirement has to be ticked Accepted before it can be verified.":
          /PGRST202|Could not find the function|schema cache/i.test(m+" "+(error.code||""))?"The requirements checklist isn't switched on in the database yet (run the updated setup file in Supabase).":
          "Couldn't save — "+(m||"unknown"));return false;}
      await loadBrokerApps();return true;}
    catch(e){toast("Couldn't save — check your internet connection.");return false;}
  }
  const apps=(RULES().brokerApps||[]),app=apps.find(a=>a.id===id);if(!app)return false;
  const next=baApplyStep(baReqOf(app,key),step,on,by);
  if(!next){toast("This requirement has to be ticked Accepted before it can be verified.");return false;}
  return await save("settings/main",{brokerApps:apps.map(a=>a.id===id?Object.assign({},a,{reqs:Object.assign({},a.reqs||{},{[key]:next})}):a)});
}
/* ---- Online document upload (Dec 2026) ----
   Each application has a short code (HT-7K3P) the applicant keeps and a long token their browser remembers (BA_ACCESS_KEY).
   Same browser: the mobile number is enough. Another phone or computer: mobile + code (broker_app_open) gives the token back.
   Hosted: files go to the private bucket "broker-docs" (docs/supabase-broker-uploads.sql); the preview keeps them in the record. */
const BA_ACCESS_KEY="haustalk.baAccess";
function baAccessAll(){try{return JSON.parse(localStorage.getItem(BA_ACCESS_KEY)||"{}")||{};}catch(e){return {};}}
const baAccessOf=id=>id?(baAccessAll()[id]||null):null;
function baAccessSave(id,o){try{const a=baAccessAll();a[id]=Object.assign({},a[id]||{},o);localStorage.setItem(BA_ACCESS_KEY,JSON.stringify(a));}catch(e){}}
const BA_UP_MAX=10*1024*1024;
const baNewCode=()=>{const abc="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let c="HT-";const r=new Uint32Array(4);try{crypto.getRandomValues(r);}catch(e){for(let i=0;i<4;i++)r[i]=Math.floor(Math.random()*1e9);}
  for(let i=0;i<4;i++)c+=abc[r[i]%abc.length];return c;};
const baNewToken=()=>{const r=new Uint8Array(32);try{crypto.getRandomValues(r);}catch(e){for(let i=0;i<32;i++)r[i]=Math.floor(Math.random()*256);}return Array.from(r,x=>x.toString(16).padStart(2,"0")).join("");};
const baCodeNorm=c=>{let v=String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"");if(v.length===6&&v.startsWith("HT"))v=v.slice(2);return v;};
/* What the applicant may see: progress only (mobile number), or — with the token — names, code, file names and the office's notes. Never staff names. */
function baPublic(a,full){
  const reqs={};Object.keys(a.reqs||{}).forEach(k=>{const q=a.reqs[k]||{};
    reqs[k]={sAt:q.sAt||"",aAt:q.aAt||"",vAt:q.vAt||"",fAt:q.fAt||"",oAt:q.oAt||""};
    if(full){reqs[k].fNote=q.fNote||"";reqs[k].file=q.file&&(q.file.path||q.file.data)?{name:q.file.name,size:q.file.size,at:q.file.at}:null;}});
  const o={id:a.id,status:a.status||"pending",at:a.at,mobile:a.mobile,btype:a.btype||"individual",reqs};
  if(full)Object.assign(o,{name:a.name,lastName:a.lastName,firstName:a.firstName,middleName:a.middleName,suffix:a.suffix,code:a.code||"",email:a.email||"",biz:a.biz||"",full:true});
  return o;
}
const baFromRpc=(d,mobile)=>d&&d.status?{id:d.id,status:d.status,at:d.created_at,mobile,btype:d.btype||"individual",reqs:d.reqs||{},
  name:d.name,code:d.code||"",email:d.email||"",biz:d.biz||"",full:!!d.code}:null;
/* Returns {ok:true,app} or {ok:false,msg}. The app comes back with its code; the token is remembered in this browser. */
async function submitBrokerApp(app){
  if(hostedApps()){
    try{const {data,error}=await SB.rpc("submit_broker_app",{p_name:app.name,p_mobile:app.mobile,p_email:app.email||"",p_biz:app.biz||"",p_btype:app.btype||"individual",p_note:app.note||""});
      if(error)return {ok:false,msg:baError(error)};
      const id=(data&&data.id)||app.id;if(data&&data.token)baAccessSave(id,{token:data.token,code:data.code||"",mobile:app.mobile});
      return {ok:true,app:Object.assign({},app,{id,at:(data&&data.created_at)||app.at,status:(data&&data.status)||"pending",code:(data&&data.code)||"",reqs:{},full:!!(data&&data.code)})};}
    catch(e){return {ok:false,msg:baError(e)};}
  }
  const rec=Object.assign({},app,{code:baNewCode(),token:baNewToken()});
  const apps=(RULES().brokerApps||[]).concat([rec]);
  if(!(await save("settings/main",{brokerApps:apps})))return {ok:false,msg:"Couldn't save the application."};
  baAccessSave(rec.id,{token:rec.token,code:rec.code,mobile:rec.mobile});
  return {ok:true,app:baPublic(rec,true)};
}
/* The latest application for a mobile number (progress only), or null; {error} when the lookup itself failed. */
async function findBrokerApp(mobile){
  if(hostedApps()){
    try{const {data,error}=await SB.rpc("broker_app_status",{p_mobile:mobile});
      if(error)return {error:baError(error)};
      return baFromRpc(data,mobile);}
    catch(e){return {error:baError(e)};}
  }
  const a=(RULES().brokerApps||[]).filter(a=>a.mobile===mobile).sort((a,b)=>new Date(b.at)-new Date(a.at))[0];
  return a?baPublic(a,false):null;
}
/* With the token this browser remembers: the full view (file names, notes, code), or null. */
async function viewBrokerApp(id,token){
  if(!id||!token)return null;
  if(hostedApps()){
    try{const {data,error}=await SB.rpc("broker_app_view",{p_id:id,p_token:token});if(error||!data)return null;return baFromRpc(data,"");}
    catch(e){return null;}
  }
  const a=(RULES().brokerApps||[]).find(x=>x.id===id&&x.token===token);return a?baPublic(a,true):null;
}
let baTries=0;
/* Mobile + code (another phone or computer): {ok:true,id,token} — remembered here — or {ok:false,msg}. */
async function openBrokerApp(mobile,code){
  const why={bad_code:"That code doesn't match this mobile number. Check it (it looks like HT-7K3P), or ask the HausTalk office.",
    too_many_tries:"Too many wrong codes for this number. Please try again in an hour, or ask the HausTalk office.",bad_mobile:MOBILE_MSG};
  if(!baCodeNorm(code))return {ok:false,msg:"Enter your application code — it looks like HT-7K3P."};
  if(hostedApps()){
    try{const {data,error}=await SB.rpc("broker_app_open",{p_mobile:mobile,p_code:code});
      if(error)return {ok:false,msg:/PGRST202|schema cache|does not exist/i.test(String(error.message||"")+" "+(error.code||""))?"Online upload isn't switched on yet. Please contact the HausTalk office.":baError(error)};
      if(!data||!data.ok)return {ok:false,msg:why[(data&&data.reason)||"bad_code"]||why.bad_code};
      baAccessSave(data.id,{token:data.token,mobile});return {ok:true,id:data.id,token:data.token};}
    catch(e){return {ok:false,msg:baError(e)};}
  }
  if(++baTries>8)return {ok:false,msg:why.too_many_tries};
  const a=(RULES().brokerApps||[]).filter(x=>x.mobile===mobile&&baCodeNorm(x.code)===baCodeNorm(code)).sort((x,y)=>new Date(y.at)-new Date(x.at))[0];
  if(!a)return {ok:false,msg:why.bad_code};
  baAccessSave(a.id,{token:a.token,code:a.code,mobile});return {ok:true,id:a.id,token:a.token};
}
/* A chosen photo or PDF, made ready to upload: photos are turned into a JPEG no larger than ~2000 px. Throws "bad_type" / "too_big" / "bad_image". */
async function baPrepFile(file){
  const type=String(file.type||"").toLowerCase(),name=String(file.name||"file");
  if(type==="application/pdf"||/\.pdf$/i.test(name)){if(file.size>BA_UP_MAX)throw new Error("too_big");return {blob:file,type:"application/pdf",ext:"pdf",name};}
  if(!/^image\//.test(type)&&!/\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(name))throw new Error("bad_type");
  const img=await new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);res(im);};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("bad_image"));};im.src=u;});
  const max=hostedApps()?2000:1300,k=Math.min(1,max/Math.max(img.naturalWidth||1,img.naturalHeight||1));
  const c=document.createElement("canvas");c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
  const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(res=>c.toBlob(res,"image/jpeg",hostedApps()?.82:.7));
  if(!blob)throw new Error("bad_image");if(blob.size>BA_UP_MAX)throw new Error("too_big");
  return {blob,type:"image/jpeg",ext:"jpg",name:name.replace(/\.[^.]+$/,"")+".jpg"};
}
const baBlobData=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error("read"));r.readAsDataURL(b);});
const BA_UP_MSG={bad_type:"Use a photo (JPG or PNG) or a PDF.",too_big:"That file is larger than 10 MB. Take a photo instead, or make the PDF smaller.",
  bad_image:"That photo couldn't be opened. Try taking it again, or upload a JPG, PNG or PDF.",already_ok:"The office already checked this one (or you handed it in) — no need to upload it again.",
  no_access:"This page needs your application code again. Go back and use Check my status.",preview_full:"This preview build can't keep a file that large. Try a photo instead."};
/* Uploads one requirement's file for the applicant. {ok:true,app} (the refreshed full view) or {ok:false,msg}. */
async function uploadBrokerDoc(id,token,key,file){
  let f;try{f=await baPrepFile(file);}catch(e){return {ok:false,msg:BA_UP_MSG[e.message]||BA_UP_MSG.bad_image};}
  if(hostedApps()){
    const path=id+"/"+token+"/"+key+"-"+Date.now()+"."+f.ext;
    try{const {error}=await SB.storage.from("broker-docs").upload(path,f.blob,{contentType:f.type,upsert:false});
      if(error){const m=String(error.message||error.error||"");
        return {ok:false,msg:/size|too large|exceed/i.test(m)?BA_UP_MSG.too_big:/mime|type/i.test(m)?BA_UP_MSG.bad_type:/bucket not found/i.test(m)?"Online upload isn't switched on yet. Please contact the HausTalk office.":"Couldn't upload — check your internet connection and try again."};}
      const {data,error:e2}=await SB.rpc("broker_app_file",{p_id:id,p_token:token,p_key:key,p_path:path,p_name:f.name,p_type:f.type,p_size:f.blob.size});
      if(e2){const m=String(e2.message||"");const k=Object.keys(BA_UP_MSG).find(x=>m.includes(x));return {ok:false,msg:k?BA_UP_MSG[k]:"Couldn't save the upload — try again."};}
      return {ok:true,app:baFromRpc(data,"")};}
    catch(e){return {ok:false,msg:"Couldn't upload — check your internet connection and try again."};}
  }
  if(f.blob.size>2.5*1024*1024)return {ok:false,msg:BA_UP_MSG.preview_full};
  const apps=(RULES().brokerApps||[]),a=apps.find(x=>x.id===id&&x.token===token);if(!a)return {ok:false,msg:BA_UP_MSG.no_access};
  const q=baReqOf(a,key);if(q.oAt||q.sAt)return {ok:false,msg:BA_UP_MSG.already_ok};
  const now=new Date().toISOString(),data=await baBlobData(f.blob);
  const next=Object.assign({},q,{fAt:"",fBy:"",fNote:"",file:{name:f.name,type:f.type,size:f.blob.size,at:now,data}});
  const rec=Object.assign({},a,{reqs:Object.assign({},a.reqs||{},{[key]:next})});
  if(!(await save("settings/main",{brokerApps:apps.map(x=>x.id===id?rec:x)})))return {ok:false,msg:BA_UP_MSG.preview_full};
  return {ok:true,app:baPublic(rec,true)};
}
/* Office: "Needs fixing" with a note the applicant sees. true when saved. */
async function fixBrokerAppReq(id,key,note){
  const by=(S.me&&S.me.name)||"",n=String(note||"").trim().slice(0,500);
  if(n.length<3){toast("Write what they should fix — the applicant sees this note.");return false;}
  if(hostedApps()){
    try{const {error}=await SB.rpc("broker_app_fix",{p_id:id,p_key:key,p_note:n,p_by:by});
      if(error){toast(/PGRST202|schema cache|does not exist/i.test(String(error.message||"")+" "+(error.code||""))?"Needs fixing isn't switched on in the database yet (run docs/supabase-broker-uploads.sql in Supabase).":"Couldn't save — "+(error.message||"unknown"));return false;}
      await loadBrokerApps();return true;}
    catch(e){toast("Couldn't save — check your internet connection.");return false;}
  }
  const apps=(RULES().brokerApps||[]),app=apps.find(a=>a.id===id);if(!app)return false;
  const next=Object.assign({},baReqOf(app,key),{fAt:new Date().toISOString(),fBy:by,fNote:n,oAt:"",oBy:""});
  return await save("settings/main",{brokerApps:apps.map(a=>a.id===id?Object.assign({},a,{reqs:Object.assign({},a.reqs||{},{[key]:next})}):a)});
}
/* Office: open an uploaded file in a new tab (a short-lived link on the hosted desk). */
async function openBrokerDoc(id,key){
  const app=brokerApps().find(a=>a.id===id),f=app&&baReqOf(app,key).file;if(!f)return;
  const w=window.open("","_blank");
  try{
    let url;
    if(f.data){const b=await (await fetch(f.data)).blob();url=URL.createObjectURL(b);}
    else{const {data,error}=await SB.storage.from("broker-docs").createSignedUrl(f.path,600);if(error||!data)throw error||new Error("no url");url=data.signedUrl;}
    if(w)w.location.href=url;else location.assign(url);
  }catch(e){if(w)w.close();toast("Couldn't open the file — "+((e&&e.message)||"try again")+".");}
}
async function setBrokerAppStatus(id,status){
  if(hostedApps()){
    try{const {error}=await SB.from("broker_apps").update({status,handled_at:new Date().toISOString(),handled_by:(S.me&&S.me.name)||""}).eq("id",id);
      if(error){toast("Couldn't update the application — "+(error.message||"unknown"));return false;}
      await loadBrokerApps();return true;}
    catch(e){toast("Couldn't update the application.");return false;}
  }
  const apps=(RULES().brokerApps||[]).map(a=>a.id===id?Object.assign({},a,{status}):a);
  return await save("settings/main",{brokerApps:apps});
}

/* Approving an application gives the new broker the next User ID (HTB-0492 …), an accredited record valid for one year, and a place on
   the accredited list, so they can use "Set up broker login". Hosted: database function broker_approve (docs/supabase-broker-approve.sql). */
async function approveBrokerApp(app){
  const by=(S.me&&S.me.name)||"";
  if(hostedApps()){
    try{const {data,error}=await SB.rpc("broker_approve",{p_app:app.id,p_by:by});
      if(error){const m=String(error.message||"");
        return {ok:false,msg:/not_pending/.test(m)?"This application was already handled.":/not_allowed/.test(m)?"Only the office can approve applications.":
          /broker_approve|schema cache|does not exist|PGRST202/i.test(m+" "+(error.code||""))?"Approving with a User ID is not switched on in the database yet (run the approval script in Supabase).":"Couldn't approve — "+(m||"unknown")};}
      if(S.db&&S.db.refresh)await S.db.refresh("people",data.personId);
      await loadBrokerApps();
      return {ok:true,loginId:data.loginId,personId:data.personId,expiry:data.expiry};}
    catch(e){return {ok:false,msg:"Couldn't approve — check your internet connection."};}
  }
  const n=S.people.map(p=>/^HTB-(\d+)$/.exec(p.loginId||"")).filter(Boolean).reduce((a,m)=>Math.max(a,+m[1]),0)+1,loginId="HTB-"+String(n).padStart(4,"0");
  const id="htb"+String(n).padStart(4,"0"),expiry=addYears(today(),1);
  const ok=await create("people",id,{name:app.name,role:"broker",btype:"broker",underBrokerId:"",phone:app.mobile,email:app.email||"",agency:app.biz||"",rate:0,pin:"",active:true,loginId,appId:app.id,
    accred:{status:"accredited",realty:app.biz||"",bizType:app.btype==="corp"?"corp":"individual",expiry,approvedAt:today(),approvedBy:by}});
  if(!ok)return {ok:false,msg:"Couldn't create the broker."};
  await setBrokerAppStatus(app.id,"approved");
  return {ok:true,loginId,personId:id,expiry};
}

/* ---------- broker logins: User ID + password ----------
   Brokers loaded from HausTalk's accredited list each have a User ID (HTB-0001). The first time, a broker finds their name, sees the User ID
   and sets their own password (no temporary password is handed out); from then on they log in with the User ID and that password.
   Hosted desk: three database functions (docs/supabase-broker-logins.sql) — broker_find and broker_activate are public, broker_reset is for
   the office login only — and every activated broker is their own Supabase Auth user whose e-mail is just a label built from the User ID.
   The Auth user carries the broker's person id in app_metadata (server-written), so the desk opens straight into that broker's account and
   never shows the name + PIN list. Offline preview: the same screens over the sample brokers, with the password kept in this browser. */
const BK_DOMAIN="@brokers.haustalk.internal";   // keep in step with ht_broker_email() in the SQL
const bkEmail=id=>id.toLowerCase()+BK_DOMAIN;
const hostedLogins=()=>!!(S.web&&SB);
const bkStore={   // the last User ID used on this device (never the password)
  get(k){try{return localStorage.getItem(k)||"";}catch(e){return "";}},
  set(k,v){try{localStorage.setItem(k,v);}catch(e){}}
};
const BK_MSGS=()=>({weak_password:"Use a password of at least 8 characters.",bad_mobile:MOBILE_MSG,bad_email:EMAIL_MSG,
  no_account:"We couldn't find that User ID. Search for your name again.",
  already_active:"This account already has a password. Sign in with your email — or ask the HausTalk office to reset it if that wasn't you.",
  too_many:"Too many accounts were set up from this internet connection today. Please try again tomorrow, or ask the HausTalk office.",
  not_allowed:"Only the office login can reset a broker's password."});
function bkError(error){
  const m=String((error&&(error.message||error.code))||"");
  const M=BK_MSGS(),k=Object.keys(M).find(x=>m.includes(x));if(k)return M[k];
  if(/PGRST202|Could not find the function|does not exist|schema cache/i.test(m+" "+((error&&error.code)||"")))return "Broker logins aren't switched on yet. Please contact the HausTalk office.";
  return "Couldn't reach the sales desk — check your internet connection and try again.";
}
const bkPlain=s=>String(s||"").toLowerCase().replace(/ñ/g,"n").normalize("NFKD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim();
async function bkHash(loginId,pw){   // preview only
  const s="haustalk|"+loginId+"|"+pw;
  try{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("");}
  catch(e){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return "x"+(h>>>0).toString(16);}
}
const bkPreviewOf=id=>S.people.find(p=>p.loginId===id&&p.role==="broker");
/* Name search: {rows:[{loginId,name,realty,ready}],more} — ready means the account already has a password — or {error}. */
async function brokerFind(q){
  if(hostedLogins()){
    try{const {data,error}=await SB.rpc("broker_find",{p_q:q});
      if(error)return {error:bkError(error)};
      return {rows:(data&&data.rows)||[],more:!!(data&&data.more)};}
    catch(e){return {error:bkError(e)};}
  }
  const words=bkPlain(q).split(" ").filter(Boolean);
  if(words.join("").length<3)return {rows:[],more:false};
  const all=S.people.filter(p=>p.loginId&&p.role==="broker"&&p.active!==false)
    .filter(p=>{const hay=bkPlain(p.name+" "+(p.agency||""));return words.every(w=>hay.includes(w));}).sort((a,b)=>a.name.localeCompare(b.name));
  return {rows:all.slice(0,8).map(p=>({loginId:p.loginId,name:p.name,realty:p.agency||"",ready:!!p.activatedAt})),more:all.length>8};
}
/* First login: sets the password of an account that has none. {ok:true} or {ok:false,msg,code}. */
async function brokerActivate(loginId,password,mobile,email){
  if(hostedLogins()){
    try{const {error}=await SB.rpc("broker_activate",{p_login:loginId,p_password:password,p_mobile:mobile,p_email:email||""});
      if(error)return {ok:false,msg:bkError(error),code:String(error.message||"")};
      return {ok:true};}
    catch(e){return {ok:false,msg:bkError(e),code:""};}
  }
  const p=bkPreviewOf(loginId);
  if(!p)return {ok:false,msg:BK_MSGS().no_account,code:"no_account"};
  if(p.activatedAt)return {ok:false,msg:BK_MSGS().already_active,code:"already_active"};
  const body={pwHash:await bkHash(loginId,password),phone:mobile,activatedAt:new Date().toISOString()};if(email)body.email=email;
  return (await save("people/"+p.id,body))?{ok:true}:{ok:false,msg:"Couldn't save your password.",code:""};
}
/* Log in with a User ID. {ok:true[,person]} or {ok:false,msg}. On the hosted desk the caller then loads the data (startWebStore). */
async function brokerSignIn(loginId,password){
  const wrong="That User ID and password don't match. Check them and try again.";
  if(hostedLogins()){
    try{const {data,error}=await SB.auth.signInWithPassword({email:bkEmail(loginId),password});
      if(error)return {ok:false,msg:/invalid|credentials/i.test(error.message||"")?wrong:"Couldn't log in: "+error.message};
      S.account=loginId;S.authPerson=((data.user&&data.user.app_metadata)||{}).personId||"";
      return {ok:true};}
    catch(e){return {ok:false,msg:bkError(e)};}
  }
  const p=bkPreviewOf(loginId);
  if(!p||!p.pwHash||p.active===false||p.pwHash!==await bkHash(loginId,password))return {ok:false,msg:wrong};
  return {ok:true,person:p};
}
/* Sign in with an EMAIL (brokers, agents and office staff). A broker's or agent's Supabase login is kept under a label built from
   their User ID, so the database tells us which login the email belongs to (ht_login_email, docs/supabase-email-login.sql); an office
   account's login is its real email. {ok:true[,person]} or {ok:false,msg}. */
const EMAIL_WRONG="That email and password don't match. Check them and try again.";
const EMAIL_SHARED="This email is used by more than one account, so it can't be used to sign in. Please contact the HausTalk office.";
const emailOwner=mail=>{   // preview / demo: the broker or agent whose email (or email on record) this is
  const m=String(mail||"").trim().toLowerCase();
  const hits=S.people.filter(p=>p.role==="broker"&&p.loginId&&p.active!==false&&[p.email,p.recordEmail].some(e=>String(e||"").trim().toLowerCase()===m));
  return hits.length>1?"ambiguous":hits[0]||null;};
async function emailSignIn(mail,password){
  const m=String(mail||"").trim().toLowerCase();
  if(hostedLogins()){
    let label=null;
    try{const {data,error}=await SB.rpc("ht_login_email",{p_email:m});label=error?null:data;}   // if the lookup is unavailable, an office email still signs in directly
    catch(e){label=null;}
    if(label==="ambiguous")return {ok:false,msg:EMAIL_SHARED};
    try{const {data,error}=await SB.auth.signInWithPassword({email:label||m,password});
      if(error)return {ok:false,msg:/invalid|credentials/i.test(error.message||"")?EMAIL_WRONG:"Couldn't log in: "+error.message};
      const meta=(data.user&&data.user.app_metadata)||{};
      S.account=label?(meta.loginId||m):((data.user&&data.user.email)||m);S.authPerson=meta.personId||"";
      return {ok:true};}
    catch(e){return {ok:false,msg:bkError(e)};}
  }
  const p=emailOwner(m);
  if(p==="ambiguous")return {ok:false,msg:EMAIL_SHARED};
  if(!p)return {ok:false,msg:EMAIL_WRONG};
  const r=await brokerSignIn(p.loginId,password);
  return r.ok?r:{ok:false,msg:EMAIL_WRONG};
}
/* Office only: removes the broker's password so they go through "Set up broker login" again. */
async function brokerReset(p){
  if(hostedLogins()){
    try{const {error}=await SB.rpc("broker_reset",{p_login:p.loginId});
      if(error)return {ok:false,msg:bkError(error)};
      return {ok:true};}
    catch(e){return {ok:false,msg:bkError(e)};}
  }
  return (await save("people/"+p.id,{pwHash:"",activatedAt:""}))?{ok:true}:{ok:false,msg:"Couldn't reset the login."};
}

/* Office accounts (hosted desk only): they log in with their e-mail (owner@haustalk.inc …). The database creates them with a
   default password, which each person can change under My details (officeSetPassword). The Owner can hand out a temporary
   one (officePasswordReset); after that the person must choose their own before the desk opens. */
async function officeSetPassword(p,password){
  if(!hostedLogins()){   // preview: an agent's own password (the hash lives on their record, like a broker's)
    if(!p.loginId)return {ok:false,msg:"Not available in the preview."};
    const h=await bkHash(p.loginId,password);if(h===p.pwHash)return {ok:false,msg:"Choose a password that is different from the current one."};
    return (await save("people/"+p.id,{pwHash:h,mustChangePassword:"",activatedAt:new Date().toISOString()}))?{ok:true}:{ok:false,msg:"Couldn't save the password."};}
  try{const {error}=await SB.auth.updateUser({password});
    if(error){const m=String(error.message||"");
      return {ok:false,msg:/different from the old|same_password/i.test(m)?"Choose a password that is different from the current one.":/weak|at least|characters/i.test(m)?"That password is too weak — use at least 8 characters.":/reauth/i.test(m)?"For safety, log out and log in again, then change the password right away.":"Couldn't save the password: "+m};}
    if(!await save("people/"+p.id,{mustChangePassword:"",defaultPassword:"",activatedAt:new Date().toISOString()}))return {ok:false,msg:"Your password is saved, but the desk could not record it. Reload the page."};
    return {ok:true};}
  catch(e){return {ok:false,msg:bkError(e)};}
}
/* Owner (or Administration for Sales Documentation / Billing & Collection) adds office staff: the database makes their record and their
   own e-mail login with a temporary password, shown once. docs/supabase-office-add.sql */
async function officeAddPerson(o){
  if(!hostedLogins())return {ok:false,msg:"Not available in the preview."};
  try{const {data,error}=await SB.rpc("office_add_person",{p_last:o.lastName||"",p_first:o.firstName||"",p_middle:o.middleName||"",p_suffix:o.suffix||"",p_role:o.role,p_email:o.email,p_phone:o.phone||""});
    if(error){const m=String(error.message||"");
      return {ok:false,field:/email/.test(m)?"u_email":"",msg:/email_taken/.test(m)?"That e-mail is already used by another login.":/bad_email/.test(m)?EMAIL_MSG:/not_allowed/.test(m)?"Only the Owner can add this user group (Administration can add Sales Documentation and Billing & Collection).":
        /office_add_person|schema cache|does not exist|PGRST202/i.test(m+" "+(error.code||""))?"Adding office staff is not switched on in the database yet — run docs/supabase-office-add.sql in the Supabase SQL Editor.":"Couldn't add — "+(m||"unknown")};}
    if(S.db&&S.db.refresh)await S.db.refresh("people",data.personId);
    return {ok:true,personId:data.personId,loginId:data.loginId,email:data.email,password:String(data.password||"")};}
  catch(e){return {ok:false,msg:bkError(e)};}
}
async function officePasswordReset(p){
  if(!hostedLogins())return {ok:false,msg:"Not available in the preview."};
  try{const {data,error}=await SB.rpc("office_password_reset",{p_login:p.loginEmail||p.loginId});
    if(error){const m=String(error.message||"");
      return {ok:false,msg:/not_allowed/.test(m)?"Only the Owner, logged in with the Owner's own e-mail, can reset an office password.":/no_account/.test(m)?"This account has no login in the database yet.":/office_password_reset|schema cache|does not exist/i.test(m)?"Office logins are not switched on in the database yet (run the database setup file in Supabase).":bkError(error)};}
    if(S.db&&S.db.refresh)await S.db.refresh("people",p.id);
    return {ok:true,password:String(data||"")};}
  catch(e){return {ok:false,msg:bkError(e)};}
}

/* Change the e-mail an office account logs in with: the person themselves, or the Owner. */
async function officeSetLoginEmail(p,email){
  if(!hostedLogins())return {ok:false,msg:"Not available in the preview."};
  try{const {data,error}=await SB.rpc("office_set_login_email",{p_person:p.id,p_email:email});
    if(error){const m=String(error.message||"");
      return {ok:false,msg:/email_taken/.test(m)?"That e-mail is already used by another login.":/bad_email/.test(m)?EMAIL_MSG:/not_allowed/.test(m)?"Only the person themselves or the Owner can change this log-in e-mail.":/no_account/.test(m)?"This account has no login in the database yet.":/office_set_login_email|schema cache|does not exist/i.test(m)?"Changing the log-in e-mail is not switched on in the database yet (run the office log-in script in Supabase).":bkError(error)};}
    const mail=String(data||email);
    if(S.me&&S.me.id===p.id){S.account=mail;bkStore.set("haustalk.loginId",mail);}
    return {ok:true,email:mail};}
  catch(e){return {ok:false,msg:bkError(e)};}
}

/* Agents: their broker adds them with a temporary password; the database gives the next User ID (HTA-0001 …). At the agent's first
   log-in the desk makes them choose their own. The broker gives a new temporary password when one is forgotten. */
const AG_MSGS={not_allowed:"Only the agent's own broker can do this, while the broker's account is active.",bad_name:"Enter the agent's full name.",
  bad_mobile:"Mobile number must be 11 digits and start with 09.",bad_email:"Enter a valid email address.",weak_password:"Use a temporary password of at least 8 characters.",
  too_many:"You already have 5 agents. Ask Administration to add more.",no_account:"This agent has no login in the database."};
const agError=e=>{const m=String((e&&e.message)||e||""),k=Object.keys(AG_MSGS).find(x=>m.includes(x));
  return k?AG_MSGS[k]:/agent_create|agent_reset|schema cache|does not exist|PGRST202/i.test(m+" "+((e&&e.code)||""))?"Agent logins are not switched on in the database yet (run the agent login script in Supabase).":"Couldn't save — "+(m||"check your internet connection");};
async function agentCreate(a,password,personId){
  if(hostedLogins()){
    try{const {data,error}=await SB.rpc("agent_create",{p_name:a.name,p_mobile:a.phone,p_email:a.email,p_password:password,p_person:personId||null});
      if(error)return {ok:false,msg:agError(error)};
      const parts={};["lastName","firstName","middleName","suffix"].forEach(k=>{if(a[k]!=null)parts[k]=a[k];});
      if(Object.keys(parts).length)await save("people/"+data.personId,parts);   // the database function takes the composed name; the parts go on the record here
      else if(S.db&&S.db.refresh)await S.db.refresh("people",data.personId);
      return {ok:true,loginId:data.loginId,personId:data.personId};}
    catch(e){return {ok:false,msg:agError(e)};}
  }
  const loginId=nextAgentId(),id=personId||uid("p"),body={name:a.name,lastName:a.lastName||"",firstName:a.firstName||"",middleName:a.middleName||"",suffix:a.suffix||"",role:"broker",btype:"agent",underBrokerId:S.me.id,phone:a.phone,email:a.email,pin:"",loginId,
    pwHash:await bkHash(loginId,password),mustChangePassword:true,active:true};
  if(!personId){body.agency="";body.rate=normRate(S.me.rate)||0;}
  const ok=personId?await save("people/"+id,body):await create("people",id,body);
  return ok?{ok:true,loginId,personId:id}:{ok:false,msg:"Couldn't save the agent."};
}
async function agentResetPassword(p,password){
  if(hostedLogins()){
    try{const {error}=await SB.rpc("agent_reset_password",{p_person:p.id,p_password:password});if(error)return {ok:false,msg:agError(error)};
      if(S.db&&S.db.refresh)await S.db.refresh("people",p.id);return {ok:true};}
    catch(e){return {ok:false,msg:agError(e)};}
  }
  return (await save("people/"+p.id,{pwHash:await bkHash(p.loginId,password),mustChangePassword:true}))?{ok:true}:{ok:false,msg:"Couldn't save the password."};
}
async function agentRemove(p){
  if(!hostedLogins())return {ok:true};
  try{const {error}=await SB.rpc("agent_remove",{p_person:p.id});if(error)return {ok:false,msg:agError(error)};return {ok:true};}
  catch(e){return {ok:false,msg:agError(e)};}
}

async function bootWeb(){
  const cfg=window.HT_SUPABASE;
  if(!cfg||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(cfg.url||""))||!cfg.key||/PASTE|YOUR-/i.test(String(cfg.key)+String(cfg.url))){   // a new copy not pointed at its Supabase project yet
    $("#gateBody").innerHTML='<div class="err">This copy of the desk is not connected to a database yet. Put the Supabase project URL and its publishable (anon) key in <b>web/supabase-config.js</b>, then reload.</div>';return;}
  SB=window.supabase.createClient(cfg.url,cfg.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:"haustalk.auth"}});
  S.web=true;
  SB.auth.onAuthStateChange(ev=>{if(ev==="SIGNED_OUT")location.reload();});
  let session=null;
  try{session=(await SB.auth.getSession()).data.session;}catch(e){}
  if(!session){renderLogin();return;}
  const meta=session.user.app_metadata||{};
  S.authPerson=meta.personId||"";S.account=meta.loginId||session.user.email||"";   // a broker's or office account's own login opens that account directly
  await startWebStore();
}
/* The log-in form. Hosted desk: a broker's User ID or the office e-mail, with a password. Offline preview (reached from the name + PIN
   page): User ID and password only. Under Log in: "Forgot password?", then a second, outlined button for accredited brokers who have
   no login yet ("Set up broker login" — worded so that people who are not accredited do not take it for a sign-up). When a
   User ID log-in fails, the message itself points to the same page. */
function renderLogin(msg){
  const b=$("#gateBody"),hosted=!!S.web,lastId=(v=>v.includes("@")?v:"")(String(bkStore.get("haustalk.loginId")||""));   // only a remembered email is filled in
  b.innerHTML='<p class="tiny muted" style="margin:0">Brokers, agents and office staff: sign in with your email and password.</p>'+
    '<label class="field"><span>Email</span><input id="w_email" type="email" inputmode="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="you@example.com" value="'+esc(lastId)+'"></label>'+
    '<label class="field"><span>Password</span><input id="w_pass" type="password" autocomplete="current-password"></label>'+
    '<div class="loginlinks"><a href="#" id="w_forgot">Forgot password?</a></div>'+
    '<p class="tiny muted" id="w_forgotnote" hidden style="margin:0"><b>No email on your account yet, or it changed?</b> Ask the HausTalk office to update it. <b>Brokers:</b> ask the HausTalk office to reset your login, then use <a href="#" data-act="firstlogin">Set up broker login</a> to choose a new password. <b>Agents:</b> ask your broker.'+(hosted?" <b>Office staff:</b> ask the Owner for a new temporary password (Setup → Users).":"")+'</p>'+
    '<div class="err" id="w_err">'+esc(msg||"")+'</div><button class="btn primary" id="w_go">Sign in</button>'+
    gateActions()+
    (hosted
      ?'<p class="tiny muted loginfoot">Just want to look around? <a href="#" id="w_demo">Try the demo</a> — sample data in this browser only; nothing reaches the real database.</p>'+
        '<p class="tiny loginfoot"><a href="#" data-act="checkstatus">Applied as a broker already? Check your status &rarr;</a></p>'
      :'<p class="tiny" style="margin:6px 0 0"><a href="#" data-act="pinlogin">&larr; Office staff: sign in with your name and PIN</a></p>');
  const btn=$("#w_go"),fail=(m,first)=>{btn.disabled=false;btn.textContent="Sign in";
    $("#w_err").innerHTML=esc(m)+(first?' <a href="#" data-act="firstlogin">Accredited broker without a password yet? Set up your login &rarr;</a>':"");};
  $("#w_forgot").onclick=e=>{e.preventDefault();const n=$("#w_forgotnote");n.hidden=!n.hidden;};
  const go=async()=>{
    const who=$("#w_email").value.trim(),password=$("#w_pass").value;
    if(!who||!password){$("#w_err").textContent="Enter your email and your password.";return;}
    if(!who.includes("@")){$("#w_err").textContent=(bkNorm(who)?"User IDs ("+bkNorm(who)+") are no longer used to sign in. ":"")+"Sign in with your email address, for example juan@gmail.com.";return;}
    btn.disabled=true;btn.textContent="Signing in…";$("#w_err").textContent="";
    const res=await emailSignIn(who,password);
    if(!res.ok){fail(res.msg+(res.msg===EMAIL_WRONG?" Forgot it? Agents: ask your broker for a new temporary password. Brokers: ask the HausTalk office — they can also add your email if your account has none yet.":""),false);return;}
    if(!S.webDemo)bkStore.set("haustalk.loginId",who.toLowerCase());   // remembered for next time (never the password); a demo email is not
    if(hostedLogins()){S.freshLogin=true;await startWebStore();return;}
    if(res.person.mustChangePassword===true){gateId=false;gateNewPw=res.person.id;renderGate();}   // an agent on a temporary password
    else{gateId=false;LS.set("haustalk.me",res.person.id);S.me=res.person;enter(true);}
  };
  btn.onclick=go;
  if($("#w_demo"))$("#w_demo").onclick=e=>{e.preventDefault();S.web=false;S.webDemo=true;startDemo();};   // private sample desk, kept in this browser (preview store)
  try{if($("#w_demo")&&sessionStorage.getItem("ht.autodemo")){sessionStorage.removeItem("ht.autodemo");$("#w_demo").click();}}catch(e){}   // "Start over" in the demo reopens it
  $("#w_pass").onkeydown=e=>{if(e.key==="Enter")go();};
  $("#w_email").onkeydown=e=>{if(e.key==="Enter")$("#w_pass").focus();};
  (lastId?$("#w_pass"):$("#w_email")).focus();
}
async function startWebStore(){
  $("#gateBody").innerHTML='<div class="muted tiny">Loading the sales desk…</div>';
  const db=supabaseStore();
  try{await Promise.all(COLS.map(c=>db.load(c)));}
  catch(e){
    if(e.code==="revoked"){await SB.auth.signOut().catch(()=>{});return;}
    $("#gateBody").innerHTML='<div class="err">Couldn\'t reach the database ('+esc(e.message||"no connection")+'). Check your internet connection and reload the page.</div>';return;
  }
  S.db=db;db.listen();
  loadBrokerApps().then(()=>{if(S.me&&S.view==="setup")render();});listenBrokerApps();
  COLS.forEach((c,i)=>{
    db.collection(c).onSnapshot(snap=>{
      S.raw[c]=snap.docs.map(d=>({id:d.id,...d.data()}));
      S.ready|=1<<i;
      if(S.ready===READY)afterLoad();
    });
  });
}
async function logOutAccount(){LS.del("haustalk.me");try{await SB.auth.signOut();}catch(e){}location.reload();}
/* CSV and other files in the hosted desk: a normal browser download. */
function webDownload(name,text){
  const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
