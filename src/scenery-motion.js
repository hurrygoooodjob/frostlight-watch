// Animate only the moving points in native Soup meshes. Repeated triangle corners share a sampled path.
function createSceneryMotion(spec,kit,bridgePosition) {
  const turns=Math.PI*2, samples=32, updates=[], meshStats=[];
  const rig={
    on(fn){updates.push(fn);},
    local(mesh,x,y,z){return mesh.localToWorld(new THREE.Vector3(x,y,z));},
    deform(mesh,pose){
      const geometry=mesh.geometry, position=geometry.getAttribute('position'), rest=position.array;
      const unique=new Map(), corners=[], paths=[], source=[], triangles=[];
      let lastTri=-1;
      for(let i=0;i<position.count;i++){
        const j=i*3, x=rest[j], y=rest[j+1], z=rest[j+2];
        const a=pose(x,y,z,.47,i,geometry), b=pose(x,y,z,2.43,i,geometry);
        if(Math.max(Math.abs(a[0]-x),Math.abs(a[1]-y),Math.abs(a[2]-z),
                    Math.abs(b[0]-x),Math.abs(b[1]-y),Math.abs(b[2]-z))<.00001)continue;
        // Matching rest points alone would weld overlapping objects with different hinges.
        const key=[x,y,z,...a,...b].map(val=>Math.round(val*100000)).join('/');
        let index=unique.get(key);
        if(index===undefined){index=source.length;unique.set(key,index);source.push(i);}
        corners.push(j);paths.push(index*3);
        const tri=i-i%3;
        if(tri!==lastTri){triangles.push(tri*3);lastTri=tri;}
      }
      if(!source.length)return;
      const width=source.length*3, frames=new Float32Array(samples*width);
      for(let k=0;k<samples;k++)for(let n=0;n<source.length;n++){
        const i=source[n],j=3*i;
        const p=pose(rest[j],rest[j+1],rest[j+2],turns*k/samples,i,geometry);
        frames.set(p,k*width+n*3);
      }
      const out=new Float32Array(width), offsets=Uint32Array.from(corners), ids=Uint32Array.from(paths);
      const faces=Uint32Array.from(triangles), normal=geometry.getAttribute('normal');
      position.setUsage(THREE.DynamicDrawUsage);if(normal)normal.setUsage(THREE.DynamicDrawUsage);
      // Merge adjacent moving triangles into a few GPU uploads. A flag can be a tiny slice of a whole crane.
      const ranges=[];
      for(const start of faces){
        const prev=ranges[ranges.length-1];
        if(prev&&start-prev.end<=96)prev.end=start+9;
        else ranges.push({start,end:start+9});
      }
      const sparse=ranges.length<=20&&ranges.reduce((sum,r)=>sum+r.end-r.start,0)<rest.length*.72;
      function changed(attr){
        if(sparse){
          attr.clearUpdateRanges();
          for(const r of ranges)attr.addUpdateRange(r.start,r.end-r.start);
        }
        attr.needsUpdate=true;
      }
      if(!geometry.boundingSphere)geometry.computeBoundingSphere();
      geometry.boundingSphere.radius+=1.8;
      const stat={mesh,total:position.count,moving:offsets.length,paths:source.length,representative:source[0]};
      meshStats.push(stat);
      updates.push((phase,normalsDue)=>{
        const u=phase/turns*samples,k=Math.floor(u)%samples,f=u-Math.floor(u);
        const left=k*width,right=((k+1)%samples)*width;
        for(let j=0;j<width;j++)out[j]=frames[left+j]+(frames[right+j]-frames[left+j])*f;
        const dst=position.array;
        for(let i=0;i<offsets.length;i++){
          const j=offsets[i],s=ids[i];dst[j]=out[s];dst[j+1]=out[s+1];dst[j+2]=out[s+2];
        }
        changed(position);
        // Soup has distinct vertices per flat-shaded triangle; fixed architecture keeps its authored normals.
        if(!normalsDue||!normal)return;
        const ns=normal.array;
        for(let i=0;i<faces.length;i++){
          const j=faces[i], ax=dst[j+3]-dst[j], ay=dst[j+4]-dst[j+1], az=dst[j+5]-dst[j+2];
          const bx=dst[j+6]-dst[j], by=dst[j+7]-dst[j+1], bz=dst[j+8]-dst[j+2];
          const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
          const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
          for(let t=j;t<j+9;t+=3){ns[t]=x*inv;ns[t+1]=y*inv;ns[t+2]=z*inv;}
        }
        changed(normal);
      });
    }
  };
  if(spec.key==='fen'||spec.key==='frost')animateNorth(spec,kit,rig);
  else animateInstruments(spec,kit,rig);
  const bridgeProps=spec.key==='fen'?fenBridgeClearing(kit,bridgePosition,rig):null;
  let time=0,since=0,normalTime=0,phase=0;
  for(const apply of updates)apply(0,true);
  return {
    bridgeProps,stats:meshStats,get phase(){return phase;},
    update(dt){
      if(!Number.isFinite(dt)||dt<=0)return;
      time=(time+dt)%6;since+=dt;normalTime+=dt;
      if(since+1e-7<1/30)return;
      since%=1/30;
      const normalsDue=normalTime>=.10;
      if(normalsDue)normalTime%=.10;
      phase=time/6*turns;
      for(const apply of updates)apply(phase,normalsDue);
    }
  };
}

