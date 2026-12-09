// Draw directional cues in the same camera projection as the native models.
function activateDuoAudio(current) {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!current && Context) current = new Context();
    if (current?.state === 'suspended') current.resume().catch(() => {});
  } catch {}
  return current;
}
function createDuoFeedback(canvas, arena, menuAudio) {
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0, scale = 1;
  const effects = [];
  let audio=menuAudio;
  function unlockSound() {
    audio=activateDuoAudio(audio);
  }
  function note(start, finish, delay, duration, volume, type = 'sine') {
    if (audio?.state !== 'running') return;
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, t);
    oscillator.frequency.exponentialRampToValueAtTime(finish, t + duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t + .012);
    gain.gain.exponentialRampToValueAtTime(.0001,t + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(t); oscillator.stop(t + duration + .01);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
  const tiers={normal:'#d3b28c',fast:'#88deb8',armor:'#95b8cf',elite:'#dc9fee',boss:'#ff925f'};
  const tierNames={normal:'步卒',fast:'快兵',armor:'铁甲',elite:'精英',boss:'首领'};
  const accents={lux:'#ffde88',ashe:'#96e7ff',lee:'#ffac77',yasuo:'#83d6df',riven:'#a5edb0',zed:'#ed8398'};
  const plates=new Map();
  let hoverId=null;
  function point(p,h=0){return arena.screen(p.x,p.z,h);}
  function ring(p,rx,ry,color,weight=1) {
    ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
  }
  function line(a,b,c,w){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();}
  function gem(x,y,r,c){
    ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+.56*r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-.56*r,y);
    ctx.closePath();ctx.fillStyle=c;ctx.fill();
  }
  function push(effect,life){effects.push({...effect,age:0,life});if(effects.length>110)effects.shift();}
  function ping(kind,pos,hero){if(pos)push({type:'ping',kind,to:{...pos},hero},.50);}
  // Spells are drawn on the same simulation clock and projection as the units they hit.
  const spells=[];
  const painter={ctx,point,arena,scale:()=>scale,
    px:(p,length=1)=>arena.pixelsPerUnit()*length,
    add(seconds,paint){if(seconds>0)spells.push({start:clock,seconds,paint});}};
  const spellKits=[makeRangedSpellFx(painter),makeFighterSpellFx(painter),makeBladeSpellFx(painter)];
  let clock=0;
  function event(e){
    if(Number.isFinite(e.time))clock=e.time;
    for(const kit of spellKits)kit.event(e);
    if(e.type==='skill'&&e.manual){
      const n=e.slot==='R'?480:620;note(n,n*1.6,0,.17,.044,'triangle');
    }else if(e.type==='basic'&&e.from&&e.to&&e.hero!=='ashe'&&e.hero!=='lux')push(e,.15);
    else if(e.type==='kill'||e.type==='roar')push(e,e.type==='kill'?.60:.44);
    else if(e.type==='freeze')note(1470,1920,0,.16,.027);
    else if(e.type==='leak')note(150,84,0,.25,.05);
    else if(e.type==='upgrade'){note(550,825,0,.18,.055);note(820,1100,.1,.23,.045);}
  }
  function heroAt(x,y){
    let body=null,label=null,best=Infinity;
    for(const [id,pos] of Object.entries(arena.stations)){
      const foot=point(pos),head=point(pos,2.2),h=Math.max(15,Math.abs(foot.y-head.y));
      const d=Math.hypot((x-foot.x)/(h*.42+3),(y-(head.y+foot.y)/2)/(h*.61+3));
      if(d<=1.1 && d<best){best=d;body=id;}
      const box=plates.get(id);
      if(box&&x>=box.x&&x<=box.x+box.w&&y>=box.y&&y<=box.y+box.h)label=id;
    }
    return body||label;
  }
  function mobAt(x,y,mobs){
    let best=Infinity,target=null;
    for(const m of mobs){
      const w=m.world||arena.at(m.s,m.lat),lift=arena.mobLift(m.id),f=point(w,lift),hpoint=point(w,lift+(m.tier==='boss'?2.6:1.35));
      const h=Math.max(11*scale,Math.abs(f.y-hpoint.y));
      const d=Math.hypot((x-f.x)/(h*.69+6),(y-(f.y-.5*h))/(h*.77+5));
      if(d<1.12&&d<best){target=m;best=d;}
    }
    return target;
  }
  function drawPlate(id,state,used) {
    const h=state.heroes[id],p=arena.stations[id],selected=state.selected===id;
    const f=point(p,.12),top=point(p,2.58),tint=accents[id],s=scale;
    if(selected||hoverId===id){
      ring(f,15*s,6*s,tint,2*s);
      if(selected)ring(f,19*s,7.6*s,'rgba(255,245,179,.58)',s);
    }
    const name=DUO_CHAMPIONS[id].name;
    ctx.font=(selected?'700 ':'600 ')+Math.round((selected?12:10)*s)+'px -apple-system,"PingFang SC",sans-serif';
    const w=Math.ceil(ctx.measureText(name).width+(selected?21:10)*s),height=Math.ceil(16*s);
    let x=top.x-w/2,y=top.y-height;
    for(let n=0;n<8&&used.some(b=>x<b.x+b.w+1&&x+w>b.x-1&&y<b.y+b.h+1&&y+height>b.y-1);n++)y-=height+1;
    const box={x,y,w,h:height};plates.set(id,box);used.push(box);
    if(y+height<top.y-1)line({x:top.x,y:y+height},top,'rgba(229,220,188,.48)',1);
    const left=Math.round(x),topY=Math.round(y);
    ctx.fillStyle=selected?'#e8b04a':'#5d4c35';
    ctx.fillRect(left+1,topY,w-2,height);ctx.fillRect(left,topY+1,w,height-2);
    ctx.fillStyle='rgba(9,11,17,.90)';ctx.fillRect(left+1,topY+1,w-2,height-2);
    if(selected)PX.icon(ctx,'hand',left+3,topY+Math.round((height-PX.iconSize('hand')[1])/2),1);
    ctx.fillStyle=selected?'#ffe2a0':'#efe4cd';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,top.x+(selected?5:0)*s,y+height/2);
    if(h.stagger>0)gem(top.x+8*s,top.y,3.5*s,'#e6a8f0');
  }
  function drawEnemy(m,state){
    const pos=m.world||arena.at(m.s,m.lat),f=point(pos,.12),big=m.tier==='boss',rare=big||m.tier==='elite';
    const top=point(pos,arena.mobLift(m.id)+(big?3.2:1.9));
    const targeted=state.selected&&state.heroes[state.selected].attackTarget===m.id;
    const color=m.frozen>0?'#8fc7ff':tiers[m.tier]||'#e3b88b';
    const r=Math.max(6*scale,Math.min(15*scale,Math.abs(f.y-top.y)*.37))*(big?1.35:1);
    if(state.heroes.ashe?.icePlan?.targetId===m.id){
      const size=r*1.7;ring(f,size,size*.48,'#8fc7ff',2*scale);
      PX.text(ctx,'v',top.x,top.y-20*scale,2,'#9ceaff',{align:'c',outline:'#0b0d14'});
    }
    if(m.frozen>0||m.airborne>0||targeted){
      ring(f,r*1.25,r*.55,targeted?'#ffa277':color,1.6*scale);
      if(m.frozen>0)gem(top.x,top.y-9*scale,4*scale,'#b9f6ff');
    }
    if(m.deathMark>0||m.lightUntil>state.elapsed||m.revealedUntil>state.elapsed||m.rooted>0)gem(f.x+r*.85,f.y-r*.6,3.5*scale,m.deathMark>0?'#ea608a':m.revealedUntil>state.elapsed?'#99c7ff':'#f5d88f');
    const fraction=Math.max(0,m.hp/m.maxHp),barX=Math.round(top.x-r),barY=Math.round(top.y-3*scale);
    ctx.fillStyle='#0b0d14';ctx.fillRect(barX-1,barY-1,Math.round(r*2)+2,Math.round(2*scale)+2);
    ctx.fillStyle=m.frozen>0?'#8fc7ff':fraction>.5?'#d9a13c':fraction>.25?'#e0762c':'#e04a32';
    ctx.fillRect(barX,barY,Math.round(r*2*fraction),Math.round(2*scale));
    const yasuo=state.selected==='yasuo'?state.heroes.yasuo:null;
    const canUlt=yasuo&&m.airborne>0&&Math.hypot(pos.x-yasuo.x,pos.z-yasuo.z)<=14;
    if(rare||m.champion||m.revealedUntil>state.elapsed||m.vanguard||targeted||m===hoverMob||canUlt){
      ctx.font='700 '+Math.round(10*scale)+'px -apple-system,sans-serif';ctx.textBaseline='bottom';ctx.textAlign='center';
      const label=canUlt?'击飞 · 可接 R':
        (m.champion?'指挥官 · ':'')+(m.vanguard?'突击':'')+(tierNames[m.tier]||'敌兵')+' Lv.'+(m.level||1);
      ctx.lineWidth=2.5;ctx.strokeStyle='#172323';ctx.strokeText(label,top.x,top.y-4*scale);
      ctx.fillStyle=color;ctx.fillText(label,top.x,top.y-4*scale);
    }
  }
  let hoverMob=null;
  function drawEffect(e,t){
    const s=scale,c=accents[e.hero]||'#abe8fb',a=e.from?point(e.from,1.05):null,b=point(e.point||e.to,.64);
    ctx.globalAlpha=Math.max(.02,1-t*t);
    if(e.type==='ping'){
      const f=point(e.to,.12),col=e.kind==='move'?'#a5efaa':e.kind==='attack'?'#ff9b72':c;
      ring(f,(7+19*t)*s,(4+9*t)*s,col,1.6*s);
      if(e.kind!=='select')gem(f.x,f.y-4*s,(5-t*2)*s,col);
      return;
    }
    if(e.type==='kill'){
      PX.text(ctx,'+'+e.gold,b.x,b.y-(18+t*18)*s,1,'#ffe2a0',{align:'c',outline:'#0b0d14'});return;
    }
    if(e.type==='roar'){
      const mid=e.point,edge=point({x:mid.x+e.radius,z:mid.z},.15);
      const r=Math.max(9*s,Math.abs(edge.x-point(mid,.15).x)*1.25);
      ring(point(mid,.15),3+r*t,2+r*.55*t,'#ed9d82',2*s);return;
    }
    const to=point(e.to,.8);
    if(e.type==='basic'){
      const tip={x:a.x+(to.x-a.x)*t,y:a.y+(to.y-a.y)*t};
      line({x:tip.x-(to.x-a.x)*.24,y:tip.y-(to.y-a.y)*.24},tip,c,1.7*s);return;
    }
  }
  function draw(dt,state,pointer,armed){
    const dpr=Math.min(devicePixelRatio||1,2);
    width=innerWidth;height=innerHeight;
    if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    }
    scale=Math.max(.85,Math.min(1.3,height/800));
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    ctx.lineJoin='round';ctx.lineCap='round';
    hoverId=pointer?heroAt(pointer.x,pointer.y):null;hoverMob=pointer?mobAt(pointer.x,pointer.y,state.mobs):null;
    clock=state.elapsed;
    for(const kit of spellKits){ctx.save();kit.draw(state);ctx.restore();}
    for(let i=spells.length-1;i>=0;i--){
      if(clock-spells[i].start>=spells[i].seconds)spells.splice(i,1);
    }
    for(const spell of spells){
      const age=Math.max(0,clock-spell.start);
      ctx.save();spell.paint(age,age/spell.seconds,state);ctx.restore();
    }
    for(const m of state.mobs)drawEnemy(m,state);
    for(const shot of state.hostileShots||[]){
      const p=point(shot.p,1.2);gem(p.x,p.y,3.4*scale,'#ff9062');
    }
    for(let i=effects.length-1;i>=0;i--){
      const fx=effects[i];fx.age+=dt;if(fx.age>=fx.life){effects.splice(i,1);continue;}
      ctx.save();drawEffect(fx,fx.age/fx.life);ctx.restore();
    }
    const used=[];plates.clear();
    for(const id of Object.keys(arena.stations).sort((a,b)=>Number(b===state.selected)-Number(a===state.selected)))drawPlate(id,state,used);
    if(armed&&state.selected&&pointer){
      const from=arena.tip(state.selected);
      ctx.save();ctx.setLineDash([5*scale,7*scale]);line(from,pointer,'#ffefb5b3',1.2*scale);ctx.restore();
      ring(pointer,9*scale,4.5*scale,'#fff0bd',1.5*scale);
    }
  }
  return {event,draw,ping,heroAt,mobAt,unlockSound};
}
