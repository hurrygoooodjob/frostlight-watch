function setFrostStage(K) {
  const rng=makeRng(19321), snow=C(0xe2f1fb), ice=C(0x72bdd0), frost=C(0xaed8e7);
  const oak=C(0x774234), timber=C(0x513435), pine=C(0xac8262), tar=C(0x233d47), brass=C(0xd99b4f);
  const blue=C(0x256983), cream=C(0xe1c99e), oxblood=C(0xad433d), lamp=C(0xffba54);
  const seg=(s,a,b,r,c,r2=r)=>s.seg(a,b,r,r2,c,{l:L_WOOD,n:7});
  const face=(s,a,b,c,d,pigment,layer=L_WOOD)=>{
    s.quad(a,b,c,d,pigment,layer,.85);s.quad(d,c,b,a,pigment,layer,.85);
  };
  function lanternModel(s,x,y,z){
    s.box(.27,.33,.22,x,y,z,lamp,{l:L_PLAIN,emis:1.24});
    for(const h of [-.195,.195])s.box(.34,.072,.29,x,y+h,z,tar,{l:L_METAL});
    for(const dx of [-.13,.13])for(const dz of [-.1,.1])seg(s,[x+dx,y-.17,z+dz],[x+dx,y+.17,z+dz],.017,tar);
  }
  const ship=new Soup(), parts={floes:[]};
  // Planks gradually flare out from a raised keel. Both ends curl up out of the ice.
  const stations=[[-4.65,.1,1.8],[-3.87,.57,.88],[-2.65,1.11,.65],[-1.4,1.32,.58],[0,1.37,.55],[1.52,1.28,.6],[2.96,1,.72],[4.04,.46,1.07],[4.52,.08,1.75]];
  const profile=(station,k,side)=>[station[0],.18+station[2]+k*.83,station[1]*(.35+.65*k)*side];
  for(let j=1;j<stations.length;j++){
    const a=stations[j-1],b=stations[j];
    for(const side of [-1,1])for(let n=0;n<4;n++){
      const lo=n/4,hi=(n+1)/4,A=profile(a,lo,side),B=profile(b,lo,side),E=profile(a,hi,side),D=profile(b,hi,side);
      face(ship,A,B,D,E,n===3?oxblood:mulC(oak,.77+n*.14+(j%2)*.07));
      seg(ship,E,D,n===3?.075:.025,n===3?brass:timber);
    }
    const topA=profile(a,.86,1),topB=profile(b,.86,1);
    face(ship,topA,topB,profile(b,.86,-1),profile(a,.86,-1),mulC(pine,.74+.14*(j%2)));
    const half=(a[1]+b[1])*.41;
    ship.box(.12,.10,half*2,(a[0]+b[0])/2,1.55,(j%2)*.04,pine,{l:L_WOOD});
  }
  // Dragon head, swept crest, jaw and a small amber eye on the visible side.
  for(const side of [-1,1]){
    const k=side<0?1:.75,tip=side<0?4.56:4.45;
    const pts=[[side*tip,2.21,0],[side*(tip+.28),2.83,0],[side*(tip+.26),3.32,0],[side*(tip+.04),3.48,0]];
    for(let n=1;n<pts.length;n++)seg(ship,pts[n-1],pts[n],(.255-n*.032)*k,n===3?brass:oak,(.23-n*.028)*k);
    ship.ico(.29*k,side*(tip+.26),3.49,0,brass,{sc:[1.43,.77,.67],l:L_METAL});
    ship.ico(.19*k,side*(tip+.61),3.37,0,pine,{sc:[1.75,.53,.87],l:L_WOOD});
    seg(ship,[side*(tip+.18),3.57,0],[side*(tip-.02),3.90,0],.1,cream,.017);
    ship.ico(.052,side*(tip+.32),3.51,.177*k,lamp,{emis:1.0,d:0});
  }
  for(let i=-3;i<=3;i++){
    const x=i*.82,w=1.28-.06*Math.abs(i);
    for(const sign of [-1,1]){
      const shield=new Soup();
      shield.cyl(.34,.09,0,0,0,i%2===0?blue:oxblood,{l:L_WOOD,n:12,r:[Math.PI/2,0,0]});
      shield.cyl(.265,.095,0,0,sign*.012,i%2===0?mulC(blue,1.25):mulC(oxblood,.9),{l:L_WOOD,n:12,r:[Math.PI/2,0,0]});
      shield.sph(.09,0,0,sign*.065,brass,{sc:[1,1,.56],w:8,h:5});
      ship.merge(shield,{p:[x,1.44,sign*w]});
    }
  }
  seg(ship,[-.3,1.1,0],[-.3,6.38,0],.145,timber,.075);
  seg(ship,[-2.86,5.75,.1],[1.77,6.07,.10],.10,pine,.073);
  // The bowed cloth and worn alternating panels remain legible as a frozen harbour from afar.
  const sailPoint=(u,v)=>{
    const left=-2.78+v*.46,right=1.71-v*.08;
    return [left+(right-left)*u,5.77+.31*u-v*(2.99+.16*Math.sin(Math.PI*u)),.13+.57*Math.sin(v*Math.PI)*(.33+.67*Math.sin(u*Math.PI))];
  };
  parts.sail=ship.verts;for(let x=0;x<8;x++)for(let y=0;y<4;y++){
    const u=x/8,v=y/4,uu=(x+1)/8,vv=(y+1)/4;
    const c=x===0||x===7?oxblood:x%2===0?cream:blue;
    face(ship,sailPoint(u,v),sailPoint(uu,v),sailPoint(uu,vv),sailPoint(u,vv),mulC(c,.9+.1*Math.cos(y*.8)),L_CLOTH);
  }
  parts.flag=ship.verts;const flagA=[-.3,6.37,0],flagB=[1.02,6.33,.11],flagC=[.45,6.02,.03],flagD=[-.30,6.12,0];
  face(ship,flagA,flagB,flagC,flagD,oxblood,L_CLOTH);
  parts.rigging=ship.verts;for(const x of [-3.6,3.43])for(const s of [-1,1])seg(ship,[-.3,5.98,0],[x,1.65,s*.79],.023,cream);
  parts.cradle=ship.verts;for(let j=-2;j<=2;j++){
    const x=j*1.6;ship.box(.27,.15,3.58,x,.19,0,timber,{l:L_WOOD});
    for(const s of [-1,1])seg(ship,[x,.18,s*1.55],[x,.94,s*.79],.103,pine,.075);
  }
  // A broad, blue cut through the pack ice gives the boat a clearly visible waterline.
  // The bay indents in the middle of the near rim, leaving the incoming road open.
  const rim=[[-6.60,-.48],[-6.12,-1.83],[-4.84,-2.52],[-2.92,-2.67],
    [-1.73,-3.09],[.10,-3.00],[1.86,-3.26],[3.45,-2.74],[5.12,-2.60],
    [6.26,-1.75],[6.73,-.38],[6.14,.88],[5.32,1.81],[3.83,2.28],
    [2.41,2.13],[1.47,1.46],[.38,1.32],[-1.10,1.42],[-2.56,2.09],
    [-4.18,2.59],[-5.27,2.12],[-6.10,1.13]];
  const sea=C(0x286582),lead=C(0x17445f),teal=C(0x3c8699),paleIce=C(0x8dd2d9);
  const waterY=.47;
  const oceanTri=(a,b,c,pigment)=>ship.tri(a,b,c,pigment,L_PLAIN,.25,{emis:.04});
  function groundAtLocal(x,z) {
    const a=.18;
    return K.board.heightAt(K.gate.x+x*Math.cos(a)+z*Math.sin(a),K.gate.z-x*Math.sin(a)+z*Math.cos(a))-K.gate.y;
  }
  for(let i=0;i<rim.length;i++){
    const [x,z]=rim[i],[nx,nz]=rim[(i+1)%rim.length];
    const u=[x,waterY,z],v=[nx,waterY,nz],a=[x*.77,waterY-.01,z*.77],b=[nx*.77,waterY-.01,nz*.77];
    oceanTri([0,waterY-.023,0],b,a,mulC(sea,.80+(i%4)*.055));
    oceanTri(a,b,v,mulC(teal,.84+(i%3)*.06));oceanTri(a,v,u,mulC(teal,.84+(i%3)*.06));
    const o=[x*1.045,Math.max(waterY+.058,groundAtLocal(x*1.045,z*1.07)+.045),z*1.07],
      q=[nx*1.045,Math.max(waterY+.058,groundAtLocal(nx*1.045,nz*1.07)+.045),nz*1.07];
    ship.quad(u,v,q,o,paleIce,L_ROCK,.58,{emis:.047});
    // The snowy bank slopes back into the original terrain; no floating ledge at the rim.
    const aa=[x*1.11,groundAtLocal(x*1.11,z*1.15)+.025,z*1.15],
      bb=[nx*1.11,groundAtLocal(nx*1.11,nz*1.15)+.025,nz*1.15];
    ship.quad(o,q,bb,aa,frost,L_ROCK,.91);
  }
  function floe(x,z,rx,rz,twist) {const start=ship.verts;
    const n=6,edges=[];
    for(let k=0;k<n;k++){
      const a=k*TAU/n+twist,mod=.76+.25*rng();
      edges.push([x+Math.cos(a)*rx*mod,waterY+.072,z+Math.sin(a)*rz*mod]);
    }
    for(let k=0;k<n;k++){
      const a=edges[k],b=edges[(k+1)%n];
      ship.tri([x,waterY+.084,z],b,a,paleIce,L_ROCK,.52,{emis:.04});
      ship.quad(a,b,[b[0],waterY+.004,b[2]],[a[0],waterY+.004,a[2]],teal,L_PLAIN,.4,{emis:.04});
    }
    parts.floes.push({start,end:ship.verts,x,z});
  }
  for(const block of [[-5.72,-.68,.56,.42,.3],[-4.9,-1.78,.83,.32,.3],[-2.23,-2.13,.89,.29,.12],
    [.50,-2.28,.68,.26,.55],[2.53,-2.01,.46,.34,.65],[4.17,-1.81,.86,.33,.4],
    [5.75,.54,.39,.50,.25],[4.12,1.39,.73,.31,.18],[-4.85,1.03,.57,.28,.40],[-2.83,1.57,.33,.16,.07]])
    floe(...block);
  const pier=(x,z,length)=>{
    const n=Math.round(length/.24);
    for(let j=0;j<n;j++)ship.box(.225,.14,.65,x-length/2+(j+.5)*length/n,.62,z,
      mulC(pine,.69+.17*rng()),{l:L_WOOD,emis:.034});
    for(let q of [-1,1]){
      const xx=x+q*(length/2-.1);
      ship.cyl(.092,.91,xx,.46,z-.26,timber,{l:L_WOOD,n:8});
      ship.cyl(.092,.91,xx,.46,z+.26,timber,{l:L_WOOD,n:8});
      ship.cyl(.093,.058,xx,.86,z+.26,lead,{l:L_METAL,n:8});
    }
    seg(ship,[x-length/2,.53,z+.20],[x+length/2,.53,z+.20],.073,oak);
  };
  pier(-3.28,1.82,2.80);pier(3.57,1.73,2.14);
  pier(-2.77,-2.43,3.6);pier(2.72,-2.41,3.3);
  // Mooring lines run from the two horns to the end posts.
  parts.mooring=ship.verts;seg(ship,[-4.28,1.74,.14],[-4.55,.85,1.59],.039,cream);
  seg(ship,[4.22,1.66,.18],[4.50,.83,1.55],.038,cream);
  K.install(ship,K.gate,.18).userData.north=parts;
  K.lamp({x:K.gate.x-1.5,y:K.gate.y+2.5,z:K.gate.z+2.4},0xffb46c,18,6);
  function cabin(x,z,scale,turn){
    const base=K.site(x,z,1.65);if(!base)return;
    const s=new Soup();
    s.box(2.35,1.38,2.3,0,.68,0,oak,{l:L_WOOD});
    for(const k of [-1,1]){
      const a=[0,2.72,-1.4],b=[k*1.44,1.32,-1.4],c=[k*1.44,1.32,1.42],d=[0,2.72,1.42];
      face(s,a,b,c,d,snow,L_SLATE);
      for(let n=0;n<7;n++)seg(s,[k*1.44,1.29,-1.34+n*.44],[k*1.44,1.02-rng()*.22,-1.34+n*.44],.045,frost,.006);
      s.tri([0,2.68,1.16],[k*1.15,1.34,1.16],[0,1.33,1.16],pine,L_WOOD,.83);
      seg(s,[k*1.28,1.36,1.38],[0,2.73,1.38],.085,timber);
      s.box(.38,.36,.04,k*.73,.89,1.17,lamp,{emis:.84});
      s.box(.042,.37,.042,k*.73,.89,1.20,tar,{l:L_WOOD});
    }
    s.box(.64,1.05,.07,0,.52,1.18,tar,{l:L_WOOD});
    s.box(.36,1.58,.38,.79,2.07,-.49,C(0x75787e),{l:L_MASON});
    PROP.barrel(s,1.43,.02,.51,.64,rng);
    const unit=new Soup();unit.merge(s,{s:scale});K.install(unit,base,turn);
    K.lamp({x:base.x+.2,y:base.y+.99,z:base.z+1.25},0xffaa68,8,4.5);
  }
  cabin(-7.7,10.5,1.18,.17);cabin(10.4,4.5,.94,-.60);
  function dock(x,z){
    const base=K.site(x,z,1.55);if(!base)return;
    const s=new Soup();
    for(let i=0;i<12;i++)s.box(.24,.16,2.10,-1.48+i*.268,.37,0,mulC(pine,.70+.30*rng()),{l:L_WOOD});
    for(const x0 of [-1.41,1.37])for(const z0 of [-.84,.84])seg(s,[x0,-.32,z0],[x0,.93,z0],.11,timber);
    for(const side of [-1,1])seg(s,[side*1.05,.43,-.48],[side*1.05,2.45,-.48],.09,pine);
    seg(s,[-1.28,2.37,-.48],[1.28,2.37,-.48],.10,pine);
    const fish=[];for(let i=0;i<6;i++){const q=-.92+i*.36,start=s.verts;seg(s,[q,2.36,-.48],[q,2.02,-.48],.014,cream);
      s.ico(.13,q,1.81,-.48,C(0xb5c4bf),{sc:[.65,2.14,.82],l:L_METAL});fish.push({start,end:s.verts,x:q});}
    PROP.crate(s,-.7,.45,.43,.5,rng,.11);PROP.barrel(s,.88,.45,.38,.70,rng);const lantern=s.verts;lanternModel(s,.79,1.62,-.45);
    K.install(s,base,.22).userData.north={fish,lantern};
  }
  dock(-11,1.3);
  for(const [x,z] of [[5.5,10],[10.5,-3],[-6,-5]]){
    const base=K.site(x,z,1.1);if(!base)continue;
    const s=new Soup();for(let i=0;i<6;i++){
      const angle=i*2.4,t=.55+.42*rng(),h=.6+1.05*rng();
      s.ico(.46+rng()*.24,Math.cos(angle)*t,h*.48,Math.sin(angle)*t, i%2?frost:ice,
        {d:0,sc:[.48,h+.67,.68],r:[-.21+rng()*.42,rng()*6,-.30+rng()*.6],l:L_METAL,emis:.15});
    }K.install(s,base,0);
  }
  return {major:'蓝冰船池中的龙首长船、三色鼓帆与两列舷盾',details:['碎冰船池和系缆栈桥','积雪双木屋','码头晾鱼架','货箱木桶','蓝冰浮标']};
}
