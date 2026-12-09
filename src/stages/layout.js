// Each design has its own horizontal road. Keep Cinderwatch's bend smoothing,
// sampling, bank collision checks and build-site spacing.
function chooseStageLayout(spec){
  const points=catmull(spec.road,PATH_STEP);
  const len=(points.length-1)*PATH_STEP,kx=spec.road.at(-1)[0],zc=spec.road[0][1];
  const road={poly:points,L:len,kx,zc},rng=makeRng(spec.seed*1313+29);
  if(spec.key==='ember'){
    // A ladle drain crosses the east-west factory traverser exactly once.
    const pts=catmull([[.2,6.3],[1.1,8.3],[1.65,10.9],[1.0,14],[2.1,18.7]],.5);
    const crossings=[];
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<points.length-1;j++){
      const t=segInter(pts[i],pts[i+1],points[j],points[j+1]);
      if(t<0)continue;
      crossings.push({i,j,s:j*PATH_STEP,x:lerp(pts[i][0],pts[i+1][0],t),z:lerp(pts[i][1],pts[i+1][1],t),
        ra:Math.atan2(points[j+1][1]-points[j][1],points[j+1][0]-points[j][0]),rel:HPI});
    }
    if(crossings.length!==1)throw Error('Factory crossing count '+crossings.length);
    const stream={pts,cross:crossings[0],front:true},pads=choosePads(rng,road,stream);
    if(!pads)throw Error('Insufficient foundry pads');
    return {seed:spec.seed,pts:points,L:len,cave:{x:-14.6,z:zc},gate:{x:kx,z:-11.4},kx,stream:pts,cross:stream.cross,streamFront:true,pads,mirrored:false};
  }
  let best=null,score=Infinity;
  for(let i=0;i<45;i++){
    const stream=tryStream(rng,road);if(!stream)continue;
    const pads=choosePads(rng,road,stream);if(!pads)continue;
    const distance=Math.abs(stream.cross.s/len-spec.preferredBridge);
    if(distance>=score)continue;
    score=distance;
    best={seed:spec.seed,pts:points,L:len,cave:{x:-14.6,z:zc},gate:{x:kx,z:-11.4},kx,
      stream:stream.pts,cross:stream.cross,streamFront:stream.front,pads,mirrored:false};
    if(distance<.035)break;
  }
  if(!best)throw Error('No traversable river crossing and pads for '+spec.key);
  return best;
}

