function animateNorth(spec,K,rig){
  if(spec.key!=='frost'&&spec.key!=='fen')return;
  const TAU=Math.PI*2,sin=Math.sin,cos=Math.cos;
  const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
  function classify(mesh,parts){
    const indices=new Int16Array(mesh.geometry.attributes.position.count).fill(-1);
    parts.forEach(({start,end},i)=>indices.fill(i,start,end));
    return indices;
  }
  function glowAt(mesh,entries){
    const surf=mesh.geometry.attributes.aSurf,groups=[];
    for(const r of entries){
      const offsets=[],initial=[];
      for(let j=r.start;j<r.end;j++){
        const base=surf.getW(j);
        if(base>.27){offsets.push(j*4+3);initial.push(base);}
      }
      groups.push({offsets,initial});
    }
    if(!groups.some(g=>g.offsets.length))return;
    surf.setUsage(THREE.DynamicDrawUsage);
    rig.on(p=>{
      surf.clearUpdateRanges();
      for(let k=0;k<groups.length;k++){
        const {offsets,initial}=groups[k],scale=.53+1.44*(.5+.5*cos(p-k*1.95))**2;
        for(let i=0;i<offsets.length;i++)surf.array[offsets[i]]=initial[i]*scale;
        if(offsets.length)surf.addUpdateRange(offsets[0],offsets[offsets.length-1]-offsets[0]+1);
      }
      surf.needsUpdate=true;
    });
  }
  function pendulum(x,y,z,anchorX,anchorY,angle){
    const dx=x-anchorX,dy=y-anchorY,c=cos(angle),s=sin(angle);
    return [anchorX+dx*c-dy*s,anchorY+dx*s+dy*c,z];
  }
  if(spec.key==='frost'){
    const [ship,cabinA,cabinB,rack]=K.installed;
    const shipParts=ship.userData.north,iceParts=classify(ship,shipParts.floes);
    rig.deform(ship,(x,y,z,p,j)=>{
      const iceId=iceParts[j];
      if(iceId>=0){
        const a=p+iceId*.83;
        return [x+.12*sin(a),y+.03*cos(2*a),z+.07*cos(a)];
      }
      if(j>=shipParts.cradle&&j<shipParts.mooring)return [x,y,z];
      let xx=x,yy=y,zz=z;
      if(j>=shipParts.sail&&j<shipParts.flag){
        // The yard is pinned; movement builds toward the leech and the lower hem.
        const u=clip((x+2.78)/4.49),v=clip((5.77+.31*u-y)/3.1);
        const gust=sin(p+.63)*.73+.23*sin(2*p+.9);
        zz+=v*(.91*gust+.39*sin(2*p-4.2*u+1.75*v));
        xx+=v*.19*sin(2*p-3.1*u); yy+=v*.17*cos(2*p-2*u);
      }else if(j>=shipParts.flag&&j<shipParts.rigging){
        const d=clip((x+.3)/1.32);
        zz+=d*(.62*sin(2*p-.8*d)+.20*sin(4*p-d)); yy+=d*.24*cos(2*p-d);
      }
      const weight=j>=shipParts.mooring?clip((1.54-z)/1.36):1;
      // Pitch and heel the hull, mast and shields as a single rigid object; the cleats stay moored.
      const roll=(.058*sin(p-.28)+.015*sin(2*p))*weight, pitch=.023*sin(p+1.03)*weight;
      const rel=yy-.92, y1=rel*cos(roll)-zz*sin(roll),z1=zz*cos(roll)+rel*sin(roll);
      return [xx*cos(pitch)-y1*sin(pitch)+.14*sin(p)*weight,
        .92+y1*cos(pitch)+xx*sin(pitch)+.13*sin(2*p+.24)*weight,z1+.10*cos(p)*weight];
    });
    const ornaments=rack.userData.north,fishIds=classify(rack,ornaments.fish);
    rig.deform(rack,(x,y,z,p,j)=>{
      if(j>=ornaments.lantern)return pendulum(x,y,z,.79,2.37,.20*sin(p-.80)+.10*sin(2*p-.77));
      const id=fishIds[j];if(id<0)return [x,y,z];
      const fish=ornaments.fish[id],a=.24*sin(2*p-id*.52)+.10*sin(p-id*.3);
      const q=pendulum(x,y,z,fish.x,2.37,a);q[2]+=(2.37-y)*.13*cos(2*p-id*.52);return q;
    });
    // A short physical chain connects the swinging rack lamp to its fixed beam.
    const chain=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.545,5),new THREE.MeshBasicMaterial({color:0xb99871}));
    rack.add(chain);
    rig.on(p=>{
      const a=.20*sin(p-.80)+.10*sin(2*p-.77);
      chain.position.set(.79+.2725*sin(a),2.37-.2725*cos(a),-.45);chain.rotation.z=a;
    });
    for(const [n,cabin] of [cabinA,cabinB].entries()){
      const size=n?.94:1.18;
      for(let i=0;i<4;i++){
        const material=new THREE.MeshBasicMaterial({color:n?0xcad6db:0xe3ded3,transparent:true,
          opacity:0,depthWrite:false,toneMapped:false});
        const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),material);cabin.add(puff);
        rig.on(p=>{
          const u=(p/TAU+i/4+n*.35)%1;
          const r=size*(.12+.46*u);
          puff.position.set(.79*size+u*(.95+.35*sin(p+n)),(2.82+2.28*u)*size,-.49*size+.23*sin(4*u+n)*u);
          puff.scale.set(r*1.25,r*.78,r);puff.rotation.y=p+i;
          material.opacity=.41*sin(Math.PI*u)**1.35;
        });
      }
    }
    return;
  }
  const [tree,...rest]=K.installed;
  for(const mesh of [tree,...rest]){
    const meta=mesh.userData.north;
    if(!meta)continue;
    if(meta.fungi){
      const entries=meta.fungi,ids=classify(mesh,entries);
      const groveNo=rest.indexOf(mesh);
      rig.deform(mesh,(x,y,z,p,j)=>{
        const id=ids[j];if(id<0)return [x,y,z];
        const f=entries[id],t=p-groveNo*.91-id*.82,up=clip(y/f.h);
        const bend=(.105*sin(t)+.093*sin(2*t-.52))*up;
        const q=pendulum(x,y,z,f.x,0,bend);
        // Bending down briefly spreads a cap; tall and short stalks answer in sequence.
        const capWeight=clip((y-f.h*.73)/(.24*f.h));
        const spring=(.5+.5*sin(t+.45))**4;
        q[0]+=(x-f.x)*.12*spring*capWeight;
        q[1]-=.19*f.h*spring*up;
        q[2]+=.13*up*sin(2*t+.25)+(z-f.z)*.08*spring*capWeight;
        return q;
      });
    }else{
      const crownIds=classify(mesh,meta.crowns||[]),podIds=classify(mesh,meta.pods||[]);
      rig.deform(mesh,(x,y,z,p,j)=>{
        const podId=podIds[j];
        if(podId>=0){
          const q=meta.pods[podId],t=p-(podId+Number(mesh===tree))*.92;
          const tip=pendulum(x,y,z,q.x,q.y+q.v*.72,.33*sin(t-.45)+.11*sin(2*t));
          tip[2]+=(q.y+q.v*.72-y)*.18*cos(t-.1);return tip;
        }
        const cId=crownIds[j];if(cId<0)return [x,y,z];
        const c=meta.crowns[cId],root=c.pivot,t=p-c.i*.20;
        const h=y-root[1],weight=clip(Math.hypot(x-root[0],y-root[1],z-root[2])/1.15);
        return [x+weight*(.42*sin(t)+h*.08*sin(t+.32)),y+.19*weight*sin(2*t+.39*x),
          z+weight*.31*sin(t+1.14)];
      });
      glowAt(mesh,meta.pods||[]);
    }
  }
  // Fireflies take off in groups at the lamps, arc above the roots, then settle into the grove.
  const lanterns=tree.userData.north.pods;
  const amber=new THREE.Color(1.2,1.01,.38), mint=new THREE.Color(.32,1.45,.94);
  const baseGeo=new THREE.IcosahedronGeometry(1,0);
  for(let i=0;i<13;i++){
    const root= i%3===0 ? rest[3] : tree, lantern= i%3===0 ? rest[3].userData.north.pods[0] : lanterns[i%2];
    const start=rig.local(root,lantern.x,lantern.y+.12,lantern.z);
    const endMesh=rest[i%3], end=rig.local(endMesh,.12*(i%4)-.20,1.25+(i%3)*.30,0);
    const pigment=i%4===0?amber:mint;
    const mat=new THREE.MeshBasicMaterial({color:pigment,transparent:true,opacity:1,toneMapped:false,
      blending:THREE.AdditiveBlending,depthWrite:false});
    const bug=new THREE.Mesh(baseGeo,mat);K.board.group.add(bug);
    rig.on(p=>{
      const t=(p/TAU+i*.193)%1;
      const travel=.5-.5*cos(t*Math.PI),weight=sin(t*Math.PI);
      bug.position.copy(start).lerp(end,travel);
      bug.position.x+=weight*(.62*cos(TAU*3*t+i));
      bug.position.y+=weight*(1.12+.46*sin(TAU*2*t+i));
      bug.position.z+=weight*.59*sin(TAU*3*t+i);
      const pulse=.5+.5*sin(TAU*3*t+i),a=weight*(.42+.58*pulse);
      bug.scale.setScalar(.12+.053*pulse);mat.opacity=a;
    });
  }
}
