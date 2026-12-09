// Reproject every frame so the combat clock, moving targets and camera stay in register.
function makeFighterSpellFx(v) {
  const {ctx,point,arena}=v,TAU=Math.PI*2;
  const white='#f4ffff',ice='#a5e8fa',blue='#6aaedf',teal='#50dcd3',gold='#ffcf63',ember='#e97226';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const shift=(p,x,z)=>({x:p.x+x,z:p.z+z});
  const angle=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
  const along=(p,a,r)=>shift(p,Math.cos(a)*r,Math.sin(a)*r);
  const mobPos=m=>m.world||arena.at(m.s,m.lat);
  const size=(p,r)=>Math.max(.6,v.px(p,r));
  function stroke(points,color,width,alpha=1){
    if(points.length<2||alpha<=0)return;
    ctx.save();ctx.globalAlpha*=clamp(alpha);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
    ctx.stroke();ctx.restore();
  }
  function trace(fn,n=16){return Array.from({length:n+1},(_,i)=>fn(i/n));}
  function orbit(p,r,h,offset=0,sweep=TAU){
    return trace(t=>point(along(p,offset+t*sweep,r),h),Math.max(7,Math.ceil(24*sweep/TAU)));
  }
  function alongBlade(from,to,extent,width,color,alpha=1,height=1.1){
    const tip=point(mix(from,to,extent),height),base=point(from,height);
    const dx=tip.x-base.x,dy=tip.y-base.y,len=Math.hypot(dx,dy);
    if(len<.2)return;const norm={x:-dy/len*width,y:dx/len*width};
    ctx.save();ctx.globalAlpha*=clamp(alpha);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(base.x,base.y);
    ctx.lineTo(base.x+dx*.45+norm.x,base.y+dy*.45+norm.y);ctx.lineTo(tip.x,tip.y);
    ctx.lineTo(base.x+dx*.40-norm.x*.65,base.y+dy*.40-norm.y*.65);ctx.closePath();ctx.fill();ctx.restore();
  }
  function burst(p,h,color,t,r,seed=0){
    const center=point(p,h),radius=size(p,r);
    for(let j=0;j<8;j++){
      const a=seed+j*2.40,L=radius*(.67+.33*Math.sin(j*1.91+seed));
      const start=(.05+.9*t)*L,end=(.42+t*.72)*L,dx=Math.cos(a),dy=Math.sin(a);
      stroke([{x:center.x+start*dx,y:center.y+start*dy},{x:center.x+end*dx,y:center.y+end*dy}],j%3?color:white,size(p,j%3?.075:.12),1-t);
    }
  }
  function wake(a,b,kind,duration=.25){
    const dir=angle(a,b),orth=dir+Math.PI/2;
    v.add(duration,(_,t)=>{
      for(let i=-1;i<=1;i++){
        const line=trace(k=>{const f=t*.40+k*(1-t*.45),bend=Math.sin(k*Math.PI)*i*.31;
          return point(along(mix(a,b,f),orth,bend),.78+Math.sin(k*Math.PI)*.25);},11);
        stroke(line,i===0?kind:ice,size(a,i===0?.18:.065),.76*(1-t));
      }
    });
  }
  function leeSkill(e) {
    if(e.slot==='Q'&&e.stage!==2){
      const dir=angle(e.from,e.to);
      v.add(e.duration+.1,(_,t)=>{
        if(!e.flight?.live)return;
        const p=e.flight.p,head=along(p,dir,.18),tail=along(p,dir,-1.50);
        alongBlade(tail,head,1,size(p,.27),teal,.83);alongBlade(along(p,dir,-.95),head,1,size(p,.12),white,.95);
        for(let i=0;i<2;i++){const cp=point(along(p,dir,-i*.48),1.06),r=size(p,.30-i*.045);
          const spiral=trace(k=>({x:cp.x+r*Math.cos(k*5.5+t*9),y:cp.y+r*.65*Math.sin(k*5.5+t*9)}),14);
          stroke(spiral,i?teal:white,size(p,.055),.92);}
      });return;
    }
    if(e.slot==='Q'){
      wake(e.from,e.to,teal,.26);v.add(.34,(_,t)=>burst(e.point,1,teal,t,1.35));return;
    }
    if(e.slot==='W'){
      if(e.stage!==2&&e.allyId!=='lee')wake(e.from,e.to,teal);
      v.add(.48,(_,t,state)=>{const h=state.heroes.lee;if(!h)return;
        const col=e.stage===2?ember:teal;
        for(let i=0;i<2;i++)stroke(orbit(h,.5+t*.45,.36+t*.48,i*Math.PI+t*4,2.55),col,size(h,.10),1-t);
      });return;
    }
    if(e.slot==='E'&&e.stage!==2){
      v.add(.48,(_,t)=>{const f=1-Math.pow(1-t,2),r=.25+f*(e.radius-.25),p=e.point;
        for(let i=0;i<8;i++){
          const a=i*TAU/8+.11;
          stroke(orbit(p,r,.085,a,.57),i%2?ember:gold,size(p,i%2?.13:.085),.85*(1-t));
          const end=along(p,a,.62+e.radius*.76),kink=along(along(p,a,1.15),a+1.57,.20);
          stroke([point(along(p,a,.38),.07),point(kink,.07),point(mix(kink,end,f),.07)],'#8d431c',size(p,.1),1-t);
        }
        burst(p,.18,gold,t,1.48);
      });return;
    }
    if(e.slot==='E'){
      v.add(.44,(_,t,state)=>{for(const target of e.targets||[]){
        const m=state.mobs.find(u=>u.id===target.id),p=m?mobPos(m):target.point;
        for(let i=0;i<3;i++){const ring=trace(k=>point(along(p,TAU*i/3+k*1.4+t,.49*(1-k*.5)),.08+(1-k)*.95+t*.32),8);
          stroke(ring,i?ember:gold,size(p,.075),1-t);}
      }});return;
    }
  }
  function kick(e){
    const p=e.contact,heading=angle(e.from,p);
    v.add(.36,(_,t)=>{
      const sweep=trace(k=>{const a=heading-1.45+k*1.75;return point(along(p,a,.62+t*.48),.5+1.05*Math.sin(k*Math.PI));},14);
      stroke(sweep,ember,size(p,.23),1-t);stroke(sweep,gold,size(p,.08),1-t);
      burst(p,.92,ember,t,1.75,heading);
    });
    v.add(.82,(_,t,state)=>{
      const m=state.mobs.find(u=>u.id===e.targetId);if(!m||!m.airborne||m.suspendedUntil>state.elapsed)return;
      const p=mobPos(m),h=arena.mobLift?.(m.id)||.5;
      for(let i=-1;i<=1;i++){
        const to=along(p,heading+Math.PI/2,i*.22),from=along(to,heading,-.85-i*.13);
        stroke([point(from,h+.7),point(to,h+.76)],i?ember:gold,size(p,.06),.75*(1-t));
      }
    });
  }
  function funnel(p,t,age){
    for(let j=0;j<3;j++){
      const spiral=trace(k=>{
        const h=.1+k*(2.85-.25*j),a=k*7.4-age*17+j*TAU/3;
        return point(along(p,a,.23+.98*k),h);
      },29);
      stroke(spiral,j===1?blue:ice,size(p,.18-j*.03),.68);
      if(j===0)stroke(spiral,white,size(p,.055),.9);
    }
    stroke(orbit(p,.57+Math.sin(age*16)*.10,.12),ice,size(p,.055),.53);
  }
  function wall(e){
    const {a,b}=e.wall,heading=angle(e.from,e.point);
    v.add(e.linger,(age,t)=>{
      const spread=clamp(age/.20),fade=Math.min(1,age/.15,(1-t)*10);
      const lo=mix(e.point,a,spread),hi=mix(e.point,b,spread);
      for(let i=0;i<18;i++){
        const f=i/17,osc=age*6+i*.95,foot=mix(lo,hi,f),amp=.60+.40*Math.sin(f*Math.PI);
        const ribbon=trace(k=>{
          const push=Math.sin(k*Math.PI*.9)*.49+(k*k)*(.37*Math.sin(osc)+.1);
          return point(along(foot,heading,push),.1+k*amp*(2.75+.17*Math.sin(osc)));
        },9);
        stroke(ribbon,i%3?ice:white,size(foot,i%3?.20:.39),fade*(.25+.16*Math.cos(osc)));
        if(i%3===0)stroke(ribbon,white,size(foot,.055),fade*.82);
      }
      stroke([point(lo,.08),point(hi,.08)],'#c4a77c',size(lo,.09),fade*.87);
    });
  }
  function yasuoSkill(e) {
    if(e.slot==='Q'&&e.variant==='yasuo-thrust'){
      v.add(.26,(_,t)=>{const f=clamp(t/.30);
        alongBlade(e.from,e.to,f,size(e.from,.25),blue,1-t);
        alongBlade(e.from,e.to,f,size(e.from,.095),white,1-t);
      });return;
    }
    if(e.slot==='Q'&&e.variant==='yasuo-whirlwind'){
      v.add(e.duration+.05,(age,t)=>{if(e.flight?.live)funnel(e.flight.p,t,age);});return;
    }
    if(e.slot==='Q'){
      const wind=e.variant==='yasuo-air-circle',p=e.point;
      v.add(.39,(age,t)=>{
        const a=t*TAU+.35;
        for(let i=0;i<3;i++){
          const r=e.radius*(.72+.08*i),sw=1.6+i*.7;
          const arc=trace(k=>point(along(p,a+k*sw,r*(.92+.08*k)),.51+.46*k),20);
          stroke(arc,i===0?'#41617c':i===1?blue:white,size(p,.05+.075*(2-i)),1-t);
        }
        if(wind)funnel(p,t,age);
      });return;
    }
    if(e.slot==='W'){wall(e);return;}
    if(e.slot==='E'){
      wake(e.from,e.to,'#659eb9',.29);
      v.add(.28,(_,t)=>{const p=e.contact,a=angle(e.from,e.to),c=point(p,.98),line=trace(k=>{
        const s=(k-.5)*size(p,1.33),d=Math.sin(k*Math.PI)*size(p,.16);
        return {x:c.x+s,y:c.y-s*.65-d};},9);
        stroke(line,white,size(p,.085),1-t);burst(p,.84,'#8b5c60',t,.86,a);
      });return;
    }
    wake(e.from,e.to,'#41637b',.18);
    v.add(1,(age,t)=>{
      const p=e.point,c=point(p,1.66),unit=size(p,1);
      for(let i=0;i<5;i++){
        const u=clamp((age-.08-i*.145)/.19);if(u<=0||u>=1)continue;
        const sign=i%2?1:-1,reach=.95+.25*Math.sin(2.1*i),sw=trace(k=>{
          const f=(k*1.45-.72)*reach;
          return {x:c.x+unit*f*sign,y:c.y+unit*(f*(i===3?.38:1.14)-.4*Math.sin(k*Math.PI)+.16*Math.cos(i))};
        },12);
        stroke(sw,'#28465c',unit*.19,1-u);stroke(sw,i%2?white:ice,unit*.085,1-u);
      }
      stroke(orbit(p,1.18+Math.sin(3*t)*.24,.085,t*2,4.7),'#3e5262',size(p,.08),Math.sin(t*Math.PI)*.70);
    });
  }
  function leeStatus(state,h){
    const t=state.elapsed;
    for(const hero of Object.values(state.heroes)){
      const shield=hero.shields?.leeW;
      if(!shield||shield.until<=t||hero.respawn)continue;
      const c=point(hero,1.03),rx=size(hero,.94),ry=Math.abs(point(hero,2.2).y-point(hero,.06).y)/2;
      if(ry<=0)continue;
      ctx.save();const g=ctx.createRadialGradient(c.x,c.y,rx*.22,c.x,c.y,Math.max(rx,ry)*1.12);
      g.addColorStop(0,'rgba(106,239,217,0)');g.addColorStop(.68,'rgba(71,184,173,.08)');g.addColorStop(1,'rgba(147,253,228,.47)');
      ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(c.x,c.y,rx,ry,0,0,TAU);ctx.fill();
      ctx.strokeStyle='#8fe8d8';ctx.lineWidth=size(hero,.055);ctx.stroke();ctx.restore();
      stroke(orbit(hero,.78,.23,t*1.8,3.85),gold,size(hero,.06),.76);
    }
    if(h.leeVampUntil>t){
      for(let i=0;i<2;i++){
        stroke(orbit(h,.57,.31,t*4+i*Math.PI,1.7),i?ember:gold,size(h,.08),.78);
      }
    }
    if(h.recasts.Q){
      const m=state.mobs.find(m=>m.id===h.leeQId);
      if(m){const p=mobPos(m),height=(arena.mobLift?.(m.id)||0)+2.02,c=point(p,height),r=size(p,.32);
        stroke([{x:c.x,y:c.y-r},{x:c.x+r*.68,y:c.y},{x:c.x,y:c.y+r},{x:c.x-r*.68,y:c.y},{x:c.x,y:c.y-r}],teal,size(p,.085));
        stroke(orbit(p,.71,.10,t*2,5.0),teal,size(p,.08),.8);
      }
    }
    for(const m of state.mobs){
      if(!(m.leeSlowUntil>t))continue;const p=mobPos(m);
      const alpha=clamp((m.leeSlowUntil-t)/1.1);
      for(let i=0;i<2;i++)stroke(orbit(p,.44,.14,.45*t+i*Math.PI,1.9),ember,size(p,.085),alpha*.65);
    }
  }
  function event(e){
    if(e.hero!=='lee'&&e.hero!=='yasuo')return;
    if(e.type==='fighterKick'){kick(e);return;}
    if(e.type==='skill'){if(e.hero==='lee')leeSkill(e);else yasuoSkill(e);return;}
    if(e.type!=='impact'||!e.variant)return;
    const p=e.point;
    if(e.variant==='last-impact'){
      v.add(.45,(_,t)=>{
        burst(p,.77,ice,t,2.05);
        for(let i=0;i<2;i++)stroke(orbit(p,.52+1.06*t,.09,i*Math.PI+.32,2.5),'#52687a',size(p,.11),1-t);
      });
    }else{
      const color=e.variant==='kick-collision'?ember:e.variant==='sonic-hit'?teal:ice;
      v.add(.26,(_,t)=>burst(p,.92,color,t,e.variant==='kick-collision'?1.32:.82));
    }
  }
  function draw(state){if(state.heroes.lee)leeStatus(state,state.heroes.lee);}
  return {event,draw};
}
