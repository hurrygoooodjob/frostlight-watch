// Native Cinderwatch stage with the combat clock and input owned by the duo game.
function createDuoArena(spec,team) {
  if(!Array.isArray(team)||team.length!==3||new Set(team).size!==3||
     team.some(id=>!Object.hasOwn(DUO_CHAMPIONS,id)))throw Error('请选择三位不同的英雄');
  const stages = {frost:setFrostStage, fen:setFenStage, ember:setEmberStage, dunes:setDunesStage, astral:setAstralStage};
  configureStage(spec);
  BIOME.start = BIOMES.findIndex(b => b.key === spec.key);
  initRenderer();
  initMaterials();
  resizeRenderer();
  initLights();
  initFX();
  initWeather();
  initKits();
  const board = G.B = buildBoard(spec.seed, 0);
  R.scene.add(board.group);
  activateBoard(board, true);
  removeFlame(board.beaconFlame);
  LT.beaconBase = 0;
  const bridgeS = board.ci0 * PATH_STEP;
  const home = pathAt(board, bridgeS, {});
  const front = pathAt(board, bridgeS + 3.6, {});
  const back = pathAt(board, bridgeS - 3.4, {});
  const span = Math.hypot(front.x-back.x, front.z-back.z) || 1;
  const forward = {x:(front.x-back.x)/span, z:(front.z-back.z)/span};
  const ranked = [...board.pads].sort((a,b) => dist2(a.x,a.z,home.x,home.z)-dist2(b.x,b.z,home.x,home.z));
  const ashePad = ranked[0];
  function castScore(p) {
    const dx=p.x-home.x, dz=p.z-home.z;
    const ahead=dx*forward.x+dz*forward.z, side=-dx*forward.z+dz*forward.x;
    return Math.abs(ahead-7.4) + 2.4*Math.abs(side) + (ahead<1 ? 30 : 0);
  }
  const luxPad = ranked.slice(1).sort((a,b) => castScore(a)-castScore(b))[0];
  // Keep the two bridge lookouts clear in the terrain even when the squad is all melee.
  const kit = makeStageKit(board, {ashe:[ashePad.x,ashePad.y,ashePad.z],lux:[luxPad.x,luxPad.y,luxPad.z]}, spec);
  stages[spec.key](kit);
  const scenery=createSceneryMotion(spec,kit,home);

  const reserved = [ashePad, luxPad];
  for (const [kind,ratio] of [[spec.tower,.18],[spec.guard,.72],['archer',.91]]) {
    const allowed = board.pads.filter(p => !reserved.includes(p) &&
      [ashePad,luxPad,home,kit.gate].every(v=>dist2(p.x,p.z,v.x,v.z)>31) &&
      G.towers.every(t=>dist2(t.x,t.z,p.x,p.z)>25));
    const pad=allowed.sort((a,b)=>Math.abs(a.s-board.L*ratio)-Math.abs(b.s-board.L*ratio))[0];
    if(!pad) continue;
    const tower=new Tower(pad,kind,board.pads.indexOf(pad));
    tower.finish();
    tower.appear=tower.em.on=1;
    if(tower.flame) tower.flame.on=1;
    G.towers.push(tower);
    reserved.push(pad);
  }
  FX.smokes.length=0;
  const floor = (x,z) => {
    if(board.dRoadAt(x,z)<1.56 && dist2(x,z,home.x,home.z)<16) {
      const q=pathNear(board,x,z,bridgeS,15);
      return board.py[q.i]+.105;
    }
    for(const p of board.pads) {
      if(dist2(x,z,p.x,p.z)<1.32) return p.y0+.30;
    }
    return board.heightAt(x,z)+.045;
  };
  function bridgeModel(kind) {
    const {group,tip}=window.makeBridgeHero(THREE,kind);
    group.updateMatrixWorld(true);
    const tipPosition=tip.getWorldPosition(new THREE.Vector3());
    const soup=new Soup();
    const cloth=new Set(['152c50','25599b','3889bd','38466a','edeadf']);
    const metal=new Set(['bdd6e6','edf7fc','f8ce70','c98b42']);
    const v=new THREE.Vector3(), materials=new Set();
    group.traverse(part=>{
      if(!part.isMesh) return;
      const g=part.geometry, pos=g.attributes.position, index=g.index, mat=part.material;
      const hex=mat.color.getHexString(), layer=cloth.has(hex)?L_CLOTH:metal.has(hex)?L_METAL:L_PLAIN;
      const rough=layer===L_METAL?.43:layer===L_CLOTH?.89:.72;
      const opt={uvs:layer===L_CLOTH?1.14:.64,emis:.024+(mat.emissiveIntensity||0)*.31};
      const color=mat.color.toArray(), count=index?index.count:pos.count;
      for(let i=0;i<count;i+=3) {
        const points=[];
        for(let k=0;k<3;k++) {
          const j=index?index.getX(i+k):i+k;
          points.push(v.fromBufferAttribute(pos,j).applyMatrix4(part.matrixWorld).toArray());
        }
        soup.tri(points[0],points[1],points[2],color,layer,rough,opt);
        if(!g.attributes.uv) soup.tri(points[0],points[2],points[1],color,layer,rough,opt);
      }
      g.dispose();
      materials.add(mat);
    });
    for(const m of materials) m.dispose();
    return {geometry:soup.build(),tip:tipPosition};
  }
  function figure(kind,station,scale,ringColor) {
    const actor=makeChampionActor(kind);
    const asset=actor?null:(kind==='ashe'||kind==='lux'?bridgeModel(kind):makeArenaFighter(kind));
    const model=actor?actor.model:new THREE.Mesh(asset.geometry,MAT.world);
    model.name=kind;
    model.castShadow=model.receiveShadow=true;
    if(!actor)model.scale.setScalar(scale);
    model.position.set(station.x,floor(station.x,station.z),station.z);
    model.rotation.y=Math.atan2(home.x-station.x,home.z-station.z);
    R.scene.add(model);
    const ringMat=new THREE.MeshBasicMaterial({color:ringColor,transparent:true,opacity:.82,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    const ringMesh=new THREE.Group();
    for(let i=0;i<4;i++) {
      const arc=new THREE.Mesh(new THREE.RingGeometry(.82,.885,12,1,i*HPI+.09,HPI-.23),ringMat);
      arc.rotation.x=-HPI; ringMesh.add(arc);
    }
    ringMesh.position.copy(model.position); ringMesh.position.y+=.035; R.scene.add(ringMesh);
    return {id:kind,actor,model,ringMesh,ringMat,tipPosition:asset?.tip,station,targetAngle:model.rotation.y,phase:0,moving:0,strike:0};
  }
  const nav=makeArenaNavigation(canWalk,home);
  const placements=new Map();
  for(const [id,pad] of [['ashe',ashePad],['lux',luxPad]])if(team.includes(id))placements.set(id,nav.snap(pad));
  const meleeStarts={lee:[-4.8,1.05],yasuo:[1.4,-1.4],riven:[4.8,1.5],zed:[-6.8,-1.2]};
  const yaw=spec.yaw*PI/180,elev=spec.elev*PI/180;
  // Leave space both on the ground and in the projected image for selecting a figure.
  function spacing(a,b){
    const dx=a.x-b.x,dz=a.z-b.z;
    const across=dx*Math.cos(yaw)-dz*Math.sin(yaw), depth=dx*Math.sin(yaw)+dz*Math.cos(yaw);
    return Math.hypot(across,depth*Math.sin(elev)-(floor(a.x,a.z)-floor(b.x,b.z))*Math.cos(elev));
  }
  for(const id of team){
    if(placements.has(id))continue;
    const [offset,side]=meleeStarts[id];
    const first=at(bridgeS+offset,side);
    let best=null,bestScore=Infinity;
    for(const along of [0,1.5,-1.5,3,-3]) for(const lateral of [side,-side,side*1.9,-side*1.9]){
      const q=nav.snap(at(bridgeS+offset+along,lateral));
      let score=Math.hypot(q.x-first.x,q.z-first.z);
      for(const v of placements.values()){
        score+=Math.max(0,2.8-Math.hypot(q.x-v.x,q.z-v.z))*18+Math.max(0,2.5-spacing(q,v))*9;
      }
      if(score<bestScore){best=q;bestScore=score;}
    }
    placements.set(id,best);
  }
  const stations=Object.fromEntries(team.map(id=>[id,placements.get(id)]));
  const colors={ashe:0x70dcff,lux:0xffdc78,lee:0xfa9970,yasuo:0x83c6dc,riven:0x94edac,zed:0xdba5ec};
  const heroes={};
  for(const id of team) heroes[id]=figure(id,stations[id],id==='lux'?1.31:1.29,colors[id]);
  const shadows=heroes.zed?[0x79669b,0xaa5066].map(color=>{
    const actor=makeChampionActor('zed',color);
    const model=actor?actor.model:new THREE.Mesh(heroes.zed.model.geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.53,depthWrite:false}));
    model.scale.copy(heroes.zed.model.scale);model.visible=false;R.scene.add(model);return {actor,model};
  }):[];
  function setShadow(wShadow,rShadow) {
    shadows.forEach(({model},index)=>{
      const p=index?rShadow:wShadow;model.visible=!!p&&Number.isFinite(p.x+p.z);
      if(model.visible){model.position.set(p.x,floor(p.x,p.z),p.z);model.rotation.y=heroes.zed.targetAngle;}
    });
  }
  const view = new THREE.Vector3(), ray = new THREE.Raycaster(), cursor = new THREE.Vector2();
  const camp=Object.values(stations);
  const centerX=home.x*.55+.45*camp.reduce((sum,p)=>sum+p.x,0)/camp.length;
  const centerZ=home.z*.55+.45*camp.reduce((sum,p)=>sum+p.z,0)/camp.length;
  let selected=null, cameraMoved=false;
  function updateView() {
    applyCamera();
    R.dofScale*=1.65;
  }
  function fitCamera() {
    const aspect=innerWidth/innerHeight;
    const base=Math.max(R.viewH,lerp(R.fitTall,R.fitW,smooth(.62,1.15,aspect))/aspect);
    const portrait=aspect<1;
    const visibleHeight=Math.max(portrait?34:25, (portrait?22:36)/aspect);
    Object.assign(CAM,{yaw:spec.yaw*PI/180,elev:spec.elev*PI/180,
      x:cameraMoved?CAM.x:centerX,y:home.y+.30,z:cameraMoved?CAM.z:centerZ,zoom:base/visibleHeight});
    R.hudTop=0; R.shiftY=0;
    updateView();
  }
  function resized() {resizeRenderer(); fitCamera();}
  fitCamera();
  window.addEventListener('resize',resized);
  R.canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  R.canvas.addEventListener('webglcontextrestored',()=>location.reload());
  const project = v => {
    v.project(R.cam);
    return {x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5};
  };
  function screen(x,z,above=0) {return project(view.set(x,floor(x,z)+above,z));}
  function followHero(dt) {
    if(!selected||dt<=0) return;
    const p=stations[selected];
    const point=screen(p.x,p.z,1.45), w=innerWidth, h=innerHeight;
    // The top field status and bottom thumb controls remain clear, including in landscape.
    const left=w*.30, right=w*.70;
    const top=Math.min(h*.43,Math.max(108,h*.31));
    const bottom=Math.max(h*.55,Math.min(h-105,h*.69));
    const dx=point.x-clamp(point.x,left,right), dy=point.y-clamp(point.y,top,bottom);
    if(Math.max(Math.abs(dx),Math.abs(dy))<1.5) return;
    const blend=1-Math.exp(-7.5*dt), upp=(R.cam.top-R.cam.bottom)/h;
    const across=dx*upp*blend, depth=dy*upp*blend/Math.sin(CAM.elev);
    const sy=Math.sin(CAM.yaw), cy=Math.cos(CAM.yaw);
    CAM.x=clamp(CAM.x+cy*across+sy*depth,-BH,BH);
    CAM.z=clamp(CAM.z-sy*across+cy*depth,-BH,BH);
    cameraMoved=true;updateView();
  }
  function weaponPoint(id,fraction=1){
    const h=heroes[id];
    if(!h)return null;
    const v=h.actor?h.actor.weapon(fraction):h.tipPosition.clone().applyMatrix4(h.model.matrixWorld);
    return {x:v.x,z:v.z,height:v.y-floor(v.x,v.z)};
  }
  function tip(kind) {
    const hero=heroes[kind];
    if(!hero)return null;
    if(hero.actor)return project(hero.actor.weapon(1));
    hero.model.updateWorldMatrix(true,false);
    return project(view.copy(hero.tipPosition).applyMatrix4(hero.model.matrixWorld));
  }
  function ground(clientX,clientY) {
    cursor.set(clientX/innerWidth*2-1,1-clientY/innerHeight*2);
    ray.setFromCamera(cursor,R.cam);
    const {origin,direction}=ray.ray;
    let h=home.y;
    for(let i=0;i<6;i++) {
      const dist=(h-origin.y)/direction.y;
      const x=origin.x+direction.x*dist, z=origin.z+direction.z*dist;
      const next=floor(x,z);
      if(Math.abs(h-next)<.018) return {x,z};
      h=next;
    }
    const dist=(h-origin.y)/direction.y;
    return {x:origin.x+direction.x*dist,z:origin.z+direction.z*dist};
  }
  function canWalk(x,z) {
    if(Math.abs(x)>BH-1.4||Math.abs(z)>BH-1.4) return false;
    const road=board.dRoadAt(x,z), onDeck=road<1.32&&dist2(x,z,home.x,home.z)<12.5;
    if(onDeck) return true;
    if(board.dStrAt(x,z)<1.17) return false;
    if(kit.reservations.some(v=>dist2(x,z,v.x,v.z)<Math.pow(v.radius*.80+.22,2))) return false;
    if(G.towers.some(t=>dist2(x,z,t.x,t.z)<2.25)) return false;
    if(board.ponds.some(v=>dist2(x,z,v.x,v.z)<Math.pow(v.r*.9+.1,2))) return false;
    if(road<1.15) return true;
    if(board.pads.some(p=>!p.tower&&dist2(x,z,p.x,p.z)<2.2)) return true;
    return board.topAt(x,z)-board.heightAt(x,z)<2.0;
  }
  function setSelected(id) {selected=heroes[id]?id:null;}
  function animateMovement(hero,x,z) {
    const dx=hero.station.x-x,dz=hero.station.z-z,d=Math.hypot(dx,dz);
    if(d>.0001){
      hero.phase+=d*3.15;hero.moving=1;hero.targetAngle=Math.atan2(dx,dz);
    }
  }
  function advance(id,goal,budget) {
    const hero=heroes[id];if(!hero)return null;
    const {x,z}=hero.station;
    nav.advance(id,hero.station,goal,budget);
    animateMovement(hero,x,z);return hero.station;
  }
  function dash(id,goal,budget) {
    const hero=heroes[id];if(!hero)return null;
    const {x,z}=hero.station;nav.dash(id,hero.station,goal,budget);
    animateMovement(hero,x,z);return hero.station;
  }
  function walkablePoint(point) {
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.z))return null;
    return nav.snap(point);
  }
  function blink(id,destination) {
    const hero=heroes[id],goal=walkablePoint(destination);
    if(!hero||!goal)return null;
    nav.clear(id);
    Object.assign(hero.station,goal,{arrived:true});
    hero.moving=0;
    return hero.station;
  }
  function walkHero(id,right,down){
    const p=stations[id];if(!p)return null;
    const sy=Math.sin(CAM.yaw),cy=Math.cos(CAM.yaw);
    const dx=cy*right+sy*down,dz=-sy*right+cy*down;
    const x=p.x,z=p.z;
    dash(id,{x:x+dx,z:z+dz},Math.hypot(dx,dz));
    if(Math.hypot(p.x-x,p.z-z)<.001){
      dash(id,{x:x+dx,z},Math.abs(dx));
      if(Math.abs(p.x-x)<.001)dash(id,{x,z:z+dz},Math.abs(dz));
    }
    return p;
  }
  function at(s,lat=0) {
    const p=pathAt(board,s,{});
    return {x:p.x-p.tz*lat,z:p.z+p.tx*lat};
  }
  function face(hero,x,z) {
    if(Number.isFinite(x+z) && dist2(x,z,hero.station.x,hero.station.z)>.001)
      hero.targetAngle=Math.atan2(x-hero.station.x,z-hero.station.z);
  }
  const models=new Map();
  let current=[];
  function setMobs(mobs) {
    current=mobs;
    const ids=new Set(mobs.map(m=>m.id));
    for(const [id,m] of models) {
      if(ids.has(id)) continue;
      removeMonster(m);models.delete(id);
    }
    for(let i=G.mons.length-1;i>=0;i--) if(G.mons[i].dead) swapRemove(G.mons,i);
    for(const m of mobs) {
      const old=models.get(m.id);
      if(old) continue;
      const kind=MON[m.kind]?m.kind:'skel';
      const unit=spawnMonster(kind,{s:m.s,lat:m.lat||0});
      unit.vis=true;unit.baseTint=unit.tint;
      const tier=Math.max(1,Math.min(5,Number(m.level)||1));
      unit.scale*=m.boss?1.73:m.elite?1.26:1+(tier-1)*.047;
      const tint=m.boss?[1.76,.64,.51]:m.elite?[1.45,1.10,.64]:[1+(tier-1)*.07,1,1-(tier-1)*.05];
      unit.baseTint=tint.map((k,i)=>k*(unit.baseTint?.[i]||1));
      models.set(m.id,unit);
    }
  }
  const frostTint=[.53,1.26,1.9];
  function draw(dt,state) {
    followHero(dt);
    scenery.update(dt);
    G.t+=dt; R.frameDt=dt; R.fade=1; SH.uTime.value=G.t;
    G.hbars.length=0; beginParts();updateFX(dt,G.t);
    for(const hero of Object.values(heroes)) {
      const {station:p,model,ringMesh}=hero;
      const h=state?.heroes[hero.id],motion=hero.motion;
      let x=p.x,z=p.z;
      if(motion){
        motion.t=Math.min(1,motion.t+dt/motion.duration);
        x=lerp(motion.x,p.x,motion.t);z=lerp(motion.z,p.z,motion.t);
        if(motion.t>=1)hero.motion=null;
      }
      const y=floor(x,z);
      hero.moving=Math.max(0,hero.moving-dt*6);
      hero.strike=Math.max(0,hero.strike-dt*4.2);
      const stride=Math.sin(hero.phase)*hero.moving;
      const swing=Math.sin(hero.strike*Math.PI);
      if(hero.actor){
        model.visible=!(hero.id==='zed'&&h?.departUntil>state?.elapsed);
        hero.actor.update(dt,hero.moving>.20,h?.exileUntil>state?.elapsed);
        model.rotation.y=angDamp(model.rotation.y,hero.targetAngle,hero.actor.clip?.toLowerCase().includes('spell')?45:23,dt);
        model.position.set(x,y,z);
      }else{
      model.rotation.x=.14*swing;
      model.rotation.y=angDamp(model.rotation.y,hero.targetAngle,20,dt)+swing*.038;
      model.rotation.z=.018*Math.sin(G.t*2.6+(hero===heroes.lux?0:2))+.055*stride;
      model.position.set(p.x,y+Math.abs(stride)*.095+.022*Math.sin(G.t*2.25),p.z);
      }
      ringMesh.position.set(x,y+.036,z);ringMesh.rotation.y=G.t*.16;
      const isSelected=hero===heroes[selected];
      ringMesh.scale.setScalar(isSelected?1.27+.035*Math.sin(G.t*5):.77);
      hero.ringMat.opacity=isSelected?.96:.38;
    }
    for(const shade of shadows)if(shade.model.visible)shade.actor?.update(dt,false,false);
    for(const d of current) {
      const m=models.get(d.id);
      if(!m) continue;
      const road=pathAt(board,d.s,{}), lat=d.lat||0, ice=d.frozen>0;
      m.s=d.s; m.x=d.world?.x ?? road.x-road.tz*lat; m.z=d.world?.z ?? road.z+road.tx*lat;
      m.y=road.y+.11+(m.fly?1.05+.09*Math.sin(G.t*3+m.lseed):0)+(d.airborne>0?.8:0);
      m.yaw=Math.atan2(road.tx,road.tz); m.mv=ice||d.rooted>0||d.stunned>0?0:1;
      m.prog=m.s/board.L;
      if(!ice) {m.ph+=dt*(m.fly?10:8);m.hop=(m.hop+dt*1.8)%1;}
      m.hp=d.hp; m.maxHp=d.maxHp;
      m.tint=ice?frostTint:m.baseTint; m.slowT=ice?d.frozen:0;
      drawMonster(m,G.t);
      if(ice) {
        const pulse=.55+.18*Math.sin(G.t*5+m.lseed);
        FX.add.push(m.x,road.y+.16,m.z,2.2,2.2,0,0,.19,1.12,1.95,pulse,4,0,.6,1);
        FX.add.push(m.x,m.y+.35,m.z,1.9,2.05,0,0,.1,.8,1.45,.29,2,0,0,0);
      }
    }
    updateLights(dt,G.t,CAM.x,CAM.z);
    updateTorchLights(dt,G.mons.filter(m=>m.torch||m.glowL),CAM.x,CAM.z);
    collectMistLights();endParts();endFX();renderFrame();
  }
  draw(0);
  function mobLift(id) {
    const unit=models.get(id);
    return unit ? unit.y-floor(unit.x,unit.z) : 0;
  }
  function hitPose(id,e){
    const hero=heroes[id];if(!hero)return;
    hero.strike=1;hero.actor?.cast(e);
    if(e.type==='skill'){
      const slides=(id==='riven'&&('QE'.includes(e.slot)))||(id==='lee'&&(e.slot==='Q'&&e.stage===2||e.slot==='W'&&e.allyId!==id))||(id==='yasuo'&&e.slot==='E');
      if(slides&&e.from)hero.motion={x:e.from.x,z:e.from.z,duration:id==='riven'&&e.stage===3?.34:.18,t:0};
      if(id==='zed'&&('QE'.includes(e.slot)))for(const s of shadows)if(s.model.visible)s.actor?.cast(e);
    }
  }
  return {length:board.L,bridgeS,stations,scenery,weaponPoint,hitPose,
    championPose:id=>heroes[id]?.actor?.clip||null,
    pixelsPerUnit:()=>innerHeight/(R.cam.top-R.cam.bottom)*R.cam.zoom,
    facing:id=>({x:Math.sin(heroes[id].targetAngle),z:Math.cos(heroes[id].targetAngle)}), lux:stations.lux, ashe:stations.ashe, at, screen, ground, tip,mobLift,
    advance,dash,blink,walkablePoint,walkHero,setSelected,setShadow,faceHero:(id,x,z)=>{if(heroes[id])face(heroes[id],x,z);},
    faceLux:(x,z)=>{if(heroes.lux)face(heroes.lux,x,z);}, faceAshe:(x,z)=>{if(heroes.ashe)face(heroes.ashe,x,z);},
    walk:(right,down)=>selected?walkHero(selected,right,down):null,
    setMobs,draw};
}
