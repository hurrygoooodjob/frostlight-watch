// Camera-projected ribbons, runes and shadow steel, synchronized to combat events.
function makeBladeSpellFx(v) {
  const ctx=v.ctx, tau=Math.PI*2;
  const lime='#d5ff80', leaf='#75d946', forest='#193b20', iron='#10231e';
  const ink='#17101b', blood='#a51630', red='#f24845', metal='#aab5c2';
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const angle=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
  const polar=(p,a,r)=>({x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r});
  const proj=(p,a,r,h)=>v.point(polar(p,a,r),h);
  const clamp=t=>Math.max(0,Math.min(1,t));
  const wobble=i=>{const n=Math.sin(i*78.233+14.345)*43758.5453;return n-Math.floor(n);};
  const stroke=p=>Math.max(.8,Math.min(2.7,v.px(p,.068)));
  function paint(points,fill,edge,width=1,closed=true) {
    if(!points.length)return;
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
    if(closed)ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(edge){ctx.lineJoin='round';ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
  }
  // Taper both ends of the moving weapon edge; it does not fill its attack circle.
  function crescent(p,start,turn,radius,depth,height,tilt,fill,edge) {
    const outer=[],inner=[],count=Math.max(8,Math.ceil(Math.abs(turn)*5));
    for(let i=0;i<=count;i++){
      const u=i/count,a=start+turn*u,wide=Math.sin(Math.PI*u);
      const h=height+tilt*(u-.5);
      outer.push(proj(p,a,radius,h));
      inner.push(proj(p,a,radius-depth*wide,h+.06*wide));
    }
    paint([...outer,...inner.reverse()],fill,edge,stroke(p));
  }
  function flash(p,h,size,fill,direction=0) {
    const c=v.point(p,h),r=Math.max(1.4,v.px(p,size)),pts=[];
    for(let i=0;i<8;i++){
      const a=direction+i*Math.PI/4,d=i%2?r*.17:i%4?r*.55:r;
      pts.push({x:c.x+Math.cos(a)*d,y:c.y+Math.sin(a)*d});
    }
    paint(pts,fill);
  }
  function glow(p,h,radius,color,flat=.60){
    const q=v.point(p,h),r=Math.max(1,v.px(p,radius));
    ctx.save();ctx.translate(q.x,q.y);ctx.scale(1,flat);ctx.globalCompositeOperation='lighter';
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();
  }
  // The silhouettes on the outer face are drawn as angular, split runic plates.
  function chip(p,a,r,h,size,fill,edge,spin=0) {
    const c=polar(p,a,r),pts=[[-1,.14],[-.35,-.65],[.88,-.45],[.60,.38],[-.15,.80]];
    const ca=Math.cos(spin),sa=Math.sin(spin);
    paint(pts.map(([x,z])=>v.point({x:c.x+(ca*x-sa*z)*size,z:c.z+(sa*x+ca*z)*size},h-(x+.2*z)*size*.45)),fill,edge,stroke(c));
    if(size>.23){
      paint([v.point(polar(c,spin,.60*size),h-.12*size),v.point(c,h+.2*size),
        v.point(polar(c,spin+1.2,.52*size),h+.25*size)],null,edge,stroke(c),false);
    }
  }
  function sparks(p,age,extent,color,count=8){
    for(let i=0;i<count;i++){
      const a=(i+wobble(i)*.45)*tau/count,d=(.25+.75*age)*extent*(.60+wobble(i+8)*.40);
      const h=.15+Math.sin(age*Math.PI)*(.35+.65*wobble(i+3));
      const tip=proj(p,a,d,h),tail=proj(p,a,d-.28*(1-age),h+.07);
      paint([tip,tail],null,color,stroke(p),false);
    }
  }
  function groundBreak(p,t,radius) {
    const grow=1-Math.pow(1-t,3),r=(.20+.80*grow)*radius;
    glow(p,.16,r*1.16,'rgba(135,255,54,.48)');
    const outer=[];
    for(let i=0;i<28;i++)outer.push(proj(p,i*tau/28,r*(.90+wobble(i)*.13),.12));
    paint(outer,'rgba(120,192,47,.13)','rgba(146,255,67,.65)',stroke(p));
    for(let i=0;i<5;i++)crescent(p,i*tau/5+t,.60+.25*wobble(i),r*.96,.18,.21,0,i%2?leaf:lime);
    for(let i=0;i<9;i++){
      const a=i*tau/9+.2,points=[proj(p,a,.25*r,.14),proj(p,a+.08,r*.53,.15),
        proj(p,a-.1,r*.72,.13),proj(p,a+.04,r*(.87+.13*wobble(i)),.13)];
      paint(points,null,i%2?forest:lime,stroke(p)*(i%2?1.7:1),false);
      if(i%2===0)chip(p,a,r*.85,.12+Math.sin(Math.PI*t)*.75,.16+.12*wobble(i),forest,lime,a+t);
    }
  }
  function wings(e){
    const aim=angle(e.from,e.aim||e.to),stage=e.stage||1,r=e.radius||2.35;
    if(stage===3){
      v.add(e.windup||.30,(age,u)=>{
        const p=mix(e.from,e.to,u);
        ctx.globalAlpha=.75-.43*u;
        crescent(p,aim-1.20+u*.5,1.45,r*.67,.34,.60+Math.sin(u*2.65)*1.35,-1.6,leaf,lime);
      });return;
    }
    const hand=stage===1?1:-1;
    v.add(.32,(age,t)=>{
      const u=1-Math.pow(1-t,2),p=mix(e.from,e.to,Math.min(1,u*1.5));
      const front=aim+hand*(-1.60+3.75*u),sweep=hand*(.20+1.68*Math.sin(Math.PI*t));
      ctx.globalAlpha=1-t*t;
      crescent(p,front-sweep,sweep,r,.38,stage===1?.72:1.01,hand*.58,forest,lime);
      crescent(p,front-sweep*1.12,sweep*.78,r*.90,.18,.81,hand*.64,leaf);
      if(t>.22&&t<.66)flash(polar(p,front,r*.86),.7,.31,'#fff8ac',front);
      sparks(p,u,r*.82,leaf,4);
    });
  }
  function kiBurst(p,r){
    v.add(.50,(age,t)=>{
      const grow=1-Math.pow(1-t,4);ctx.globalAlpha=1-t*t;
      glow(p,.5,r*(.55+.5*grow),'rgba(89,242,73,.43)');
      for(let i=0;i<7;i++){
        const a=i*tau/7+.17,w=.35+.11*wobble(i);
        chip(p,a,r*(.19+.61*grow),.43+Math.sin(t*Math.PI)*.41,w*(1-.42*t),iron,leaf,a+t*(i%2?1:-1));
        if(t<.53)paint([proj(p,a-.06,.22,.18),proj(p,a,r*grow,.25),proj(p,a+.065,.48,.16)],'rgba(182,255,109,.7)');
      }
      crescent(p,-1+t,4.50,r*(.20+.70*grow),.11,.13,0,leaf);
      if(t<.44)flash(p,.64,.94*(1-t*1.8),lime,.17);
    });
  }
  function valor(e){
    v.add(.29,(age,t)=>{
      ctx.globalAlpha=(1-t)*.8;
      for(let i=0;i<4;i++){
        const a=angle(e.from,e.to),p=mix(e.from,e.to,t),off=(i-1.5)*.25;
        const back=polar(mix(e.from,e.to,t*.5),a+Math.PI/2,off);
        const tip=polar(p,a+Math.PI/2,off*.55);
        paint([v.point(back,.25+i*.18),v.point(tip,.35+i*.18)],null,i%2?leaf:lime,stroke(p)*(i%2?2:1),false);
      }
    });
  }
  function shieldPlates(h,state){
    const orbit=state.elapsed*1.4,remaining=clamp((h.shields.rivenE.until-state.elapsed)/.20);
    ctx.globalAlpha=.82*remaining;
    for(let i=0;i<6;i++){
      const a=orbit+i*tau/6,p=proj(h,a,.76,1.18),left=proj(h,a-.31,.80,.96),bottom=proj(h,a,.86,.48),right=proj(h,a+.31,.80,.96);
      paint([p,left,bottom,right],i%2?'rgba(40,106,60,.42)':'rgba(81,139,52,.46)',i%2?leaf:lime,stroke(h));
      paint([left,p,right],null,'#d6eda2',stroke(h),false);
    }
  }
  function reforge(e){
    v.add(.54,(age,t,state)=>{
      const h=state.heroes.riven||e.to,a=v.arena.facing?.('riven');
      const dir=a?Math.atan2(a.z,a.x):angle(e.from,e.to);
      for(let i=0;i<6;i++){
        const theta=i*tau/6+.3,grip=v.arena.weaponPoint?.('riven',.20+i*.14)||polar(h,dir+.56,.5);
        const height=grip.height??1.45;
        chip(grip,theta,(1-t)*(1-t)*1.65,height*(.45+.55*t),.16*(1-t*.48),forest,lime,theta+t*2);
      }
      if(t>.28){const tip=v.arena.weaponPoint?.('riven',.88)||h;ctx.globalAlpha=1-t;flash(tip,tip.height??1.55,.70,'#e2ffb1',-.72);}
    });
  }
  function windSlash(e){
    const from=e.from,to=e.to,reach=length(from,to),a=angle(from,to),life=reach/e.speed;
    v.add(life,(age,t)=>{
      const d=age*e.speed,p=polar(from,a,d),spread=.42+(.37*d),dir=a+Math.PI/2;
      ctx.globalAlpha=Math.min(1,t*14+.35,1+(1-t)*5-.14);
      glow(p,.84,spread*1.13,'rgba(111,238,42,.34)');
      for(let i=-2;i<=2;i++){
        const k=i/2;
        const tip=polar(polar(p,dir,k*spread),a,-Math.abs(k)*spread*.50);
        const tail=polar(polar(p,dir,k*spread*.78),a,-Math.min(d,.6+1.9*t));
        const front=v.point(tip,.95-.17*Math.abs(k)),back=v.point(tail,.67);
        const gradient=ctx.createLinearGradient(back.x,back.y,front.x,front.y);
        gradient.addColorStop(0,'rgba(117,213,41,0)');gradient.addColorStop(.70,'rgba(157,242,49,.52)');gradient.addColorStop(1,lime);
        paint([back,proj(tip,dir,.03,.99),front,proj(tip,dir,-.09,.86)],gradient);
      }
      for(let layer=0;layer<3;layer++){
        const outer=[],inner=[];
        for(let i=-9;i<=9;i++){
          const k=i/9,lateral=k*spread;
          const pos=polar(polar(p,dir,lateral),a,-k*k*spread*.53-layer*.16);
          const h=.86+Math.abs(k)*.26;
          outer.push(v.point(pos,h));
          inner.push(proj(pos,a+Math.PI,(1-k*k)*(.20+.05*layer),h-.14*(1-k*k)));
        }
        paint([...outer,...inner.reverse()],layer===0?lime:layer===1?forest:leaf,layer===1?'#334b29':null,stroke(p));
      }
    });
  }

  function shuriken(e){
    const life=length(e.from,e.to)/e.speed,a=angle(e.from,e.to);
    v.add(life,(age,t)=>{
      const p=mix(e.from,e.to,t),tail=mix(e.from,e.to,Math.max(0,t-.20));
      const base=v.point(p,.98),r=Math.max(3.5*v.scale(),v.px(p,.70)),turn=a+age*21;
      paint([proj(tail,a+1.58,.16,.92),proj(p,a+1.58,.36,.98),proj(p,a-1.58,.30,.98),v.point(tail,.88)],'rgba(108,14,38,.67)');
      for(let n=0;n<3;n++){
        const dir=turn+n*tau/3,blade=(rad,theta)=>({x:base.x+Math.cos(dir+theta)*r*rad,y:base.y+Math.sin(dir+theta)*r*rad*.7});
        paint([blade(.15,-1.06),blade(.66,-.90),blade(1.24,-.33),blade(.63,-.14),blade(.30,.52)],ink,metal,stroke(p));
        paint([blade(.30,-.72),blade(.86,-.50),blade(.37,-.16)],red);
      }
      flash(p,.99,.18,'#efd9bc',turn);
    });
  }
  function smoke(p,t,r,turn=0){
    const c=v.point(p,.63),size=Math.max(2,v.px(p,r));
    for(let i=0;i<7;i++){
      const a=i*2.40+turn+.8*t,along=(.32+.62*t)*size;
      const x=c.x+Math.cos(a)*along,y=c.y+Math.sin(a)*along*.60-t*size*.76;
      const radius=size*(.37+.11*wobble(i))*(1-.38*t);
      const g=ctx.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,'rgba(11,8,16,.87)');g.addColorStop(.53,'rgba(33,16,33,.63)');g.addColorStop(1,'rgba(27,12,23,0)');
      ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
  }
  function shadowMove(e,swap){
    const a=angle(e.from,e.to),d=length(e.from,e.to),flight=swap?.23:Math.max(.08,d/30),life=flight+.18;
    v.add(life,(age,t)=>{
      const u=clamp(age/flight),head=mix(e.from,e.to,u),tail=mix(e.from,e.to,Math.max(0,u-.66));
      ctx.globalAlpha=1-t*.7;
      paint([proj(tail,a+1.57,.08,.48),proj(head,a+1.57,.38,.85),proj(head,a-1.57,.42,.45),proj(tail,a-1.57,.10,.55)],'rgba(19,10,26,.84)');
      smoke(head,t,.85+.18*t);
      if(swap){smoke(mix(e.to,e.from,u),t,.85,3);smoke(e.from,t,.62);}
      if(u>.5)crescent(e.to,a,4.6,Math.max(.12,u*.65),.13,.10,0,blood);
    });
  }
  function shadowSpin(p){
    v.add(.38,(age,t)=>{
      const d=1-Math.pow(1-t,4),r=1.65+1.34*d;
      ctx.globalAlpha=1-t*t;
      for(let i=0;i<2;i++){
        const a=i*Math.PI+t*6.4;
        crescent(p,a,2.7,r,.54,.63,.38,ink,'#5d1b2a');
        crescent(p,a+.12,2.22,r-.04,.29,.69,.33,blood);
        crescent(p,a+1.4,.69,r-.04,.10,.74,.13,red);
      }
      if(t>.42)for(let i=0;i<7;i++)chip(p,i*tau/7+t,r*(.87+.10*wobble(i)),.53-.28*t,.15*(1-t),ink,blood,i);
    });
  }
  function markX(p,secondsLeft){
    const age=3-secondsLeft,close=clamp((.6-secondsLeft)/.6);
    const pulse=.78+.22*Math.sin(age*11),c=v.point(p,1.15);
    const r=Math.max(4*v.scale(),v.px(p,1.0+close*.12))*(1+Math.max(0,.42-age));
    for(let i=0;i<4;i++){
      const a=Math.PI*(.25+i*.5),dx=Math.cos(a),dy=Math.sin(a),start=r*(.25-.2*close),end=r*(1.05-close*.18);
      const dot=(f,side)=>({x:c.x+dx*f-dy*side,y:c.y+dy*f+dx*side});
      paint([dot(start,0),dot(end,-r*.15),dot(end+r*.13,0),dot(start+r*.35,r*.105)],ink);
      paint([dot(start,0),dot(end-r*.12,-r*.06),dot(end-r*.05,r*.026)],pulse>.84?red:blood);
    }
    if(close>0)flash(p,1.15,.10+.27*close,'#ff8064',Math.PI*.25);
  }
  function deathBurst(p){
    v.add(.45,(age,t)=>{
      ctx.globalAlpha=1-t*t;
      smoke(p,t,1.36,.3);
      for(let i=0;i<6;i++){
        const dir=i*tau/6+.22,extent=.55+1.55*t;
        const mid=proj(p,dir,extent*.40,.76),tip=proj(p,dir,extent,1.04+.44*wobble(i));
        paint([mid,tip,proj(p,dir+.30,extent*.45,.65)],i%2?blood:ink,i%2?red:'#6a2f3b',stroke(p));
      }
      if(t<.54)flash(p,.96,1.05*(1-t),t<.20?'#ffdc99':red,-.45);
    });
  }
  function event(e){
    if(e.hero==='riven'){
      if(e.type==='basic'&&e.runic){v.add(.22,(age,t)=>{ctx.globalAlpha=1-t;flash(e.to,1,.52, lime,.30);});return;}
      if(e.type==='bladeSlash'){v.add(.24,(age,t)=>{ctx.globalAlpha=1-t;sparks(e.point,t,1.25,leaf);flash(e.point,.9,.44*(1-t),lime);});return;}
      if(e.type==='bladeLand'){v.add(.38,(age,t)=>{
        ctx.globalAlpha=1-t*t;groundBreak(e.point,t,e.radius);
        if(t<.50)flash(e.point,.15,.88*(1-t),lime,.42);
      });return;}
      if(e.type==='bladeWind'){windSlash(e);return;}
      if(e.type!=='skill')return;
      if(e.slot==='Q')wings(e);
      if(e.slot==='W')kiBurst(e.point,e.radius);
      if(e.slot==='E')valor(e);
      if(e.slot==='R'&&e.stage===1)reforge(e);
      if(e.slot==='R'&&e.stage===2)v.add(e.windup||.24,(age,t)=>{
        const p=v.arena.weaponPoint?.('riven',.82)||e.from;
        glow(p,p.height??1.35,.38+.41*t,'rgba(174,255,60,.60)',.86);
      });
    }else if(e.hero==='zed'){
      if(e.type==='bladeMissile')shuriken(e);
      if(e.type==='bladeHit')v.add(.21,(age,t)=>{ctx.globalAlpha=1-t;flash(e.point,.91,.44*(1-t),red,angle(e.from,e.to));});
      if(e.type==='bladeArrival')v.add(.32,(age,t)=>{ctx.globalAlpha=1-t;smoke(e.to,t,1);markX(e.point,3);});
      if(e.type==='impact'&&e.slot==='R'){deathBurst(e.point);return;}
      if(e.type==='basic'&&e.contempt)v.add(.24,(age,t)=>{ctx.globalAlpha=1-t;flash(e.to,.90,.75*(1-t),red,.12);});
      if(e.type!=='skill')return;
      if(e.slot==='W')shadowMove(e,e.stage===2);
      if(e.slot==='E'){shadowSpin(e.from);for(const echo of e.echoes||[])shadowSpin(echo.from);}
      if(e.slot==='R'&&e.stage===2)shadowMove(e,true);
      else if(e.slot==='R')v.add(.60,(age,t,state)=>{
        const m=state.mobs.find(m=>m.id===e.targetId&&m.hp>0),p=m?(m.world||v.arena.at(m.s,m.lat)):e.to;
        smoke(e.from,t,1.15);markX(p,3);
        for(let i=0;i<3;i++){
          const ghost=polar(p,i*tau/3+.30,2.2*(1-t)+.16);
          if(t>.29)smoke(ghost,1-t,.75,i);
        }
      });
    }
  }
  function draw(state){
    ctx.save();
    const h=state.heroes.riven;
    if(h&&!h.respawn){
      if(h.shields?.rivenE)shieldPlates(h,state);
      if(h.exileUntil>state.elapsed){
        ctx.globalAlpha=.48+.22*Math.sin(state.elapsed*6);
        const bladeBase=v.arena.weaponPoint?.('riven',.30),bladeTip=v.arena.weaponPoint?.('riven',.95);
        if(bladeBase&&bladeTip)paint([v.point(bladeBase,bladeBase.height),v.point(bladeTip,bladeTip.height)],null,lime,stroke(h),false);
        for(let i=0;i<3;i++){
          const t=(state.elapsed*.85+i/3)%1,p=v.arena.weaponPoint?.('riven',t)||polar(h,.60+i*2.3,.56);
          flash(p,p.height??(.35+t*1.32),.15*(1-Math.abs(t-.5)),lime,.63);
        }
      }
    }
    ctx.globalAlpha=1;
    if(state.heroes.zed)for(const mob of state.mobs){
      if(mob.hp>0&&mob.zedMark&&mob.deathMark>0)markX(mob.world||v.arena.at(mob.s,mob.lat),mob.deathMark);
    }
    ctx.restore();
  }
  return {event,draw};
}
