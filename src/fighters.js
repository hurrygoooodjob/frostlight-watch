// Four unique champion figures built in the same vertex-coloured material as the bridge cast.
function makeArenaFighter(id) {
  const s=new Soup();
  const skin=C(id==='lee'?0xcd8050:id==='yasuo'?0xd19c7b:0xe5b79a);
  const hide=C(0x54403d), iron=C(0x586574), steel=C(0xb8ccdc), gold=C(0xe9b76e);
  const hair=C(0x20283a), green=C(0x60d2a2), dark=C(0x263045), band=C(0xe7dbc6);
  const trim=C(0xba555a), silk=C(0x525c96);
  const ball=(p,size,c,scale=[1,1,1],em=0)=>s.ico(size,...p,c,{d:1,sc:scale,emis:em});
  const rod=(a,b,r0,r1,c,l=L_CLOTH)=>s.seg(a,b,r0,r1,c,{n:8,l});
  function blade(points,c,edge,width=.065) {
    const middle=points.reduce((r,p)=>r.map((v,i)=>v+p[i]/points.length),[0,0,0]);
    const left=[middle[0]-width,middle[1],middle[2]],right=[middle[0]+width,middle[1],middle[2]];
    for(let i=0;i<points.length;i++) {
      const j=(i+1)%points.length;
      s.tri(points[i],points[j],left,c,L_METAL,.43);
      s.tri(points[j],points[i],right,i%3?c:edge,L_METAL,.45);
    }
  }
  function body(color,shoulder=.40,waist=.27) {
    rod([0,.89,0],[0,1.36,0],waist*.90,waist,color);
    rod([0,1.29,0],[0,1.71,.01],waist,shoulder,color);
    rod([0,1.71,.01],[0,1.88,.02],shoulder,.16,color);
    rod([0,1.82,0],[0,2.02,.015],.128,.13,skin,L_PLAIN);
    ball([0,2.10,.03],.315,skin,[.91,1.13,.9]);
  }
  function legs(color,boots) {
    for(const k of [-1,1]) {
      const hip=[k*.17,1.07,0],knee=[k*.27,.60,k*.095],ankle=[k*.31,.16,k*.14];
      rod(hip,knee,.194,.154,color); rod(knee,ankle,.155,.108,boots);
      ball([ankle[0],.118,ankle[2]+.065],.16,boots,[.93,.66,1.43]);
    }
  }
  function arm(k,elbow,wrist,color,fore,wrap=false) {
    const shoulder=[k*.31,1.70,.035];
    rod(shoulder,elbow,.155,.118,color); rod(elbow,wrist,.123,.085,fore);
    if(wrap) for(let i=0;i<4;i++){
      const blend=t=>elbow.map((n,j)=>n+(wrist[j]-n)*t);
      rod(blend(.19+i*.18),blend(.28+i*.18),.122-i*.008,.117-i*.008,band);
    }
    ball(wrist,.108,skin,[.92,.91,1.07]);
  }
  let tip;
  if(id==='lee'){
    const red=C(0xa63839), pants=C(0x773c30);
    legs(pants,band);body(skin,.42);
    for(const k of [-1,1]) {
      ball([k*.186,1.65,.166],.193,skin,[1.15,.82,.82]);
      ball([k*.095,1.40,.206],.111,skin,[.93,1.18,.72]);
      for(let i=0;i<3;i++) rod([k*.31,.20+i*.105,k*.13],[k*.30,.26+i*.105,k*.13],.12+i*.008,.125+i*.008,hide);
    }
    rod([0,1.08,0],[0,1.24,0],.281,.285,red);
    s.box(.24,.38,.07,-.13,.92,.24,red,{l:L_CLOTH,r:[-.2,.13,-.25]});
    rod([0,2.09,.028],[0,2.19,.028],.298,.29,red);
    for(const side of [-1,1]) {
      rod([-.13,2.15,-.205],[-.33,2.14,-.51],.081,.068,red);
      rod([-.33,2.14,-.51],[-.41,1.97+side*.12,-.75],.068,.012,red);
    }
    ball([0,2.28,-.02],.056,hide,[1,.63,.8]);
    arm(-1,[-.53,1.58,.12],[-.29,1.94,.43],skin,skin,true);
    arm(1,[.55,1.50,.30],[.52,1.62,.74],skin,skin,true);
    ball([.52,1.64,.80],.16,band); ball([-.28,1.95,.48],.146,band);
    tip=[.52,1.64,.87];
  }else if(id==='yasuo'){
    const blue=C(0x345385), denim=C(0x344864),wrap=C(0x9a7e69);
    legs(denim,hide);body(skin,.37);
    ball([-.28,1.69,.01],.258,steel,[1.4,.78,1.27]);
    for(let j=0;j<3;j++)s.box(.39,.068,.43,-.38-j*.022,1.66-j*.09,.02,iron,{r:[0,0,-.20],l:L_METAL});
    rod([0,1.70,.005],[0,1.91,0],.35,.244,blue);
    for(const k of [-1,1])rod([-.11,1.78,-.19],[-.42,1.44+k*.13,-.60],.12,.035,blue);
    rod([0,2.22,.015],[0,2.42,-.042],.291,.19,hair);
    for(let j=0;j<4;j++)rod([-.11+j*.072,2.35,-.10],[-.18+j*.043,2.70,-.46],.159,.12,hair);
    rod([-.10,2.67,-.41],[-.04,2.84,-.73],.20,.14,hair);
    rod([-.04,2.84,-.73],[.07,2.65,-1.04],.15,.014,hair);
    rod([.02,2.37,.16],[-.24,2.02,.31],.123,.015,hair);
    rod([0,1.08,0],[0,1.29,0],.281,.289,wrap);
    arm(-1,[-.57,1.41,.09],[-.62,1.28,.46],skin,wrap);
    arm(1,[.50,1.40,.26],[.55,1.44,.63],skin,hide);
    rod([.42,1.52,.23],[.57,1.42,.72],.065,.065,hide);ball([.56,1.43,.71],.113,gold,[1.0,1.0,.49]);
    blade([[.56,1.37,.72],[.56,1.52,.73],[.65,1.55,1.49],[.81,1.83,2.19],[.72,1.55,1.84]],steel,C(0xe9f9ff),.052);
    rod([-.39,.95,-.08],[-.62,.43,-1.02],.075,.037,dark,L_METAL); tip=[.81,1.83,2.19];
  }else if(id==='riven'){
    const olive=C(0x757957), scarf=C(0x978a6f),white=C(0xe0e7dc);
    legs(olive,hide);body(olive,.34);
    rod([0,1.15,.02],[0,1.29,.02],.277,.285,hide);
    for(const k of [-1,1])rod([k*.21,1.08,.10],[k*.33,.69,.15],.13,.09,scarf);
    rod([0,1.75,0],[0,1.89,0],.30,.22,scarf);
    arm(-1,[-.45,1.39,.13],[-.47,1.25,.43],skin,hide);
    arm(1,[.54,1.44,.18],[.45,1.26,.55],olive,iron);
    ball([.34,1.72,.015],.22,iron,[1.35,.86,1.22]);
    ball([0,2.26,-.032],.292,white,[1,.72,.95]);
    for(const [x,y,z] of [[-.28,2.15,.09],[.25,2.17,.05],[.09,2.27,.12],[-.13,2.30,.12]])rod([x*.63,2.37,-.017],[x,y-.08,z+.18],.121,.015,white);
    rod([-.04,2.37,-.16],[-.16,2.58,-.42],.134,.04,white);
    rod([.35,1.33,.21],[.52,1.21,.81],.082,.092,hide);
    rod([.53,1.03,.77],[.53,1.55,.77],.088,.06,iron,L_METAL);
    blade([[.52,1.11,.81],[.63,1.51,.78],[.77,1.70,1.42],[.86,1.94,1.82],[.82,1.63,1.72],[.82,1.65,2.07],[.68,1.17,1.58],[.57,1.07,1.32]],C(0x799385),C(0xdce6cf));
    rod([.72,1.39,1.01],[.78,1.42,1.23],.033,.032,green,L_METAL);
    rod([.78,1.42,1.23],[.83,1.57,1.41],.032,.024,green,L_METAL); tip=[.82,1.65,2.07];
  }else if(id==='zed'){
    legs(dark,iron);body(dark,.39);
    ball([0,2.13,.014],.317,iron,[1.02,1.18,.96]);
    ball([0,2.04,.19],.208,C(0x343844),[.96,.87,.61]);
    for(const k of [-1,1]) {
      rod([k*.035,2.12,.286],[k*.208,2.19,.251],.03,.015,C(0xff5e57),L_METAL);
      rod([k*.233,2.09,.16],[k*.314,2.32,-.073],.063,.034,steel,L_METAL);
      ball([k*.331,1.68,.015],.254,iron,[1.35,.73,1.25]);
      rod([k*.34,1.70,-.06],[k*.69,1.97,-.27],.13,.004,steel,L_METAL);
      rod([k*.39,1.61,0],[k*.72,1.76,-.16],.1,.005,iron,L_METAL);
      arm(k,[k*.52,1.35,.16],[k*.52,1.48,.53],dark,iron);
      for(let j=0;j<2;j++) {
        const x=k*(.49+j*.13);
        blade([[x,1.38,.38],[x,1.58,.36],[x+k*.10,1.62,.72],[x+k*.15,1.65,1.32],[x+k*.09,1.42,.91]],steel,iron,.04);
      }
      rod([k*.21,1.35,.21],[k*.07,1.57,.32],.043,.03,trim);
      rod([k*.08,1.83,-.13],[k*.34,1.17,-.42],.095,.037,trim);
    }
    rod([0,1.09,0],[0,1.23,0],.273,.29,trim);tip=[.66,1.65,1.32];
  }else throw Error('Unknown champion '+id);
  return {geometry:s.build(),tip:new THREE.Vector3(...tip)};
}
