// The same orders are issued by the mouse, keyboard, roster and touch controls.
function launchDuo(scenes) {
  const ui=window.DuoUI, canvas=document.getElementById('gl');
  const curtain=document.getElementById('duo-loading'), overlay=document.getElementById('duo-effects');
  let active=null, starting=false, paused=false, ended=false, previous=0, raf=0;
  let menuAudio=null, pointer=null, armed=null, touch=null;
  const waveTips=['','', '快兵会短暂冲刺', '铁甲抵抗普攻', '留意先行的快兵', '精英会为附近敌军加速', '先截快兵，再破重甲', '分批留技能拦截先锋', '拉开距离，避开首领的震慑'];
  function validTeam(team) {
    return Array.isArray(team) && team.length===3 && new Set(team).size===3 &&
      team.every(id=>Object.hasOwn(DUO_CHAMPIONS,id));
  }
  const url=new URL(location.href);
  const route=url.protocol==='file:'&&url.hash ? new URLSearchParams(url.hash.slice(1)) : url.searchParams;
  const map=scenes.find(s=>s.id===route.get('map'));
  const savedTeam=(route.get('team')||'').split(',');
  const team=validTeam(savedTeam)?savedTeam:[];
  function changeView(mapId,team=[],stage='') {
    const dest=new URL(location.href);
    for(const key of ['map','team','stage'])dest.searchParams.delete(key);
    dest.hash='';
    const params=dest.protocol==='file:'?new URLSearchParams():dest.searchParams;
    if(mapId)params.set('map',mapId);
    if(validTeam(team))params.set('team',team.join(','));
    if(stage)params.set('stage',stage);
    if(dest.protocol==='file:')dest.hash=params.toString();
    return dest.href;
  }
  function returnTo(stage) {
    history.replaceState(null,'',changeView(active?.spec.id,active?.team,stage));
    location.reload();
  }
  function toMenu(){returnTo('maps');}
  function restart(){location.reload();}
  function playable(){return active&&!paused&&!ended;}
  function setArmed(slot){armed=slot;ui.aiming(slot);canvas.style.cursor=slot?'crosshair':'';}
  function pause(value){
    if(!active||ended||paused===value)return;
    paused=value;touch=null;setArmed(null);previous=performance.now();ui.paused(value);
  }
  function select(id) {
    if(!playable()||(id!==null&&!Object.hasOwn(active.battle.state.heroes,id)))return;
    active.battle.select(id);active.arena.setSelected(id);setArmed(null);
    if(id) active.fx.ping('select',active.arena.stations[id],id);
    ui.update(active.battle.state);
  }
  function targeting(screenPoint) {
    const {battle,arena,fx}=active;
    if(screenPoint) {
      const x=screenPoint.x,y=screenPoint.y;
      const mob=fx.mobAt(x,y,battle.state.mobs);
      return {mob,point:mob?(mob.world||arena.at(mob.s,mob.lat)):arena.ground(x,y)};
    }
    return {mob:null,point:arena.at(arena.bridgeS)};
  }
  function fire(slot,screenPoint) {
    if(!playable()||!slot||!active.battle.state.selected)return;
    const {battle,fx}=active;fx.unlockSound();
    const {mob,point}=targeting(screenPoint);
    const result=battle.cast(slot,point,mob?.id);
    if(result)setArmed(null);
    ui.update(battle.state);
  }
  function arm(slot){
    if(!playable()||!active.battle.state.selected)return;
    if(!slot||armed===slot){setArmed(null);return;}
    const h=active.battle.state.heroes[active.battle.state.selected];
    const aimsAgain=h.id==='riven'&&(slot==='Q'||slot==='R');
    if(h.recasts?.[slot]&&!aimsAgain){fire(slot,pointer);return;}
    if(!h.recasts?.[slot]&&h.cooldowns[slot]>.001){ui.notice('技能冷却中','info');return;}
    active.fx.unlockSound();setArmed(slot);
  }
  function order(point) {
    if(!active.battle.state.selected){ui.notice('先点选战场上的一位英雄','info');return;}
    const {battle,fx}=active,{mob,point:goal}=targeting(point);
    if(mob){battle.commandAttack(mob.id);fx.ping('attack',goal);}
    else{battle.commandMove(goal);fx.ping('move',goal);}
  }
  function interact(point,button,touchMode){
    if(!playable())return;
    active.fx.unlockSound();
    if(button===2){
      if(armed){setArmed(null);return;}
      order(point);return;
    }
    if(armed){fire(armed,point);return;}
    const hero=active.fx.heroAt(point.x,point.y);
    if(hero){select(hero);return;}
    if(touchMode){order(point);return;}
    // Left clicking the terrain hands the selected champion back to the team AI.
    select(null);
  }
  function onEvent(e) {
    if(!active)return;
    const {arena,fx}=active;
    if((e.type==='basic'||e.type==='skill'||e.type==='bladeArrival')&&e.hero) arena.hitPose?.(e.hero,e);
    fx.event(e);
    if(e.type==='skill'&&e.manual) {
      const followUp=e.hero==='riven'&&e.slot==='Q'&&e.stage>1?' · 第'+e.stage+'段':'';
      ui.notice(e.name+followUp,'hit');
    } else if(e.type==='combo'){
      ui.notice('冰光连携 · '+e.name,'combo');
    } else if(e.type==='denied')ui.notice(e.message,'info');
    else if(e.type==='upgrade')ui.notice(DUO_CHAMPIONS[e.hero].skills[e.slot].name+'升至 '+e.level+' 级','upgrade');
    else if(e.type==='wave'&&e.wave>1)ui.notice('第 '+e.wave+' 波 · '+e.name+'　'+waveTips[e.wave],'wave');
    else if(e.type==='iceAim'&&active.battle?.state.selected==='lux')ui.notice('艾希准备放箭 · 瞄准蓝色标记的敌人','freeze');
    else if(e.type==='freeze'&&active.battle?.state.selected==='lux')ui.notice('冰箭命中 · 可接终极闪光','freeze');
    else if(e.type==='leak')ui.notice('敌军突破 · 防线剩余 '+e.lives,'leak');
    else if(e.type==='end')ended=true;
  }
  function animate(now){
    if(ended)return;
    raf=requestAnimationFrame(animate);if(!active||paused)return;
    const dt=Math.max(0,Math.min(.12,(now-previous)/1000));previous=now;
    const {arena,battle,fx}=active;battle.tick(dt);arena.setMobs(battle.state.mobs);
    arena.setShadow(battle.state.heroes.zed?.shadow,battle.state.heroes.zed?.deathShadow);arena.draw(dt,battle.state);
    fx.draw(dt,battle.state,pointer,armed);ui.update(battle.state);
    if(ended){setArmed(null);ui.end(battle.state);cancelAnimationFrame(raf);}
  }
  function cursor(e){return {x:e.clientX,y:e.clientY};}
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointermove',e=>{if(playable())pointer=cursor(e);});
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')pointer=null;});
  canvas.addEventListener('pointerdown',e=>{
    if(!playable()||![0,2].includes(e.button))return;
    e.preventDefault();pointer=cursor(e);
    if(e.pointerType==='mouse'){interact(pointer,e.button,false);return;}
    if(touch)return;
    touch=e.pointerId;canvas.setPointerCapture(touch);
  });
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==touch)return;
    touch=null;interact(cursor(e),0,true);pointer=null;
  });
  canvas.addEventListener('pointercancel',()=>{touch=null;pointer=null;});
  window.addEventListener('keydown',e=>{
    if(!active||ended||e.metaKey||e.altKey)return;
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat){if(armed)setArmed(null);else pause(!paused);}return;}
    if(!playable()||!/^Key[QWER]$/.test(e.code))return;
    e.preventDefault();if(e.repeat)return;
    const slot=e.code.slice(-1);
    if(e.ctrlKey){upgrade(slot);return;}
    if(!active.battle.state.selected){ui.notice('先点选英雄，再使用 Q W E R','info');return;}
    fire(slot,pointer);
  });
  function upgrade(slot){
    if(!playable())return;
    active.battle.upgrade(slot);ui.update(active.battle.state);
  }
  window.addEventListener('blur',()=>pause(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true);});
  window.addEventListener('popstate',()=>location.reload());
  function failure(){
    curtain.replaceChildren();
    const msg=document.createElement('strong'),retry=document.createElement('button'),back=document.createElement('button');
    msg.className='cw-plate';retry.className=back.className='cw-button';
    msg.textContent='战场未能载入，请用支持 WebGL 2 的浏览器重试。';
    retry.textContent='重新加载';back.textContent='返回选图';
    retry.onclick=restart;back.onclick=toMenu;curtain.append(msg,retry,back);curtain.hidden=false;
  }
  function enter(spec,team,fromMenu=true){
    if(starting||!validTeam(team))return;
    if(navigator.userActivation?.isActive)menuAudio=activateDuoAudio(menuAudio);
    starting=true;curtain.hidden=false;curtain.firstElementChild.textContent='正在布置'+spec.name+'…';
    requestAnimationFrame(()=>setTimeout(async()=>{
      try{
        await prepareChampionActors(team);
        const arena=createDuoArena(spec,team),fx=createDuoFeedback(overlay,arena,menuAudio);
        active={arena,fx,spec,team:team.slice(),battle:null};
        const battle=active.battle=createDuoBattle(spec,arena,onEvent);
        battle.select(team[0]);
        window.duoGame={arena,battle,spec,get paused(){return paused;}, get aimedSlot(){return armed;}};
        arena.setSelected(battle.state.selected);
        document.body.classList.add('duo-in-battle');
        ui.play(spec,{onPause:()=>pause(true),onResume:()=>pause(false),onRestart:restart,onMenu:toMenu,onTeam:()=>returnTo('team'),
          onSelect:select,onSkill:arm,onCancelAim:()=>setArmed(null),onUpgrade:upgrade},team);
        ui.update(battle.state);
        if(fromMenu){
          history.replaceState(null,'',changeView(spec.id,team,'team'));
          history.pushState(null,'',changeView(spec.id,team));
        }
        curtain.hidden=true;previous=performance.now();raf=requestAnimationFrame(animate);
      } catch(err){console.error(err);failure();}
    },24));
  }
  const stage=route.get('stage');
  if(map&&validTeam(team)&&!stage)enter(map,team,false);
  else ui.menu(scenes,enter,{mapId:map?.id,team,step:map&&stage!=='maps'?'team':'maps'});
}
const previewSpec = DUO_SCENES.find(scene => scene.id === new URLSearchParams(location.hash.slice(1)).get('live-preview'));
if (previewSpec) {
  document.documentElement.classList.add('duo-render-preview');
  launchMapPreview(previewSpec);
} else {
  launchDuo(DUO_SCENES);
}