// A small bank beside the fighting lane repeats the woodland's own gilled caps and hanging seed lantern.
function fenBridgeClearing(K,bridge,rig) {
  const {board}=K;
  const route=pathAt(board,board.ci0*PATH_STEP,{}),home=bridge||route;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const tangent={x:route.tx,z:route.tz},normal={x:-route.tz,z:route.tx};
  // Pick the same bank in both previews and combat, clear of the traveled road and tower pads.
  let bank,best=-Infinity;
  for(const side of [-1,1])for(const along of [-2.8,2.8,-1.6,1.6])for(const out of [3.35,4.25]){
    const p={x:home.x+along*tangent.x+side*out*normal.x,z:home.z+along*tangent.z+side*out*normal.z};
    const road=board.dRoadAt(p.x,p.z),stream=board.dStrAt(p.x,p.z);
    const sites=Math.min(...K.reservations.map(r=>dist(r,p)-r.radius),...board.pads.map(r=>dist(r,p)-1.3));
    const obstacles=board.topAt(p.x,p.z)-board.heightAt(p.x,p.z);
    const score=Math.min(sites,4)-4*Math.max(0,2.8-road)-3*Math.max(0,1.3-stream)
      -2*Math.max(0,obstacles-1.3)-.18*out;
    if(score>best){best=score;bank=p;}
  }
  const root=new THREE.Group();root.name='Fen bridge clearing';
  root.position.set(bank.x,board.heightAt(bank.x,bank.z)+.035,bank.z);board.group.add(root);
  // Slice a single ornament, retaining its atlas layers, UVs, pigment and emission.
  function clonePiece(mesh,cut,pivot){
    const g=new THREE.BufferGeometry();
    for(const [key,a] of Object.entries(mesh.geometry.attributes)){
      const n=a.itemSize;
      g.setAttribute(key,new THREE.BufferAttribute(a.array.slice(cut.start*n,cut.end*n),n,a.normalized));
    }
    g.translate(-pivot[0],-pivot[1],-pivot[2]);g.computeBoundingSphere();
    const piece=new THREE.Mesh(g,mesh.material);piece.castShadow=piece.receiveShadow=true;root.add(piece);return piece;
  }
  function localFloor(x,z){return board.heightAt(bank.x+x,bank.z+z)+.035-root.position.y;}
  const tree=K.installed[0],grove=K.installed[1],fungi=grove.userData.north.fungi;
  const mushrooms=[];
  for(const [i,scale,along] of [[0,.64,-.75],[1,.60,.06],[2,.63,-1.27]]){
    const f=fungi[i],m=clonePiece(grove,f,[f.x,0,f.z]);
    m.name='Bridge mushroom '+(i+1);mushrooms.push(m);
    const x=tangent.x*along+normal.x*.28*(i%2),z=tangent.z*along+normal.z*.28*(i%2);
    m.position.set(x,localFloor(x,z),z);
    rig.on(p=>{
      const t=p-i*.86,bend=.13*Math.sin(t)+.085*Math.sin(2*t-.47),squat=.5+.5*Math.cos(t);
      m.rotation.z=bend;m.rotation.x=.077*Math.sin(t+.84);
      m.scale.set(scale*(1+.07*squat),scale*(1-.13*squat*squat),scale*(1+.05*squat));
    });
  }
  const px=tangent.x*.88,pz=tangent.z*.88;
  const stand=new Soup(), yy=localFloor(px,pz),bark=C(0x523c42),wood=C(0x91715b);
  const branch=[[px,yy-.12,pz],[px+.09,yy+1.42,pz],[px-.27,yy+2.22,pz+.03],[px-.78,yy+2.35,pz+.07]];
  for(let j=0;j<3;j++)stand.seg(branch[j],branch[j+1],[.14,.10,.066][j],[.10,.065,.035][j],j<2?bark:wood,{l:L_WOOD,n:7});
  const post=new THREE.Mesh(stand.build(),MAT.world);post.name='Root lantern branch';post.castShadow=true;root.add(post);
  const cut=tree.userData.north.pods[0],pod=clonePiece(tree,cut,[cut.x,cut.y+.72*cut.v,cut.z]);
  pod.name='Bridge seed lantern';pod.position.fromArray(branch[3]);pod.scale.setScalar(1.34);
  const surface=pod.geometry.attributes.aSurf,base=surface.array.slice(),lightCorners=[];
  for(let j=0;j<surface.count;j++)if(surface.getW(j)>.4)lightCorners.push(j*4+3);
  rig.on(p=>{
    pod.rotation.z=.30*Math.sin(p-.45)+.09*Math.sin(2*p);pod.rotation.x=.17*Math.cos(p);
    const glow=.34+.44*(.5+.5*Math.cos(p))**2;
    for(const j of lightCorners)surface.array[j]=base[j]*glow;
    surface.needsUpdate=true;
  });
  const bugs=[],body=new THREE.IcosahedronGeometry(1,0),start=new THREE.Vector3(...branch[3]);
  start.y-=.83;const end=mushrooms[0].position.clone();end.y+=1.62;
  for(let i=0;i<7;i++){
    const mat=new THREE.MeshBasicMaterial({color:i%3?new THREE.Color(.48,1.48,.92):new THREE.Color(1.34,1.02,.36),
      transparent:true,opacity:1,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending});
    const b=new THREE.Mesh(body,mat);b.name='Bridge firefly '+(i+1);root.add(b);bugs.push(b);
    rig.on(p=>{
      const a=p+i*.91,t=.5-.5*Math.cos(a),wing=.5+.5*Math.sin(p*3+i);
      b.position.lerpVectors(start,end,t);
      const excursion=.48+.31*(i%4),lift=Math.sin(a)**2;
      b.position.x+=excursion*Math.sin(2*a+i)+.42*lift*tangent.x;
      b.position.z+=excursion*Math.cos(2*a)+.42*lift*tangent.z;
      b.position.y+=1.05*lift+.33*Math.cos(2*a+i);
      b.scale.setScalar(.087+.053*wing);mat.opacity=.59+.39*wing;
    });
  }
  return {root,pod,mushrooms,fireflies:bugs};
}
