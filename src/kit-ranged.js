// PC spell interactions. Distances and damage use the miniature arena's units.
function makeRangedKit(api) {
  const {state,arena,at,copy,dist,nearby,inLine,rayEnd,nextPoint,segment,status,hurt,shield,
    arm,disarm,cast,delay,projectile,emit}=api;
  const releaseTime=.25;
  const attack=h=>DUO_CHAMPIONS[h.id].damage+(state.wave-1)*.7;
  const allies=()=>Object.values(state.heroes).filter(ally=>!(ally.respawn>0)&&!(ally.dead));
  function light(m){m.lightUntil=state.elapsed+6;}
  function ignite(h,m,e) {
    if(!(m.lightUntil>state.elapsed))return;
    m.lightUntil=0;
    emit({type:'lightProc',hero:h.id,point:copy(at(m)),targetId:m.id});
    hurt(m,7+1.4*(h.level||state.wave),e,'magic');
  }
  function frost(m,empowered=false) {
    status(m,'slowed',2);
    m.frostUntil=state.elapsed+2;
    if(empowered)m.strongFrostUntil=state.elapsed+1;
  }
  function reveal(p,r,seconds) {
    for(const m of nearby(p,r))m.revealedUntil=Math.max(m.revealedUntil||0,state.elapsed+seconds);
  }
  function effect(e,shape,to,radius=0) {
    e.shape=shape;e.to=copy(to);e.point=copy(to);e.radius=radius;
  }
  function impact(h,slot,p,radius) {
    return {type:'impact',hero:h.id,slot,point:copy(p),radius,hits:0,kills:0};
  }
  function flight(h,slot,to,speed,collide,done){
    const from=copy(h),trail={slot,from,to:copy(to),p:copy(from)};
    delay(releaseTime,()=>{
      h.spellFlights??=[];h.spellFlights.push(trail);
      const remove=()=>{h.spellFlights=h.spellFlights.filter(f=>f!==trail);};
      projectile(from,to,speed,(a,b)=>{
        trail.p=copy(b);
        if(!collide(a,b))return false;
        remove();return true;
      },()=>{remove();done?.();});
    });
  }
  function detonate(h,z) {
    if(h.luxZone!==z)return;
    const hit=impact(h,'E',z.p,z.radius);
    for(const m of nearby(z.p,z.radius)){light(m);hurt(m,36*z.power,hit);}
    h.luxZone=null;disarm(h,'E');emit(hit);
  }
  function lux(h,slot,goal,e,power) {
    if(slot==='Q') {
      const to=rayEnd(h,goal,13.4),hitIds=new Set();
      effect(e,'line',to,.66);e.windup=releaseTime;
      flight(h,slot,to,19,(a,b)=>{
        for(const m of inLine(a,b,.66)){
          if(hitIds.has(m.id))continue;
          hitIds.add(m.id);light(m);status(m,'rooted',2);m.lightBindUntil=state.elapsed+2;hurt(m,24*power,e);
          emit({...impact(h,'Q',at(m),.66),targetId:m.id});
          if(hitIds.size===2)return true;
        }
        return false;
      });
    }else if(slot==='W'){
      const from=copy(h),to=rayEnd(h,goal,11),amount=10*power;
      effect(e,'guard',to,.85);e.windup=releaseTime;
      shield(h,amount,2.5,'luxW-out');
      delay(releaseTime,()=>{h.prism={p:copy(from),from,goal:to,returning:false,visited:new Set([h.id]),amount};});
    }else if(slot==='E'){
      if(h.luxZone){
        const z=h.luxZone;e.stage=2;effect(e,'area',z.p,z.radius);
        if(z.arrived)detonate(h,z);else z.detonateOnArrival=true;
        return;
      }
      const p=nextPoint(h,goal,13),z={p,radius:2.8,power,arrived:false,from:copy(h),launched:state.elapsed};
      const flight=.15+dist(h,p)/16;
      z.lands=state.elapsed+flight;
      effect(e,'area',p,z.radius);h.luxZone=z;e.stage=1;arm(h,'E',flight+5.1,.10);
      delay(flight,()=>{
        if(h.luxZone!==z)return;
        z.arrived=true;z.until=state.elapsed+5;
        if(z.detonateOnArrival)detonate(h,z);
      });
    }else if(slot==='R'){
      const from=copy(h),to=rayEnd(from,goal,35);
      effect(e,'beam',to,.95);e.windup=1;
      h.sparkVision={from,to,until:state.elapsed+1.5};
      delay(1,()=>{
        const hit=impact(h,'R',to,.95);let frozen=0;
        for(const m of inLine(from,to,.95)){
          m.revealedUntil=Math.max(m.revealedUntil||0,state.elapsed+1.5);
          if(m.frozen>0)frozen++;
          ignite(h,m,hit);hurt(m,63*power,hit);light(m);
        }
        emit({...hit,from,to,shape:'beam'});
        if(frozen){state.combos++;state.score+=22*frozen;
          emit({type:'combo',hero:h.id,slot:'R',name:e.name,point:to,combos:frozen,manual:e.manual});}
      });
    }
  }
  function castAshe(h,slot,goal,e,power){
    if(slot==='Q'){
      if((h.focusStacks||0)<4)return '需要先普攻积满 4 层专注';
      h.focusStacks=0;h.focus=6;h.haste=6;h.attackTimer=0;
      h.attackSpeedBonus=.25+.10*(h.levels.Q-1);
      effect(e,'guard',h);
    }else if(slot==='W'){
      const angle=Math.atan2(goal.z-h.z,goal.x-h.x),length=12,spread=.50;
      const count=7+h.levels.W-1,struck=new Set();
      effect(e,'cone',rayEnd(h,goal,length),length*Math.tan(spread));e.arrowCount=count;e.windup=releaseTime;
      for(let i=0;i<count;i++) {
        const dir=angle-spread+2*spread*i/(count-1);
        const to={x:h.x+length*Math.cos(dir),z:h.z+length*Math.sin(dir)};
        flight(h,slot,to,24,(a,b)=>{
          const mob=inLine(a,b,.42)[0];
          if(!mob)return false;
          if(!struck.has(mob.id)){
            struck.add(mob.id);frost(mob,true);hurt(mob,18*power,e,'physical');
            emit({...impact(h,'W',at(mob),.42),targetId:mob.id});
          }
          return true;
        });
      }
    }else if(slot==='E'){
      h.scoutCharges??=2;
      if(h.scoutCharges===0)return '鹰灵正在补充';
      h.scoutCharges--;
      const from=copy(h),p=copy(goal);effect(e,'mark',p,4);e.windup=releaseTime;
      h.scoutRechargeAt??=state.elapsed+scoutRecharge(h);
      h.hawkFlights??=[];
      const hawk={p:copy(from),from,goal:copy(p)};
      delay(releaseTime,()=>{
        h.hawkFlights.push(hawk);
        projectile(from,p,20,(a,b)=>{hawk.p=copy(b);reveal(b,2.6,1);return false;},()=>{
          h.hawkFlights=h.hawkFlights.filter(flight=>flight!==hawk);
          h.scoutAreas??=[];h.scoutAreas.push({p,radius:4,start:state.elapsed,until:state.elapsed+5});
          emit(impact(h,'E',p,4));
          reveal(p,4,1);
        });
      });
    }else if(slot==='R'){
      const from=copy(h),to=rayEnd(from,goal,74),speed=18;
      effect(e,'arrow',to,2.8);e.duration=dist(from,to)/speed;e.windup=releaseTime;
      flight(h,slot,to,speed,(a,b)=>{
        const m=inLine(a,b,.85)[0];
        reveal(m?at(m):b,e.radius,.12);
        if(!m)return false;
        const p=at(m),distance=dist(from,p),duration=1+2.5*Math.min(1,distance/30);
        const hit=impact(h,'R',p,e.radius),damage=17*power;
        hit.targetId=m.id;hit.from=from;
        reveal(p,e.radius,1);
        status(m,'frozen',duration);frost(m);hurt(m,damage,hit);
        for(const other of nearby(p,e.radius)){
          if(other===m)continue;
          frost(other);hurt(other,damage,hit);
        }
        emit(hit);emit({type:'freeze',hero:h.id,point:p,ids:[m.id],duration:m.frozen});return true;
      });
    }
  }
  function leadArrow(h,m) {
    const travel=releaseTime+dist(h,at(m))/18;
    const velocity=m.rooted||m.frozen?0:m.slowed?.60:1;
    return arena.at(Math.min(arena.length,m.s+m.speed*travel*velocity),m.lat);
  }
  function scoutRecharge(h){return Math.max(25,56-7*(h.levels.E-1));}
  function basic(h,m,e){
    if(h.id==='lux'){ignite(h,m,e);return 1;}
    frost(m,!!e.critical);
    const frostRatio=1+(h.critChance||0)*((h.critDamage||2)-1);
    if(!h.focus){
      h.focusStacks=Math.min(4,(h.focusStacks||0)+1);h.focusExpires=state.elapsed+4;return frostRatio;
    }
    const ratio=frostRatio*(1.1+.05*(h.levels.Q-1))/5;
    const arrowDamage=attack(h)*ratio;
    e.flurry=5;
    for(let i=1;i<5;i++)delay(i*.045,()=>{
      if(m.hp<=0)return;
      const arrow={type:'basic',hero:h.id,targetId:m.id,hits:0,kills:0,from:copy(h),to:at(m),flurryIndex:i};
      hurt(m,arrowDamage,arrow,'physical');emit(arrow);
    });
    return ratio;
  }
  function step(h,dt){
    if(h.id==='ashe'){
      h.focusStacks??=0;h.scoutCharges??=2;
      if(h.icePlan){
        const plan=h.icePlan;
        const marked=state.mobs.find(m=>m.id===plan.targetId&&m.hp>0);
        if(h.mode!=='auto'||!marked||h.cooldowns.R>0)h.icePlan=null;
        else if(state.elapsed>=plan.fireAt){
          h.icePlan=null;
          cast(h,'R',leadArrow(h,marked),marked.id,false);
        }
      }
      if(!h.focus)h.attackSpeedBonus=0;
      if(h.focusStacks&&state.elapsed>=h.focusExpires){h.focusStacks--;h.focusExpires+=1;}
      if(h.scoutCharges<2&&state.elapsed>=h.scoutRechargeAt){
        h.scoutCharges++;h.scoutRechargeAt=h.scoutCharges<2?state.elapsed+scoutRecharge(h):null;
      }
      if(h.scoutAreas?.length){
        h.scoutAreas=h.scoutAreas.filter(area=>area.until>state.elapsed);
        for(const area of h.scoutAreas)reveal(area.p,area.radius,.25);
      }
      return;
    }
    const beam=h.sparkVision;
    if(beam&&beam.until<=state.elapsed)h.sparkVision=null;
    else if(beam)for(const m of inLine(beam.from,beam.to,1.8)){
      m.revealedUntil=Math.max(m.revealedUntil||0,state.elapsed+.04);
    }
    const wand=h.prism;
    if(wand){
      const end=wand.returning?h:wand.goal,old=wand.p;
      wand.p=nextPoint(old,end,15*dt);
      for(const ally of allies()){
        if(wand.visited.has(ally.id))continue;
        const d=segment(old,wand.p,ally);
        if(d.side>.88||d.along<-.35||d.along>d.length+.35)continue;
        wand.visited.add(ally.id);shield(ally,wand.amount,2.5,wand.returning?'luxW-back':'luxW-out');
        emit({...impact(h,'W',ally,.85),allyId:ally.id,returning:wand.returning});
      }
      if(dist(wand.p,end)<.01){
        if(wand.returning)h.prism=null;
        else {wand.returning=true;wand.visited.clear();}
      }
    }
    const z=h.luxZone;
    if(z?.arrived){
      for(const m of nearby(z.p,z.radius))status(m,'slowed',.35);
      reveal(z.p,z.radius,.25);
      if(state.elapsed>=z.until)detonate(h,z);
    }
  }
  function auto(h,m){
    const p=at(m),d=dist(h,p),crowd=nearby(p,2.9).length;
    const use=(slot,g=p,id=m.id)=>((h.recasts[slot]>0||h.cooldowns[slot]<=0)&&cast(h,slot,g,id,false));
    if(h.id==='ashe'){
      const close=state.mobs.filter(enemy=>enemy.hp>0&&!enemy.frozen&&Math.abs(enemy.s-arena.bridgeS)<9&&dist(h,at(enemy))<16)
        .sort((a,b)=>Math.abs(a.s-arena.bridgeS)-Math.abs(b.s-arena.bridgeS))[0];
      if(h.icePlan)return;
      if(close&&h.cooldowns.R<=0){
        if(arena.scenery?.bridgeProps&&state.wave===1&&!h.openingArrowCalled&&state.selected==='lux'){
          h.openingArrowCalled=true;
          h.icePlan={targetId:close.id,fireAt:state.elapsed+1.05};
          emit({type:'iceAim',hero:h.id,targetId:close.id,point:copy(at(close)),duration:1.05});
          return;
        }
        if(state.elapsed>=1.4&&use('R',leadArrow(h,close),close.id))return;
      }
      if(state.wave===1&&state.elapsed<2.5)return;
      if(h.focusStacks===4&&use('Q',h))return;
      if(crowd>=2&&d<12&&use('W'))return;
      if((m.elite||m.boss)&&!(m.revealedUntil>state.elapsed))use('E');
    }else{
      if(state.elapsed<3)return;
      if(m.frozen>0&&d<22&&use('R'))return;
      if(h.luxZone?.arrived&&nearby(h.luxZone.p,h.luxZone.radius).length&&use('E'))return;
      if(!h.luxZone&&crowd>=2&&d<13&&use('E'))return;
      if(d<13&&use('Q'))return;
      if((m.elite||m.boss||crowd>=3)&&d<18&&use('R'))return;
      if(m.elite||m.boss){
        const ally=allies().sort((a,b)=>dist(a,p)-dist(b,p))[0];
        if(ally&&dist(ally,p)<7)use('W',ally,null);
      }
    }
  }
  return {cast(h,slot,goal,target,e,power){return h.id==='lux'?lux(h,slot,goal,e,power):castAshe(h,slot,goal,e,power);},basic,step,auto};
}
