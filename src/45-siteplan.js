/* ============================ site plan ============================ */
/* Schematic layout derived from the lot records: every lot is drawn to its own
   area, blocks front a road, and the last band carries open space and amenity.
   A real surveyed plan replaces this geometry without touching anything below. */
const STREETS=["Acacia","Narra","Molave","Kamagong","Ipil","Talisay","Yakal","Mahogany","Balete","Dao"];
const NAT=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const PLAN={ROAD:9,DEPTH:15,M:9,SPINE:12,MINW:6,PARCEL:17,STRIP:16};

function planFor(pid){
  const lots=S.lots.filter(l=>l.projectId===pid);
  if(!lots.length)return null;
  const {ROAD,DEPTH,M,SPINE,MINW,PARCEL,STRIP}=PLAN;
  const x0=M+SPINE, blocks=[...new Set(lots.map(l=>l.block))].sort(NAT);
  const rows=[];let y=M+ROAD;
  blocks.forEach(b=>{
    let x=x0;const items=[];
    lots.filter(l=>l.block===b).sort((p,q)=>NAT(p.lot,q.lot)).forEach(l=>{
      const w=Math.max(MINW,(Number(l.areaSqm)||120)/DEPTH);
      items.push({l,x,y,w,h:DEPTH});x+=w;
    });
    rows.push({b,y,items,w:x-x0});
    y+=DEPTH+ROAD;
  });
  const maxX=x0+Math.max(...rows.map(r=>r.w));
  const parcelY=y, bottom=parcelY+PARCEL+M/2, W=maxX+M;
  return {rows,x0,maxX,parcelY,bottom,W,H:bottom+STRIP,ROAD,DEPTH,M,SPINE,PARCEL};
}
function planSVG(pid){
  const P=planFor(pid);
  if(!P)return '<div class="empty">No lots encoded for this project yet.</div>';
  const p=byId(S.projects,pid)||{};
  const n=v=>Math.round(v*100)/100;
  const g=[];
  g.push('<rect class="pl-peri" x="'+P.M/2+'" y="'+P.M/2+'" width="'+n(P.W-P.M)+'" height="'+n(P.bottom-P.M/2)+'" rx="1.5"/>');
  // carriageways
  g.push('<rect class="pl-road" x="'+P.M+'" y="'+P.M+'" width="'+P.SPINE+'" height="'+n(P.bottom-P.M-P.M/2)+'"/>');
  g.push('<line class="pl-center" x1="'+n(P.M+P.SPINE/2)+'" y1="'+(P.M+2)+'" x2="'+n(P.M+P.SPINE/2)+'" y2="'+n(P.bottom-3)+'"/>');
  const bands=[P.M].concat(P.rows.map(r=>r.y+P.DEPTH));
  bands.forEach((by,i)=>{
    g.push('<rect class="pl-road" x="'+P.M+'" y="'+by+'" width="'+n(P.maxX-P.M)+'" height="'+P.ROAD+'"/>');
    g.push('<line class="pl-center" x1="'+n(P.M+P.SPINE)+'" y1="'+n(by+P.ROAD/2)+'" x2="'+n(P.maxX-2)+'" y2="'+n(by+P.ROAD/2)+'"/>');
    const nm=i===0?"Main Avenue":STREETS[(i-1)%STREETS.length]+" Street";
    g.push('<text class="pl-street" x="'+n(P.x0+(P.maxX-P.x0)/2)+'" y="'+n(by+P.ROAD/2-1.7)+'">'+esc(nm)+"</text>");
  });
  // lots
  P.rows.forEach(r=>{
    g.push('<text class="pl-blk" x="'+n(P.x0+0.5)+'" y="'+n(r.y-1.3)+'">BLOCK '+esc(r.b)+"</text>");
    r.items.forEach(it=>{
      const st=lotState(it.l);
      g.push('<g class="pl-lot s-'+st.k+'" data-lot="'+it.l.id+'" tabindex="0" role="button">'+
        '<rect x="'+n(it.x)+'" y="'+n(it.y)+'" width="'+n(it.w-0.35)+'" height="'+n(it.h)+'" rx="0.6"/>'+
        '<text x="'+n(it.x+(it.w-0.35)/2)+'" y="'+n(it.y+it.h/2+1.1)+'">'+esc(it.l.lot)+"</text></g>");
    });
  });
  // open space + amenity band
  const bw=P.maxX-P.x0, pw=bw*0.58;
  g.push('<rect class="pl-park" x="'+P.x0+'" y="'+P.parcelY+'" width="'+n(pw-0.35)+'" height="'+P.PARCEL+'" rx="0.6"/>'+
    '<text class="pl-parcel" x="'+n(P.x0+pw/2)+'" y="'+n(P.parcelY+P.PARCEL/2)+'">OPEN SPACE &amp; PLAYLOT</text>'+
    '<text class="pl-sub" style="text-anchor:middle" x="'+n(P.x0+pw/2)+'" y="'+n(P.parcelY+P.PARCEL/2+3.4)+'">NOT FOR SALE</text>');
  g.push('<rect class="pl-amen" x="'+n(P.x0+pw)+'" y="'+P.parcelY+'" width="'+n(bw-pw)+'" height="'+P.PARCEL+'" rx="0.6"/>'+
    '<text class="pl-parcel" x="'+n(P.x0+pw+(bw-pw)/2)+'" y="'+n(P.parcelY+P.PARCEL/2)+'">CLUBHOUSE</text>'+
    '<text class="pl-sub" style="text-anchor:middle" x="'+n(P.x0+pw+(bw-pw)/2)+'" y="'+n(P.parcelY+P.PARCEL/2+3.4)+'">AMENITY AREA</text>');
  // entrance
  g.push('<polygon class="pl-ink" points="'+n(P.M+P.SPINE/2)+','+n(P.bottom-1)+' '+n(P.M+P.SPINE/2-2)+','+n(P.bottom-4.4)+' '+n(P.M+P.SPINE/2+2)+','+n(P.bottom-4.4)+'"/>');
  g.push('<text class="pl-sub" x="'+n(P.M+P.SPINE+1.5)+'" y="'+n(P.bottom-2.2)+'">ENTRANCE &amp; GUARDHOUSE</text>');
  // title strip
  const ty=P.bottom+6.5;
  g.push('<line class="pl-rule" x1="'+P.M/2+'" y1="'+n(P.bottom+2)+'" x2="'+n(P.W-P.M/2)+'" y2="'+n(P.bottom+2)+'"/>');
  g.push('<text class="pl-title" x="'+P.M/2+'" y="'+n(ty)+'">'+esc(p.name||"")+"</text>");
  g.push('<text class="pl-sub" x="'+P.M/2+'" y="'+n(ty+3.2)+'">SCHEMATIC SITE DEVELOPMENT PLAN · '+esc((p.location||"").toUpperCase())+"</text>");
  // scale bar (plan units are metres)
  const sx=P.W*0.60, sw=9;
  g.push('<rect class="pl-ink" x="'+n(sx)+'" y="'+n(ty-1.2)+'" width="'+sw+'" height="1.2"/>'+
    '<rect x="'+n(sx+sw)+'" y="'+n(ty-1.2)+'" width="'+sw+'" height="1.2" style="fill:none;stroke:var(--ink-3);stroke-width:.22"/>'+
    '<text class="pl-sub" x="'+n(sx-0.5)+'" y="'+n(ty+2.9)+'">0</text>'+
    '<text class="pl-sub" x="'+n(sx+sw-1)+'" y="'+n(ty+2.9)+'">10</text>'+
    '<text class="pl-sub" x="'+n(sx+sw*2-1.2)+'" y="'+n(ty+2.9)+'">20 m</text>');
  // north arrow
  const nx=P.W-P.M/2-5;
  g.push('<polygon class="pl-ink" points="'+n(nx)+','+n(ty-2.8)+' '+n(nx-1.7)+','+n(ty+2)+' '+n(nx)+','+n(ty+0.8)+' '+n(nx+1.7)+','+n(ty+2)+'"/>'+
    '<text class="pl-sub" x="'+n(nx+2.6)+'" y="'+n(ty+1.2)+'">N</text>');
  return '<div class="planwrap"><svg class="plan" id="plan" viewBox="0 0 '+n(P.W)+" "+n(P.H)+'" role="img" aria-label="Site plan of '+esc(p.name||"")+'">'+g.join("")+"</svg></div>";
}
function bindPlan(){
  const svg=document.getElementById("plan");if(!svg)return;
  const tip=document.getElementById("maptip");
  const hide=()=>tip.classList.remove("on");
  svg.addEventListener("mousemove",e=>{
    const g=e.target.closest?e.target.closest("[data-lot]"):null;
    if(!g){hide();return;}
    const l=byId(S.lots,g.dataset.lot);if(!l){hide();return;}
    const st=lotState(l),s=st.sale;
    tip.innerHTML='<div class="t">'+esc(lotLabel(l))+'</div><div class="muted tiny">'+(l.areaSqm||0)+" sqm"+(l.model?" · "+esc(l.model):"")+"</div>"+
      '<div class="num" style="font-weight:600;margin:3px 0">'+(unitPrice(l)>0?peso(unitPrice(l))+(Number(l.totalHL)>0?' <span class="muted tiny" style="font-weight:500">house &amp; lot</span>':""):'<span class="muted" style="font-weight:500">Price not yet set</span>')+'</div><span class="chip '+
      STATE_CHIP[st.k]+'">'+esc(st.label)+"</span>"+
      (s?'<div class="tiny muted" style="margin-top:5px">'+(can.seeBuyer(s)?esc(s.buyer&&s.buyer.name||"")+" · ":"")+esc((personOf(s.brokerId)||{}).name||"")+(function(){const ex=expiryInfo(s);return ex?'<div style="color:var(--ph-reserved-ln)">'+("Documents due in "+hoursTxt(ex.hours))+'</div>':'';})()+"</div>":"");
    tip.classList.add("on");
    const w=tip.offsetWidth||220,h=tip.offsetHeight||90;
    tip.style.left=Math.min(e.clientX+15,innerWidth-w-10)+"px";
    tip.style.top=Math.min(e.clientY+15,innerHeight-h-10)+"px";
  });
  svg.addEventListener("mouseleave",hide);
  svg.addEventListener("keydown",e=>{
    if(e.key!=="Enter"&&e.key!==" ")return;
    const g=e.target.closest&&e.target.closest("[data-lot]");
    if(g){e.preventDefault();mLot(g.dataset.lot);}
  });
  if(svg.dataset.real)bindRealPlan(svg);
}