function configureStage(spec){
  const key=spec.key;
  if(key==='astral'){
    const base=BIOMES.find(b=>b.key==='ashen');
    const sky={...structuredClone(base),key:'astral',name:'Astral Observatory',
      col:{earth:0x464260,earthD:0x242341,stone:0x7a7eaa,stoneD:0x39364f,stoneL:0xacb2cc,grass:0x4c526e,grassD:0x383750,
        road:0x85839f,roadD:0x5d5575,leaf:0x506c78,leafL:0x799999,moss:0x4d6264},
      strata:[0x757094,0x393650,0x515b80,0x77677b,0x393754,0x696e91],relief:[1.0,.27,.28,.1],
      hemi:[0xb7bdf9,0x686394,1.75],moon:[0xd8d9ff,2.8],fill:[0x84cbd8,.56],moonPos:[22,36,16],
      clear:[.014,.012,.044],mistAmb:[.11,.12,.22],mist:[-.3,.5,.5,.11],sky:[.041,.061,.14],
      lift:[.018,.018,.041],sat:1,expo:1.08,wat:[1,.60,.5,.3],watA:[.015,.060,.13],watB:[.14,.37,.54],
      fall:[2,.68,.85,0],fallA:[.19,.7,1.36],fallB:[.66,.54,1.36],spray:'none',trees:[],tufts:72,rocks:32,stumps:0,webs:0,ponds:1};
    BIOMES.push(sky);
    BIOME_DRESS.astral=()=>{};
    // The observatory uses a meridian sight and low brass rails in the ruins.
    PROP.ribcage=(s)=>{
      const metal=C(0x9a815d),stone=C(0x65647c),teal=C(0x95d2d7);
      s.cyl(.97,.3,0,.13,0,stone,{n:8,l:L_MASON});
      s.seg([-.51,.26,0],[-.28,1.24,0],.065,.07,metal,{n:6,l:L_METAL});
      s.seg([.51,.26,0],[.28,1.24,0],.065,.07,metal,{n:6,l:L_METAL});
      s.seg([0,1.1,-.77],[0,1.61,.97],.115,.25,metal,{n:10,l:L_METAL});
      s.seg([0,1.612,.975],[0,1.622,1.018],.214,.214,teal,{n:10,emis:.20,l:L_METAL});
    };
    PROP.palisade=PROP.fence=(s,rng,len=3)=>{
      for(const x of [-len*.45,len*.45]){
        s.cyl(.16,.90,x,.42,0,C(0x79798e),{n:6,l:L_MASON});
        s.ico(.13,x,.93,0,C(0xa3c4cb),{d:0,emis:.18});
      }
      s.seg([-len*.45,.71,0],[len*.45,.71,0],.035,.035,C(0xbaa476),{n:5,l:L_METAL});
    };
    PROP.gibbet=PROP.bones=PROP.grave=()=>{};
  }
  const bio=BIOMES.find(b=>b.key===key);
  const illumination={
    frost:{hemi:[0xb3dfff,0x506577,1.60],moon:[0xe0eaff,2.50],fill:[0xffba84,.60],moonPos:[-12,31,22],clear:[.027,.054,.094],expo:1.05,relief:[1.6,.45,.8,0]},
    fen:{hemi:[0xb4d9c6,0x3c4750,1.55],moon:[0x9edac9,1.93],fill:[0xbca4ef,.45],moonPos:[16,34,18],clear:[.009,.029,.031],expo:1.16,relief:[.65,.25,.38,0]},
    ember:{hemi:[0xbfc2d2,0x6b5155,1.9],moon:[0xf2ceb2,2.55],fill:[0x99bfdf,.66],moonPos:[-20,34,17],clear:[.024,.016,.027],expo:1.16,relief:[2.3,.85,.95,.56]},
    dunes:{hemi:[0xffe6ad,0x9f6f66,1.7],moon:[0xffd89e,3.15],fill:[0x83c6d0,.60],moonPos:[-24,27,24],clear:[.104,.073,.080],expo:1.06,relief:[1.32,.20,.48,1.3]}
  };
  Object.assign(bio,illumination[key]||{});
  if(key==='ember')Object.assign(bio.col,{earth:0x554844,earthD:0x352e32,grass:0x4c4648,road:0x7b7470,roadD:0x544c4c});
  genLayout=()=>chooseStageLayout(spec);
  buildKeep=B=>{
    B.gate={x:B.kx,y:B.keepY,z:-11.4};
    B.beacon={x:B.kx,y:B.keepY+1.15,z:-13.1};
  };
  buildPads=B=>{
    for(const pad of B.pads){
      const s=new Soup();
      if(key==='fen'||key==='frost'){
        const timber=key==='fen'?C(0x705a44):C(0x826a58);
        for(let j=-3;j<=3;j++){
          const w=2*Math.sqrt(1.29*1.29-Math.pow(j*.34,2));
          s.box(w,.15,.331,0,.22,j*.34,mulC(timber,.92+.07*Math.cos(j*4.1)),{l:L_WOOD,jit:0});
        }
        for(const h of [-.68,.68])s.box(.12,.23,1.95,h,.05,0,COL.woodD,{l:L_WOOD,jit:0});
      }else if(key==='dunes'){
        s.box(1.85,.28,1.85,0,.08,0,C(0xbd976d),{l:L_MASON,jit:0});
        s.box(1.65,.09,1.65,0,.255,0,C(0xcdad83),{l:L_MASON,jit:0});
        for(const h of [-.66,.66])s.box(.075,.025,1.4,h,.31,0,C(0x698e84),{l:L_PLAIN,jit:0});
      }else{
        const astral=key==='astral',iron=astral?C(0x827c9d):C(0x5b5250);
        s.cyl(1.12,.28,0,.115,0,iron,{n:astral?8:6,l:astral?L_MASON:L_METAL});
        for(let j=0;j<(astral?8:6);j++){
          const a=j*TAU/(astral?8:6);
          s.cyl(.065,.03,.88*Math.cos(a),.275,.88*Math.sin(a),astral?C(0xa4c3c9):C(0xb78b65),{n:5,l:L_METAL});
        }
      }
      B.put(s,pad.x,pad.z,{y:pad.y0,ry:.22,ao:[0,.32,.71]});
    }
  };
  const oldCave=buildCave;
  buildCave=B=>{
    oldCave(B);
    if(key==='frost')return;
    B.structs=B.structs.filter(s=>s.kind!=='cave');
    const T=new Soup(), c=B.cave, x=c.x+.1, y=c.y, z=c.z;
    const log=(a,b,r,t,col,l=L_WOOD)=>T.seg(a,b,r,t,col,{l,n:7});
    if(key==='fen'){
      for(const sign of [-1,1]){
        const dark=C(0x443238),bark=C(0x674e48);
        log([0,-.12,sign*2.5],[.05,1.8,sign*2.0],.53,.39,dark);
        log([.05,1.8,sign*2],[.3,3.2,sign*.83],.38,.22,bark);
        log([.3,3.2,sign*.83],[-.25,4.1,-sign*.44],.22,.06,dark);
        for(let n=0;n<7;n++){const zz=sign*(1.5+n*.13);T.ico(.23,.28+.33*Math.sin(n),.22+n*.14,zz,C(n%2?0x73d6bb:0xaf7fca),{sc:[1,.53,1],emis:.22});}
      }
    }else if(key==='astral'){
      for(let k=0;k<28;k++){
        const a=k/28*TAU,b=(k+1)/28*TAU;
        log([0,2.1+2.18*Math.cos(a),2.18*Math.sin(a)],[0,2.1+2.18*Math.cos(b),2.18*Math.sin(b)],.144,.144,C(0xceb077),L_METAL);
        if(k%4===0)T.ico(.14,.1,2.1+2.18*Math.cos(a),2.18*Math.sin(a),C(0x88e2ec),{emis:.91});
      }
      for(const sign of [-1,1])T.box(.91,1.36,.80,0,.64,sign*1.85,C(0x716c87),{l:L_MASON});
    }else if(key==='ember'){
      for(const sign of [-1,1]){
        T.box(1.60,2.7,.60,0,1.30,sign*1.89,C(0x603e39),{l:L_MASON});
        log([.8,.05,sign*2.26],[.80,3.15,sign*2.26],.14,.14,C(0xa67a55),L_METAL);
        for(let n=0;n<6;n++)T.box(.3,.12,.12,.82,.5+n*.31,sign*1.88,C(0xff7733),{emis:1.15});
      }
      T.box(1.6,.54,4.4,0,2.93,0,C(0x4f535d),{l:L_METAL});
    }else{
      for(const sign of [-1,1]){
        T.box(1.25,.3,1.2,0,.13,sign*1.86,C(0x93725a),{l:L_MASON});
        T.cyl(.46,2.95,0,1.6,sign*1.86,C(0xdab88a),{n:8,l:L_MASON,rt:.87});
        T.cyl(.55,.21,0,3.0,sign*1.86,C(0x5f9a92),{n:8,l:L_MASON});
      }
      T.box(1.13,.57,4.65,0,3.39,0,C(0xdfbc88),{l:L_MASON});
      T.box(1.14,.105,4.53,0,3.48,0,C(0x729e91),{l:L_PLAIN});
    }
    B.put(T,x,z,{y,ao:null});
  };
  const original=buildBridge;
  buildBridge=B=>{
    if(key==='dunes'){original(B);return;}
    const i=B.ci0,T=new Soup(),rng=makeRng(spec.seed);
    const theta=Math.atan2(B.tz[i],B.tx[i]),y=B.py[i];
    const wood=key==='frost'||key==='fen',metal=key==='ember',deck=wood?L_WOOD:metal?L_METAL:L_MASON;
    const tint=wood?(key==='fen'?C(0x6c503b):C(0x93725b)):metal?C(0x60616a):C(0xaaa6bc);
    const trim=wood?COL.woodD:metal?COL.iron:C(0xe3b66d);
    const height=u=>B.py[clamp(i+Math.round(u/PATH_STEP),0,B.n-1)]-y;
    for(let j=0;j<18;j++){
      const u=(j-8.5)*.35,h=height(u);
      T.box(.335,.16,3.04,u,h+.02,0,mulC(tint,rng.range(.78,1.08)),{l:deck,jit:0});
      if(metal||key==='astral')T.box(.05,.02,2.98,u-.13,h+.104,0,trim,{l:L_METAL,jit:0});
    }
    for(const s of [-1,1]){
      const z=s*1.57;
      T.seg([-3.1,height(-3.1)-.22,z],[3.1,height(3.1)-.22,z],.16,.16,trim,{l:deck,n:5});
      for(const u of [-3,0,3]){
        const h=height(u);
        T.box(.15,.92,.15,u,h+.30,z,trim,{l:deck});
        if(key==='astral')T.ico(.15,u,h+.79,z,C(0x7dd7ff),{d:0,emis:.9});
      }
      for(const u of [-3,0])T.seg([u,height(u)+.65,z],[u+3,height(u+3)+.65,z],wood?.038:.061,wood?.038:.061,wood?COL.rope:trim,{l:wood?L_WOOD:L_METAL,n:5});
    }
    B.put(T,B.px[i],B.pz[i],{y,ry:-theta,ao:null});
    B.bridge={x:B.px[i],y,z:B.pz[i]};
  };
}
