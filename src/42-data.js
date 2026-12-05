
/* ============================ db plumbing ============================ */
async function boot(){
  if(WEB)return bootWeb();   // hosted build: Supabase
  if(!window.claude||typeof window.claude.use!=="function"){startDemo();return;}
  let db=null;
  try{db=await window.claude.use("db");}catch(e){db=null;}
  S.db=db;
  if(!db){
    $("#gateBody").innerHTML='<div class="err">This copy of the page can\'t reach its database, so nothing can be loaded or saved. Open the artifact from your Claude sidebar while signed in.</div>';
    return;
  }
  COLS.forEach(c=>{
    db.collection(c).onSnapshot(snap=>{
      S.raw[c]=snap.docs.map(d=>({id:d.id,...d.data()}));
      S.ready|=1<<COLS.indexOf(c);
      if(S.ready===READY)afterLoad();
    },err=>{
      if(err.code==="revoked")toast("Your access to this workspace changed.");
      else toast("Sync problem: "+err.code);
    });
  });
}
/* ---------- preview mode: browser store + sample book ---------- */
let PREVIEW_KEY="haustalk.preview", SEED_VERSION="17";   // the site's demo switches to its own key (LAUNCH_KEY)
const SEED_LISTED=new Set();   // sample-book unit ids that the price list actually prices (the rest are held as NOT YET FOR SALE)
/* Browser data saved before the price list was loaded: bring the saved units up to the list once, the same way Setup → Apply price list
   does for the shared database — a unit with an active booking keeps its status, units missing from the list are held. */
/* Whistlewood units saved by the build that held units whose lot area differed from the drawing: bring them to the price list
   (lot area, unit type, prices; status too unless the unit has an active booking). */
