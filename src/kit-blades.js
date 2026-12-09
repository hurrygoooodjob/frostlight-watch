// PC spell sequences in the miniature battlefield's world and damage units.
function makeBladeKit(api) {
  const {state,arena,at,copy,dist,nearby,inLine,inCone,rayEnd,nextPoint,segment,status,hurt,shield,
    move,emit,selectTarget,arm,disarm,cast,delay,projectile,isChampion,knockback}=api;
  const alive=h=>!h.dead&&!(h.respawn>0);
  const remaining=until=>Math.max(0,(until||0)-state.elapsed);
  const infused=h=>remaining(h.exileUntil)>0;
  function effect(e,shape,p,radius=0) {
    e.shape=shape;e.point=copy(p);e.to=copy(p);e.radius=radius;
  }
  function rune(h) {
    h.runeCharges=Math.min(3,(h.runeCharges||0)+1);h.runesUntil=state.elapsed+6;
  }
  function riven(h,slot,goal,target,e,power) {
    const empowered=infused(h),amp=empowered?1.20:1;
    if(slot==='Q') {
      const stage=h.recasts.Q?(h.wingsStage||1)+1:1;
      e.stage=stage;
      const reach=stage===3?3.15:2.65,facing=arena.facing?.(h.id);
      const direction=target?at(target):facing?{x:h.x+facing.x,z:h.z+facing.z}:goal;
      e.aim=copy(direction);e.empowered=empowered;
      const landing=target?nextPoint(h,direction,reach):rayEnd(h,direction,reach);
      // Only the third leap can clear thin terrain; the far bank must be a legal landing spot.
      const snapped=stage===3?arena.walkablePoint?.(landing):null;
      if(snapped&&dist(snapped,landing)<.25)blink(h,snapped);else move(h,landing,reach,true);
      e.keepFacing=!target;h.attackTimer=0;
      if(target){h.attackTarget=target.id;h.moveGoal=null;}
      const radius=(stage===3?2.9:2.35)*(empowered?1.33:1);
      const impact=stage===3?copy(h):rayEnd(e.from,direction,dist(e.from,h)+.85);
      effect(e,stage===3?'area':'dash',h,radius);
      const strike=()=>{
        if(!alive(h))return;
        for(const mob of nearby(impact,radius)){
          hurt(mob,17*power*amp,e,'physical');
          if(stage===3)knockback(mob,e.from,.65,.75);
        }
        if(stage===3)emit({type:'bladeLand',hero:h.id,slot,point:impact,radius});
      };
      if(stage===3){
        e.windup=.30;
        delay(e.windup,strike);
      }else{
        strike();
      }
      h.wingsStage=stage;
      if(stage===3)disarm(h,'Q');else arm(h,'Q',4,.30);
    }else if(slot==='W'){
      const radius=2.7*(empowered?1.28:1);effect(e,'area',h,radius);
      for(const mob of nearby(h,radius)){hurt(mob,21*power*amp,e,'physical');status(mob,'stunned',.75);}
    }else if(slot==='E'){
      move(h,rayEnd(h,goal,3),3,true);effect(e,'guard',h,1.55);shield(h,22*power,1.5,'rivenE');
    }else if(!h.recasts.R){
      h.exileUntil=state.elapsed+15;
      h.attackRange=DUO_CHAMPIONS.riven.range+1.10;
      effect(e,'guard',h,2.4);e.stage=1;arm(h,'R',15,.35);
    }else{
      e.stage=2;disarm(h,'R');
      const reach=11,speed=17,aim=dist(h,goal)>.01?goal:nextFacing(h);
      const end=rayEnd(h,aim,reach),direction={x:end.x-h.x,z:end.z-h.z};
      effect(e,'cone',end,reach*.37);e.windup=.24;
      delay(e.windup,()=>{
        if(!alive(h))return;
        const from=copy(h),to={x:h.x+direction.x,z:h.z+direction.z},hit=new Set();
        emit({type:'bladeWind',hero:h.id,slot,from,to,speed});
        projectile(from,to,speed,(a,b)=>{
          const min=dist(from,a)-.45,max=dist(from,b)+.45;
          for(const mob of inCone(from,to,reach,.37)){
            if(hit.has(mob.id))continue;
            const along=segment(from,to,at(mob)).along;
            if(along<min||along>max)continue;
            hit.add(mob.id);
            const missing=1-mob.hp/mob.maxHp;
            hurt(mob,25*power*amp*(1+2*Math.min(1,missing/.75)),e,'physical');
            emit({type:'bladeSlash',hero:h.id,slot,point:copy(at(mob)),from,to});
          }
          return false;
        });
      });
    }
    rune(h);
  }
  const shadowKeys=['shadow','deathShadow'];
  function nextFacing(h){
    const facing=arena.facing?.(h.id)||{x:1,z:0};
    return {x:h.x+facing.x,z:h.z+facing.z};
  }
  function blink(h,dest){
    if(!arena.blink){move(h,dest,dist(h,dest)+.1,true);return;}
    const p=arena.blink(h.id,dest);h.x=p.x;h.z=p.z;
  }
  function swap(h,key,e,slot) {
    const old=copy(h),shade=h[key];
    if(!shade||remaining(shade.until)===0)return '影分身已经消散';
    if(slot==='W'&&dist(h,shade)>24)return '距离影分身太远';
    blink(h,shade);Object.assign(shade,old);
    disarm(h,slot);e.stage=2;effect(e,'shadow',h);
  }
  function refill(h) {h.energy=Math.min(h.maxEnergy,h.energy+30+5*(h.levels.W-1));}
  function shuriken(h,goal,e,power) {
    const origin=[copy(h),...shadowKeys.map(key=>h[key]&&copy(h[key])).filter(Boolean)];
    const targetHits=new Set(),reach=11.5;
    effect(e,'line',rayEnd(h,goal,reach),.62);
    e.echoes=origin.slice(1).map(from=>({from,to:rayEnd(from,goal,reach)}));
    if(e.echoes.length){e.echo=e.echoes[0].from;e.echoTo=e.echoes[0].to;}
    let refunded=false;
    h.castUntil=state.elapsed+.25;
    delay(.25,()=>{
      if(!alive(h))return;
      for(const from of [copy(h),...shadowKeys.map(k=>h[k]&&copy(h[k])).filter(Boolean)]){
        const to=rayEnd(from,goal,reach),hit=new Set();
        emit({type:'bladeMissile',hero:h.id,slot:'Q',from,to,speed:20});
        projectile(from,to,20,(a,b)=>{
          for(const mob of inLine(a,b,.62)){
            if(hit.has(mob.id))continue;
            if(!refunded&&targetHits.has(mob.id)){refill(h);refunded=true;}
            const damage=24*power*(hit.size ? .60 : 1);
            hit.add(mob.id);targetHits.add(mob.id);hurt(mob,damage,e,'physical');
            emit({type:'bladeHit',hero:h.id,slot:'Q',point:copy(at(mob)),from,to});
          }
          return false;
        });
      }
    });
  }
  function shadowSlash(h,e,power) {
    const sources=[h,...shadowKeys.map(key=>h[key]).filter(Boolean)],hits=new Map();
    const radius=3.1;
    for(const [i,from] of sources.entries())for(const mob of nearby(from,radius)){
      const overlap=hits.get(mob)||{own:false,count:0};
      if(i===0)overlap.own=true;
      overlap.count++;hits.set(mob,overlap);
    }
    effect(e,'area',h,radius);e.echoes=sources.slice(1).map(s=>({from:copy(s),to:copy(s)}));
    if(e.echoes.length)e.echo=e.echoes[0].from;
    let refunded=false;
    for(const [mob,overlap] of hits){
      if(overlap.own)h.cooldowns.W=Math.max(0,h.cooldowns.W-3);
      if(overlap.count>(overlap.own?1:0)){
        mob.zedSlowUntil=state.elapsed+1.5;
        mob.zedSlowAmount=(.2+.05*(h.levels.E-1))*(overlap.count>1?1.5:1);
      }
      if(overlap.count>1&&!refunded){refill(h);refunded=true;}
      hurt(mob,22*power,e,'physical');
    }
  }
  function deathMark(h,goal,target,e,power) {
    const mob=selectTarget(h,goal,target,7.8);
    if(!mob)return '请锁定范围内的敌人';
    const from=copy(h);
    h.deathShadow={...from,until:state.elapsed+9,time:9};
    h.departUntil=state.elapsed+.60;h.untargetable=Math.max(h.untargetable||0,.60);
    e.stage=1;e.targetId=mob.id;effect(e,'mark',at(mob));arm(h,'R',7.75,1.10);
    delay(.60,()=>{
      if(!alive(h))return;
      if(mob.hp<=0||dist(from,at(mob))>24){
        h.deathShadow=null;disarm(h,'R');h.cooldowns.R=.5;return;
      }
      const p=at(mob);blink(h,rayEnd(from,p,dist(from,p)+.75));
      const mark={until:state.elapsed+3,stored:0};
      mob.zedMark=mark;mob.deathMark=3;mob.storedDamage=0;
      emit({type:'bladeArrival',hero:h.id,slot:'R',from,to:copy(h),point:copy(p),targetId:mob.id});
      delay(3,()=>{
        if(mob.zedMark!==mark)return;
        mob.zedMark=null;mob.deathMark=0;
        if(mob.hp<=0)return;
        const boom={type:'impact',hero:h.id,slot:'R',point:copy(at(mob)),radius:1.5,hits:0,kills:0,shape:'mark'};
        const ratio=Math.min(.55,.25+.15*(h.levels.R-1));
        hurt(mob,DUO_CHAMPIONS.zed.damage*power+ratio*mark.stored,boom,'physical');emit(boom);
      });
    });
  }
  function zed(h,slot,goal,target,e,power) {
    if(remaining(h.departUntil)>0)return '影杀阵正在突进';
    if(slot==='R')return h.recasts.R?swap(h,'deathShadow',e,'R'):deathMark(h,goal,target,e,power);
    if(slot==='W'&&h.recasts.W)return swap(h,'shadow',e,'W');
    const level=h.levels[slot];
    const cost=slot==='Q'?75-5*(level-1):slot==='W'?40-5*(level-1):40;
    if(h.energy<cost)return '能量不足';
    h.energy-=cost;
    if(slot==='Q'){shuriken(h,goal,e,power);return;}
    if(slot==='E'){shadowSlash(h,e,power);return;}
    const p=nextPoint(h,goal,8),dest=arena.walkablePoint?arena.walkablePoint(p):p;
    h.shadow={...copy(h),until:state.elapsed+5.25,time:5.25,travelTo:copy(dest)};
    e.stage=1;effect(e,'shadow',dest);arm(h,'W',5.25,Math.max(.10,dist(h,dest)/30));
  }
  function step(h,dt) {
    if(h.id==='riven'){
      if(!remaining(h.runesUntil))h.runeCharges=0;
      if(!infused(h))h.attackRange=DUO_CHAMPIONS.riven.range;
      return;
    }
    for(const key of shadowKeys){
      const s=h[key];if(!s)continue;
      s.time=remaining(s.until);
      if(!s.time){h[key]=null;disarm(h,key==='shadow'?'W':'R');continue;}
      if(s.travelTo){
        Object.assign(s,nextPoint(s,s.travelTo,30*dt));
        if(dist(s,s.travelTo)<.001)delete s.travelTo;
      }
    }
    for(const mob of state.mobs)if(mob.zedMark)mob.deathMark=remaining(mob.zedMark.until);
  }
  function basic(h,m,e) {
    if(h.id==='riven'){
      let multiplier=infused(h)?1.20:1;
      if(remaining(h.runesUntil)&&h.runeCharges>0){
        h.runeCharges--;h.runesUntil=state.elapsed+6;multiplier*=1.30+.035*Math.min(8,h.level||state.wave);e.runic=true;
      }
      return multiplier;
    }
    if(h.untargetable>0)return 0;
    if(m.hp/m.maxHp<.50&&!remaining(m.contemptUntil)){
      if(isChampion(m))m.contemptUntil=state.elapsed+10;
      e.contempt=true;
      hurt(m,m.maxHp*(.06+.02*Math.min(2,Math.floor((h.level||state.wave)/6))),e,'magic');
    }
    return 1;
  }
  function damage(h,m,applied,e,kind,raw=applied){
    if(h.id!=='zed'||!m.zedMark||kind==='true')return;
    m.zedMark.stored+=raw;m.storedDamage=m.zedMark.stored;
  }
  function auto(h,m) {
    const p=at(m),d=dist(h,p);
    const use=(slot,point=p)=>cast(h,slot,point,m.id,false);
    if(h.id==='riven'){
      if(h.recasts.R&&d<10&&(m.hp/m.maxHp<.47||remaining(h.exileUntil)<3)&&use('R'))return;
      if(!infused(h)&&d<6&&(m.hp>h.maxHp*.25||nearby(p,3).length>1)&&use('R'))return;
      if(d<4.4&&use('Q'))return;
      if(d<2.8&&use('W'))return;
      if(d>3&&d<6.5&&dist(h.home,p)<7)use('E');return;
    }
    if(h.recasts.R&&h.hp>0&&h.hp<h.maxHp*.28){if(use('R'))return;}
    if(!h.recasts.R&&d<=7.8&&use('R'))return;
    if(!h.shadow&&d<10&&use('W'))return;
    if(d<3||shadowKeys.some(k=>h[k]&&dist(h[k],p)<3)){if(use('E'))return;}
    if(d<=11.5)use('Q');
  }
  return {cast:(h,slot,goal,target,e,power)=>h.id==='riven'?riven(h,slot,goal,target,e,power):zed(h,slot,goal,target,e,power),
    basic,step,auto,damage};
}
