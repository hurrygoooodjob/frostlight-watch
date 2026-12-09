function setEmberStage(K) {
  const coal=C(0x364052), ash=C(0x68717c), steel=C(0x9baab4), rust=C(0xa24e38);
  const brick=C(0x935147), red=C(0xb66549), bronze=C(0xc18a51), gold=C(0xe2aa64);
  const fire=C(0xee6730), white=C(0xffb365), tar=C(0x202a36), flag=C(0xb8482d);
  const rng=makeRng(98371), details=[];
  const metal={l:L_METAL,rough:.52},stone={l:L_MASON}, glow={l:L_PLAIN,emis:.29};
  function pipe(s,a,b,r,c=bronze,r2=r){
    s.seg(a,b,r,r2,c,{l:L_METAL,n:8,rough:.43});
  }
  function rivet(s,x,y,z){s.ico(.065,x,y,z,gold,{d:0,l:L_METAL,emis:.05});}
  function pennant(s,x,y,z,side=1) {
    pipe(s,[x,y-1.8,z],[x,y+.12,z],.036,steel);
    const a=[x,y,z],b=[x+side*.79,y-.10,z+.09],c=[x+side*.55,y-.43,z+.17],d=[x,y-.31,z];
    s.quad(a,b,c,d,flag,L_CLOTH,.88);s.quad(d,c,b,a,flag,L_CLOTH,.88);
    pipe(s,[x,y+.045,z],[x+side*.39,y+.02,z],.027,gold);
  }
  function furnace(s,x,z,scale,chimney){
    const f=new Soup();
    f.box(2.55,.36,2.44,0,.18,0,coal,stone);
    f.cyl(1.17,.90,0,.76,0,brick,{n:10,rt:1.03,l:L_MASON});
    f.cyl(1.26,1.76,0,2.0,0,red,{n:10,rt:.78,l:L_MASON});
    for(let i=0;i<3;i++)f.cyl(1.23-i*.085,.12,0,1.18+i*.70,0,ash,{n:10,l:L_METAL,rough:.50});
    f.cyl(1.05,.78,0,3.20,0,bronze,{n:10,rt:.51,l:L_METAL});
    f.cyl(.46,chimney,0,3.52+chimney/2,0,coal,{n:9,rt:.9,l:L_MASON});
    for(let k=0;k<4;k++){
      f.cyl(.49-k*.017,.11,0,3.55+(chimney-.12)*k/3,0,k%2?steel:rust,{n:9,l:L_METAL});
    }
    f.cyl(.54,.22,0,3.54+chimney,0,bronze,{n:9,l:L_METAL});
    f.cyl(.40,.025,0,3.664+chimney,0,C(0xa63e27),{n:9,l:L_PLAIN,emis:.21});
    f.cyl(.27,.036,0,3.689+chimney,0,tar,{n:8,l:L_ROCK});
    for(const dx of [-.18,.17])f.box(.055,.065,.76,dx,3.72+chimney,0,coal,metal);
    f.box(1.41,1.22,.19,0,1.31,1.18,tar,metal);
    f.box(1.15,.83,.07,0,1.26,1.31,C(0xbc4524),{l:L_PLAIN,emis:.24});
    f.box(1.06,.38,.065,0,1.09,1.356,fire,glow);
    for(let i=0;i<5;i++) {
      const x=(i-2)*.25;
      f.box(.118,1.10,.16,x,1.31,1.422,tar,{l:L_ROCK});
      f.ico(.08,x+.105,.95+Math.sin(i*2)*.055,1.39,white,{d:0,emis:.49});
    }
    f.box(1.61,.19,.35,0,1.91,1.25,ash,metal);
    for(const sign of [-1,1]){
      pipe(f,[sign*.91,.74,.74],[sign*.77,2.83,.64],.11,coal);
      pipe(f,[sign*.92,.80,.72],[sign*1.15,.81,1.13],.1,bronze);
      for(let k=0;k<4;k++)rivet(f,sign*.59,.9+.28*k,1.425);
    }
    // Alternating taphole and stone channel link the two working elevations.
    f.box(.63,.22,.96,0,.54,1.52,tar,metal);
    f.box(.31,.055,1.03,0,.667,1.55,fire,glow);
    s.merge(f,{p:[x,0,z],s:scale});
  }
  function works(){
    const s=new Soup();
    s.box(7.0,.35,3.53,0,.12,-.13,coal,stone);
    s.box(6.66,.22,3.25,0,.35,-.12,ash,stone);
    furnace(s,-1.65,-.28,1.07,2.11);furnace(s,1.58,-.52,.88,1.95);
    const a=[-1.68,3.33,-.25],b=[-1.67,3.87,-1.32],c=[1.57,3.87,-1.32],d=[1.57,3.10,-.50];
    pipe(s,a,b,.23,bronze);pipe(s,b,c,.23,bronze);pipe(s,c,d,.23,bronze);
    for(let i=0;i<7;i++)pipe(s,[-1.52+i*.47,3.87,-1.32],[-1.42+i*.47,3.87,-1.32],.269,steel);
    // Iron-framed catwalk runs behind the furnace shoulders.
    s.box(5.5,.18,.64,-.1,2.66,-1.72,ash,metal);
    for(let j=0;j<6;j++)pipe(s,[-2.75+j*1.07,2.65,-1.97],[-2.75+j*1.07,3.27,-1.97],.048,steel);
    pipe(s,[-2.75,3.27,-1.97],[2.6,3.27,-1.97],.047,steel);
    pipe(s,[-2.95,.05,-1.45],[-2.70,2.62,-1.45],.055,bronze);
    pipe(s,[-3.35,.05,-1.45],[-3.10,2.62,-1.45],.055,bronze);
    for(let i=0;i<9;i++)pipe(s,[-3.30+.022*i,.24+.27*i,-1.45],[-2.94+.022*i,.24+.27*i,-1.45],.037,steel);
    // A trestled supply pipe emerges from the larger furnace, with flanged joints and laddered supports.
    const xEnds=[-6.18,-3.25],z0=-.04;
    for(const x of xEnds){
      for(const z of [z0-.44,z0+.44]){
        s.box(.43,.25,.44,x,.10,z,coal,stone);
        pipe(s,[x,.20,z],[x,2.81,z],.103,ash);
      }
      pipe(s,[x,.36,z0-.44],[x,2.48,z0+.44],.069,bronze);
      pipe(s,[x,.36,z0+.44],[x,2.48,z0-.44],.069,bronze);
    }
    for(const z of [z0-.45,z0+.45]){
      s.box(3.25,.15,.12,-4.73,2.98,z,steel,metal);
      s.box(3.25,.15,.12,-4.73,2.33,z,bronze,metal);
      for(let j=0;j<5;j++){
        const x=-6.23+j*.61;
        pipe(s,[x,j%2?2.95:2.40,z],[x+.60,j%2?2.40:2.95,z],.069,steel);
      }
    }
    pipe(s,[-6.3,3.30,z0],[-2.38,3.30,z0],.22,bronze);
    pipe(s,[-6.3,3.30,z0],[-6.3,2.60,z0],.22,bronze);
    for(let j=0;j<6;j++)pipe(s,[-6.18+j*.67,3.30,z0],[-6.08+j*.67,3.30,z0],.27,ash);
    pennant(s,3.03,2.35,.8);
    K.install(s,K.gate,.13);
    K.lamp({x:K.gate.x-1.48,y:K.gate.y+1.95,z:K.gate.z+2.12},0xf7995d,13,7);
    K.lamp({x:K.gate.x+1.65,y:K.gate.y+1.57,z:K.gate.z+1.88},0xffa24c,9,5);
  }
  function chain(s,a,b,n){
    // Alternating broad and narrow link silhouettes catch the edge light.
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
      const w=k%2?.037:.087,hw=Math.abs(b[1]-a[1])/n*.60;
      const p=[[x,y+hw,z],[x+w,y,z],[x,y-hw,z],[x-w,y,z]];
      for(let j=0;j<4;j++)pipe(s,p[j],p[(j+1)%4],.029,k%2?steel:bronze);
    }
  }
  function gantry(){
    const site=K.site(-8,9,2.2);if(!site)return;
    const s=new Soup();
    for(const x of [-1.92,1.92]){
      s.box(.76,.31,1.47,x,.15,0,coal,stone);
      for(const z of [-.53,.53]) {
        s.box(.24,3.99,.19,x,2.10,z,ash,metal);
        pipe(s,[x,1.25,z],[x,2.56,-z],.075,bronze);
        pipe(s,[x,2.56,z],[x,3.75,-z],.075,bronze);
      }
    }
    s.box(4.49,.28,1.31,0,4.23,0,ash,metal);
    for(const z of [-.57,.56]){
      s.box(4.55,.13,.10,0,3.82,z,bronze,metal);
      for(let i=0;i<7;i++){const x=-2.16+i*.62;pipe(s,[x,3.80,z],[x+.61,4.22,z],.062,steel);}
    }
    s.cyl(.32,.63,-.43,3.84,0,bronze,{...metal,r:[PI/2,0,0],n:10});
    (K.motionCuts||={})['ladle']={start:s.verts};chain(s,[-.64,3.82,0],[-1.0,2.07,0],7);chain(s,[-.24,3.82,0],[.17,2.07,0],7);
    s.cyl(.51,.79,-.42,1.72,0,coal,{n:10,rt:1.49,l:L_METAL});
    s.cyl(.81,.14,-.42,2.15,0,steel,{n:10,l:L_METAL});
    s.cyl(.69,.05,-.42,2.236,0,fire,{n:10,...glow});
    K.motionCuts['ladle'].end=s.verts;(K.motionCuts||={})['stream']={start:s.verts};s.seg([-.91,2.17,.26],[-1.05,.62,.42],.071,.118,white,{n:6,emis:.52});
    K.motionCuts['stream'].end=s.verts;s.cyl(.77,.3,-1.04,.41,.45,bronze,{n:9,rt:1.19,l:L_METAL});
    s.cyl(.78,.06,-1.04,.585,.45,fire,{n:10,...glow});
    pennant(s,1.87,4.83,.41,-1);
    K.install(s,site,.18);K.lamp({x:site.x-.6,y:site.y+1.65,z:site.z+1.23},0xff994b,10,5.7);
    details.push('链吊浇包和熔铜渠');
  }
  function hammerHall(){
    const site=K.site(9,6,1.60);if(!site)return;
    const s=new Soup();
    s.box(2.94,.33,1.70,0,.18,0,tar,stone);
    s.cyl(.56,.69,-.48,.68,0,ash,{n:8,l:L_MASON});
    s.box(.85,.26,.65,-.47,1.12,0,steel,metal);
    s.seg([-.93,1.14,0],[-1.53,1.20,0],.28,.035,steel,{n:4,l:L_METAL});
    s.box(.38,2.71,.59,.53,1.53,-.17,coal,metal);
    s.cyl(.47,.17,.53,2.40,.19,bronze,{n:10,r:[PI/2,0,0],l:L_METAL});
    (K.motionCuts||={})['hammer']={start:s.verts};pipe(s,[.82,2.84,-.1],[-.59,2.51,-.1],.14,steel);
    s.box(.52,.64,.62,-.62,2.30,-.1,coal,metal);s.box(.46,.12,.51,-.62,1.94,-.1,fire,glow);
    K.motionCuts['hammer'].end=s.verts;for(let i=0;i<6;i++)s.box(.55,.13,.27,1.02,.47+.13*(i%3),.24+Math.floor(i/3)*.33,i%3?ash:bronze,metal);
    K.install(s,site,-.53);details.push('蒸汽锻锤与铁砧');
  }
  function coalBin(){
    const site=K.site(-11,-3,1.37);if(!site)return;
    const s=new Soup();
    for(const side of [-1,1])s.box(.09,.95,2.37,side*.84,.53,0,bronze,metal);
    s.box(1.79,.63,.14,0,.35,-1.12,coal,metal);
    for(let k=0;k<32;k++){
      const x=rng.range(-.72,.72),z=rng.range(-1.02,1.04),h=.22+.52*(1-Math.abs(x)/.75)*(.66+.3*rng());
      s.rock(.19+.14*rng(),x,h,z,k%8?tar:C(0xb45b34),{d:0});
    }
    pennant(s,1.16,2.13,-.62);K.install(s,site,.28);details.push('煤仓与警示旗');
  }
  works();gantry();hammerHall();coalBin();
  return {major:'双炉熔铸车间',details};
}