function applySeedWsw(data,seed){
  let n=0;
  const booked=new Set(Object.values(data.sales||{}).filter(s=>s&&s.status==="active").map(s=>s.lotId));
  Object.keys(seed.lots||{}).forEach(id=>{
    const sd=seed.lots[id],l=data.lots&&data.lots[id];if(!l||sd.projectId!=="j_wsw")return;
    const same=["areaSqm","planArea","pricePerSqm","price","totalHL","model"].every(k=>String(l[k]==null?"":l[k])===String(sd[k]==null?"":sd[k]));
    ["areaSqm","planArea","pricePerSqm","price","totalHL","model"].forEach(k=>{l[k]=sd[k];});
    if(!booked.has(id)&&(l.status!==sd.status||(l.legacyStatus||"")!==sd.legacyStatus)){l.status=sd.status;l.legacyStatus=sd.legacyStatus;n++;}
    else if(!same)n++;
  });
  return n;
}
function applySeedPrices(data,seed){
  let n=0;
  const booked=new Set(Object.values(data.sales||{}).filter(s=>s&&s.status==="active").map(s=>s.lotId));
  Object.keys(seed.lots||{}).forEach(id=>{
    const l=data.lots&&data.lots[id],sd=seed.lots[id];if(!l||!("totalHL" in sd))return;
    if(SEED_LISTED.has(id)){
      l.pricePerSqm=sd.pricePerSqm;l.price=sd.price;l.totalHL=sd.totalHL;
      if(!booked.has(id)){l.status=sd.status;l.legacyStatus=sd.legacyStatus;}
    }else if(!booked.has(id))l.status="unavailable";
    n++;
  });
  return n;
}
/* Records saved by earlier builds (title-stage model, 3 roles) are converted in place to the DES-1 workflow. Nothing is discarded. */
// Old test entries HAUSTALK asked to remove from saved preview data: as a user (broker or office) or as a buyer.
const REMOVED_NAMES=[["ariel","pineda"]];
// Test brokers created by a separate Claude preview build that shares this browser storage; matched on the exact name only.
const REMOVED_BROKERS=["broker1","broker2","broker3"];
const isRemovedName=nm=>{const t=String(nm||"").toLowerCase();return REMOVED_NAMES.some(parts=>parts.every(w=>t.includes(w)));};
const isRemovedBroker=p=>p&&p.role==="broker"&&REMOVED_BROKERS.includes(String(p.name||"").toLowerCase().replace(/\s+/g,""));
function purgeNamed(data){
  let n=0;
  const gone=new Set(Object.entries(data.people||{}).filter(([id,p])=>isRemovedName(p.name)||isRemovedBroker(p)).map(([id])=>id));
  gone.forEach(id=>{delete data.people[id];n++;});
  Object.entries(data.sales||{}).forEach(([id,x])=>{if(gone.has(x.brokerId)||isRemovedName(x.buyer&&x.buyer.name)){delete data.sales[id];n++;}});
  return n;
}
function migrateData(data){
  let n=purgeNamed(data);
  const mv=demoLotMove();
  DEMO_SAMPLE_PROJECTS.forEach(pid=>{const p=(data.projects||{})[pid];if(p&&!p.archived){p.archived=true;p.archivedAt=today();p.archivedBy="system";n++;}});
  Object.values(data.sales||{}).forEach(x=>{const to=mv[x.lotId];if(!to||!DEMO_SAMPLE_PROJECTS.includes(x.projectId)||!(data.lots||{})[to])return;
    if(!Number(data.lots[to].price))data.lots[to].price=x.price;
    x.lotId=to;x.projectId="j_mlv";x.code="HT-MLV-"+data.lots[to].block+data.lots[to].lot;n++;});
  const OLD_STAGE={reserved:"reserved",downpayment:"compliance",cts:"verified",fullpayment:"verified",doas:"verified",taxes:"verified",transfer:"verified",released:"verified"};
  const DES1={hold:"reservation",reserve1:"reserved",reserve2:"reserved",verification:"compliance",contract:"compliance",sold:"verified"};
  Object.entries(data.lots||{}).forEach(([id,l])=>{
    if(l.status==="available"||l.status==="reserved"){l.status="open";n++;}
    else if(l.status==="hold"||l.status==="offmarket"){l.status="unavailable";n++;}
  });
  Object.entries(data.sales||{}).forEach(([id,s])=>{
    let phase=null;
    if(!s.phase){   // pre-DES-1 build (title stages)
      const st=s.stage||"reserved";phase=OLD_STAGE[st]||"reserved";
      const hadFee=(s.payments||[]).some(p=>p.type==="reservation"&&p.status!=="rejected");
      if(st==="reserved"&&!hadFee&&s.holdUntil&&new Date(s.holdUntil)>Date.now())phase="reservation";
      s.heldOn=s.reservedOn||today();s.heldAt=s.reservedAt||new Date(s.heldOn+"T09:00:00+08:00").toISOString();s.reserveDate=phase==="reservation"?"":(s.reservedOn||today());
      delete s.stage;delete s.stageLog;s.phaseLog={};
    }else if(DES1[s.phase]){phase=DES1[s.phase];}   // DES-1 build
    if(!phase)return;n++;
    const wasVerifiedPhase=s.phase==="verification"||s.phase==="contract";
    s.phase=phase;
    const log={reservation:{at:s.heldOn||today(),by:s.createdBy||"system"}};
    const oldLog=s.phaseLog||{};
    if(PIDX[phase]>=PIDX.reserved)log.reserved={at:(oldLog.reserve1||{}).at||s.reserveDate||s.heldOn,by:"system"};
    if(PIDX[phase]>=PIDX.compliance)log.compliance={at:(oldLog.verification||oldLog.reserve2||{}).at||addDays(s.reserveDate||s.heldOn,5),by:"system"};
    if(PIDX[phase]>=PIDX.verified)log.verified={at:(oldLog.sold||{}).at||today(),by:"system"};
    s.phaseLog=log;s.override={};s.reminders=s.reminders||[];
    const reqs={};
    REQ_TEMPLATE.forEach(t=>{if(PIDX[t.phase]<PIDX[phase]&&!t.auto)reqs[t.k]={status:"complete",at:(log[t.phase]||{}).at||s.heldOn,by:"p_joe",note:"Carried over from the previous workflow"};});
    if(wasVerifiedPhase)["bir","civil","emp"].forEach(k=>{reqs[k]={status:"complete",at:log.compliance.at,by:"p_joe",note:"Carried over from the previous workflow"};});
    s.reqs=reqs;
    // A converted booking whose new deadline is already in the past gets a week from today rather than being cancelled on upgrade.
    const dl=phaseDeadline(s);
    if(dl&&phase!=="reservation"&&phase!=="verified"&&dl.getTime()<Date.now()){s.override[phase]=addDays(today(),7);s.overrideLog=[{phase,at:new Date().toISOString(),by:"system",note:"Deadline reset on upgrade to the Sales Booking flow",to:s.override[phase]}];}
    if(!s.commission)s.commission={rate:0,released:[]};
    s.buyer=Object.assign({borrowerType:"",civil:"",spouse:"",coBorrower:"",coBorrower2:"",aif:""},s.buyer||{});
  });
  Object.entries(data.people||{}).forEach(([id,p])=>{
    if(["owner","admin","docs","cashier","broker"].includes(p.role))return;n++;
    p.role=id==="p_win"?"owner":id==="p_joe"?"docs":p.role==="staff"?"admin":p.role==="admin"?"admin":"broker";
  });
  if(data.people&&data.people.p_win&&data.people.p_win.role==="admin"){data.people.p_win.role="owner";n++;}
  if(data.people&&data.people.p_joe&&data.people.p_joe.role==="admin"){data.people.p_joe.role="docs";n++;}
  return n;
}
function deepMerge(t,o){Object.keys(o).forEach(k=>{const v=o[k];if(v&&typeof v==="object"&&!Array.isArray(v)&&t[k]&&typeof t[k]==="object"&&!Array.isArray(t[k]))deepMerge(t[k],v);else t[k]=v;});return t;}
function mockStore(seed){
  let data=seed, persisted=false;
  try{
    const raw=localStorage.getItem(PREVIEW_KEY);
    if(raw){
      const j=JSON.parse(raw);
      if(j&&j.data){
        // Never discard what the user entered: a newer build only ADDS sample records that are missing and converts old shapes.
        data=j.data;let added=0;
        const deleted=new Set(((data.settings||{}).main||{}).deleted||[]);   // records Administration deleted on purpose are never re-added
        Object.keys(seed).forEach(c=>{data[c]=data[c]||{};Object.keys(seed[c]).forEach(id=>{if(!(id in data[c])&&!deleted.has(c+"/"+id)){data[c][id]=seed[c][id];added++;}});});
        Object.keys(seed.lots||{}).forEach(id=>{if(data.lots&&data.lots[id]&&"numberSource" in seed.lots[id])data.lots[id].numberSource=seed.lots[id].numberSource;});
        let conv=migrateData(data);
        if(!(Number(j.v)>=14))conv+=applySeedPrices(data,seed);   // data from before the price list: refresh the saved units once
        if(!(Number(j.v)>=17))conv+=applySeedWsw(data,seed);   // Whistlewood now follows the price list for every unit
        if(j.v!==SEED_VERSION)S.migrated={from:j.v,added,conv};
      }
    }
    localStorage.setItem(PREVIEW_KEY,JSON.stringify({v:SEED_VERSION,data}));persisted=true;
  }catch(e){persisted=false;}
  S.persisted=persisted;
  const subs=[];
  const clone=o=>JSON.parse(JSON.stringify(o));
  const snapDoc=(c,id)=>({id,exists:!!(data[c]&&data[c][id]),data:()=>data[c]&&data[c][id]?clone(data[c][id]):undefined,metadata:{fromCache:false,hasPendingWrites:false}});
  const fire=c=>subs.filter(s=>s.c===c).forEach(s=>s.fn({docs:Object.keys(data[c]||{}).map(id=>snapDoc(c,id)),size:Object.keys(data[c]||{}).length,empty:false,docChanges:()=>[],metadata:{fromCache:false,hasPendingWrites:false}}));
  const persist=()=>{if(!persisted)return;try{localStorage.setItem(PREVIEW_KEY,JSON.stringify({v:SEED_VERSION,data}));}catch(e){toast("This browser's storage is full — the change is kept in this tab only. The hosted version stores attachments on the server.");}};
  const commit=c=>{persist();fire(c);};
  if(persisted)window.addEventListener("storage",e=>{
    if(e.key!==PREVIEW_KEY||!e.newValue)return;
    try{const j=JSON.parse(e.newValue);if(j&&j.v===SEED_VERSION&&j.data){data=j.data;Object.keys(data).forEach(fire);}}catch(err){}
  });
  const ref=(c,id)=>({id,path:c+"/"+id,
    get:async()=>snapDoc(c,id),
    set:async o=>{
      if(c==="sales"&&o&&o.lotId&&o.status!=="cancelled"){   // one active booking per unit, as the hosted database enforces
        try{const j=JSON.parse(localStorage.getItem(PREVIEW_KEY)||"null");if(j&&j.v===SEED_VERSION&&j.data){data=j.data;}}catch(e){}
        if(Object.entries(data.sales||{}).some(([k,x])=>k!==id&&x&&x.lotId===o.lotId&&x.status!=="cancelled")){Object.keys(data).forEach(fire);const e=new Error("unit_taken");e.code="unit_taken";throw e;}
      }
      data[c]=data[c]||{};data[c][id]=clone(o);commit(c);},
    // Same as the hosted store: nested objects merge recursively, arrays and other values replace the field.
    update:async o=>{if(!data[c]||!data[c][id]){const e=new Error("no doc");e.code="invalid_argument";throw e;}deepMerge(data[c][id],clone(o));commit(c);},
    delete:async()=>{if(data[c])delete data[c][id];commit(c);},
    collection:s=>({path:c+"/"+id+"/"+s,doc:i=>ref(c+"/"+id+"/"+s,i||uid("d")),onSnapshot:()=>()=>{}})
  });
  return {
    async unitTaken(lotId){try{const j=JSON.parse(localStorage.getItem(PREVIEW_KEY)||"null");if(j&&j.v===SEED_VERSION&&j.data){data=j.data;}}catch(e){}
      const hit=Object.entries(data.sales||{}).find(([k,x])=>x&&x.lotId===lotId&&x.status!=="cancelled");return hit?hit[0]:null;},
    async resync(){Object.keys(data).forEach(fire);},
    doc(p){const a=p.split("/");return ref(a.slice(0,-1).join("/"),a[a.length-1]);},
    // Many updates at once (e.g. the price list over 1,700 units): one save and one refresh instead of one per unit.
    async batch(ops){const cs=new Set();ops.forEach(o=>{const a=o.path.split("/"),id=a.pop(),c=a.join("/");if(data[c]&&data[c][id]){deepMerge(data[c][id],clone(o.patch));cs.add(c);}});persist();cs.forEach(fire);},
    collection(c){return {path:c,doc:id=>ref(c,id||uid("d")),add:async o=>{const r=ref(c,uid("d"));await r.set(o);return r;},
      onSnapshot(fn){subs.push({c,fn});setTimeout(()=>fire(c),0);return()=>{};}};},
    reset(){try{localStorage.removeItem(PREVIEW_KEY);}catch(e){}location.reload();}
  };
}
// A stand-in "screenshot" for the sample book: a small drawn receipt so the Billing & Collection screen has something to open.
function sampleProof(caption){
  try{const c=document.createElement("canvas");c.width=520;c.height=300;const g=c.getContext("2d");
    g.fillStyle="#f4f6f8";g.fillRect(0,0,520,300);g.fillStyle="#ffffff";g.fillRect(30,24,460,252);g.strokeStyle="#c9d1da";g.strokeRect(30.5,24.5,459,251);
    g.fillStyle="#1B3A5C";g.fillRect(30,24,460,44);g.fillStyle="#fff";g.font="600 16px sans-serif";g.fillText("Transfer successful",48,52);
    g.fillStyle="#1c2430";g.font="14px sans-serif";g.fillText(caption,48,104);g.fillStyle="#5c6b7d";g.font="12px sans-serif";
    g.fillText("Ref no. "+Math.floor(1e9+Math.random()*9e9),48,132);g.fillText("Sample screenshot generated for the preview build",48,156);
    g.fillText("To: HAUSTALK, Inc. · BDO ****4410",48,180);g.fillText(new Date().toLocaleString("en-PH",{timeZone:PH_TZ}),48,204);
    const data=c.toDataURL("image/jpeg",.7);return {name:"proof.jpg",type:"image/jpeg",data,size:Math.round(data.length*.75),w:520,h:300,at:new Date().toISOString()};}
  catch(e){return null;}
}
/* The three invented sample properties used to carry the demo bookings. They are gone from the demo (Oct 2026): their bookings now sit on
   Molavera units, one sample lot → one Molavera lot, in the same order every time. */
