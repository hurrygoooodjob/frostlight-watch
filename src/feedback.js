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
  function event(e){
    if(e.type==='skill'){
      if(!e.from||!e.to)return;
      if(e.windup)push({...e,shape:'aimLine'},e.windup);
      else push(e,e.duration&&e.shape==='arrow'?e.duration:e.slot==='R'?.63:.42);
      if(e.hero==='yasuo'&&e.slot==='W')push({...e,type:'wind'},e.linger||3.2);

      if(e.echoes)for(const v of e.echoes)push({...e,...v,point:v.to,echo:null,echoes:null},.43);
      else if(e.echo)push({...e,from:e.echo,to:e.echoTo||e.echo,point:e.echoTo||e.echo,echo:null},.43);
      if(e.manual){const n=e.slot==='R'?480:620;note(n,n*1.6,0,.17,.044,'triangle');
        if(e.combos){note(1000,1480,.08,.27,.06);note(1400,1750,.15,.27,.035);}}
    }else if(e.type==='basic'&&e.from&&e.to)push(e,.15);
    else if(e.type==='impact'&&e.shape==='beam')push({...e,type:'beamImpact'},.42);
    else if(e.type==='impact'||e.type==='kill'||e.type==='roar')push(e,e.type==='kill'?.60:.44);
    else if(e.type==='freeze') {
      const arrow=effects.find(item=>item.hero==='ashe'&&item.shape==='arrow');
      if(arrow)arrow.life=0;
      push(e,.57);note(1470,1920,0,.16,.027);}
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
    if(h.ward>0)ring(f,18*s,17*s,'rgba(140,222,255,.53)',s);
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
    const canUlt=yasuo&&m.airborne>0&&(m.champion||m.elite||m.boss)&&Math.hypot(pos.x-yasuo.x,pos.z-yasuo.z)<=14;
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
    if(e.type==='impact'){
      ring(b,(6+21*t)*s,(3+11*t)*s,c,2*s);
      for(let n=0;n<5;n++){const angle=n*Math.PI*2/5;gem(b.x+Math.cos(angle)*20*t*s,b.y+Math.sin(angle)*10*t*s,3*s,c);}return;
    }
    if(e.type==='field'||e.type==='wind'){
      const mid=e.point||e.to;
      if(e.type==='wind'){
        const dx=mid.x-e.from.x,dz=mid.z-e.from.z,n=Math.hypot(dx,dz)||1;
        const side={x:-dz/n*e.radius,z:dx/n*e.radius};
        const w1={x:mid.x-side.x,z:mid.z-side.z},w2={x:mid.x+side.x,z:mid.z+side.z};
        for(let i=0;i<4;i++){
          const h=.25+i*.38+.10*Math.sin(t*20+i);
          ctx.globalAlpha=.48*(1-t*.5);line(point(w1,h),point(w2,h),c,(2+i%2)*s);
        }
      }else {
        const dx=Math.abs(point({x:mid.x+(e.radius||2),z:mid.z}).x-point(mid).x);
        ctx.globalAlpha=.6;ring(point(mid,.1),dx*1.2,dx*.6,c,1.7*s);
        gem(b.x,b.y-3*s,4*s,'#fff6bb');
      }
      return;
    }
    if(e.type==='freeze'){
      ring(b,(6+30*t)*s,(3+13*t)*s,'#b0f6ff',2*s);
      for(let i=0;i<6;i++){const theta=i*Math.PI/3;gem(b.x+Math.cos(theta)*24*t*s,b.y+Math.sin(theta)*12*t*s-6*t*s,4*s,'#d5fbff');}
      return;
    }
    const to=point(e.to,.8);
    if(e.type==='basic'){
      const tip={x:a.x+(to.x-a.x)*t,y:a.y+(to.y-a.y)*t};
      line({x:tip.x-(to.x-a.x)*.24,y:tip.y-(to.y-a.y)*.24},tip,c,1.7*s);return;
    }
    if(e.manual||e.slot==='R'){ctx.shadowColor=c;ctx.shadowBlur=7*s;}
    const angle=Math.atan2(to.y-a.y,to.x-a.x);
    switch(e.shape){
      case 'guard': case 'area': case 'wall': {
        const growth=(1-Math.pow(1-t,3));
        const size=Math.max(12*s,Math.abs(point({x:(e.point||e.to).x+Math.max(1,e.radius||2),z:(e.point||e.to).z},.64).x-b.x));
        ring(b,Math.max(3,size*growth),Math.max(2,size*.52*growth),c,(3-1.5*t)*s);
        if(e.shape==='guard')ring(b,size*.65,size*.7,c,1.4*s);
        else if(e.shape==='wall')line({x:b.x-size*Math.sin(angle),y:b.y+size*.5*Math.cos(angle)},{x:b.x+size*Math.sin(angle),y:b.y-size*.5*Math.cos(angle)},c,5*s);
        break;
      }
      case 'cone':{
        const distance=Math.hypot(to.x-a.x,to.y-a.y),spread=e.hero==='ashe'?.29:.38;
        for(let i=-2;i<=2;i++){const theta=angle+i*spread*.5;
          line(a,{x:a.x+Math.cos(theta)*distance*(.64+.36*t),y:a.y+Math.sin(theta)*distance*(.64+.36*t)},c,(i?1.4:2)*s);}
        break;
      }
      case 'arrow':case 'line':{
        const k=e.shape==='arrow'?t:Math.min(1,t*3);
        const p={x:a.x+(to.x-a.x)*k,y:a.y+(to.y-a.y)*k};
        line({x:p.x-Math.cos(angle)*18*s,y:p.y-Math.sin(angle)*18*s},p,c,3*s);
        gem(p.x,p.y,4*s,'#fff4d1');break;
      }
      case 'mark':case 'shadow':{
        const r=(10+12*t)*s;
        ring(b,r,r*.68,c,1.9*s);line({x:b.x-r*.5,y:b.y-r*.6},{x:b.x+r*.5,y:b.y+r*.6},c,2*s);
        line({x:b.x+r*.5,y:b.y-r*.6},{x:b.x-r*.5,y:b.y+r*.6},c,2*s);break;
      }
      case 'aimLine':{ctx.setLineDash([5*s,5*s]);line(a,to,'#ffeca5',s);break;}
      case 'beam':{
        line(a,to,e.combos?'#a8e7ff':c,(10-4*t)*s);line(a,to,'#fff9da',2.5*s);break;
      }
      default:{
        ctx.setLineDash(e.shape==='dash'?[8*s,3*s]:[]);line(a,to,c,(e.slot==='R'?5:3)*s);
        ring(to,(4+12*t)*s,(3+6*t)*s,c,s);break;
      }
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
    for(const m of state.mobs)drawEnemy(m,state);
    const lux=state.heroes.lux;
    if(lux?.luxZone?.arrived){
      ctx.save();drawEffect({type:'field',hero:'lux',point:lux.luxZone.p,radius:lux.luxZone.radius},.5);ctx.restore();
    }
    if(lux?.prism){const v=point(lux.prism.p,1);gem(v.x,v.y,6*scale,'#ffe6a2');}
    for(const flight of state.heroes.ashe?.hawkFlights||[]){
      const p=point(flight.p,2.8),wing=(6+2*Math.sin(14*state.elapsed))*scale;
      line({x:p.x-wing,y:p.y-wing*.5},p,'#9ae7ff',2*scale);
      line(p,{x:p.x+wing,y:p.y-wing*.5},'#9ae7ff',2*scale);
    }
    for(const scout of state.heroes.ashe?.scoutAreas||[]){
      const p=point(scout.p);const edge=point({x:scout.p.x+scout.radius,z:scout.p.z});
      const radius=Math.max(5,Math.hypot(edge.x-p.x,edge.y-p.y));ring(p,radius,radius*.56,'#9ccce3',scale);
    }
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
