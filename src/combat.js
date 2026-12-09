// All travel and knockback follow the actual route. Ability geometry is tested in world space.
function createDuoBattle(spec, arena, onEvent = () => {}) {
  const slots = ['Q','W','E','R'];
  const roster = Object.keys(arena.stations);
  const tiers = {
    n:{id:'normal',level:1,hp:1,speed:1,gold:5,leak:1},
    f:{id:'fast',level:2,hp:.77,speed:1.34,gold:6,leak:1},
    a:{id:'armor',level:3,hp:1.42,speed:.85,gold:9,leak:1},
    e:{id:'elite',level:4,hp:1.76,speed:.98,gold:14,leak:2},
    b:{id:'boss',level:5,hp:4.55,speed:.76,gold:32,leak:4}
  };
  // Three defenders face a scout patrol, paired flanks, armored escorts, then an escorted lord.
  const waves = [
    {name:'先遣斥候',ranks:'nnnnn',hp:42,gap:1.12,breakthrough:[]},
    {name:'疾行侧翼',ranks:'nfnnffn',hp:58,gap:1.02,breakthrough:[]},
    {name:'铁甲纵队',ranks:'nannafna',hp:78,gap:.96,breakthrough:[]},
    {name:'双翼奔袭',ranks:'ffannffaf',hp:98,gap:.86,breakthrough:[8]},
    {name:'精锐号令',ranks:'naennffnafn',hp:122,gap:.85,breakthrough:[6]},
    {name:'重甲攻坚',ranks:'anaafenaefan',hp:153,gap:.82,breakthrough:[4,9]},
    {name:'先锋会师',ranks:'feanafenaefaf',hp:180,gap:.78,breakthrough:[0,12]},
    {name:'破阵领主',ranks:'fanaebnaffeaaan',hp:256,gap:.76,breakthrough:[]}
  ];
  const prices=[0,20,36,55,75,0], scale=[0,1,1.65,2.55,3.45,4.35];
  const state={heroes:{},selected:null,mobs:[],wave:1,totalWaves:waves.length,waveName:waves[0].name,monsterLevel:1,
    lives:12,maxLives:12,gold:22,kills:0,combos:0,score:0,elapsed:0,status:'playing'};
  const copy=p=>({x:p.x,z:p.z});
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const at=m=>m.world||arena.at(m.s,m.lat);
  const cap=(v,a,b)=>Math.max(a,Math.min(b,v));
  const nextPoint=(from,p,range)=>{
    const d=dist(from,p);
    const k=d ? Math.min(1,range/d) : 0;
    return {x:from.x+(p.x-from.x)*k,z:from.z+(p.z-from.z)*k};
  };
  function segment(from,to,p) {
    const dx=to.x-from.x,dz=to.z-from.z,l=Math.hypot(dx,dz);
    if(!l)return {along:0,side:dist(from,p),length:0};
    return {along:((p.x-from.x)*dx+(p.z-from.z)*dz)/l,side:Math.abs((p.x-from.x)*dz-(p.z-from.z)*dx)/l,length:l};
  }
  function rayEnd(from,aim,reach) {
    const dx=aim.x-from.x,dz=aim.z-from.z,l=Math.hypot(dx,dz);
    return l?{x:from.x+dx/l*reach,z:from.z+dz/l*reach}:copy(from);
  }
  const emit=e=>{e.time=state.elapsed;onEvent(e);return e;};
  let lastReason='',nextId=1,spawned=0,spawnIn=0,breakIn=0,acc=0,announced=false;
  const pending=[],walls=[],shots=[];
  state.hostileShots=shots;state.windWalls=walls;
  // UI reads stable hero records; the native arena owns their real-time world positions.
  roster.forEach((id,i)=>{
    const p=arena.stations[id],cd={},levels={},costs={};
    for (const slot of slots){cd[slot]=0;levels[slot]=1;costs[slot]=prices[1];}
    state.heroes[id]={id,name:DUO_CHAMPIONS[id].name,x:p.x,z:p.z,home:copy(p),mode:'auto',
      levels,cooldowns:cd,costs,attackTarget:null,moveGoal:null,attackTimer:.45+i*.12,think:.3+i*.23,
      hp:150,maxHp:150,shieldAmount:0,shields:{},respawn:0,baseCritChance:0,critChance:0,
      energy:['lee','zed'].includes(id)?200:undefined,maxEnergy:['lee','zed'].includes(id)?200:undefined,
      mana:id==='lux'?440:id==='ashe'?280:undefined,maxMana:id==='lux'?440:id==='ashe'?280:undefined,
      recastTime:{},recastLock:{},untargetable:0,haste:0,ward:0,focus:0,stagger:0,tornado:0,shadow:null,recasts:{Q:0,W:0,E:0,R:0},chainWindow:0,chainDelay:0};
  });
  function deny(message){lastReason=message;emit({type:'denied',message});return null;}
  function select(id) {
    if(state.status!=='playing'||(id!==null&&!state.heroes[id]))return false;
    const before=state.heroes[state.selected];
    if(before && before.id!==id){before.mode='auto';}
    state.selected=id;
    if(id){const h=state.heroes[id];h.mode='manual';}
    return true;
  }
  function controlled(){
    const h=state.heroes[state.selected];
    if(!h||state.status!=='playing')return null;
    return h;
  }
  function commandMove(p){const h=controlled();if(!h||!valid(p))return false;
    h.attackTarget=null;h.moveGoal=copy(p);return true;}
  function commandAttack(id){const h=controlled();if(!h||!state.mobs.some(m=>m.id===id))return false;
    h.moveGoal=null;h.attackTarget=id;return true;}
  function upgrade(slot) {
    const h=controlled();slot=String(slot).toUpperCase();if(!h||!slots.includes(slot))return false;
    const price=h.costs[slot];if(!price||state.gold<price){deny(price?'金币不足':'技能已满级');return false;}
    state.gold-=price;h.levels[slot]++;h.costs[slot]=h.levels[slot]>=(slot==='R'?3:5)?0:prices[h.levels[slot]];
    emit({type:'upgrade',hero:h.id,slot,level:h.levels[slot],cost:price});return true;
  }
  function spawn(s) {
    const wave=waves[state.wave-1],tier=tiers[wave.ranks[spawned]];
    const i=spawned++,idx=tier.level===5?3:tier.level===3?2:i%spec.enemies.length;
    const openingPatrol=state.wave===1&&i<3;
    const terrainScale=spec.key==='dunes' ? .89 : 1;
    // Each middle wave fields a small, recognizable breakthrough squad. Its size grows in steps.
    const vanguard=wave.breakthrough.includes(i);
    const hp=Math.round(wave.hp*tier.hp*terrainScale*(openingPatrol?1.65:1)*(vanguard?(state.wave===4?2.35:1.75):1));
    state.mobs.push({id:nextId++,kind:spec.enemies[idx%spec.enemies.length],tier:tier.id,level:tier.level,
      champion:tier.id==='boss'||tier.id==='elite'||i===0,boss:tier.id==='boss',elite:tier.id==='elite',s:Math.max(1.8,s),lat:[0,-.30,.30,-.06][i%4],
      hp,maxHp:hp,vanguard,speed:(2.16+.055*state.wave)*tier.speed*(vanguard?(state.wave===4?1.85:1.60):1),leak:tier.leak,reward:tier.gold,
      frozen:0,rooted:0,airborne:0,stunned:0,slowed:0,attackClock:1.1+i*.45,deathMark:0,pulse:2.1+i*.17,phase:i*.7});
  }
  for(const offset of [5.8,7.3,8.9])spawn(arena.bridgeS-offset);
  spawnIn=1;
  function end(status){if(state.status!=='playing')return;state.status=status;emit({type:'end',status});}
  function advanceWave(dt) {
    if(spawned===waves[state.wave-1].ranks.length && !state.mobs.length) {
      if(state.wave===waves.length){end('won');return;}
      breakIn+=dt;if(breakIn<1.8)return;
      breakIn=0;spawned=0;spawnIn=0;state.gold+=12;state.wave++;
      for(const h of Object.values(state.heroes)){
        h.hp=Math.min(h.maxHp,h.hp+.40*h.maxHp);
        if(h.maxMana)h.mana=h.maxMana;
        if(h.maxEnergy)h.energy=h.maxEnergy;
      }
      const {name,ranks}=waves[state.wave-1];state.waveName=name;
      state.monsterLevel=Math.max(...[...ranks].map(k=>tiers[k].level));
      emit({type:'wave',wave:state.wave,totalWaves:waves.length,name});
    }
    if(spawned>=waves[state.wave-1].ranks.length)return;
    spawnIn-=dt;if(spawnIn<=0){spawn(1.8);spawnIn=spawned%4===0?2.00:waves[state.wave-1].gap;}
  }
  function status(m,key,duration){m[key]=Math.max(m[key]||0,duration);}
  function hurt(m,amount,e,kind='magic') {
    if(!m||m.hp<=0||!(amount>0))return 0;
    const owner=state.heroes[e?.hero];
    let armor=kind==='physical'&&m.tier==='armor'?.62:1;
    if((e?.critical||e?.crit)&&owner?.bonusArmorPen)armor+=((1-armor)*owner.bonusArmorPen);
    const damage=Math.min(m.hp,amount*armor);
    m.hp-=damage;
    if(e)e.hits++;
    if(owner?.omnivamp>0)owner.hp=Math.min(owner.maxHp,owner.hp+damage*owner.omnivamp);
    if(owner)kits[owner.id].damage?.(owner,m,damage,e,kind,amount);
    if(m.hp<=0) {
      m.hp=0;state.kills++;state.gold+=m.reward;state.score+=m.level*10;
      if(e)e.kills++;
      emit({type:'kill',hero:e?.hero,point:at(m),targetId:m.id,gold:m.reward});
    }
    return damage;
  }
  function nearby(p,r) {return state.mobs.filter(m=>m.hp>0&&dist(at(m),p)<=r);}
  function inLine(a,b,width) {
    return state.mobs.filter(m=>m.hp>0).map(m=>({m,d:segment(a,b,at(m))}))
      .filter(v=>v.d.along>=-.2&&v.d.along<=v.d.length+.2&&v.d.side<=width)
      .sort((u,v)=>u.d.along-v.d.along).map(v=>v.m);
  }
  function inCone(a,b,length,spread) {
    return state.mobs.filter(m=>{if(m.hp<=0)return false;const d=segment(a,b,at(m));return d.along>0&&d.along<=length&&d.side<=.55+spread*d.along;});
  }
  function move(h,p,distance,dash=false) {
    if(!valid(p))return;
    const q=(dash&&arena.dash?arena.dash:arena.advance).call(arena,h.id,p,distance);
    h.x=q.x;h.z=q.z;return q;
  }
  function syncShield(h) {
    h.shieldAmount=Object.values(h.shields).reduce((sum,part)=>sum+part.amount,0);
    h.ward=h.shieldAmount;
  }
  function shield(h,amount,seconds,source='shield') {
    h.shields[source]={amount,until:state.elapsed+seconds};syncShield(h);
  }
  function incoming(h,amount,attacker) {
    if(!h||h.untargetable>0||h.respawn>0)return;
    kits[h.id].beforeHit?.(h,amount,attacker);
    for(const [id,part] of Object.entries(h.shields).sort((a,b)=>a[1].until-b[1].until)){
      const stopped=Math.min(part.amount,amount);amount-=stopped;part.amount-=stopped;
      if(part.amount<=0)delete h.shields[id];
    }
    syncShield(h);h.hp=Math.max(0,h.hp-amount);
    if(!h.hp){
      h.respawn=5;h.moveGoal=null;h.attackTarget=null;h.stagger=0;
      const p=arena.blink?.(h.id,h.home);
      if(p){h.x=p.x;h.z=p.z;}
    }
  }
  function selectTarget(h,goal,target,range,predicate=()=>true) {
    const legal=m=>m&&m.hp>0&&dist(h,at(m))<=range&&predicate(m);
    if(target)return legal(target)?target:null;
    return state.mobs.filter(m=>legal(m)&&dist(goal,at(m))<2)
      .sort((a,b)=>dist(goal,at(a))-dist(goal,at(b)))[0];
  }
  function disarm(h,slot){h.recasts[slot]=0;delete h.recastTime[slot];delete h.recastLock[slot];}
  function arm(h,slot,seconds,lock=.18){
    h.recasts[slot]=1;h.recastTime[slot]=state.elapsed+seconds;h.recastLock[slot]=state.elapsed+lock;
  }
  const isChampion=m=>!!(m?.champion||m?.boss||m?.elite);
  function delay(seconds,callback){pending.push({due:state.elapsed+seconds,callback});}
  function projectile(from,to,speed,perStep,onEnd) {
    const flight={p:copy(from),to:copy(to),speed,perStep,onEnd};pending.push(flight);return flight;
  }
  function addWindWall(a,b,seconds){
    walls.push({a:copy(a),b:copy(b),until:state.elapsed+seconds});
  }
  function crosses(a,b,c,d) {
    const cross=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x);
    return Math.min(a.x,b.x)<=Math.max(c.x,d.x)&&Math.max(a.x,b.x)>=Math.min(c.x,d.x)&&
      Math.min(a.z,b.z)<=Math.max(c.z,d.z)&&Math.max(a.z,b.z)>=Math.min(c.z,d.z)&&
      cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
  }
  function knockback(m,from,distance,seconds,onCollide) {
    const start=copy(at(m)),end=rayEnd(from,start,dist(from,start)+distance),hit=new Set([m.id]);
    m.world=copy(start);status(m,'airborne',seconds);
    function rejoinAt(landing){
      let best=m.s,nearest=Infinity;
      for(let s=Math.max(0,m.s-distance-1);s<=Math.min(arena.length,m.s+distance+1);s+=.15){
        const d=dist(landing,arena.at(s,m.lat));if(d<nearest){nearest=d;best=s;}
      }
      m.s=best;m.rejoining=true;
    }
    projectile(start,end,distance/seconds,(a,b)=>{
      // Last Breath catches the body where it is. Road movement resumes only after the lift ends.
      if(m.suspendedUntil>state.elapsed){rejoinAt(m.world);return true;}
      m.world=copy(b);
      for(const enemy of inLine(a,b,1.1)){
        if(hit.has(enemy.id))continue;hit.add(enemy.id);onCollide?.(enemy);
      }
      return false;
    },()=>rejoinAt(end));
  }
  const api={state,arena,at,copy,dist,nearby,inLine,inCone,rayEnd,nextPoint,segment,status,hurt,shield,move,emit,
    selectTarget,arm,disarm,cast:skill,delay,projectile,isChampion,addWindWall,knockback};
  const rangedKit=makeRangedKit(api),fighters=makeFighterKit(api),blades=makeBladeKit(api);
  const kits={lux:rangedKit,ashe:rangedKit,lee:fighters,yasuo:fighters,riven:blades,zed:blades};
  function skill(h,slot,aim,targetId,manual) {
    const def=DUO_CHAMPIONS[h.id].skills[slot];
    const fail=text=>manual?deny(text):null;
    if(!def||h.respawn>0||h.stagger>0||(h.castUntil>state.elapsed||h.actionLockUntil>state.elapsed))return fail('当前无法施放技能');
    const recast=!!h.recasts[slot];
    if(!recast&&h.cooldowns[slot]>.0001)return fail('技能冷却中');
    if(recast&&h.recastLock[slot]>state.elapsed)return fail('等待上一段动作结束');
    const rank=h.levels[slot],cost=!recast&&def.mana?def.mana[rank-1]:0;
    if(cost&&h.mana<cost)return fail('法力不足');
    const target=state.mobs.find(m=>m.hp>0&&m.id===targetId);
    const goal=valid(aim)?copy(aim):target?at(target):copy(h);
    const e={type:'skill',hero:h.id,slot,name:recast&&def.recastName?def.recastName:def.name,shape:'area',
      from:copy(h),to:copy(goal),point:copy(goal),radius:0,hits:0,kills:0,combos:0,manual};
    const result=kits[h.id].cast(h,slot,goal,target,e,scale[rank]);
    if(result===false||typeof result==='string')return fail(typeof result==='string'?result:'没有可用目标');
    if(!recast){h.cooldowns[slot]=def.cdByRank?.[rank-1]??def.cd;if(cost)h.mana-=cost;}
    if(e.windup)h.castUntil=state.elapsed+e.windup;
    if(arena.faceHero&&!e.keepFacing&&dist(e.from,goal)>.1)arena.faceHero(h.id,goal.x,goal.z);
    return emit(e);
  }
  function updateEffects(dt) {
    for(let i=walls.length-1;i>=0;i--)if(walls[i].until<=state.elapsed)walls.splice(i,1);
    for(let i=pending.length-1;i>=0;i--){
      const f=pending[i];
      if(f.callback){if(state.elapsed+1e-7>=f.due){pending.splice(i,1);f.callback();}continue;}
      const old=f.p;f.p=nextPoint(old,f.to,f.speed*dt);
      if(f.perStep(old,f.p)){pending.splice(i,1);continue;}
      if(dist(f.p,f.to)<.001){pending.splice(i,1);f.onEnd?.();}
    }
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i],h=state.heroes[shot.hero];
      if(h.respawn>0||h.untargetable>0){shots.splice(i,1);continue;}
      const old=shot.p;shot.p=nextPoint(old,h,10*dt);
      if(walls.some(w=>crosses(old,shot.p,w.a,w.b))){shots.splice(i,1);continue;}
      if(dist(shot.p,h)<.12){incoming(h,shot.damage,shot.owner);shots.splice(i,1);}
    }
  }
  function moveMobs(dt) {
    const leaders=state.mobs.filter(m=>m.elite&&m.hp>0);
    for(const m of state.mobs){
      if(m.hp<=0)continue;
      for(const k of ['frozen','rooted','airborne','slowed','stunned','revealed'])m[k]=Math.max(0,(m[k]||0)-dt);
      if(m.frozen||m.airborne||m.stunned)continue;
      if(m.rejoining){
        const road=arena.at(m.s,m.lat);m.world=nextPoint(m.world,road,dt*5);
        if(dist(m.world,road)<.01){m.world=null;m.rejoining=false;}continue;
      }
      const p=at(m);m.phase+=dt;
      m.attackClock-=dt;
      if(m.attackClock<=0){
        const ranged=isChampion(m)||['wisp','bomber','gargoyle','wraith'].includes(m.kind);
        const range=ranged?8:2.4;
        const ally=Object.values(state.heroes).filter(h=>!h.respawn&&!h.untargetable&&dist(h,p)<=range).sort((a,b)=>dist(a,p)-dist(b,p))[0];
        if(ally){
          const damage=3+m.level+state.wave*.45;
          if(ranged)shots.push({owner:m,hero:ally.id,p:copy(p),damage});else incoming(ally,damage,m);
          m.attackClock=ranged?3.4:2.2;
        }else m.attackClock=.35;
      }
      if(m.elite||m.boss){
        m.pulse-=dt;
        if(m.pulse<=0){
          m.pulse=m.boss?3.8:5;const radius=m.boss?5.3:3.6;
          for(const h of Object.values(state.heroes))if(dist(h,p)<=radius&&!h.respawn&&!h.untargetable){
            incoming(h,m.boss?12:7,m);h.stagger=Math.max(h.stagger,m.boss?1.35:.8);
          }
          emit({type:'roar',targetId:m.id,point:p,radius});
        }
      }
      if(!m.rooted){
        const sprint=m.tier==='fast'&&m.phase%4.8<.95;
        const rally=leaders.some(a=>a.id!==m.id&&Math.abs(a.s-m.s)<4.6);
        const leeSlow=m.leeSlowUntil>state.elapsed?(m.leeSlowAmount||.45)*Math.min(1,(m.leeSlowUntil-state.elapsed)/(m.leeSlowDuration||4)):0;
        const frostDecay=Math.max(0,Math.min(1,(m.strongFrostUntil||0)-state.elapsed));
        const fieldSlow=m.slowed ? .40+.18*frostDecay : 0;
        const slow=Math.max(fieldSlow,leeSlow,m.zedSlowUntil>state.elapsed?m.zedSlowAmount:0);
        m.s+=dt*m.speed*(1-slow)*(sprint?1.48:1)*(rally?1.20:1);
      }
      if(m.s>=arena.length){
        m.hp=0;state.lives=Math.max(0,state.lives-m.leak);
        emit({type:'leak',point:arena.at(arena.length),lives:state.lives,amount:m.leak});
        if(!state.lives){end('lost');return;}
      }
    }
  }
  function updateHero(h,dt){
    const def=DUO_CHAMPIONS[h.id];
    for(const key of ['stagger','attackTimer','think','focus','untargetable'])h[key]=Math.max(0,(h[key]||0)-dt);
    for(const [source,part] of Object.entries(h.shields))if(part.until<=state.elapsed)delete h.shields[source];
    syncShield(h);
    for(const slot of slots){
      h.cooldowns[slot]=Math.max(0,h.cooldowns[slot]-dt);
      if(h.recasts[slot]&&h.recastTime[slot]<=state.elapsed)disarm(h,slot);
    }
    if(h.respawn>0){h.respawn=Math.max(0,h.respawn-dt);if(!h.respawn)h.hp=h.maxHp;else return;}
    if(h.maxMana)h.mana=Math.min(h.maxMana,h.mana+dt*(h.id==='lux'?7:6));
    if(h.id==='zed')h.energy=Math.min(h.maxEnergy,h.energy+10*dt);
    kits[h.id].step?.(h,dt);
    if(h.stagger>0||h.untargetable>0||(h.castUntil>state.elapsed||h.actionLockUntil>state.elapsed))return;
    const lock=state.mobs.find(m=>m.hp>0&&m.id===h.attackTarget);
    if(!lock)h.attackTarget=null;
    const enemies=state.mobs.filter(m=>m.hp>0);
    const range=h.attackRange||def.range;
    if(h.moveGoal){
      const old=copy(h);const moved=move(h,h.moveGoal,5*dt);
      if(moved?.arrived || dist(h,h.moveGoal)<.24 || dist(old,h)<.001){h.moveGoal=null;h.home=copy(h);}
    } else if(lock){
      const p=at(lock);if(dist(h,p)>range*.86)move(h,p,5*dt);
    } else if(h.mode==='auto'){
      const close=enemies.filter(m=>dist(h.home,at(m))<7.4).sort((a,b)=>b.s-a.s)[0];
      if(close&&range<6&&dist(h,at(close))>range*.86)move(h,at(close),2.65*dt);
      else if(!close&&dist(h,h.home)>.35)move(h,h.home,2.1*dt);
    }
    const reach=enemies.filter(m=>dist(h,at(m))<=range).sort((a,b)=>b.s-a.s);
    const target=lock&&dist(h,at(lock))<=range?lock:reach[0];
    if(target&&h.attackTimer<=0){
      const p=at(target),e={type:'basic',hero:h.id,from:copy(h),to:p,targetId:target.id,hits:0,kills:0};
      if(arena.faceHero)arena.faceHero(h.id,p.x,p.z);
      e.critical=h.critChance>0&&Math.random()<h.critChance;
      const ratio=kits[h.id].basic?.(h,target,e)??1;
      hurt(target,(def.damage+(state.wave-1)*.7)*ratio*(e.critical&&h.id!=='ashe'?(h.critMultiplier||2):1),e,'physical');
      emit(e);h.attackTimer=def.period/((h.attackSpeedMultiplier||1)*(1+(h.attackSpeedBonus||0)));
    }
    if(h.mode==='auto'&&h.think<=0){
      const reachable=enemies.filter(m=>m.hp>0&&dist(h,at(m))<13).sort((a,b)=>b.s-a.s);
      const best=h.id==='lux'&&reachable.find(m=>m.frozen>0) || h.id==='yasuo'&&reachable.find(m=>m.airborne>0) || reachable[0];
      if(best&&(state.elapsed>=3||h.id==='ashe'))kits[h.id].auto?.(h,best);
      h.think=best ? .36 : .25;
    }
  }
  function cast(slot,aim,targetId) {
    slot=String(slot).toUpperCase();const h=controlled();
    if(!h||!slots.includes(slot))return null;
    lastReason='';
    const m=state.mobs.find(v=>v.id===(targetId??(valid(aim)?null:h.attackTarget))&&v.hp>0);
    return skill(h,slot,valid(aim)?aim:m?at(m):arena.at(arena.bridgeS),m?.id,true);
  }
  const frame=1/30;
  function tick(dt) {
    if(state.status!=='playing'||!Number.isFinite(dt)||dt<=0)return;
    if(!announced){announced=true;emit({type:'wave',wave:1,totalWaves:waves.length,name:state.waveName});}
    acc+=dt;
    while(acc+1e-9>=frame&&state.status==='playing'){
      acc-=frame;state.elapsed+=frame;
      advanceWave(frame);if(state.status!=='playing')break;
      updateEffects(frame);moveMobs(frame);if(state.status!=='playing')break;
      for(const h of Object.values(state.heroes))updateHero(h,frame);
      state.mobs=state.mobs.filter(m=>m.hp>0);
    }
  }
  return {state,select,commandMove,commandAttack,cast,upgrade,tick,get lastReason(){return lastReason;}};
}
