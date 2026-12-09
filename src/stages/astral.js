// A clockmaker's hilltop observatory, built from the game's own material atlas.
function setAstralStage(K) {
  const brass=C(0xb47e44), brassLight=C(0xe1b773), aged=C(0x7e5940), silver=C(0xadc6d9);
  const ink=C(0x29334c), slate=C(0x465976), limestone=C(0x9dacc4);
  const azurite=C(0x227d92), violet=C(0x6b53a5), blue=C(0x6bd3f2), star=C(0xffe4a3);
  const details=[];
  const rod=(s,a,b,r,col,em=0,r2=r)=>s.seg(a,b,r,r2,col,{n:7,l:L_METAL,rough:.51,emis:em,jit:.02});
  const body=(s,r,h,x,y,z,c,n=12)=>s.cyl(r,h,x,y,z,c,{n,l:L_MASON,jit:.05});
  const band=(s,r,h,x,y,z,c,n=16)=>s.cyl(r,h,x,y,z,c,{n,l:L_METAL,rough:.41,jit:.015});
  const gem=(s,p,r,c,em=.72)=>s.ico(r,...p,c,{d:0,sc:[.82,1.36,.82],emis:em,rough:.33,jit:0});
  const offset=(loc,x,y,z)=>({x:loc.x+x,y:loc.y+y,z:loc.z+z});
  const polar=(origin,r,ux,vy,t)=>origin.map((v,k)=>v+r*(Math.cos(t)*ux[k]+Math.sin(t)*vy[k]));
  function hoop(s,origin,r,u,v,w,c,em=.16,n=36){
    for(let i=0;i<n;i++)
      rod(s,polar(origin,r,u,v,TAU*i/n),polar(origin,r,u,v,TAU*(i+1)/n),w,c,em);
  }
  function lantern(s,x,y,z,height) {
    body(s,.23,.17,x,y+.08,z,slate,8);
    rod(s,[x,y+.15,z],[x,y+height,z],.058,brass);
    band(s,.18,.08,x,y+height,z,aged,7);
    gem(s,[x,y+height+.16,z],.13,star,1.12);
    band(s,.12,.06,x,y+height+.32,z,brassLight,7);
  }
  function scope(s,base,axis,length,size){
    const pos=t=>base.map((v,i)=>v+axis[i]*length*t);
    rod(s,pos(0),pos(.46),size*.65,aged,.01,size*.83);
    rod(s,pos(.40),pos(.91),size*.82,azurite,.08,size);
    rod(s,pos(.88),pos(.98),size*1.11,brass,.20);
    rod(s,pos(.981),pos(1),size*.87,blue,.64);
    rod(s,pos(.02),pos(.11),size*.76,brassLight,.12);
    rod(s,pos(.45),pos(.51),size*.92,brassLight,.14);
  }
  function platform(s,r,levels){
    for(let j=0;j<levels;j++){
      const radius=r-j*.20;
      body(s,radius,.23,0,.115+j*.20,0,j%2?limestone:slate,12);
      band(s,radius+.015,.035,0,.185+j*.20,0,j===levels-1?brass:ink,12);
    }
  }

  // The meridian is nearly square to the camera. Other axes cross its silhouette.
  const site=K.gate, a=new Soup(), origin=[0,4.72,0];
  const right=[.77,0,-.638],front=[.638,0,.77],vertical=[0,1,0];
  const cross=(a,b)=>new THREE.Vector3(...a).cross(new THREE.Vector3(...b)).normalize().toArray();
  const unit=(a)=>new THREE.Vector3(...a).normalize().toArray();
  platform(a,3.65,4);
  body(a,2.47,.29,0,.91,0,ink);
  band(a,2.56,.13,0,1.075,0,aged,32);
  for(let i=0;i<32;i++){
    const t=TAU*i/32;
    a.box(.19,.20,.24,2.57*Math.cos(t),1.10,2.57*Math.sin(t),i%4===0?brassLight:brass,
      {l:L_METAL,r:[0,Math.PI/2-t,0],jit:.04});
  }
  // Left and right trunnions hold the meridian above a pierced stone base.
  for(const side of [-1,1]){
    const x=side*right[0],z=side*right[2];
    body(a,.47,.43,x*2.4,1.18,z*2.4,limestone,8);
    const ax=[x*3.01,4.72,z*3.01];
    for(const q of [-1,1]){
      const foot=[x*2.40+front[0]*q*.62,1.38,z*2.40+front[2]*q*.62];
      rod(a,foot,[x*2.95,4.20,z*2.95],.165,aged,.06,.115);
      rod(a,[foot[0],1.55,foot[2]],[x*1.80,2.22,z*1.80],.073,brass);
    }
    rod(a,[x*2.95,4.17,z*2.95],ax,.16,brassLight,.15);
    a.sph(.23,...ax,brass,{w:9,h:5,l:L_METAL,rough:.35});
  }
  (K.motionCuts||={})['meridian']={start:a.verts};hoop(a,origin,3.04,right,vertical,.14,brass,.10,48);
  hoop(a,origin,2.86,right,vertical,.045,brassLight,.18,48);
  for(let i=0;i<48;i++){
    const t=TAU*i/48,long=i%4===0;
    rod(a,polar(origin,2.89,right,vertical,t),polar(origin,long?2.56:2.75,right,vertical,t),long?.041:.026,long?brassLight:aged,.22);
  }
  K.motionCuts['meridian'].end=a.verts;const arcU=unit([.412,.422,-.828]), arcV=cross(cross(arcU,[.25,.80,.54]),arcU);
  (K.motionCuts||={})['goldOrbit']={start:a.verts};hoop(a,origin,2.59,arcU,arcV,.11,brassLight,.17,44);
  K.motionCuts['goldOrbit'].end=a.verts;const bU=unit([.89,-.42,-.27]), bV=cross(cross(bU,[.50,.80,.34]),bU);
  (K.motionCuts||={})['blueOrbit']={start:a.verts};hoop(a,origin,2.20,bU,bV,.115,azurite,.24,40);
  K.motionCuts['blueOrbit'].end=a.verts;(K.motionCuts||={})['silverOrbit']={start:a.verts};hoop(a,origin,1.60,right,front,.067,silver,.22,36);
  K.motionCuts['silverOrbit'].end=a.verts;for(const [rr,t,cc] of [[2.58,.48,star],[2.20,3.42,blue],[1.60,2.2,violet]]){
    const p=polar(origin,rr,rr===2.58?arcU:rr===2.20?bU:right,
      rr===2.58?arcV:rr===2.20?bV:front,t);
    (K.motionCuts||={})['planet'+rr]={start:a.verts};a.sph(.21,...p,cc,{w:9,h:7,l:L_METAL,emis:.53});
K.motionCuts['planet'+rr].end=a.verts;  }
  const sphere=new Soup();
  sphere.ico(.95,0,0,0,azurite,{d:1,emis:.57,rough:.43});
  for(const latitude of [-.44,0,.44])hoop(sphere,[0,latitude,0],Math.sqrt(.98*.98-latitude*latitude),[1,0,0],[0,0,1],.032,blue,.43,32);
  hoop(sphere,[0,0,0],.98,[1,0,0],vertical,.036,brassLight,.39,34);
  sphere.cone(.17,.41,0,1.08,0,brassLight,{n:7,l:L_METAL,emis:.24});
  (K.motionCuts||={})['core']={start:a.verts};a.merge(sphere,{p:origin,r:[.15,0,.36]});
  K.motionCuts['core'].end=a.verts;for(const s of [-1,1])lantern(a,s*2.40,.62,1.96,1.13);
  K.install(a,site);
  K.lamp(offset(site,.5,4.9,1.8),0x8adffb,19,7);
  K.lamp(offset(site,-1.9,2.6,2.1),0xffbd63,19,7);

  // An open constellation sits alongside the instrument in the camera-facing sky.
  const skyDrawing=new Soup();
  const plot=[[3.4,6.30],[4.37,6.70],[5.13,6.35],[6.15,7.28],[7.18,7.11],[6.70,6.47]];
  const stars=plot.map(([x,y])=>[right[0]*x+front[0]*-.6,y,right[2]*x+front[2]*-.6]);
  for(const [i,j] of [[0,1],[1,2],[2,3],[3,4],[4,5],[5,3]]){
    rod(skyDrawing,stars[i],stars[j],.016,C(0x77acc7),.63);
  }
  for(const [i,point] of stars.entries()){
    const rad=i===3?.099:i===0?.076:.056;
    gem(skyDrawing,point,rad,i===3?star:blue,1.05);
    if(i===3){
      rod(skyDrawing,[point[0]-.18*right[0],point[1],point[2]-.18*right[2]],
        [point[0]+.18*right[0],point[1],point[2]+.18*right[2]],.024,star,.84);
    }
  }
  K.install(skyDrawing,site);details.push('悬空六星连线');

  // The copper dome has a dark slit and a projecting refractor, readable at a distance.
  const tower=K.site(-8,-8,2.0);
  if(tower){
    const s=new Soup();platform(s,1.73,2);
    body(s,1.19,2.54,0,1.55,0,slate,12);
    for(let i=0;i<8;i++){
      const t=i*TAU/8,x=Math.cos(t),z=Math.sin(t);
      s.box(.31,.76,.075,1.17*x,2.03,1.17*z,ink,{l:L_METAL,r:[0,Math.PI/2-t,0]});
      s.box(.095,.64,.085,1.21*x,2.0,1.21*z,star,{emis:.6,r:[0,Math.PI/2-t,0]});
      rod(s,[x*1.23,.54,z*1.23],[x*1.23,2.82,z*1.23],.063,limestone);
    }
    band(s,1.39,.16,0,2.91,0,brass);
    (K.motionCuts||={})['dome']={start:s.verts};s.sph(1.25,0,2.98,0,azurite,{w:14,h:9,sc:[1,.80,1],l:L_METAL,rough:.44});
    band(s,1.28,.11,0,3.01,0,brassLight);
    for(let i=0;i<8;i++){
      const t=TAU*i/8,c=Math.cos(t),d=Math.sin(t);
      for(let j=0;j<7;j++){
        const p=h=>[1.265*c*Math.cos(h),2.99+1.017*Math.sin(h),1.265*d*Math.cos(h)];
        rod(s,p(j*Math.PI/14),p((j+1)*Math.PI/14),.022,brass,.18);
      }
    }
    scope(s,[0,3.38,.79],unit([.46,.50,.73]),1.70,.22);
    K.motionCuts['dome'].end=s.verts;for(const side of [-1,1])lantern(s,side*1.14,.10,1.16,.92);
    K.install(s,tower,.03);K.lamp(offset(tower,.7,2.4,1.8),0xffc47f,18,5.5);
    details.push('铜绿开缝圆顶望远镜塔');
  }

  const chart=K.site(10,8,1.6);
  if(chart){
    const s=new Soup();platform(s,1.52,2);
    body(s,.65,.68,0,.68,0,limestone,8);
    band(s,1.21,.14,0,1.10,0,aged,20);
    band(s,1.12,.068,0,1.20,0,azurite,24);
    const map=[[-.73,.11],[-.40,.36],[-.10,-.03],[.21,.40],[.67,.20],[.49,-.34]];
    for(let i=0;i<map.length;i++){
      const [x,z]=map[i];gem(s,[x,1.30,z],.075,star,.95);
      if(i){const prev=map[i-1];rod(s,[prev[0],1.252,prev[1]],[x,1.252,z],.022,brassLight,.44);}
    }
    rod(s,[-.96,1.17,0],[0,2.53,0],.066,brass);
    rod(s,[.98,1.17,0],[0,2.53,0],.066,brass);
    gem(s,[0,2.56,0],.18,blue);
    K.install(s,chart);details.push('三角黄铜星图桌');
  }

  const moor=K.site(-10,9,1.15);
  if(moor){
    const s=new Soup();
    let direction=unit([moor.x,0,moor.z]);
    // The shard floats above the outboard side, tethered to a winch at the landing.
    const dx=direction[0],dz=direction[2],sx=dx*2.50,sz=dz*2.50,hy=2.75;
    (K.motionCuts||={})['tethered']={start:s.verts};for(const [r,y,sc] of [[1.29,hy,.54],[.93,hy-.55,.63],[.53,hy-1.0,.76]]){
      s.ico(r,sx,y,sz,slate,{d:0,sc:[1,sc,.85],l:L_ROCK});
    }
    body(s,.95,.18,sx,hy+.28,sz,limestone,8);
    s.ico(.33,sx+.45,hy-.44,sz,blue,{d:0,sc:[.75,2.1,.8],emis:.83});
    for(const [off,h] of [[-.52,1.29],[.52,1.0]]){
      const x=sx-dz*off,z=sz+dx*off;rod(s,[x,hy+.3,z],[x,hy+.3+h,z],.15,limestone,.02,.113);
      gem(s,[x,hy+.36+h,z],.14,star,.80);
    }
    K.motionCuts['tethered'].end=s.verts;body(s,.61,.26,0,.13,0,slate,8);
    band(s,.37,.56,0,.51,0,aged,10);
    (K.motionCuts||={})['cables']={start:s.verts};for(const offset of [-.17,.17]){
      const n=[-dz*offset,.71,dx*offset],e=[sx-dx*.82-dz*offset,hy+.30,sz-dz*.82+dx*offset];
      const m=[(n[0]+e[0])/2,(n[1]+e[1])/2-.23,(n[2]+e[2])/2];
      rod(s,n,m,.035,aged);rod(s,m,e,.035,aged);
    }
    K.motionCuts['cables'].end=s.verts;K.install(s,moor);details.push('缆索牵引的浮空星台');
  }
  const colonnade=K.site(8,-5,1.1);
  if(colonnade){
    const s=new Soup();
    for(const sign of [-1,1]){
      body(s,.47,.26,sign*.78,.12,0,slate,8);
      body(s,.27,1.83,sign*.78,1.11,0,limestone,8);
      band(s,.35,.16,sign*.78,2.02,0,aged,8);
    }
    const arc=t=>[.78*Math.cos(t),2.12+.78*Math.sin(t),0];
    for(let i=0;i<10;i++)rod(s,arc(i*Math.PI/10),arc((i+1)*Math.PI/10),.175,i%2?slate:limestone);
    rod(s,[0,2.88,0],[0,2.38,0],.027,brass);
    gem(s,[0,2.25,0],.18,star,1);
    K.install(s,colonnade,-.48);details.push('石拱下的悬星灯');
  }
  // Detached fragments carry exposed points underneath, with a visible gap to the main rock.
  function driftShard(loc,r,turn) {
    const s=new Soup(), top=[],waist=[],under=[];
    const radii=[1,.88,1.04,.87,1.07,.91,.82];
    for(let i=0;i<radii.length;i++){
      const t=TAU*i/radii.length+turn,rx=r*Math.cos(t)*radii[i],rz=.83*r*Math.sin(t)*radii[i];
      top.push([rx,.06*(i%3),rz]);waist.push([rx*.94+.08,-r*(.36+.05*(i%2)),rz*.95]);
      under.push([rx*(i%2?.47:.67)-.09,-r*(.77+.14*(i%2)),rz*(i%2?.57:.39)+.15]);
    }
    const rock=[C(0x4b5578),C(0x434e6a),C(0x67748e),C(0x4a587c),C(0x565e8b)];
    const point=[.11*r,-1.68*r,-.13*r];
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      s.tri(top[i],[.02,.16,0],top[j],i%2?slate:limestone,L_MASON,.80);
      s.quad(top[i],top[j],waist[j],waist[i],rock[i%5],L_ROCK,.90);
      s.quad(waist[i],waist[j],under[j],under[i],rock[(i+1)%5],L_ROCK,.90);
      s.tri(under[i],under[j],point,rock[(i+3)%5],L_ROCK,.90);
    }
    band(s,.50*r,.10*r,-.02,.17,0,aged,8);
    gem(s,[-.02,.61*r,0],.34*r,blue,.43);
    gem(s,[.27*r,.35*r,.21*r],.18*r,violet,.35);
    s.ico(.125*r,-.13*r,-1.97*r,.06*r,slate,{d:0,sc:[.65,1.45,.83],l:L_ROCK});
    gem(s,[.51*r,-1.36*r,.24*r],.115*r,azurite,.26);
    K.install(s,loc);K.lamp(offset(loc,0,.72,-.08),0x7ac6ff,3.7,3);
  }
  driftShard({x:-20.65,y:1.38,z:9.8},1.47,.18);
  driftShard({x:21.72,y:.82,z:5.6},1.24,1.07);
  details.push('崖外两座锥底碎星浮岛');
  return {major:'多轴黄铜浑天仪',details};
}
