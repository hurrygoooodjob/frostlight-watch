// All positions come from the spell simulation, including blocked arrows and returning shields.
function makeRangedSpellFx(v){
  const c=v.ctx, tau=2*Math.PI, clamp=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const prism=['#fff2a3','#b9fbec','#b5bcff','#f4a6ea','#fff5b0'];
  function size(w,n){return Math.max(.5,v.px(w,n));}
  function stroke(a,b,color,width){
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function halo(x,y,r,color){
    if(r<=.2)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function star(x,y,r,color){
    c.beginPath();for(let i=0;i<8;i++){
      const a=i*Math.PI/4,k=i%2?.16:1,xx=x+Math.cos(a)*r*k,yy=y+Math.sin(a)*r*k;
      if(i)c.lineTo(xx,yy);else c.moveTo(xx,yy);
    }c.closePath();c.fillStyle=color;c.fill();
  }
  function ellipse(x,y,rx,ry,color,width=1){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function beamSpace(a,b,fa,fb,paint){
    const p=v.point(a,fa),q=v.point(b,fb),dx=q.x-p.x,dy=q.y-p.y,l=Math.hypot(dx,dy);
    if(l<.1)return;
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx));paint(l);c.restore();
  }
  function luxBeam(e,paint){
    const sample=v.arena.weaponPoint?.('lux',1);
    const tip=sample&&Number.isFinite(sample.height)?sample:{...e.from,height:1.55};
    // Recover the simulation's fixed aim within the first few world units.
    const joint=mix(e.from,e.to,.07),height=1.55+(1-1.55)*.07;
    beamSpace(tip,joint,tip.height,height,paint);
    beamSpace(joint,e.to,height,1,paint);
    return v.point(tip,tip.height);
  }
  function sparkHit(p,n,colors,wide=false){
    v.add(wide?.45:.31,(age,t)=>{
      const f=v.point(p,.95),r=size(p,n);c.globalAlpha=(1-t)**1.4;
      halo(f.x,f.y,r*(.5+t),colors[0]);
      for(let i=0;i<(wide?14:7);i++){
        const a=tau*i/(wide?14:7)+i*.37,d=r*t*(.6+(i%4)*.15);
        const x=f.x+Math.cos(a)*d,y=f.y+Math.sin(a)*d*.72-t*r*.24;
        star(x,y,Math.max(.55,r*(.18-.10*t)/(1+i%3)),colors[i%colors.length]);
      }
    });
  }
  function mote(p,time,n=.38){
    const q=v.point(p,1.05),r=size(p,n);
    halo(q.x,q.y,r*2,'rgba(170,118,255,.83)');halo(q.x,q.y,r,'#b5f6ff');
    star(q.x,q.y,r*(.85+.15*Math.sin(time*14)),'#fffef7');
  }
  function arrow(p,from,to,len,thick,kind,phase=0){
    const f=v.point(p,1.24),s=v.point(from,1.24),g=v.point(to,1.24),l=size(p,len),w=size(p,thick);
    const ang=Math.atan2(g.y-s.y,g.x-s.x);
    c.save();c.translate(f.x,f.y);c.rotate(ang);
    const big=kind==='crystal',tail=c.createLinearGradient(-l*(big?1.8:1.4),0,l*.24,0);
    tail.addColorStop(0,'rgba(85,143,255,0)');tail.addColorStop(.58,big?'rgba(83,147,255,.62)':'rgba(93,200,255,.43)');tail.addColorStop(1,'#c2f6ff');
    c.fillStyle=tail;c.beginPath();c.moveTo(-l*(big?1.8:1.4),0);c.quadraticCurveTo(-l*.75,-w*(big?1.03:.53),l*.18,0);c.quadraticCurveTo(-l*.8,w*(big?1.2:.5),-l*(big?1.8:1.4),0);c.fill();
    if(big){
      halo(-l*.25,0,l*.74,'rgba(101,130,255,.58)');
      const tip=l*.27,back=-l*.7;
      for(const sign of [-1,1]){
        c.beginPath();c.moveTo(tip,0);c.lineTo(-l*.30,sign*w*.78);c.lineTo(back,sign*w*.40);c.lineTo(-l*.46,0);c.closePath();
        c.fillStyle=sign<0?'#d2faff':'#519be6';c.fill();
        c.beginPath();c.moveTo(tip,0);c.lineTo(-l*.46,0);c.lineTo(-l*.28,sign*w*.47);c.closePath();c.fillStyle=sign<0?'#9bdeff':'#c1fbff';c.fill();
        for(let i=0;i<3;i++){const x=-l*(.45+i*.22),y=sign*w*(.55+.19*Math.sin(phase*13+i));stroke({x,y},{x:x-l*.38,y:y+sign*w*.3},'rgba(160,212,255,.58)',Math.max(.6,w*.095));}
      }
      stroke({x:-l*.61,y:0},{x:tip,y:0},'#f0fdff',Math.max(1,w*.10));
    }else{
      stroke({x:-l*.75,y:0},{x:l*.12,y:0},'#d5f9ff',Math.max(.7,w*.48));
      c.beginPath();c.moveTo(l*.22,0);c.lineTo(-l*.08,-w*.68);c.lineTo(-l*.01,0);c.lineTo(-l*.08,w*.68);c.closePath();c.fillStyle='#97ddff';c.fill();
    }
    c.restore();
  }
  function hawk(f,clock){
    const p=v.point(f.p,2.2),a=v.point(f.from,2.2),b=v.point(f.goal,2.2),r=size(f.p,.81);
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));const flap=.85+.24*Math.sin(clock*19);
    halo(0,0,r*2,'rgba(122,191,255,.48)');
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(r*.53,0);c.quadraticCurveTo(-r*.2,s*r*.38,-r*.86,s*r*1.36*flap);
      c.lineTo(-r*.63,s*r*.62*flap);c.lineTo(-r*1.04,s*r*.85*flap);c.lineTo(-r*.57,s*r*.26);c.lineTo(-r*.85,s*r*.23);c.closePath();c.fillStyle='rgba(188,224,255,.9)';c.fill();
    }
    stroke({x:-r*.8,y:0},{x:r*.62,y:0},'#eff9ff',r*.2);c.restore();
  }
  function binding(m,world,t){
    const p=v.point(world,.12),q=v.point(world,1.62),r=size(world,.73),alpha=clamp((m.lightBindUntil-t)*5);
    c.save();c.globalAlpha=alpha;
    for(const [i,o] of [p,q].entries()){
      const g=c.createLinearGradient(o.x-r,o.y,o.x+r,o.y);for(let j=0;j<prism.length;j++)g.addColorStop(j/4,prism[(j+Math.floor(t*5)+i)%prism.length]);
      ellipse(o.x,o.y,r*(i?1:.85),r*.47,g,Math.max(1,size(world,.10)));
    }
    for(let j=0;j<5;j++){const a=t*2+j*tau/5,x=Math.cos(a)*r,y=Math.sin(a)*r*.4;stroke({x:p.x+x*.85,y:p.y+y},{x:q.x+x,y:q.y+y},'rgba(225,206,255,.45)',Math.max(.5,r*.065));}
    c.restore();
  }
  function protectiveShell(h,t){
    const left=Math.max(h.shields?.['luxW-out']?.until||0,h.shields?.['luxW-back']?.until||0)-t;
    if(left<=0)return;
    const p=v.point(h,1.15),r=size(h,.86);c.save();c.globalAlpha=clamp(left*3);
    const g=c.createRadialGradient(p.x,p.y,r*.54,p.x,p.y,r*1.09);g.addColorStop(0,'rgba(255,219,127,0)');g.addColorStop(.84,'rgba(255,199,76,.22)');g.addColorStop(1,'rgba(255,230,131,.63)');
    c.fillStyle=g;c.beginPath();c.ellipse(p.x,p.y,r,r*1.12,0,0,tau);c.fill();
    c.beginPath();c.ellipse(p.x,p.y,r,r*1.12,0,t*.75,t*.75+3.9);c.strokeStyle='#ffe89d';c.lineWidth=Math.max(.7,r*.075);c.stroke();c.restore();
  }
  function singularity(z,t){
    if(!z.arrived){
      const phase=clamp((t-z.launched)/(z.lands-z.launched)),w=mix(z.from,z.p,phase);mote(w,t,.43);return;
    }
    const p=v.point(z.p,.05),r=size(z.p,z.radius),s=clamp((t-z.lands)*4);
    c.save();c.globalAlpha=s;
    c.save();c.translate(p.x,p.y);c.scale(1,.60);const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,'rgba(196,245,196,.65)');g.addColorStop(.35,'rgba(117,230,206,.30)');g.addColorStop(1,'rgba(99,127,241,.06)');c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
    c.setLineDash([Math.max(.75,r*.033),Math.max(.8,r*.059)]);c.lineDashOffset=-t*r*.12;ellipse(0,0,r,r,'#96adfc',Math.max(.85,r*.038));c.restore();
    for(let i=0;i<6;i++){const a=t*(.85+i*.03)+i*tau/6;star(p.x+Math.cos(a)*r*.5,p.y+Math.sin(a)*r*.28,r*.065,prism[i%5]);}
    halo(p.x,p.y,r*.43,'rgba(244,255,198,.68)');c.restore();
  }
  function laserCharge(e){
    const duration=e.windup||1;
    v.add(duration,(age,t)=>{
      const r=size(e.from,.9);
      const p=luxBeam(e,l=>{
        const gap=r*(.91-.72*t);
        for(const sign of [-1,1])stroke({x:0,y:sign*gap},{x:l,y:sign*gap},'rgba(167,239,217,'+(.2+.42*t)+')',Math.max(.7,r*.055));
        stroke({x:0,y:0},{x:l,y:0},'rgba(255,158,80,'+(.47+.50*t)+')',Math.max(1,r*(.07+.12*t)));
      });
      halo(p.x,p.y,r*(1.0+1.4*t),'rgba(166,248,157,.68)');star(p.x,p.y,r*(.45+1.12*t),'#fff8bf');
      for(let k=0;k<6;k++){const a=k*tau/6+age*2,d=r*2.6*(1-t);star(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d*.65,r*.15,prism[k%5]);}
    });
  }
  function laserFire(e){
    v.add(.39,(age,t)=>{
      const r=size(e.from,.98),envelope=(1-t)**.82;c.globalAlpha=envelope;
      const p=luxBeam(e,l=>{
        const w=r*(1.35+Math.sin(t*Math.PI)*.35)*envelope+.2;
        const g=c.createLinearGradient(0,-w,0,w);
        for(const [n,k] of [[0,'rgba(103,226,215,0)'],[.13,'#afe979'],[.28,'#ffcf55'],[.42,'#fff3a1'],[.50,'#ffffff'],[.61,'#ffffef'],[.78,'#ffe56a'],[.9,'#c5f77c'],[1,'rgba(98,225,225,0)']])g.addColorStop(n,k);
        c.fillStyle=g;c.fillRect(0,-w,l,2*w);c.fillStyle='#ffffef';c.fillRect(0,-w*.23,l,w*.46);
      });
      halo(p.x,p.y,r*3.6,'rgba(228,255,142,.9)');star(p.x,p.y,r*2.0,'#fffde0');
    });
  }
  function event(e){
    if(e.hero!=='lux'&&e.hero!=='ashe')return;
    if(e.type==='lightProc'){sparkHit(e.point,1.45,['#fff191','#e8b8ed','#cefbd8'],true);return;}
    if(e.type==='basic'){
      const lux=e.hero==='lux',flurry=e.flurry||e.flurryIndex;
      v.add(flurry?.14:.19,(age,t)=>{
        const w=mix(e.from,e.to,t);
        if(lux){const p=v.point(w,1.1),q=v.point(mix(e.from,e.to,Math.max(0,t-.3)),1.1);stroke(q,p,'#d4ffc4',Math.max(1,size(w,.10)));star(p.x,p.y,size(w,.29),'#fff5b8');}
        else arrow(w,e.from,e.to,flurry?1.3:.87,flurry?.20:.10,'thin');
      });return;
    }
    if(e.type==='skill'){
      if(e.hero==='lux'&&e.slot==='R'){laserCharge(e);return;}
      if(e.hero==='lux'&&e.slot==='E'&&e.stage===2)return;
      const start=e.from;
      v.add(e.windup||(e.slot==='Q'&&e.hero==='ashe'?.43:.19),(age,t)=>{
        const p=v.point(start,1.4),r=size(start,(e.slot==='R'?1.18:.72)*(1-t*.58));c.globalAlpha=1-t;
        if(e.hero==='lux'){
          const color=e.slot==='Q'?'#ffdb73':e.slot==='W'?'#b4faf8':'#c6a8ff';halo(p.x,p.y,r*1.7,color);star(p.x,p.y,r,'#fffbed');
        }else{
          halo(p.x,p.y,r*1.85,'rgba(105,187,255,.7)');c.beginPath();c.arc(p.x,p.y,r,-1.45,1.45);c.strokeStyle='#b8edff';c.lineWidth=Math.max(.8,r*.14);c.stroke();
        }
      });return;
    }
    if(e.type!=='impact')return;
    if(e.hero==='lux'){
      if(e.slot==='R'){laserFire(e);return;}
      if(e.slot==='E'){
        v.add(.4,(age,t)=>{const p=v.point(e.point,.12),r=size(e.point,e.radius);c.globalAlpha=(1-t)**1.28;halo(p.x,p.y,r*(.28+1.15*t),'#fff4c5');ellipse(p.x,p.y,r*(.30+t*.94),r*(.18+t*.55),'#ffedb8',Math.max(.8,r*.1*(1-t)));});
      }
      sparkHit(e.point,e.slot==='E'?2.8:.95,e.slot==='W'?['#ffe89c','#d8fffd']:prism,e.slot==='E');
    }else if(e.slot==='R'){
      v.add(.48,(age,t)=>{
        const p=v.point(e.point,.68),r=size(e.point,e.radius*.98);c.globalAlpha=1-t;
        halo(p.x,p.y,r*(.68+t*.75),'rgba(152,215,255,.88)');
        for(let k=0;k<13;k++){const a=k*2.4,d=r*(.1+(.65+(k%3)*.21)*t),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d*.62-r*Math.sin(t*Math.PI)*.22;c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(r*.16,0);c.lineTo(-r*.09,-r*.045);c.lineTo(-r*.06,r*.05);c.closePath();c.fillStyle=k%2?'#d9faff':'#79bcff';c.fill();c.restore();}
      });
    }else if(e.slot==='W')sparkHit(e.point,.77,['#e6f9ff','#80c9f5']);
  }
  function draw(state){
    const t=state.elapsed;
    for(const h of Object.values(state.heroes)){
      protectiveShell(h,t);
      if(h.id==='lux'){
        const w=h.prism;
        if(w){
          const end=w.returning?h:w.goal,p=v.point(w.p,1.12),a=v.point(w.returning?w.goal:w.from,1.12),b=v.point(end,1.12),angle=Math.atan2(b.y-a.y,b.x-a.x),r=size(w.p,.63);
          c.save();c.translate(p.x,p.y);c.rotate(angle);halo(0,0,r*1.4,'#88dfec');c.rotate(t*11);stroke({x:-r*.83,y:0},{x:r*.83,y:0},'#fffde6',Math.max(1,r*.18));star(-r*.8,0,r*.40,'#bafff2');star(r*.8,0,r*.40,'#fff0b5');c.restore();
        }
        if(h.luxZone)singularity(h.luxZone,t);
      }else if(h.id==='ashe'){
        if(h.focus>0){const p=v.point(h,1.3),r=size(h,.71);halo(p.x,p.y,r*1.6,'rgba(70,155,255,.4)');}
        for(const f of h.hawkFlights||[])hawk(f,t);
        for(const a of h.scoutAreas||[]){
          const p=v.point(a.p,.06),r=size(a.p,a.radius),age=t-a.start;c.save();c.globalAlpha=clamp((a.until-t)*2)*clamp(age*6);
          for(let i=0;i<3;i++){const phase=(age*.9+i/3)%1;const k=(.2+phase*.8)*r;ellipse(p.x,p.y,k,k*.57,'rgba(161,201,246,'+((1-phase)*.43)+')',Math.max(.7,r*.018));}
          for(let i=0;i<6;i++){const x=p.x+Math.cos(i*2.4)*r*.64,y=p.y+Math.sin(i*2.4)*r*.27;halo(x,y-r*.27,r*.30,'rgba(180,212,255,.17)');star(x,y-r*.28,r*.04,'#bdd9e3');}c.restore();
        }
      }
      for(const f of h.spellFlights||[]){
        if(h.id==='ashe')arrow(f.p,f.from,f.to,f.slot==='R'?2.95:.96,f.slot==='R'?.67:.13,f.slot==='R'?'crystal':'thin',t);
        else{const p=v.point(f.p,1.05),a=v.point(f.from,1.05),b=v.point(f.to,1.05),r=size(f.p,.54);c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));halo(-r*.4,0,r*1.8,'rgba(250,211,116,.7)');stroke({x:-r*2.2,y:0},{x:0,y:0},'#f4d894',Math.max(1,r*.4));star(0,0,r,'#fff9e0');c.restore();}
      }
    }
    for(const m of state.mobs){
      if(m.hp<=0)continue;
      const w=m.world||v.arena.at(m.s,m.lat);
      if(m.lightBindUntil>t)binding(m,w,t);
      if(m.lightUntil>t){const p=v.point(w,1.6),r=size(w,.31);halo(p.x,p.y,r*1.6,'rgba(255,202,111,.65)');for(let i=0;i<4;i++){const a=i*Math.PI*.5+t*2;star(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r*.55,r*.35,prism[i]);}}
      if(m.frostUntil>t){const p=v.point(w,.37),r=size(w,.6);halo(p.x,p.y,r*1.48,m.frozen>0?'rgba(131,210,255,.78)':'rgba(115,187,241,.27)');
        if(m.frozen>0){const top=v.point(w,1.76);c.save();c.translate(top.x,top.y);c.rotate(t*3);ellipse(0,0,r*.57,r*.27,'#dda8ff',Math.max(1,r*.14));c.restore();}
      }
    }
  }
  return {event,draw};
}
