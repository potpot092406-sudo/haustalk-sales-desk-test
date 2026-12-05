function mProject(id){
  const p=id?byId(S.projects,id):null;
  modal(p?"Edit project":"New project",
    '<div class="two">'+F("j_name","Project name",'value="'+esc(p?p.name:"")+'"')+F("j_code","Code",'maxlength="4" placeholder="VVE" value="'+esc(p&&p.code||"")+'"')+"</div>"+
    F("j_loc","Location",'value="'+esc(p&&p.location||"")+'"')+
    '<label class="field"><span>Notes</span><textarea id="j_note">'+esc(p&&p.notes||"")+"</textarea></label>",
    async()=>{
      const n=val("j_name");if(!n){toast("Give the project a name.");return false;}
      const body={name:n,code:val("j_code").toUpperCase(),location:val("j_loc"),notes:val("j_note")};
      return p?await save("projects/"+p.id,body):await create("projects",uid("j"),body);
    });
}
function mLots(){
  if(!S.projects.length){toast("Create a property first.");return;}
  modal("Add lots",
    SEL("l_proj","Project",S.projects.map(p=>[p.id,p.name]),S.f.invProject)+
    '<div class="two">'+F("l_block","Block",'placeholder="7"')+F("l_lots","Lot numbers",'placeholder="1-12 or 1,3,5"')+"</div>"+
    '<div class="two">'+F("l_area","Area (sqm each)",'inputmode="numeric" value="120"')+F("l_rate","Price per sqm",'inputmode="numeric" value="9500"')+"</div>"+
    F("l_model","House model",'placeholder="Bungalow 2BR"')+
    '<p class="tiny muted" style="margin:0">Lot numbers accept ranges and lists. Price is area × rate; you can edit any lot afterwards.</p>',
    async()=>{
      const proj=val("l_proj"),block=val("l_block"),spec=val("l_lots");
      if(!block||!spec){toast("Enter a block and lot numbers.");return false;}
      const nums=[];
      spec.split(",").forEach(part=>{
        const m=part.trim().match(/^(\d+)\s*-\s*(\d+)$/);
        if(m){for(let i=+m[1];i<=+m[2]&&nums.length<200;i++)nums.push(i);}
        else if(part.trim())nums.push(part.trim());
      });
      const area=num("l_area"),rate=num("l_rate"),model=val("l_model");
      let made=0;
      for(const n of nums){
        if(S.lots.some(l=>l.projectId===proj&&String(l.block)===block&&String(l.lot)===String(n)))continue;
        if(await create("lots",uid("l"),{projectId:proj,block:block,lot:String(n),areaSqm:area,pricePerSqm:rate,price:area*rate,model,status:"open"}))made++;
      }
      toast(made+" lot"+(made===1?"":"s")+" added.");
      return true;
    },"Add lots");
}