const DEMO_LOTSPEC=[
    ["j_vdh","vdh","1",8,140,9800,"Bungalow 2BR","open",true],
    ["j_vdh","vdh","2",8,160,9800,"Loft 3BR","open",false],
    ["j_vdh","vdh","3",6,180,10200,"Duplex 3BR","unavailable",false],
    ["j_csi","csi","A",7,120,11500,"Casa Uno 2BR","open",true],
    ["j_csi","csi","B",7,132,11500,"Casa Dos 3BR","open",false],
    ["j_nfr","nfr","5",6,110,8600,"Ridge 2BR","open",false],
    ["j_nfr","nfr","6",6,126,8600,"Ridge 3BR","unavailable",false]
  ];
const DEMO_SAMPLE_PROJECTS=["j_vdh","j_csi","j_nfr"];
function demoLotMove(){
  const G=(window.HT_GEO||{}).molavera,out={};if(!G)return out;
  const real=G.lots.map(g=>"l_mlv_"+g.b+"_"+g.n);let k=0;
  DEMO_LOTSPEC.forEach(([pid,pc,block,count])=>{for(let i=1;i<=count;i++)out["l_"+pc+"_"+block+"_"+i]=real[k++];});
  return out;
}
function demoSeed(){
  const projects={
    j_vdh:{name:"Verdana Hills",code:"VDH",location:"Silang, Cavite",notes:"Phases 1 and 2 released"},
    j_csi:{name:"Casa Ilaya",code:"CSI",location:"Lipa City, Batangas",notes:"House-and-lot packages"},
    j_nfr:{name:"Northfield Ridge",code:"NFR",location:"San Jose del Monte, Bulacan",notes:"Pag-IBIG accredited"}
  };
  const P=[
    {id:"p_win",name:"Winston Cruz",role:"owner",pin:"1234",phone:"0917 812 4400",email:"winston@haustalk.ph",agency:"HAUSTALK",rate:0},
    {id:"p_mar",name:"Marites Bautista",role:"admin",pin:"2222",phone:"0918 220 7781",email:"marites@haustalk.ph",agency:"HAUSTALK",rate:0},
    {id:"p_joe",name:"Joel Ramirez",role:"docs",pin:"3333",phone:"0995 118 2043",email:"joel@haustalk.ph",agency:"HAUSTALK",rate:0},
    {id:"p_liz",name:"Liza Fernandez",role:"cashier",pin:"4444",phone:"0917 300 9921",email:"liza@haustalk.ph",agency:"HAUSTALK",rate:0},
    {id:"b_ang",name:"Angelica Robles",role:"broker",pin:"1111",phone:"0917 440 2213",email:"angelica@roblesrealty.ph",agency:"Robles Realty",rate:5},
    {id:"b_den",name:"Dennis Villanueva",role:"broker",pin:"1112",phone:"0927 663 8890",email:"dennis@vmsproperty.ph",agency:"VMS Property",rate:4.5},
    {id:"b_gra",name:"Grace Tan",role:"broker",pin:"1113",phone:"0919 227 1145",email:"gracetan.realty@gmail.com",agency:"Independent",rate:5},
    {id:"b_rom",name:"Rommel Aquino",role:"broker",pin:"1114",phone:"0966 330 7712",email:"rommel@northgate.ph",agency:"Northgate Brokerage",rate:4},
    {id:"b_kay",name:"Kaye Mendoza",role:"broker",pin:"1115",phone:"0917 006 5528",email:"kaye@roblesrealty.ph",agency:"Robles Realty",rate:5}
  ];
  /* Invented brokers standing in for HausTalk's accredited list: no PIN — each logs in with a User ID after a first login
     (find your name → set your own password). The account is valid for 15 days from when the sample book is created. */
  const until=addDays(today(),15);
  [["htb9001","HTB-9001","Carmela D. Villareal","VILLAREAL HOMES REALTY",6],["htb9002","HTB-9002","Jose Antonio M. Lacson","JAL PROPERTY CONSULTANCY",6],
   ["htb9003","HTB-9003","Ma. Theresa P. Uy","MTU REALTY SERVICES",7],["htb9004","HTB-9004","Rodel S. Peñaflor","PEÑAFLOR REALTY",6]]
    .forEach(([id,loginId,name,realty,rate])=>P.push({id,name,role:"broker",btype:"broker",pin:"",phone:"",email:"",agency:realty,rate,loginId,
      accred:{status:"accredited",realty,bizType:"individual",expiry:until}}));
  const people={};P.forEach(p=>{const{id,...rest}=p;people[id]={...rest,active:true};});
  const lots={};
  DEMO_LOTSPEC.forEach(([pid,pc,block,count,area,rate,model,status,rfo])=>{
    for(let i=1;i<=count;i++)lots["l_"+pc+"_"+block+"_"+i]={projectId:pid,block,lot:String(i),areaSqm:area,pricePerSqm:rate,price:area*rate,model,status,rfo};
  });
  /* Twelve sample bookings spread across the flow-chart phases. Dates are relative to today so deadlines are live.
     [lot, buyer, phone, broker, phase, days since reservation, terms, borrower type, civil status, twist] */
  const SALESPEC=[
    ["l_vdh_1_3","Juan & Maria Dela Cruz","0917 335 1120","b_ang","verified",60,"bank","local","Married",""],
    ["l_csi_A_2","Erlinda & Noel Sarmiento","0917 774 5510","b_ang","verified",48,"bank","business","Married","released"],
    ["l_vdh_1_5","Ramon Padilla","0906 441 2098","b_den","compliance",14,"cash","ofw_sea","Single",""],
    ["l_nfr_5_1","Christine Yu","0928 330 1176","b_gra","compliance",20,"pagibig","local","Single","submitted"],
    ["l_vdh_2_4","Arnel Bautista","0999 210 8842","b_rom","compliance",27,"bank","ofw_land","Married","grace"],
    ["l_csi_B_6","Michelle Ocampo","0917 665 3321","b_kay","reserved",2,"bank","local","Single","submitted"],
    ["l_vdh_2_7","Fernando & Liza Reyes","0918 442 7719","b_ang","reserved",4,"inhouse","business","Married","remind"],
    ["l_nfr_5_4","Paolo Gutierrez","0977 118 6620","b_den","reserved",1,"bank","local","Single",""],
    ["l_csi_A_5","Anna Lim","0917 880 4432","b_gra","reserved",3,"cash","ofw_land","Single","cashier"],
    ["l_vdh_1_7","Mark & Jen Soriano","0995 776 1120","b_kay","reservation",0.5,"pagibig","local","Married",""],
    ["l_nfr_5_6","Ruben Ilagan","0906 553 2287","b_rom","reservation",1.6,"bank","local","Single",""]
  ];
  const sales={};
  SALESPEC.forEach((sp,n)=>{
    const[lotId,buyer,phone,brokerId,phase,ago,terms,borrowerType,civil,twist]=sp;
    const lot=lots[lotId];if(!lot)return;
    const price=lot.price,bk=people[brokerId],pc=projects[lot.projectId].code,pi=PIDX[phase];
    const heldAt=new Date(Date.now()-ago*864e5),heldOn=phDate(heldAt);
    const pending=phase==="reservation";
    const reserveDate=pending?"":heldOn;
    const pays=[];
    if(!pending)pays.push({id:"pay"+n+"a",type:"reservation",amount:20000,method:"online",ref:"GC-"+(77310+n),paidOn:reserveDate,status:twist==="cashier"?"submitted":"confirmed",submittedBy:brokerId,attachment:sampleProof("GCash · "+buyer+" · ₱20,000"),
      ...(twist==="cashier"?{note:"Screenshot of GCash transfer sent."}:{confirmedBy:"p_liz",confirmedOn:reserveDate})});
    if(pi>=PIDX.compliance)pays.push({id:"pay"+n+"b",type:"downpayment",amount:Math.round(price*0.10),method:"bank",ref:"BDO-"+(88120+n*7),paidOn:addDays(heldOn,10),status:"confirmed",submittedBy:brokerId,confirmedBy:"p_liz",confirmedOn:addDays(heldOn,11)});
    const reqs={};
    const compAt=addDays(heldOn,5);
    REQ_TEMPLATE.forEach(t=>{
      if(t.auto)return;
      const ti=PIDX[t.phase];
      if(ti<pi)reqs[t.k]={status:"complete",at:t.phase==="reservation"?heldOn:t.phase==="reserved"?addDays(heldOn,3):addDays(heldOn,18),by:"p_joe"};
      else if(ti===pi){
        if(t.who==="docs")return;
        if(twist==="submitted")reqs[t.k]={status:"submitted",at:addDays(today(),-1),by:brokerId};
        else if(twist==="cashier"&&["paf","annex","qs","ra"].includes(t.k))reqs[t.k]={status:"complete",at:addDays(heldOn,2),by:"p_joe"};
        else if(twist==="grace"&&["bir","civil"].includes(t.k))reqs[t.k]={status:"complete",at:addDays(heldOn,15),by:"p_joe"};
        else if(phase==="compliance"&&twist===""&&t.k==="bir")reqs[t.k]={status:"submitted",at:addDays(today(),-2),by:brokerId};
      }
    });
    const phaseLog={reservation:{at:heldOn,by:brokerId}};
    if(pi>=PIDX.reserved)phaseLog.reserved={at:heldOn,by:brokerId};
    if(pi>=PIDX.compliance)phaseLog.compliance={at:compAt,by:"p_joe"};
    if(pi>=PIDX.verified)phaseLog.verified={at:addDays(heldOn,24),by:"p_joe"};
    const released=[];
    if(twist==="released")released.push({amount:Math.round(price*(bk.rate/100)),date:addDays(heldOn,40),ref:"CV-"+(2200+n),by:"p_mar"});
    const override={},reminders=[];
    if(twist==="grace"){reminders.push({phase:"compliance",at:new Date(Date.now()-6*36e5).toISOString(),by:"system",note:"Deadline passed — seller/buyer to submit the DOCUMENT COMPLIANCE requirements within 1 day"});}
    sales["s_"+n]={code:"HT-"+pc+"-"+lot.block+lot.lot,lotId,projectId:lot.projectId,brokerId,price,terms,
      reservationFee:20000,heldOn,heldAt:heldAt.toISOString(),holdUntil:new Date(heldAt.getTime()+48*36e5).toISOString(),
      reserveDate,phase,status:"active",source:"direct",
      buyer:{name:buyer,phone,email:"",address:"",borrowerType,civil,spouse:civil==="Married"?"(spouse)":"",coBorrower:"",aif:""},phaseLog,reqs,payments:pays,override,reminders,
      commission:{rate:bk.rate,released},createdBy:brokerId};
  });
  // one cancelled example so the history shows what an automatic cancellation looks like
  sales.s_x={code:"HT-VDH-22",lotId:"l_vdh_2_2",projectId:"j_vdh",brokerId:"b_den",price:lots.l_vdh_2_2.price,terms:"bank",reservationFee:20000,
    heldOn:addDays(today(),-9),heldAt:new Date(Date.now()-9*864e5).toISOString(),holdUntil:new Date(Date.now()-7*864e5).toISOString(),reserveDate:"",phase:"reservation",status:"cancelled",lapsed:true,
    cancelledOn:addDays(today(),-7),cancelledBy:"system",cancelReason:"Reservation fee proof and IDs not submitted within 48 hours — booking cancelled automatically",cancelledPhase:"reservation",source:"direct",
    buyer:{name:"Bernard Sison",phone:"0917 221 0090",email:"",address:"",borrowerType:"local",civil:"Single",spouse:"",coBorrower:"",aif:""},phaseLog:{reservation:{at:addDays(today(),-9),by:"b_den"}},reqs:{},payments:[],override:{},reminders:[],commission:{rate:4.5,released:[]},createdBy:"b_den"};
  // Molavera and The Granary: the real inventory, lot by lot from the CAD files. All lots OPEN; prices not yet loaded.
  const G=(window.HT_GEO||{}).molavera;
  if(G){
    projects.j_mlv={name:"Molavera",code:"MLV",location:"Buliran Road · Phase 1A",notes:"Geometry from Site Development Plan CAD, 14 Sept 2026. Price list loaded 25 Nov 2026.",plan:"molavera"};
    G.lots.forEach(g=>{const pr=priceLot(MLV_PRICE,g.b,g.n,g.a);if(pr.listed)SEED_LISTED.add("l_mlv_"+g.b+"_"+g.n);lots["l_mlv_"+g.b+"_"+g.n]={projectId:"j_mlv",block:String(g.b),lot:String(g.n),areaSqm:g.a,pricePerSqm:pr.pricePerSqm,price:pr.price,totalHL:pr.totalHL,model:"Model "+g.m,status:pr.status,legacyStatus:pr.legacyStatus,numberSource:g.src};});
  }
  const GR=(window.HT_GEO||{}).granary;
  if(GR){
    projects.j_grn={name:"The Granary",code:"GRN",location:"Lot 2350, Biñan Estate, Laguna · 3 phases",notes:"Geometry from Site Development Plan CAD (updated June 5, 2026). Price list loaded 25 Nov 2026 (partial — see Inventory).",plan:"granary"};
    GR.lots.forEach(g=>{const pr=priceLot(GRN_PRICE,g.b,g.n,g.a,g.dupe);if(pr.listed)SEED_LISTED.add("l_grn_"+g.b+"_"+g.n+(g.dupe>1?"_"+g.dupe:""));lots["l_grn_"+g.b+"_"+g.n+(g.dupe>1?"_"+g.dupe:"")]={projectId:"j_grn",block:String(g.b),lot:String(g.n)+(g.dupe>1?" ("+g.dupe+")":""),areaSqm:g.a,pricePerSqm:pr.pricePerSqm,price:pr.price,totalHL:pr.totalHL,model:"",status:pr.status,legacyStatus:pr.legacyStatus,numberSource:g.src};});
  }
  const GW=(window.HT_GEO||{}).whistlewood;
  if(GW){
    projects.j_wsw=Object.assign({},PLAN_PROJECTS.find(x=>x.id==="j_wsw").body);
    GW.lots.forEach(g=>{const d=wswLot("j_wsw",g),id="l_wsw_"+g.b+"_"+g.n;if(d.listed)SEED_LISTED.add(id);lots[id]=d.data;});
  }
  // Move the sample bookings onto Molavera units, then drop the sample properties and their lots.
  const mv=demoLotMove();
  if(G){
    Object.values(sales).forEach(x=>{const to=mv[x.lotId];if(!to)return;
      lots[to].price=lots[to].price||x.price;
      x.lotId=to;x.projectId="j_mlv";x.code="HT-MLV-"+lots[to].block+lots[to].lot;});
    DEMO_SAMPLE_PROJECTS.forEach(pid=>delete projects[pid]);
    Object.keys(lots).forEach(id=>{if(DEMO_SAMPLE_PROJECTS.includes(lots[id].projectId))delete lots[id];});
  }
  const ordered=G?Object.assign({j_mlv:projects.j_mlv,j_grn:projects.j_grn},GW?{j_wsw:projects.j_wsw}:{},projects):projects;
  return {projects:ordered,lots,sales,people,settings:{main:Object.assign({},DEFAULT_RULES)}};
}
function startDemo(){
  S.demo=true;
  if(S.webDemo){PREVIEW_KEY=LAUNCH_KEY;SEED_VERSION=LAUNCH_VER;}   // the site's "Try the demo": the launch sample book, kept apart from older test data
  S.db=mockStore(S.webDemo?launchSeed():demoSeed());
  COLS.forEach((c,i)=>{
    S.db.collection(c).onSnapshot(snap=>{
      S.raw[c]=snap.docs.map(d=>({id:d.id,...d.data()}));
      S.ready|=1<<i;
      if(S.ready===READY)afterLoad();
    });
  });
}
let booted=false;
/* Archived properties (Setup → Archive) disappear from every screen, report and dashboard together with their units and bookings.
   Nothing is deleted: the records stay in the database and Restore brings them back. */
