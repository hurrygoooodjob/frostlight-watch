function setFenStage(K) {
  const rng=makeRng(388321), bark=C(0x523c42), furrow=C(0x41333c), pale=C(0x91715b);
  const leaf=[0x236d62,0x36896e,0x398979,0x225f57,0x488b63].map(hex=>C(hex));
  const night=C(0x362e49), peach=C(0xf4a471), blue=C(0x58e6c8), aqua=C(0x97f2d2);
  const caps=[0x9276bc,0xb975b7,0x6763b2].map(hex=>C(hex));
  const seg=(s,a,b,r,r2,c,layer=L_WOOD)=>s.seg(a,b,r,r2,c,{l:layer,n:7});
  function veilQuad(s,a,b,c,d,col,layer=L_CLOTH){
    s.quad(a,b,c,d,col,layer,.83);s.quad(d,c,b,a,col,layer,.83);
  }
  function cap(s,x,y,z,r,h,skin,glow=false) {
    const bands=[[0,.99],[.17,1.0],[.57,.78],[.87,.42],[1,.10]],n=11;
    const pos=(k,i)=>{
      const a=(i/n)*Math.PI*2+.21, [hh,rr]=bands[k];
      const wave=1+.044*Math.sin(3*a+.4);
      return [x+Math.cos(a)*rr*r*wave,y+hh*h+.062*r*Math.sin(3*a)*(1-hh),z+Math.sin(a)*rr*r*wave];
    };
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n+.21,edge=pos(0,i),next=pos(0,i+1);
      for(let l=0;l<bands.length-1;l++)s.quad(pos(l+1,i),pos(l+1,i+1),pos(l,i+1),pos(l,i),
        mulC(skin,.74+.18*Math.sin(a)+l*.065),L_PLAIN,.78,{emis:glow?.13:0});
      const inner=[x+Math.cos(a)*r*.19,y-.06*r,z+Math.sin(a)*r*.19];
      s.tri([x,y-.10*r,z],edge,next,glow?C(0x80dcb6):C(0x9e917c),L_PLAIN,.8,{emis:glow?.46:.09});
      seg(s,inner,edge,.018*r,.028*r,glow?aqua:C(0xe2ad99),L_PLAIN);
      if(i%3!==1)s.ico(.036*r,edge[0]*.23+pos(2,i)[0]*.77, pos(2,i)[1]+.025*r,edge[2]*.23+pos(2,i)[2]*.77,
        glow?C(0xf9bbd7):C(0xf2c6a0),{d:0,sc:[1.6,.64,1.2],emis:.29});
    }
    s.ico(.11*r,x,y+h,z,skin,{d:0,sc:[1,.42,1],emis:.08});
  }
  function mushroom(s,x,z,h,r,c,glow=true){const start=s.verts;
    seg(s,[x,.02,z],[x+.10*r,h*.5,z-.13*r],r*.16,r*.105,C(0xdcccb8),L_PLAIN);
    seg(s,[x+.10*r,h*.5,z-.13*r],[x+.04*r,h,z],r*.105,r*.17,C(0xc4c2ad),L_PLAIN);
    s.ico(r*.22,x,h*.73,z,C(0xb6bdb4),{d:0,sc:[1,.26,1]});
    cap(s,x+.04*r,h,z,r,r*.45,c,glow);(s.northFungi||=[]).push({start,end:s.verts,x,z,h,r});
  }
  function pod(s,x,y,z,v=1) {const start=s.verts;
    seg(s,[x,y+.4*v,z],[x,y+.72*v,z],.022*v,.016*v,pale);
    s.ico(.235*v,x,y+.19*v,z,aqua,{d:1,sc:[.70,1.21,.72],emis:1.7});
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,dx=Math.cos(a)*.157*v,dz=Math.sin(a)*.157*v;
      seg(s,[x+dx*.3,y-.04*v,z+dz*.3],[x+dx,y+.18*v,z+dz],.025*v,.014*v,pale);
    }
    (s.northPods||=[]).push({start,end:s.verts,x,y,z,v});
  }
  const tree=new Soup(), crowns=[];
  const rings=[[0,1.33],[.9,1.02],[2.1,.77],[3.05,.71],[4.1,.53]],count=11;
  function trunkPoint(index,ring){
    const [h,r]=rings[ring],a=index*2*Math.PI/count+.055*ring;
    return [Math.cos(a)*r*(1+.14*Math.sin(3*a))-.09*ring,h,Math.sin(a)*r+.05*ring];
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<count;i++)tree.quad(trunkPoint(i,j),trunkPoint(i,j+1),trunkPoint(i+1,j+1),trunkPoint(i+1,j),i%3?bark:furrow,L_WOOD,.88);
  for(let i=0;i<8;i++){
    const a=i*.785+.32,cs=Math.cos(a),sn=Math.sin(a),reach=2.05+(i%3)*.29;
    const q=[[cs*.72,1.28,sn*.72],[cs*1.22,.53,sn*1.24],[cs*reach,.10,sn*reach],[cs*(reach+.41),.04,sn*(reach+.33)]];
    for(let j=0;j<3;j++)seg(tree,q[j],q[j+1],[.36,.24,.08][j],[.24,.08,.014][j],i%3?bark:furrow);
  }
  const arms=[
    [[-.30,2.11,0],[-1.18,3.47,-.05],[-2.22,4.08,.19],[-2.64,5.51,.19]],
    [[.14,2.21,-.06],[1.24,3.10,-.56],[2.25,3.92,-.80],[2.73,5.01,-.82]],
    [[-.21,3.18,.10],[-.59,4.64,-.30],[-.94,5.51,-1.15],[-1.16,6.30,-1.62]],
    [[-.18,3.12,.13],[.40,4.52,-.55],[.60,5.37,-1.51],[1.02,5.95,-2.07]],
    [[-.36,2.45,.49],[-.72,3.01,1.13],[-1.32,3.40,1.66],[-1.91,4.11,2.02]]
  ];
  for(const [i,points] of arms.entries()){
    for(let j=0;j<3;j++)seg(tree,points[j],points[j+1],[.49,.37,.24][j],[.37,.24,.11][j],j===0?bark:mulC(bark,1.12));
    const start=tree.verts,e=points[3];
    for(let k=0;k<5;k++){
      const a=k*2.4+i,off=k===0?0:1.09+.36*rng();
      const x=e[0]+Math.cos(a)*off,z=e[2]+Math.sin(a)*off*.8,y=e[1]+(k===0?.74:.12+rng()*.32);
      if(k)seg(tree,points[2],[x,y-.20,z],.15,.048,bark);
      tree.ico(k===0?1.44:1.08,x,y,z,leaf[(k+i)%5],{d:1,sc:[1.04,.58,.88],r:[0,rng()*6,.08],l:L_PLAIN});
      if(k%2===0){
        const tail=[x+.53,y-1.12-rng()*.4,z+.28];
        seg(tree,[x+.46,y,z+.20],tail,.032,.013,leaf[0],L_CLOTH);
        for(let j=0;j<3;j++)tree.ico(.078,x+.51-.07*(j%2),y-.29-j*.23,z+.25,leaf[1],{d:0,sc:[.71,1.6,.56]});
      }
    }
    crowns.push({start,end:tree.verts,pivot:points[2],i});
  }
  // Hexagonal watch house with a glowing door and a balcony between the exposed roots.
  const cabin=new Soup();
  cabin.cyl(1.26,.15,0,0,0,pale,{n:8,l:L_WOOD});
  cabin.cyl(.86,1.27,0,.65,0,C(0x694c55),{n:7,l:L_WOOD});
  for(const a of [-.92,0,.92,2.05]){
    const nx=Math.sin(a),nz=Math.cos(a),xx=.86*nx,zz=.86*nz;
    cabin.box(.47,.59,.075,xx,.70,zz,peach,{l:L_PLAIN,emis:.86, r:[0,a,0]});
    cabin.box(.06,.63,.09,xx+nx*.05,.69,zz+nz*.05,night,{l:L_WOOD,r:[0,a,0]});
    cabin.box(.49,.06,.082,xx+nx*.05,.67,zz+nz*.05,pale,{l:L_WOOD,r:[0,a,0]});
  }
  cap(cabin,0,1.37,0,1.53,.82,C(0x674b87),false);
  for(let i=0;i<8;i++){
    const a=2*Math.PI*i/9-.7,next=a+2*Math.PI/9;
    const x=Math.sin(a)*1.25,z=Math.cos(a)*1.25;
    seg(cabin,[x,.01,z],[x,.45,z],.034,.023,pale);
    if(i!==0)seg(cabin,[x,.42,z],[Math.sin(next)*1.25,.42,Math.cos(next)*1.25],.025,.025,pale);
  }
  tree.merge(cabin,{p:[.55,1.78,1.02]});
  for(let i=0;i<10;i++){
    const a=-.42+i*.21,r=1.32+i*.04,yy=.18+i*.17;
    tree.box(.53,.095,.38,.50+Math.sin(a)*r,yy,.90+Math.cos(a)*r,pale,{l:L_WOOD,r:[0,a,0]});
  }
  pod(tree,2.29,2.86,-.32,1.27);pod(tree,-1.82,2.58,1.61,1.04);
  for(let i=0;i<11;i++){
    const a=rng()*6.28;tree.ico(.038+rng()*.032,Math.cos(a)*(1.1+rng()*1.8),.8+rng()*1.95,Math.sin(a)*(1.4+rng()*1.8),aqua,{d:0,emis:1.8});
  }
  K.install(tree,K.gate,.02).userData.north={crowns,pods:tree.northPods};
  K.lamp({x:K.gate.x+1.3,y:K.gate.y+2.65,z:K.gate.z+2.28},0xffac73,23,5.8);
  K.lamp({x:K.gate.x-2.0,y:K.gate.y+3.6,z:K.gate.z+1.40},0x61dfce,21,5.4);
  function grove(x,z,size){
    const site=K.site(x,z,1.54);if(!site)return;
    const s=new Soup();
    mushroom(s,0,0,2.15*size,1.02*size,caps[1]);
    mushroom(s,-.91,-.10,1.32*size,.72*size,caps[2]);
    mushroom(s,.78,.52,.91*size,.62*size,caps[0]);
    for(let i=0;i<7;i++){const a=i*2.34,r=1.12+rng()*.48;
      mushroom(s,Math.cos(a)*r,Math.sin(a)*r,.23+rng()*.45,.13+rng()*.15,caps[i%3]);
      if(i%2===0)s.ico(.058,Math.cos(a)*r,.62+rng()*.70,Math.sin(a)*r,aqua,{d:0,emis:1.6});
    }
    K.install(s,site,.23).userData.north={fungi:s.northFungi};
    K.lamp({x:site.x+.39,y:site.y+1.0,z:site.z+.48},0x91c2d4,6.3,3.7);
  }
  grove(-10,6,1.32);grove(10.5,3.0,.97);grove(3,11,.74);
  const jetty=K.site(-7,-5,1.3);
  if(jetty){
    const s=new Soup();
    for(let i=0;i<12;i++)s.box(1.36,.13,.21,.10*Math.sin(i*.31),.51,i*.22-1.3,mulC(pale,.67+.30*rng()),{l:L_WOOD,r:[0,.045*Math.sin(i),0]});
    for(const x of [-.57,.57])for(const z of [-1.16,.81]){
      seg(s,[x,-.34,z],[x,.98,z],.073,.05,bark);s.ico(.08,x,.99,z,blue,{emis:.24,d:0});
    }
    seg(s,[-.6,.02,-1.22],[-.74,2.14,-1.07],.105,.065,bark);
    seg(s,[-.74,2.14,-1.07],[-.22,2.31,-1.02],.067,.03,pale);pod(s,-.22,1.62,-1.02,.88);
    K.install(s,jetty,-.47).userData.north={pods:s.northPods};
  }
  return {major:'悬有萤灯的巨根树屋',details:['根间回旋木阶','紫帽伞菇群','苔绿树冠与垂藤','水边摆渡木台']};
}
