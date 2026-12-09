// A perforated solar standard stands over a turquoise sanctuary; its shadow can be read from the road.
function setDunesStage(K) {
  const rng = makeRng(53209);
  const sandstone=C(0xc89a62), limestone=C(0xf3cf88), umber=C(0x80583b), gold=C(0xe9ad42);
  const amber=C(0xffda75), turquoise=C(0x37a896), lapis=C(0x276474), stripe=C(0x645262);
  const masonry={l:L_MASON}, gilded={l:L_METAL,rough:.38}, enamel={l:L_METAL,rough:.54,emis:.10};
  const details=[];
  function polyRod(s,a,b,r,c,layer=L_METAL){s.seg(a,b,r,r,c,{l:layer,n:7});}
  function turret(s,x,z,h) {
    s.box(1.04,.20,1.04,x,.10,z,limestone,masonry);
    s.cyl(.54,h,x,h/2+.14,z,sandstone,{l:L_MASON,n:4,rt:.56,r:[0,.785,0]});
    for(const f of [.18,.74])s.cyl(.525-.20*f,.1,x,.14+h*f,z,turquoise,{n:4,l:L_METAL,r:[0,.785,0]});
    s.cone(.31,.56,x,h+.41,z,gold,{l:L_METAL,n:4,r:[0,.785,0]});
  }
  function solarTemple(){
    const s=new Soup();
    s.box(7.35,.40,4.48,0,.19,0,umber,masonry);
    for(let i=0;i<4;i++){
      const w=6.95-i*.72,d=4.13-i*.42,y=.48+i*.38;
      s.box(w,.42,d,0,y,0,i%2?limestone:sandstone,masonry);
      s.box(w+.035,.095,d+.04,0,y+.18,0,i===2?turquoise:umber,masonry);
    }
    for(let i=0;i<6;i++)s.box(1.25,.23*(i+1),.41,0,.115*(i+1),2.95-i*.36,limestone,masonry);
    for(const side of [-1,1]) {
      s.cyl(.53,1.9,side*1.43,2.81,0,lapis,{l:L_MASON,n:6,rt:.84});
      s.cyl(.63,.21,side*1.43,1.91,0,gold,{...gilded,n:6});
      for(let i=0;i<3;i++)s.cyl(.49,.12,side*1.43,2.3+i*.47,0,turquoise,{...enamel,n:6});
      s.cyl(.63,.35,side*1.43,3.78,0,gold,{...gilded,n:6,rt:.85});
      turret(s,side*2.76,.73,2.17);
    }
    // Flat annuli with an actual hole and raised bezels remain legible above the stepped roof.
    const cy=5.65;
    const radial=(r,a,z)=>[r*Math.cos(a),cy+r*Math.sin(a),z];
    function annulus(inner,outer,depth,c){
      for(let i=0;i<44;i++){
        const a=i*TAU/44,b=(i+1)*TAU/44,f=depth/2;
        s.quad(radial(inner,a,f),radial(outer,a,f),radial(outer,b,f),radial(inner,b,f),c,L_METAL,.37,{emis:.20});
        s.quad(radial(inner,b,-f),radial(outer,b,-f),radial(outer,a,-f),radial(inner,a,-f),c,L_METAL,.44);
        s.quad(radial(outer,a,-f),radial(outer,b,-f),radial(outer,b,f),radial(outer,a,f),gold,L_METAL,.55);
        s.quad(radial(inner,b,-f),radial(inner,a,-f),radial(inner,a,f),radial(inner,b,f),umber,L_METAL,.61);
      }
    }
    (K.motionCuts||={})['sun']={start:s.verts};annulus(1.92,2.28,.30,gold);
    annulus(1.86,1.93,.36,amber);
    annulus(2.19,2.26,.36,amber);
    annulus(.60,.78,.23,turquoise);
    for(let i=0;i<16;i++){
      const a=i*TAU/16;
      const left=radial(2.24,a-.065,0),right=radial(2.24,a+.065,0),tip=radial(i%2?2.65:2.98,a,0);
      const ridge=radial(2.47,a,.17);
      s.tri(left,ridge,tip,amber,L_METAL,.36,{emis:.12});s.tri(ridge,right,tip,gold,L_METAL,.4,{emis:.08});
      s.tri(tip,right,left,gold,L_METAL,.55);
      if(i%2===0) polyRod(s,radial(.72,a,0),radial(1.89,a+.18,0),.065,gold);
      const gem=radial(2.09,a,.19);
      s.ico(.085,...gem,i%2?lapis:turquoise,{d:0,emis:.13});
    }
    s.ico(.47,0,cy,0,turquoise,{d:1,sc:[.86,1.22,.66],emis:.35});
    polyRod(s,[0,cy-.62,0],[0,cy+.62,0],.032,gold);
    K.motionCuts['sun'].end=s.verts;K.install(s,K.gate,.29);
    K.lamp({x:K.gate.x+.5,y:K.gate.y+4.0,z:K.gate.z+2.0},0xffcd79,36,9);
  }
  function raisedColumn(s,x,z,h,whole){
    s.box(1.22,.28,1.22,x,.14,z,umber,masonry);
    s.box(1.1,.14,1.1,x,.34,z,limestone,masonry);
    for(let j=0;j<Math.ceil(h/.45);j++){
      const y=.40+j*.45;
      s.cyl(.40,.43,x,y+.215,z,j%5===2?lapis:sandstone,{n:9,rt:.98,l:L_MASON});
    }
    if(whole){
      s.cyl(.43,.34,x,h+.57,z,turquoise,{n:8,rt:1.65,l:L_METAL});
      s.box(1.47,.27,1.38,x,h+.88,z,limestone,masonry);
    }
  }
  function ruins(){
    const site=K.site(-8,10,2.0);if(!site)return;
    const s=new Soup();
    raisedColumn(s,-1.22,.15,2.70,true);raisedColumn(s,1.27,.13,1.40,false);
    s.box(2.0,.58,.76,-.93,3.82,.13,limestone,{l:L_MASON,r:[0,0,-.09]});
    for(let k=0;k<5;k++)s.box(.28,.23,.79,-1.73+k*.33,3.76,.13,k%2?lapis:gold,masonry);
    s.cyl(.40,1.60,1.02,.54,1.38,sandstone,{l:L_MASON,n:9,r:[.1,.28,1.46]});
    K.install(s,site,-.18);details.push('残柱门廊');
  }
  function camel(s,x,z,shift,hide){
    const f=(dx,y,dz)=>[x+dx,y,z+dz];
    for(const sign of [-1,1])for(const end of [-1,1]){
      const a=f(sign*.19,.76,end*.48),b=f(sign*.21,.40,end*.49+shift*sign*.10),c=f(sign*.22,.07,end*.50+shift*sign*.17);
      polyRod(s,a,b,.083,hide,L_PLAIN);polyRod(s,b,c,.058,hide,L_PLAIN);
      s.box(.14,.09,.20,c[0],.055,c[2]+.03,umber);
    }
    s.sph(.53,x,1.01,z,hide,{sc:[.60,.78,1.25],w:8,h:5});
    s.ico(.36,x,1.37,z-.12,hide,{sc:[.62,1.03,.82],d:1});
    s.seg(f(0,1.03,.44),f(0,1.72,.71),.20,.12,hide,{n:7});
    s.seg(f(0,1.72,.71),f(.012,1.87,.76),.12,.14,hide,{n:7});
    s.sph(.19,x,1.86,z+.87,hide,{sc:[.65,.77,1.03],w:7,h:5});
    for(const side of [-1,1]){
      s.cone(.058,.15,x+side*.083,2.01,z+.75,hide,{n:5});
      s.box(.16,.37,.54,x+side*.31,1.02,z-.20,turquoise,{l:L_CLOTH});
      s.box(.18,.05,.57,x+side*.31,.91,z-.20,gold,{l:L_CLOTH});
    }
    s.seg(f(0,1.11,-.50),f(0,.63,-.72),.028,.023,umber,{n:5});
  }
  function caravan(){
    const loc=K.site(8,9,2.0);if(!loc)return;
    const s=new Soup();
    (K.motionCuts||={})['camel1']={start:s.verts};camel(s,-1.08,.15,1,C(0xb8814f));K.motionCuts['camel1'].end=s.verts;(K.motionCuts||={})['camel2']={start:s.verts};camel(s,-.04,-1.32,-1,C(0xdca56b));
    K.motionCuts['camel2'].end=s.verts;const awning=C(0x2e9f9b);
    for(const x of [1.05,2.72])for(const z of [-.84,.83])polyRod(s,[x,0,z],[x,1.61,z],.048,umber,L_WOOD);
    (K.motionCuts||={})['awning']={start:s.verts};for(let j=0;j<5;j++){
      const x=1.0+j*.36,cc=j%2?limestone:awning;
      s.quad([x,1.55,1.0],[x+.36,1.55,1.0],[x+.36,1.89,0],[x,1.89,0],cc,L_CLOTH,.91);
      s.quad([x,1.89,0],[x+.36,1.89,0],[x+.36,1.58,-.97],[x,1.58,-.97],cc,L_CLOTH,.91);
      s.box(.36,.18,.04,x+.18,1.48,1,cc,{l:L_CLOTH});
    }
    K.motionCuts['awning'].end=s.verts;s.cyl(.27,.51,2.4,.30,1.04,turquoise,{n:8,rt:.75,l:L_MASON});PROP.crate(s,1.66,0,.52,.49,rng);
    K.install(s,loc,-.29);details.push('驮队和绿洲布棚');
  }
  function votives(){
    const site=K.site(11,-3,1.28);if(!site)return;
    const s=new Soup();turret(s,0,0,3.42);turret(s,.94,.53,1.34);
    for(let k=0;k<3;k++)s.rock(.24+k*.055,k*.35-.75,.14,.57+.19*k,sandstone,{d:0});
    K.install(s,site,.32);details.push('青釉方尖碑');
  }
  solarTemple();ruins();caravan();votives();
  return {major:'日轮阶梯神殿',details};
}
