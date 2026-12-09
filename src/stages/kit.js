// Sample the original, already-baked board. New landmarks reserve physical ground before the next one is placed.
function makeStageKit(B, cast, spec) {
  const gate={x:B.kx,z:-13.1,y:B.heightAt(B.kx,-13.1)};
  const installed=[],reservations=[{x:gate.x,z:gate.z,radius:3.9}];
  const heroes=[cast.ashe,cast.lux].filter(Boolean).map(p=>({x:p[0],z:p[2]}));
  const half=BH,side=80,cell=half*2/side;
  const ground=new Float32Array(side*side), tops=new Float32Array(side*side);
  const grid=n=>Math.max(0,Math.min(side-1,Math.floor((n+half)/cell)));
  const index=(x,z)=>grid(z)*side+grid(x);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++)ground[j*side+i]=B.heightAt(-half+(i+.5)*cell,-half+(j+.5)*cell);
  function mark(x,y,z){
    const n=index(x,z);
    tops[n]=Math.max(tops[n],y-ground[n]);
  }
  for(const piece of B.pieces){
    const mesh=piece.mesh;
    if(!mesh.visible || mesh.parent!==B.group || piece.kind==='keep' || piece.kind==='beaconTower')continue;
    const p=mesh.geometry.getAttribute('position').array;
    for(let k=0;k<p.length;k+=9){
      let sx=0,sy=0,sz=0;
      for(let v=k;v<k+9;v+=3){
        const x=p[v]+piece.cx,y=p[v+1]+piece.cy,z=p[v+2]+piece.cz;
        mark(x,y,z);sx+=x;sy+=y;sz+=z;
      }
      mark(sx/3,sy/3,sz/3);
    }
  }
  const probes=[[0,0],[.87,0],[-.87,0],[0,.87],[0,-.87],[.61,.61],[-.61,.61],[.61,-.61],[-.61,-.61]];
  const need=(target,clearance)=>Math.max(0,target-clearance);
  const distance=(x,z,p)=>Math.hypot(x-p.x,z-p.z);
  function site(tx,tz,radius){
    const edge=half-radius-.52;
    let scoreBest=Infinity,best;
    for(let z=-edge;z<=edge;z+=.57)for(let x=-edge;x<=edge;x+=.57){
      const y=B.heightAt(x,z);
      let hardware=0,plant=0,slope=0;
      for(const other of reservations)hardware=Math.max(hardware,need(radius+other.radius+.52,distance(x,z,other)));
      for(const hero of heroes)hardware=Math.max(hardware,need(radius+2.4,distance(x,z,hero)));
      for(const pad of B.pads)hardware=Math.max(hardware,need(radius+(pad.tower?1.90:1.30),distance(x,z,pad)));
      const road=need(radius+.99,B.dRoadAt(x,z));
      const stream=need(radius+1.08,B.dStrAt(x,z));
      let water=stream;
      for(const pond of B.ponds||[])water=Math.max(water,need(radius*.75+pond.r+.35,distance(x,z,pond)));
      for(const [dx,dz] of probes){
        const px=x+dx*radius,pz=z+dz*radius;
        slope=Math.max(slope,Math.abs(B.heightAt(px,pz)-y));
        plant=Math.max(plant,tops[index(px,pz)]);
      }
      // Keep the weighted fallback deterministic even on dense wetland and switchback maps.
      // Road or landmark overlap has a much higher price than moving farther from the preferred end.
      const score=Math.hypot(x-tx,z-tz)+55*hardware+47*road+39*water+13*slope+22*need(plant,.64)+2.2*plant;
      if(score<scoreBest){best={x,y,z};scoreBest=score;}
    }
    if(!best)throw Error('No ground inside board for '+spec.name);
    reservations.push({x:best.x,z:best.z,radius});
    return best;
  }
  function install(soup,where,yaw=0){
    const geom=soup.build(), mesh=new THREE.Mesh(geom,MAT.world);
    mesh.position.set(where.x,where.y,where.z);mesh.rotation.y=yaw;
    mesh.castShadow=true;mesh.receiveShadow=true;B.group.add(mesh);installed.push(mesh);
    const reservation=reservations.find(p=>Math.abs(p.x-where.x)<.01&&Math.abs(p.z-where.z)<.01);
    if(reservation){
      const bb=geom.boundingBox||new THREE.Box3().setFromBufferAttribute(geom.attributes.position);
      reservation.radius=Math.max(reservation.radius,.88*Math.max(Math.abs(bb.min.x),Math.abs(bb.max.x),Math.abs(bb.min.z),Math.abs(bb.max.z)));
    }
    return mesh;
  }
  function lamp(where,color,intensity,range){
    const c=Array.isArray(color)?new THREE.Color(...color):new THREE.Color(color);
    const light=new THREE.PointLight(c,intensity,range,2);
    light.position.set(where.x,where.y,where.z); B.group.add(light);return light;
  }
  return {board:B,gate,site,install,lamp,installed,reservations};
}
