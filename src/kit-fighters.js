// Desktop champion mechanics projected onto the diorama's world-space distances.
function makeFighterKit(api) {
  const {state,arena,at,copy,dist,nearby,inLine,rayEnd,hurt,shield,move,emit,
    selectTarget,arm,disarm,projectile,isChampion,knockback,addWindWall,delay} = api;
  const now = () => state.elapsed;
  const living = unit => unit && unit.hp > 0;
  const air = (m,seconds) => {m.airborne=Math.max(m.airborne||0,seconds);};
  const reveal = (m,seconds) => {m.revealedUntil=Math.max(m.revealedUntil||0,now()+seconds);};
  const impact = (h,slot,p,r=1,variant='',targetId=null) => emit({type:'impact',hero:h.id,slot,point:copy(p),radius:r,variant,targetId,hits:0,kills:0});
  function trackedFlight(e,from,to,speed,hit) {
    const trace=e.flight={p:copy(from),live:false};
    e.duration+=e.windup;
    delay(e.windup,()=>{
      trace.live=true;
      projectile(from,to,speed,(a,b)=>{
        trace.p=copy(b);
        if(!hit(a,b))return false;
        trace.live=false;return true;
      },()=>{trace.live=false;});
    });
  }

  function flurry(h,cost) {
    h.energy = Math.max(0,(h.energy??200)-cost);
    h.flurryHits=2; h.flurryUntil=now()+3; h.attackSpeedMultiplier=1.4;
  }
  function leeCast(h,slot,goal,target,e,power) {
    const recast=!!h.recasts[slot],cost=slot==='R'?0:recast?25:50;
    if ((h.energy??200)<cost) return '能量不足，需要 '+cost+' 点';
    const from=copy(h),rank=h.levels[slot];
    if (slot==='Q' && !recast) {
      e.shape='arrow';e.name='天音波';e.to=e.point=rayEnd(from,goal,11);e.windup=.20;e.duration=dist(from,e.to)/19;
      trackedFlight(e,from,e.to,19,(a,b)=>{
        const m=inLine(a,b,.65)[0];
        if (!m) return false;
        hurt(m,23*power,e,'physical');impact(h,slot,at(m),1,'sonic-hit',m.id);
        if (living(m)) {reveal(m,3);h.leeQId=m.id;arm(h,'Q',3,.12);}
        return true;
      });
    } else if (slot==='Q') {
      const m=state.mobs.find(unit=>unit.id===h.leeQId&&living(unit));
      if (!m) {disarm(h,slot);return '天音波的标记目标已离场';}
      if (dist(h,at(m))>13) return '标记目标超出回音击范围';
      e.stage=2;e.name='回音击';e.shape='dash';e.point=e.to=copy(at(m));e.targetId=m.id;
      move(h,e.to,13,true);
      e.to=copy(h);
      hurt(m,23*power*(2-m.hp/m.maxHp),e,'physical');
      h.leeQId=null;disarm(h,slot);
    } else if (slot==='W' && !recast) {
      const ally=Object.values(state.heroes).filter(unit=>(unit.hp==null||living(unit))&&dist(h,unit)<=7)
        .sort((a,b)=>dist(a,goal)-dist(b,goal))[0];
      if (!ally||dist(ally,goal)>1.8) return '金钟罩需要瞄准自己或射程内的队友';
      e.name='金钟罩';e.shape='guard';e.point=e.to=copy(ally);e.allyId=ally.id;
      if (ally!==h) {move(h,ally,7,true);shield(ally,20*power,2,'leeW');}
      shield(h,20*power,2,'leeW');arm(h,slot,3,.12);
    } else if (slot==='W') {
      e.stage=2;e.name='铁布衫';e.shape='guard';e.point=e.to=copy(h);
      h.leeVampUntil=now()+4;h.omnivamp=.10+.04*(rank-1);disarm(h,slot);
    } else if (slot==='E' && !recast) {
      e.name='天雷破';e.shape='area';e.point=e.to=from;e.radius=4.5;
      const hit=nearby(from,e.radius);
      e.targets=hit.map(m=>({id:m.id,point:copy(at(m))}));
      for (const m of hit) {hurt(m,23*power,e,'magic');reveal(m,4);m.leeTempestUntil=now()+4;}
      if (hit.some(living)) arm(h,slot,3,.11);
    } else if (slot==='E') {
      const hit=nearby(from,5.75).filter(m=>m.leeTempestUntil>now());
      if (!hit.length) return '摧筋断骨需要天雷破标记的敌人在附近';
      e.stage=2;e.name='摧筋断骨';e.shape='area';e.point=e.to=from;e.radius=5.75;
      e.targets=hit.map(m=>({id:m.id,point:copy(at(m))}));
      for (const m of hit) {
        m.leeSlowUntil=now()+4;m.leeSlowDuration=4;m.leeSlowAmount=.40+.075*(rank-1);
      }
      disarm(h,slot);
    } else if (slot==='R') {
      const m=selectTarget(h,goal,target,3.75);
      if (!m) return '猛龙摆尾需要近身的敌军';
      e.shape='line';e.targetId=m.id;e.contact=copy(at(m));e.to=e.point=rayEnd(from,e.contact,dist(from,e.contact)+6);e.windup=.24;
      delay(e.windup,()=>{
        if(!living(m)||h.respawn)return;
        const contact=copy(at(m));
        emit({type:'fighterKick',hero:h.id,slot,from,contact,targetId:m.id});
        // Register the traveling body before the primary blow so a lethal kick still has collateral.
        knockback(m,from,6,.82,other=>{
          air(other,1);hurt(other,42*power+.09*m.maxHp,e,'physical');impact(h,slot,at(other),1,'kick-collision',other.id);
        });
        hurt(m,42*power,e,'physical');
      });
    }
    flurry(h,cost);
    return true;
  }

  function yasuoQ(h,from,goal,e,power) {
    const wind=h.tornado>=2,spinning=h.eqUntil>now();
    e.variant=spinning?(wind?'yasuo-air-circle':'yasuo-circle'):(wind?'yasuo-whirlwind':'yasuo-thrust');
    // Q3 spends both stacks on cast, even when the whirlwind misses.
    if (wind) {h.tornado=0;h.tornadoUntil=0;}
    const crit=!!h.critChance&&Math.random()<h.critChance;
    e.crit=crit;
    const strike=m=>{
      hurt(m,(22*power+(h.excessCritAD||0))*(crit?h.critMultiplier:1),e,'physical');
      if (wind&&living(m)) air(m,spinning?.9:.75);
      impact(h,'Q',at(m),.75,wind?'wind-hit':'steel-hit',m.id);
    };
    if (spinning) {
      e.shape='area';e.point=e.to=from;e.radius=3.65;
      nearby(from,e.radius).forEach(strike);
    } else if (wind) {
      e.shape='arrow';e.to=e.point=rayEnd(from,goal,10);e.windup=.18;e.duration=dist(from,e.to)/12;
      const struck=new Set();
      trackedFlight(e,from,e.to,12,(a,b)=>{
        for (const m of inLine(a,b,1.1)) if (!struck.has(m.id)) {struck.add(m.id);strike(m);}
        return false;
      });
    } else {
      e.shape='line';e.to=e.point=rayEnd(from,goal,4.7);
      inLine(from,e.to,.66).forEach(strike);
    }
    if (!wind && e.hits) {h.tornado=Math.min(2,(h.tornado||0)+1);h.tornadoUntil=now()+6;}
    return true;
  }

  function yasuoCast(h,slot,goal,target,e,power) {
    const from=copy(h);
    if (slot==='Q') return yasuoQ(h,from,goal,e,power);
    if (slot==='W') {
      // The wall's endpoints are perpendicular to the player's aim.
      const aim=dist(from,goal)<.01?{x:from.x+1,z:from.z}:goal;
      const center=rayEnd(from,aim,2.6),dx=(center.x-from.x)/2.6,dz=(center.z-from.z)/2.6;
      const r=2.2+.25*(h.levels.W-1);
      const a={x:center.x-dz*r,z:center.z+dx*r},b={x:center.x+dz*r,z:center.z-dx*r};
      addWindWall(a,b,4);e.shape='guard';e.to=e.point=center;e.wall={a,b};e.radius=r;e.linger=4;
      return true;
    }
    if (slot==='E') {
      const m=selectTarget(h,goal,target,4.75);
      if (!m) return '踏前斩需要射程内的敌人';
      if (m.yasuoELock>now()) return '暂时不能再次穿过同一目标';
      const to=at(m),end=rayEnd(from,to,4.75);
      e.targetId=m.id;e.contact=copy(to);
      m.yasuoELock=now()+11-h.levels.E;
      const stacks=h.sweepUntil>now()?h.sweepStacks:0;
      hurt(m,22*power*(1+.25*stacks),e,'magic');
      h.sweepStacks=Math.min(4,stacks+1);h.sweepUntil=now()+5;
      h.eqUntil=now()+.36;
      move(h,end,4.75,true);e.shape='dash';e.point=e.to=copy(h);
      return true;
    }
    const m=selectTarget(h,goal,target,14,unit=>unit.airborne>0);
    if (!m) return '狂风绝息斩需要范围内已经浮空的敌军';
    const dest=copy(at(m));
    const lifted=nearby(dest,4).filter(unit=>unit.airborne>0);
    if (arena.blink) Object.assign(h,copy(arena.blink(h.id,dest)));
    else move(h,dest,14,true);
    h.tornado=0;h.tornadoUntil=0;h.eqUntil=0;h.flow=100;h.actionLockUntil=now()+1;
    h.armorPenUntil=now()+15;h.bonusArmorPen=.60;
    e.shape='dash';e.point=e.to=dest;e.radius=4;e.targetId=m.id;e.targets=lifted.map(unit=>({id:unit.id,point:copy(at(unit))}));
    for (const unit of lifted) {air(unit,1);unit.suspendedUntil=now()+1;reveal(unit,1);}
    delay(1,()=>{for(const unit of lifted)if(living(unit))hurt(unit,58*power,e,'physical');impact(h,slot,dest,4,'last-impact',m.id);});
    return true;
  }

  function step(h,dt) {
    if (h.id==='lee') {
      h.maxEnergy=200;h.energy=Math.min(200,(h.energy??200)+10*dt);
      if (!(h.leeVampUntil>now())) h.omnivamp=0;
      if (!(h.flurryUntil>now())) h.flurryHits=0;
      h.attackSpeedMultiplier=h.flurryHits>0?1.4:1;
      if (h.recasts.Q && !state.mobs.some(m=>m.id===h.leeQId&&living(m))) disarm(h,'Q');
      return;
    }
    const prev=h.flowPosition||h.home||h;
    h.flow=Math.min(100,(h.flow||0)+dist(prev,h)*3.5);
    h.flowPosition=copy(h);
    const totalCrit=(h.baseCritChance||0)*2;
    h.critChance=Math.min(1,totalCrit);h.critMultiplier=1.90;
    h.excessCritAD=Math.max(0,totalCrit-1)*50;
    if (!(h.tornadoUntil>now())) h.tornado=0;
    if (!(h.armorPenUntil>now())) h.bonusArmorPen=0;
  }
  function basic(h) {
    if (h.id==='yasuo'&&h.excessCritAD>0) return 1+h.excessCritAD/DUO_CHAMPIONS.yasuo.damage;
    if (h.id==='lee'&&h.flurryHits>0&&h.flurryUntil>now()) {
      h.energy=Math.min(200,h.energy+(h.flurryHits===2?20:10));h.flurryHits--;
      h.attackSpeedMultiplier=h.flurryHits>0?1.4:1;
    }
  }
  function beforeHit(h,amount,attacker) {
    if (h.id==='yasuo' && amount>0 && h.flow>=100 && attacker) {
      h.flow=0;shield(h,24+3*state.wave,1,'yasuoPassive');
    }
  }
  function auto(h,m) {
    if (!m) return false;
    const ready=s=>h.recasts[s]>0||h.cooldowns[s]<=.001;
    const use=(s,unit=m,p=at(unit))=>ready(s)&&api.cast(h,s,p,unit?.id,false);
    const d=dist(h,at(m));
    if (h.id==='lee') {
      // Give Lux a clear shot while a champion is already pinned at the bridge.
      if (!m.frozen&&!m.rooted&&d<=3.75&&use('R')) return true;
      if (h.recasts.Q&&use('Q')) return true;
      if (h.recasts.E&&use('E')) return true;
      if (h.recasts.W&&use('W',h,h)) return true;
      const ally=Object.values(state.heroes).filter(a=>living(a)&&a.hp/a.maxHp<.76&&dist(a,h)<=7)
        .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
      if (ally&&use('W',ally,ally)) return true;
      if (d<4.5&&use('E')) return true;
      if (d<=11&&use('Q')) return true;
      if (d<4&&use('W',h,h)) return true;
      return false;
    }
    const airborne=state.mobs.find(unit=>living(unit)&&unit.airborne>0&&dist(h,at(unit))<=14);
    if (airborne&&use('R',airborne)) return true;
    if (h.eqUntil>now()&&use('Q')) return true;
    if(ready('W')){
      for(const shot of state.hostileShots||[]){
        const ally=state.heroes[shot.hero],range=dist(h,shot.p);
        if(!ally||range<2.65||range>10)continue;
        const wallCenter=rayEnd(h,shot.p,2.6),path=api.segment(shot.p,ally,wallCenter);
        if(path.along>=0&&path.along<=path.length&&path.side<2.1&&use('W',shot.owner,shot.p))return true;
      }
    }
    if (d<=(h.tornado>=2?10:4.7)&&use('Q')) return true;
    const dashTarget=nearby(h,4.75).find(unit=>!(unit.yasuoELock>now()));
    return !!dashTarget&&!!use('E',dashTarget);
  }
  return {cast:(h,...rest)=>h.id==='lee'?leeCast(h,...rest):yasuoCast(h,...rest),basic,step,auto,beforeHit};
}