/* ============================ surveyed plan (from CAD) ============================ */
/* A project whose record carries plan:"<key>" is drawn from real polygons in
   HT_GEO[key] (metres, y down) instead of the schematic. Lots are matched to the
   inventory by block + lot number, so status colours, hover and click-through
   are the same code path as everywhere else. */
function realPlanSVG(p){
  const G=(window.HT_GEO||{})[p.plan];if(!G)return planSVG(p.id);
  const byKey={};S.lots.filter(l=>l.projectId===p.id).forEach(l=>byKey[String(l.block)+"_"+String(l.lot)]=l);
  const P=pts=>pts.map(q=>q[0]+","+q[1]).join(" ");
  const PATH=rings=>rings.map(r=>"M"+r.map(q=>q[0]+" "+q[1]).join("L")+"Z").join("");
  let h='<defs>'+
    '<pattern id="rp-dots" width="1.6" height="1.6" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".16" class="rp-dot"/></pattern>'+
    '<pattern id="rp-hatch" width="1.4" height="1.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="1.4" class="rp-hatchline"/></pattern>'+
    '<filter id="rp-lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy=".25" stdDeviation=".35" flood-color="#0b1a2a" flood-opacity=".45"/></filter>'+
    '</defs>';
  // 1 ground: everything inside the property line is pavement unless a layer says otherwise
  h+='<polygon class="rp-ground" points="'+P(G.frame)+'"/>';
  if(G.greenbelt)h+='<path class="rp-grass" fill-rule="evenodd" d="'+PATH(G.greenbelt)+'"/><path class="rp-grass-tx" fill-rule="evenodd" d="'+PATH(G.greenbelt)+'"/>';
  (G.grass||[]).forEach(pl=>{h+='<polygon class="rp-grass" points="'+P(pl)+'"/><polygon class="rp-grass-tx" points="'+P(pl)+'"/>';});
  (G.easement||[]).forEach(pl=>{h+='<polygon class="rp-ease" points="'+P(pl)+'"/><polygon class="rp-ease-tx" points="'+P(pl)+'"/>';});
  (G.paved||[]).forEach(pl=>{h+='<polygon class="rp-walk" points="'+P(pl)+'"/>';});
  const KIND={"OPEN SPACE":["rp-grass","OPEN SPACE","park & playlot"],park:["rp-grass","PARK & PLAYGROUND",""],community:["rp-civic","COMMUNITY FACILITIES",""],
    mrf:["rp-mrf","MRF",""],stp:["rp-mrf","STP",""],creek:["rp-ease","CREEK",""],easement:["rp-ease","EASEMENT",""],"MRF & UTILITIES":["rp-mrf","MRF · UTILITIES",""],commercial:["rp-civic","COMMERCIAL AREA",""],excluded:["rp-excl","EXCLUDED AREA","not part of the project"],road:["rp-road","",""]};
  G.other.forEach(o=>{
    const k=KIND[o.name]||KIND.road;
    h+='<polygon class="'+k[0]+'" points="'+P(o.pts)+'"/>'+(k[0]==="rp-grass"?'<polygon class="rp-grass-tx" points="'+P(o.pts)+'"/>':"");
    if(k[1]){const big=o.a>=400;
      h+='<text class="rp-pk'+(big?"":" rp-pk2")+'" data-x="'+o.c[0]+'" data-y="'+(o.c[1]-(big?.4:0))+'" data-r="'+(big?0:-90)+'"'+(big?' data-up="1"':"")+'>'+k[1]+'</text>'+
         (big?'<text class="rp-pk rp-pk2" data-x="'+o.c[0]+'" data-y="'+(o.c[1]+1.5)+'" data-r="0" data-up="1">'+o.a.toLocaleString()+' sqm'+(k[2]?" · "+k[2]:"")+'</text>':"");}
  });
  // 2 curbs from the surveyed block outlines
  (G.blocksOutline||[]).forEach(pl=>{h+='<polygon class="rp-curb" points="'+P(pl)+'"/>';});
  // 3 lots, coloured by where the sale has reached
  let missing=0;
  G.lots.forEach(g=>{
    const l=byKey[g.b+"_"+g.n+(g.dupe>1?" ("+g.dupe+")":"")];if(!l){missing++;return;}
    const st=lotState(l);
    h+='<g class="pl-lot s-'+st.k+'" data-lot="'+l.id+'" tabindex="0" role="button" aria-label="'+esc(lotLabel(l))+'"><polygon points="'+P(g.pts)+'"/></g>';
  });
  G.houses.forEach(x=>{h+='<polygon class="rp-house rp-'+x.m+'" points="'+P(x.pts)+'"/>';});
  (G.trees||[]).forEach(t=>{h+='<g class="rp-tree" transform="translate('+t[0]+' '+t[1]+')"><circle r="'+t[2]+'" class="rp-tree-c"/><circle r="'+(t[2]*.45)+'" cx="'+(-t[2]*.2)+'" cy="'+(-t[2]*.2)+'" class="rp-tree-h"/></g>';});
  // 4 lettering
  G.lots.forEach(g=>{
    const l=byKey[g.b+"_"+g.n+(g.dupe>1?" ("+g.dupe+")":"")];const pr=l&&unitPrice(l)>0?pesoShort(unitPrice(l)):g.a+" sqm";
    h+='<text class="rp-num'+(g.src!=="read"?" inf":"")+'" data-x="'+g.c[0]+'" data-y="'+g.c[1]+'" data-r="0" data-up="1" data-dy="-.15">'+g.n+'</text>'+
       '<text class="rp-sub" data-x="'+g.c[0]+'" data-y="'+g.c[1]+'" data-r="0" data-up="1" data-dy="1.25">'+esc(pr)+'</text>';
  });
  G.blocks.forEach(b=>{h+='<text class="rp-blk'+(b.check?" inf":"")+'" data-x="'+b.x+'" data-y="'+b.y+'" data-r="0" data-up="1">BLOCK '+esc(b.b)+' <tspan class="rp-blk2">· '+b.n+' lots</tspan></text>';});
  G.labels.forEach(t=>{h+='<text class="rp-rl'+(t.h&&t.h>=5?" rp-rl3":"")+'"'+(t.center?' style="text-anchor:middle"':"")+' data-x="'+t.p[0]+'" data-y="'+t.p[1]+'" data-r="'+t.r+'">'+esc(t.t)+'</text>';});
  if(G.easeLabel)h+='<text class="rp-rl rp-rl2" style="text-anchor:middle" data-x="'+(G.easeLabel[0]+.35)+'" data-y="'+G.easeLabel[1]+'" data-r="-90">3.00 m CREEK EASEMENT</text>';
  const fx=G.frame.map(q=>q[0]),fy=G.frame.map(q=>q[1]);
  const street=G.street===undefined?"BULIRAN ROAD":G.street;   // the frontage road named under the plan; "" for a plan that has none
  if(street)h+='<text class="rp-street" data-x="'+((Math.min(...fx)+Math.max(...fx))/2+6)+'" data-y="'+(Math.max(...fy)-1.6)+'" data-r="0">'+esc(street)+'</text>';
  return '<div class="rpwrap"><svg class="rplan" id="plan" data-real="'+esc(p.plan)+'" xmlns="http://www.w3.org/2000/svg"><g class="rp-root">'+h+'</g></svg>'+
    '<div class="rpctl"><button class="btn sm" data-rp="turn" title="Rotate the plan">Turn</button><button class="btn sm" data-rp="fit">Fit</button><button class="btn sm" data-rp="in">+</button><button class="btn sm" data-rp="out">−</button></div>'+
    (G.northDeg===null?"":'<div class="rpnorth" title="North"><svg viewBox="0 0 24 24"><path d="M12 2 6 20l6-4 6 4z" class="rp-n-fill"/><path d="M12 2v14" class="rp-n-line"/></svg><span>N</span></div>')+
    '<div class="rpscale"><span class="rps-t">10 m</span><i class="rps-b"></i></div>'+
    '<div class="rplegend">'+PHASES.map(x=>'<span><i style="background:var(--'+x.chip+');box-shadow:inset 0 0 0 1px var(--'+x.chip+'-ln)"></i>'+esc(x.short)+"</span>").join("")+
      (G.houses&&G.houses.length?'<span class="sep"></span><span><i class="sw-a"></i>Model A</span><span><i class="sw-c"></i>Model C</span>':"")+'</div>'+
    (missing?'<div class="tiny muted" style="padding:6px 12px">'+missing+" lots on the plan have no inventory record.</div>":"")+"</div>";
}
function bindRealPlan(svg){
  const key=svg.dataset.real,G=window.HT_GEO[key];if(!G)return;
  const root=svg.querySelector(".rp-root"),wrap=svg.parentElement;
  S.f.rp=S.f.rp||{};const st=S.f.rp[key]=S.f.rp[key]||{rot:null,vb:null};
  if(st.rot===null){const xs=G.frame.map(p=>p[0]),ys=G.frame.map(p=>p[1]);const tall=(Math.max(...ys)-Math.min(...ys))>(Math.max(...xs)-Math.min(...xs));
    st.rot=(tall===(svg.clientWidth>svg.clientHeight))?1:0;}
  const frameBox=()=>{const xs=G.frame.map(p=>p[0]),ys=G.frame.map(p=>p[1]);
    const b={x0:Math.min(...xs)-1.5,y0:Math.min(...ys)-1.5,x1:Math.max(...xs)+1.5,y1:Math.max(...ys)+1.5};
    return st.rot?{x0:b.y0,y0:-b.x1,x1:b.y1,y1:-b.x0}:b;};
  const orient=()=>{svg.querySelectorAll("text[data-x]").forEach(el=>{
    const x=+el.dataset.x,y=+el.dataset.y,base=+el.dataset.r;let a=el.dataset.up?(st.rot?90:0):base;
    let scr=a+(st.rot?-90:0);scr=((scr%360)+540)%360-180;if(!el.dataset.up&&(scr>90||scr<-90))a+=180;
    el.setAttribute("transform","translate("+x+" "+(y+(el.dataset.dy?+el.dataset.dy:0))+") rotate("+a+")");});
    const nb=wrap.querySelector(".rpnorth svg");if(nb)nb.style.transform="rotate("+((G.northDeg==null?-88:G.northDeg)+(st.rot?-90:0))+"deg)";};
  const scalebar=()=>{const ppm=svg.clientWidth/st.vb.w;let m=10;if(ppm*10<40)m=50;if(ppm*10<8)m=100;if(ppm*10>250)m=2;if(ppm*10>600)m=1;
    wrap.querySelector(".rps-b").style.width=(ppm*m)+"px";wrap.querySelector(".rps-t").textContent=m+" m";
    svg.classList.toggle("lod1",ppm>=3);svg.classList.toggle("lod2",ppm>=9);svg.classList.toggle("lod3",ppm>=15);};
  const apply=()=>{svg.setAttribute("viewBox",st.vb.x+" "+st.vb.y+" "+st.vb.w+" "+st.vb.h);root.setAttribute("transform",st.rot?"rotate(-90)":"");scalebar();};
  const fit=()=>{const b0=frameBox();wrap.style.height=Math.max(440,Math.min(innerHeight*0.8,(wrap.clientWidth||800)*((b0.y1-b0.y0)/(b0.x1-b0.x0))+70))+"px";
    const b=b0,W=svg.clientWidth||600,H=svg.clientHeight||400,bw=b.x1-b.x0,bh=b.y1-b.y0,s=Math.max(bw/W,bh/H);
    st.vb={w:W*s,h:H*s,x:b.x0-(W*s-bw)/2,y:b.y0-(H*s-bh)/2};apply();};
  const zoomAt=(cx,cy,f)=>{const r=svg.getBoundingClientRect(),vb=st.vb;const px=vb.x+(cx-r.left)/r.width*vb.w,py=vb.y+(cy-r.top)/r.height*vb.h;
    const nw=Math.min(Math.max(vb.w*f,6),4000),nh=nw*(vb.h/vb.w);st.vb={w:nw,h:nh,x:px-(cx-r.left)/r.width*nw,y:py-(cy-r.top)/r.height*nh};apply();};
  orient();if(st.vb)apply();else fit();
  svg.addEventListener("wheel",e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(e.deltaY*0.0015));},{passive:false});
  const ptrs=new Map();let last=null,pinch=null,down=null,moved=false;
  svg.addEventListener("pointerdown",e=>{svg.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,[e.clientX,e.clientY]);down=[e.clientX,e.clientY];moved=false;
    if(ptrs.size===1){last=[e.clientX,e.clientY];svg.classList.add("drag");}if(ptrs.size===2){const a=[...ptrs.values()];pinch=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);}});
  svg.addEventListener("pointermove",e=>{if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)moved=true;
    const r=svg.getBoundingClientRect();
    if(ptrs.size===1&&last){st.vb.x-=(e.clientX-last[0])/r.width*st.vb.w;st.vb.y-=(e.clientY-last[1])/r.height*st.vb.h;last=[e.clientX,e.clientY];apply();}
    else if(ptrs.size===2){const a=[...ptrs.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(pinch)zoomAt((a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2,pinch/d);pinch=d;}});
  const up=e=>{
    const tap=e.type==="pointerup"&&!moved&&ptrs.size===1&&!!down;
    ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(!ptrs.size){last=null;svg.classList.remove("drag");}
    if(tap){const el=document.elementFromPoint(e.clientX,e.clientY),g=el&&el.closest?el.closest("[data-lot]"):null;if(g)mLot(g.dataset.lot);}
    down=null;
  };
  svg.addEventListener("pointerup",up);svg.addEventListener("pointercancel",up);
  // pointer capture retargets the click to the svg itself, so taps are handled above and clicks are swallowed
  svg.addEventListener("click",e=>{e.stopPropagation();},true);
  wrap.addEventListener("click",e=>{const b=e.target.closest("[data-rp]");if(!b)return;e.stopPropagation();
    const r=svg.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    ({turn:()=>{st.rot=st.rot?0:1;orient();fit();},fit,in:()=>zoomAt(cx,cy,0.7),out:()=>zoomAt(cx,cy,1.4)})[b.dataset.rp]();});
}

