function animateInstruments(spec,K,rig) {
  if(!['ember','dunes','astral'].includes(spec.key))return;
  const cuts=K.motionCuts;
  if(!cuts)throw Error('The animated landmark bake needs instrumentStageSource for '+spec.key);
  const TAU=2*Math.PI,sin=Math.sin,cos=Math.cos;
  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  const byParent=new Map();
  // Detach triangles with their normals, UVs and atlas channels intact, then rotate whole rigid parts.
  function part(mesh,names,pivot) {
    const src=mesh.geometry;
    if(src.index)throw Error('Expected the native non-indexed Soup mesh');
    const joint=new THREE.Group();joint.position.set(...pivot);mesh.add(joint);
    const pieces=[];
    for(const name of names){
      const cut=cuts[name];if(!cut||cut.end<=cut.start)throw Error('Missing landmark motion cut '+name);
      const geom=new THREE.BufferGeometry();
      for(const [id,attr] of Object.entries(src.attributes)){
        const stride=attr.itemSize;
        const floats=attr.array.slice(cut.start*stride,cut.end*stride);
        geom.setAttribute(id,new THREE.BufferAttribute(floats,stride,attr.normalized));
      }
      geom.computeBoundingSphere();
      const child=new THREE.Mesh(geom,mesh.material);
      child.position.set(-pivot[0],-pivot[1],-pivot[2]);child.castShadow=mesh.castShadow;child.receiveShadow=mesh.receiveShadow;
      joint.add(child);pieces.push(child);
      if(!byParent.has(mesh))byParent.set(mesh,[]);
      byParent.get(mesh).push(cut);
    }
    return {joint,pieces};
  }
  function hideDetachedTriangles() {
    for(const [mesh,ranges] of byParent){
      const indices=[];let cursor=0;
      for(const cut of ranges.sort((a,b)=>a.start-b.start)){
        if(cursor>cut.start)throw Error('Overlapping landmark cuts');
        while(cursor<cut.start)indices.push(cursor++);
        cursor=cut.end;
      }
      while(cursor<mesh.geometry.attributes.position.count)indices.push(cursor++);
      mesh.geometry.setIndex(indices);
    }
  }
  function bead(parent,color,opacity=1) {
    const geometry=new THREE.IcosahedronGeometry(1,0);
    const mat=new THREE.MeshBasicMaterial({color,transparent:opacity!==1,opacity,depthWrite:opacity===1,toneMapped:false});
    const mesh=new THREE.Mesh(geometry,mat);
    parent.add(mesh);return mesh;
  }
  function flag(mesh,poleX) {
    rig.deform(mesh,(x,y,z,t,i,g)=>{
      if(g.getAttribute('aSurf').getX(i)!==7)return [x,y,z];
      const reach=Math.min(1,Math.abs(x-poleX)/.75);
      return [x,y+.07*reach*sin(2*t+3*x),z+.27*reach*sin(2*t+2.1*x)];
    });
  }
  function forge() {
    const [works,crane,hall,coal]=K.installed;
    const hammer=part(hall,['hammer'],[.82,2.84,-.1]).joint;
    const ladle=part(crane,['ladle'],[-.43,3.82,0]).joint;
    const stream=part(crane,['stream'],[0,0,0]).pieces[0];
    const head=(t)=>.1+.46*Math.cos(2*t)-.10*Math.sin(4*t);
    const trolley=(t)=>.47*sin(t);
    const swing=(t)=>.21*sin(t+.8);
    rig.on(t=>{
      hammer.rotation.z=head(t);
      ladle.position.x=-.43+trolley(t);ladle.rotation.z=swing(t);
    });
    // The bottom of the pour stays over its crucible as the suspended ladle travels.
    rig.deform(stream,(x,y,z,t)=>{
      const u=Math.max(0,Math.min(1,(y-.62)/1.55)), a=swing(t);
      const ox=-.91+.43,oy=2.17-3.82;
      const dx=trolley(t)+ox*cos(a)-oy*sin(a)-ox,dy=ox*sin(a)+oy*cos(a)-oy;
      return [x+u*dx,y+u*dy,z];
    });
    flag(crane,1.87);flag(coal,1.16);
    // Each stack has a separate draft; smoke cools and dissipates before restarting.
    for(const [cx,cy,cz,offset,scale] of [[-1.65,6.23,-.28,.04,1],[1.58,5.08,-.52,.44,.83]]){
      for(let i=0;i<4;i++){
        const puff=bead(works,0x8b8290,.55);
        rig.on(t=>{
          const u=(t/TAU+offset+i*.25)%1;
          const r=scale*(.29+.79*u);
          puff.position.set(cx+1.15*u*u+.17*u*sin(TAU*u+i),cy+3.4*u,cz-.38*u);
          puff.scale.set(r,r*.79,r*.82);puff.rotation.y=t+i;
          puff.material.opacity=.55*Math.pow(sin(Math.PI*u),.8);
        });
      }
      for(let i=0;i<3;i++){
        const flame=bead(works,i===1?0xffdb88:0xff8339,.82);
        const furnaceScale=scale===1?1.07:.88;
        rig.on(t=>{
          const f=.5+.5*sin(4*t+i*2.3+offset);
          flame.position.set(cx+(i-1)*.30*furnaceScale,1.18*furnaceScale+.12*f,cz+1.405*furnaceScale);
          flame.scale.set(.09+.02*f,.16+.32*f,.065);
        });
      }
    }
    // Two timed showers follow the two hammer blows in each six-second loop.
    for(let i=0;i<12;i++){
      const spark=bead(hall,i%3?0xffb65c:0xffe9a7,.96);
      const angle=i*2.39996;
      rig.on(t=>{
        const age=(2*t/TAU+.04)%1, u=age/.32;
        spark.visible=u<1;
        if(!spark.visible)return;
        const radius=(.52+.13*(i%5))*u;
        spark.position.set(-.51+cos(angle)*radius,1.25+(.86+.19*(i%4))*4*u*(1-u),-.07+sin(angle)*radius);
        spark.scale.setScalar(.037+.056*(1-u));spark.material.opacity=1-u*.7;
      });
    }
  }
  function desert() {
    const [temple,,camp]=K.installed;
    const sun=part(temple,['sun'],[0,5.65,0]).joint;
    const topping=part(camp,['awning'],[0,0,0]).pieces[0];
    rig.on(t=>{sun.rotation.order='YXZ';sun.rotation.y=.33*sin(t);sun.rotation.z=t;});
    rig.deform(topping,(x,y,z,t)=>{
      const edge=Math.min(1,.15+.85*Math.abs(z)), wave=sin(2*t-2.3*x+.9*z);
      return [x+.038*edge*wave,y+.155*edge*wave,z+.065*edge*sin(2*t-2.3*x+.9*z+.76)];
    });
    for(const [i,name,x0,z0] of [[0,'camel1',-1.08,.15],[1,'camel2',-.04,-1.32]]){
      const {joint,pieces}=part(camp,[name],[x0,0,z0]);
      rig.on(t=>{
        const u=t+.5*Math.PI+i*2.40;
        joint.position.set(-1.23+1.02*cos(u),.045+.046*cos(4*t+i),-.42+1.47*sin(u));
        joint.rotation.y=Math.atan2(-1.02*sin(u),1.47*cos(u));
      });
      rig.deform(pieces[0],(x,y,z,t)=>{
        const front=z>z0?1:-1,side=x>x0?1:-1;
        const weight=Math.max(0,Math.min(1,(.77-y)/.72));
        const gait=sin(4*t+i+((front*side<0)?Math.PI:0));
        return [x,y+.15*weight*Math.max(0,gait),z+.22*weight*gait];
      });
      for(let j=0;j<3;j++){
        const dust=bead(camp,0xddb97b,.31);
        rig.on(t=>{
          const age=(2*t/TAU+j/3+i*.17)%1,u=t+.5*Math.PI+i*2.40-age*.63;
          const r=.12+.22*age;
          dust.position.set(-1.23+1.02*cos(u)+.12*cos(j*2),.12+.22*age,-.42+1.47*sin(u));
          dust.scale.set(r,r*.55,r*.80);dust.material.opacity=.3*sin(Math.PI*age);
        });
      }
    }
  }
  function stars() {
    const [instrument,sky,tower,,moor,,shard1,shard2]=K.installed;
    const pivot=[0,4.72,0],right=v(.77,0,-.638).normalize(),up=v(0,1,0),diag=v(.32,.58,.75).normalize();
    const outer=part(instrument,['meridian'],pivot).joint;
    const brass=part(instrument,['goldOrbit','planet2.58'],pivot).joint;
    const blue=part(instrument,['blueOrbit','planet2.2'],pivot).joint;
    const silver=part(instrument,['silverOrbit','planet1.6'],pivot).joint;
    const core=part(instrument,['core'],pivot).joint;
    const dome=part(tower,['dome'],[0,2.98,0]).joint;
    const tethered=part(moor,['tethered'],[0,0,0]).joint;
    const cable=part(moor,['cables'],[0,0,0]).pieces[0];
    const floatX=t=>.20*sin(t+.8),floatY=t=>.43*sin(t);
    rig.on(t=>{
      outer.quaternion.setFromAxisAngle(right,.32*sin(t));
      brass.quaternion.setFromAxisAngle(right,t);
      blue.quaternion.setFromAxisAngle(up,-t);
      silver.quaternion.setFromAxisAngle(diag,t);
      core.rotation.y=2*t;core.scale.setScalar(1+.075*sin(2*t));
      dome.rotation.y=.93*sin(t-.13);
      tethered.position.set(floatX(t),floatY(t),.14*cos(t));
    });
    rig.deform(cable,(x,y,z,t)=>{
      const u=Math.max(0,Math.min(1,(y-.71)/(3.05-.71)));
      return [x+u*floatX(t),y+u*floatY(t),z+u*.14*cos(t)];
    });
    [shard1,shard2].forEach((shard,i)=>{
      const p=shard.position.clone();
      rig.on(t=>{
        const u=t+.45+i*2.3;
        shard.position.set(p.x+.35*sin(u),p.y+.72*sin(u),p.z+.18*cos(u));
        shard.rotation.y=.23*sin(u+.4);shard.rotation.z=.08*sin(u+.8);
      });
    });
    const points=[[3.4,6.30],[4.37,6.70],[5.13,6.35],[6.15,7.28],[7.18,7.11],[6.70,6.47]];
    const positions=points.map(([x,y])=>v(.77*x-.638*.6,y,-.638*x-.77*.6));
    for(let i=0;i<positions.length;i++){
      const dot=bead(sky,i===3?0xffdea2:0xade7ff,.9);dot.position.copy(positions[i]);
      rig.on(t=>{
        const pulse=(.5+.5*cos(t-i*.70))**7;
        dot.scale.setScalar(.065+.15*pulse);dot.material.opacity=.35+.63*pulse;
      });
    }
    const path=[0,1,2,3,4,5,3,2,1,0];
    for(let i=0;i<3;i++){
      const tracer=bead(sky,i?0x8bd3fc:0xffe4ad,.9);
      rig.on(t=>{
        const pos=((t/TAU+1-i*.012)%1)*(path.length-1), idx=Math.floor(pos);
        tracer.position.lerpVectors(positions[path[idx]],positions[path[idx+1]],pos-idx);
        tracer.scale.setScalar(.13-.029*i);
      });
    }
  }
  if(spec.key==='ember')forge();
  else if(spec.key==='dunes')desert();
  else stars();
  hideDetachedTriangles();
}