function applyArchive(){
  const arch=new Set(S.raw.projects.filter(p=>p.archived).map(p=>p.id));
  S.archivedProjects=S.raw.projects.filter(p=>p.archived);
  S.projects=S.raw.projects.filter(p=>!p.archived);
  S.lots=S.raw.lots.filter(l=>!arch.has(l.projectId));
  S.sales=S.raw.sales.filter(s=>!arch.has(s.projectId)).map(normSale);   // bookings from before DES-2 are read as the new phases
  S.people=S.raw.people;S.settings=S.raw.settings;
}
function afterLoad(){
  applyArchive();
  if(!booted){booted=true;
    if(S.web&&S.authPerson){   // a login with its own User ID (a broker, or an office account): straight into that account, never the name + PIN list
      const p=personOf(S.authPerson);
      if(p&&p.active!==false&&(p.role==="broker"||officeLogin(p))){
        if(p.loginId&&p.mustChangePassword===true){gateNewPw=p.id;renderGate();}   // an office account or an agent still on a temporary password
        else{S.me=p;enter(!!S.freshLogin);}
      }else renderGate();
      return;
    }
    const saved=LS.get("haustalk.me"),sp=saved&&personOf(saved);
    if(sp&&sp.loginId&&sp.mustChangePassword===true){gateNewPw=sp.id;renderGate();return;}   // preview: temporary password not changed yet
    if(sp&&!(S.web&&sp.loginId)){S.me=sp;enter();}else{renderGate();}return;}
  if(S.me){S.me=personOf(S.me.id)||S.me;render();if(S.openSale)renderDrawer();runLapses();}
  else renderGate();
}
async function save(path,patch){
  try{await S.db.doc(path).update(patch);return true;}
  catch(e){
    if(e&&e.code==="invalid_argument"){try{await S.db.doc(path).set(patch);return true;}catch(e2){}}
    toast("Couldn't save — "+((e&&e.code)||"unknown")); return false;
  }
}
async function create(col,id,body){
  try{await S.db.collection(col).doc(id).set(body);return true;}
  catch(e){
    if(e&&e.code==="unit_taken"){await unitTakenNotice();return false;}
    toast("Couldn't create — "+((e&&e.code)||"unknown"));return false;}
}
/* Two people reserved the same unit at nearly the same time: the first save wins. The second person is told, the desk re-reads
   the latest data, and the reserve form closes so they see the unit as it is now. */
async function unitTakenNotice(){
  await ask({title:"Someone reserved this unit first",body:"Another broker or the office saved a reservation for this unit a moment before you, so yours was not saved.\n\nThe page will now refresh so you can see the latest units. Please choose another unit.",ok:"Refresh",cancel:false});
  try{if(S.db&&S.db.resync)await S.db.resync();}catch(e){}
  closeModal();if(S.openSale)closeDrawer();
  if(S.me&&(S.view==="inv"||S.view==="mylots"||S.view==="dash"))S.view="inv";
  render();toast("Updated — the unit you chose is no longer open.");
}
