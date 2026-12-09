// Native orbital map viewer. The preview iframe owns this renderer and its entire scene.
function launchMapPreview(spec) {
  const channel='duo-preview', origin=location.protocol==='file:'?'*':location.origin;
  function send(type,more={}) {
    if(parent!==window)parent.postMessage({channel,type,map:spec.id,...more},origin);
  }
  const cleanups=[];
  let disposed=false, raf=0, thumbnailTimer=0, observer, label;
  function listen(node,type,fn,options) {
    node.addEventListener(type,fn,options);
    cleanups.push(()=>node.removeEventListener(type,fn,options));
  }
  function dispose() {
    if(disposed)return;
    disposed=true;
    cancelAnimationFrame(raf);clearTimeout(thumbnailTimer);observer?.disconnect();
    for(const fn of cleanups.splice(0))fn();
    label?.remove();
    if(!R.renderer)return;
    const geometries=new Set(),materials=new Set(),textures=new Set();
    for(const scene of [R.scene,R.fsScene])scene?.traverse(node=>{
      if(node.geometry)geometries.add(node.geometry);
      for(const m of [].concat(node.material||[]))materials.add(m);
      node.shadow?.dispose?.();
    });
    for(const m of Object.values(R.mats||{}))materials.add(m);
    for(const m of materials) {
      for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
      for(const u of Object.values(m.uniforms||{}))if(u?.value?.isTexture)textures.add(u.value);
      m.dispose();
    }
    for(const target of Object.values(R.rt||{})){target.dispose();target.depthTexture?.dispose();}
    for(const texture of textures)texture.dispose();
    for(const geometry of geometries)geometry.dispose();
    R.renderer.dispose();R.renderer.forceContextLoss();
  }

  try {
    const stages={frost:setFrostStage,fen:setFenStage,ember:setEmberStage,dunes:setDunesStage,astral:setAstralStage};
    const names={
      frost:['龙首长船','积雪木屋','码头小屋','晾鱼栈桥','西堤蓝冰浮标','东堤蓝冰浮标','湾口蓝冰浮标'],
      fen:['萤灯树屋','紫帽伞菇林','荧光蘑菇','苔间菇群','摆渡木台'],
      ember:['双炉熔铸车间','链吊浇包','蒸汽锻锤','煤仓与警示旗'],
      dunes:['日轮阶梯神殿','残柱门廊','绿洲驮队','青釉方尖碑'],
      astral:['黄铜浑天仪','悬空六星图','圆顶望远镜塔','黄铜星图桌','缆索浮空星台','悬星石拱','西侧碎星岛','东侧碎星岛']
    };
    configureStage(spec);
    BIOME.start=BIOMES.findIndex(b=>b.key===spec.key);
    initRenderer();initMaterials();resizeRenderer();initLights();initFX();initWeather();initKits();
    const board=G.B=buildBoard(spec.seed,0);
    R.scene.add(board.group);activateBoard(board,true);removeFlame(board.beaconFlame);LT.beaconBase=0;
    const bridge=pathAt(board,board.ci0*PATH_STEP,{});
    const close=[...board.pads].sort((a,b)=>dist2(a.x,a.z,bridge.x,bridge.z)-dist2(b.x,b.z,bridge.x,bridge.z));
    const ashe=close[0];
    const back=pathAt(board,board.ci0*PATH_STEP-3.4,{}),front=pathAt(board,board.ci0*PATH_STEP+3.6,{});
    const length=Math.hypot(front.x-back.x,front.z-back.z)||1, dx=(front.x-back.x)/length,dz=(front.z-back.z)/length;
    function lookout(p) {
      const x=p.x-bridge.x,z=p.z-bridge.z,along=x*dx+z*dz;
      return Math.abs(along-7.4)+2.4*Math.abs(-x*dz+z*dx)+(along<1?30:0);
    }
    const lux=close.slice(1).sort((a,b)=>lookout(a)-lookout(b))[0];
    const kit=makeStageKit(board,{ashe:[ashe.x,ashe.y,ashe.z],lux:[lux.x,lux.y,lux.z]},spec);
    stages[spec.key](kit);
    const scenery=createSceneryMotion(spec,kit,bridge);
    for(const [kind,ratio] of [[spec.tower,.18],[spec.guard,.72],['archer',.91]]) {
      const allowed=board.pads.filter(p=>[ashe,lux,bridge,kit.gate].every(v=>dist2(p.x,p.z,v.x,v.z)>31)
        &&G.towers.every(t=>dist2(t.x,t.z,p.x,p.z)>25));
      const pad=allowed.sort((a,b)=>Math.abs(a.s-board.L*ratio)-Math.abs(b.s-board.L*ratio))[0];
      if(!pad)continue;
      const t=new Tower(pad,kind,board.pads.indexOf(pad));
      t.finish();t.appear=t.em.on=1;if(t.flame)t.flame.on=1;G.towers.push(t);
    }
    FX.smokes.length=0;
    const canvas=R.canvas;
    canvas.style.cssText+=';display:block;width:100%;height:100%;touch-action:none;cursor:grab;image-rendering:auto;';
    canvas.setAttribute('aria-label','三维战场。拖动旋转，滚轮或双指缩放，点选地标，双击复位。');
    label=document.createElement('div');
    label.id='duo-landmark-label';
    label.className='cw-plate';
    label.hidden=true;document.body.appendChild(label);
    // Keep the native lighting and colour grading, with a full-resolution in-focus colour buffer.
    R.mats.dof.fragmentShader='precision highp float; varying vec2 vUv; uniform sampler2D tColor; void main(){gl_FragColor=texture2D(tColor,vUv);}';
    R.mats.dof.needsUpdate=true;R.mats.comp.uniforms.uBloom.value.z=255;R.mats.up.uniforms.uGrain.value=0;
    R.fade=1;R.hudTop=R.shiftY=0;FX.shakeX=FX.shakeY=0;
    board.group.updateMatrixWorld(true);

    const ray=new THREE.Raycaster(),screen=new THREE.Vector2(),sample=new THREE.Vector3();
    const owners=new Map(),surfaces=new Set(),points=[];
    const entries=kit.installed.map((root,i)=>({root,name:names[spec.key][i]}));
    if(scenery.bridgeProps)entries.push({root:scenery.bridgeProps.root,name:'桥头萤灯与菌群'});
    for(const entry of entries) {
      entry.meshes=[];entry.samples=[];
      entry.root.traverseVisible(mesh=>{
        if(!mesh.isMesh)return;
        owners.set(mesh,entry);entry.meshes.push(mesh);
        const positions=mesh.geometry.attributes.position;
        // Samples lie inside triangles so an open ring or arch has a physically pickable location.
        const stride=Math.max(3,3*Math.floor(positions.count/180));
        for(let i=0;i+2<positions.count;i+=stride) {
          const v=new THREE.Vector3().fromBufferAttribute(positions,i);
          v.add(sample.fromBufferAttribute(positions,i+1)).add(sample.fromBufferAttribute(positions,i+2)).multiplyScalar(1/3);
          entry.samples.push({mesh,local:v});
        }
      });
      entry.center=new THREE.Box3().setFromObject(entry.root).getCenter(new THREE.Vector3());
    }
    for(const root of [...board.pieces.map(p=>p.mesh),...entries.map(e=>e.root)]) {
      if(!root.visible||!root.parent)continue;
      root.traverseVisible(mesh=>{
        if(!mesh.isMesh||surfaces.has(mesh))return;
        surfaces.add(mesh);
        const p=mesh.geometry.attributes.position;
        for(let i=0,stride=Math.max(1,Math.floor(p.count/220));i<p.count;i+=stride) {
          sample.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);points.push(sample.x,sample.y,sample.z);
        }
      });
    }
    const pickMeshes=[...surfaces];
    // A rim accent keeps the original pigment visible, especially on leaves and stained glass.
    const glow=new THREE.ShaderMaterial({
      vertexShader:`varying float rim;
        void main(){
          vec3 n=normalize(normalMatrix*normal);
          rim=pow(1.0-abs(n.z),1.6);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`varying float rim;
        void main(){gl_FragColor=vec4(0.94,0.68,0.25,0.023+0.17*rim);}`,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false
    });
    cleanups.push(()=>glow.dispose());
    let selected=null,anchor=null,overlays=[],zoomTween=null,focusZoom=1,focusBlend=0;
    const cameraBias=new THREE.Vector3(),biasAtPick=new THREE.Vector3(),sceneCenter=new THREE.Vector3(),towardPick=new THREE.Vector3();
    const localToScreen=v=>{v.project(R.cam);return {x:(v.x+1)*R.cssW/2,y:(1-v.y)*R.cssH/2};};
    function hit(x,y) {
      screen.set(x/R.cssW*2-1,1-y/R.cssH*2);ray.setFromCamera(screen,R.cam);
      const first=ray.intersectObjects(pickMeshes,false)[0];
      const entry=first&&owners.get(first.object);
      return entry?{entry,point:first.point}:null;
    }
    function select(entry,point) {
      for(const overlay of overlays)overlay.removeFromParent();
      overlays=[];selected=entry;anchor=point?.clone()||entry?.center.clone()||null;
      // Picking alone preserves the framing, including when changing landmarks in a close-up.
      focusZoom=zoom;focusBlend=0;biasAtPick.copy(cameraBias);
      if(entry)for(const mesh of entry.meshes) {
        const tint=new THREE.Mesh(mesh.geometry,glow);
        tint.raycast=()=>{};tint.renderOrder=5;mesh.add(tint);overlays.push(tint);
      }
      label.textContent=entry?.name||'';label.hidden=!entry;
      send('picked',{name:entry?.name||''});requestDraw();
    }
    let yaw=spec.yaw*Math.PI/180,elev=spec.elev*Math.PI/180,zoom=1;
    let topInset=0,bottomInset=0;
    const right=new THREE.Vector3(),up=new THREE.Vector3();
    function fit() {
      const sy=Math.sin(yaw),cy=Math.cos(yaw),se=Math.sin(elev),ce=Math.cos(elev);
      right.set(cy,0,-sy);up.set(-se*sy,ce,-se*cy);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(let i=0;i<points.length;i+=3) {
        const x=points[i],y=points[i+1],z=points[i+2],h=x*right.x+z*right.z,v=x*up.x+y*up.y+z*up.z;
        l=Math.min(l,h);r=Math.max(r,h);b=Math.min(b,v);t=Math.max(t,v);
      }
      const aspect=R.dw/R.dh,base=Math.max(R.viewH,lerp(R.fitTall,R.fitW,smooth(.62,1.15,aspect))/aspect);
      const h=(l+r)*.5,v=(b+t)*.5;
      sceneCenter.copy(right).multiplyScalar(h).addScaledVector(up,v);
      if(anchor) {
        // One wheel tick starts tracking; successive ticks gradually centre this mesh under the lens.
        const nearestLimit=Math.max(.05,Math.min(.63,Math.log(2.65/focusZoom)));
        const amount=clamp(Math.log(zoom/focusZoom)/nearestLimit,0,1);
        focusBlend=amount*amount*(3-2*amount);
        towardPick.copy(anchor).sub(sceneCenter);
        cameraBias.copy(biasAtPick).lerp(towardPick,focusBlend);
      }
      // Frame the board between the top status plates and the bottom map tray.
      const visibleHeight=Math.max(.44,1-(topInset+bottomInset)/R.cssH);
      const extent=Math.max((t-b)/visibleHeight,(r-l)/aspect)/(.94*zoom);
      sceneCenter.add(cameraBias).addScaledVector(up,extent*(topInset-bottomInset)/(2*R.cssH)*(1-focusBlend));
      Object.assign(CAM,{x:sceneCenter.x,y:sceneCenter.y,z:sceneCenter.z,zoom:base/extent,yaw,elev});
      applyCamera();R.sub.set(0,0);
    }
    function resize() {
      if(disposed)return;
      const box=canvas.getBoundingClientRect(),cw=Math.max(1,box.width),ch=Math.max(1,box.height);
      const maxSize=R.renderer.capabilities.maxTextureSize;
      const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2_600_000/(cw*ch)),maxSize/cw,maxSize/ch);
      R.cssW=cw;R.cssH=ch;R.dpr=dpr;
      R.dw=R.iw=Math.max(1,Math.round(cw*dpr));R.dh=R.ih=Math.max(1,Math.round(ch*dpr));
      R.renderer.setSize(R.dw,R.dh,false);
      for(const key of ['scene','atmo','dof','final'])R.rt[key].setSize(R.dw,R.dh);
      for(const [key,div] of [['bA',2],['bA2',2],['bB',4],['bB2',4]])R.rt[key].setSize(Math.max(1,Math.floor(R.dw/div)),Math.max(1,Math.floor(R.dh/div)));
      fit();requestDraw();
    }
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const hashMotion=new URLSearchParams(location.hash.slice(1)).get('motion');
    let explicitMotion=hashMotion==='0'||hashMotion==='1';
    let motionEnabled=explicitMotion?hashMotion==='1':!preference.matches;
    let elapsed=0,last=0,dirty=true,thumbDue=true,draws=0;
    function thumbnail() {
      if(parent===window)return;
      const thumb=document.createElement('canvas');
      const longer=Math.min(512,Math.max(R.dw,R.dh)),scale=longer/Math.max(R.dw,R.dh);
      thumb.width=Math.max(1,Math.round(scale*R.dw));thumb.height=Math.max(1,Math.round(scale*R.dh));
      const ctx=thumb.getContext('2d');if(!ctx)return;
      ctx.drawImage(canvas,0,0,thumb.width,thumb.height);
      send('thumbnail',{image:thumb.toDataURL('image/jpeg',.84),width:thumb.width,height:thumb.height});
    }
    function draw(dt) {
      elapsed+=dt;G.t+=dt;SH.uTime.value=G.t;R.frameDt=dt;G.hbars.length=0;
      beginParts();updateFX(dt,G.t);
      for(const t of G.towers){t.cool=5;t.update(0);}
      updateLights(dt,G.t,CAM.x,CAM.z);updateTorchLights(dt,[],CAM.x,CAM.z);collectMistLights();endParts();endFX();
      scenery.update(dt);renderFrame();draws++;
      if(anchor) {
        const p=localToScreen(sample.copy(anchor)),edge=Math.min(label.offsetWidth/2+4,R.cssW/2);
        label.style.left=clamp(p.x,edge,R.cssW-edge)+'px';
        label.style.top=clamp(p.y-8,label.offsetHeight+4,R.cssH-3)+'px';
      }
      if(thumbDue){thumbDue=false;thumbnail();}
    }
    function frame(now) {
      raf=0;if(disposed||document.hidden){last=0;return;}
      // Orbit and magnification are user-driven and can operate with a frozen scenery clock.
      if(zoomTween) {
        const t=clamp((now-zoomTween.start)/155,0,1);
        zoom=lerp(zoomTween.from,zoomTween.to,1-(1-t)**3);fit();dirty=true;
        if(t===1){zoomTween=null;settleCamera();}
      }
      // Keep input responsive even when procedural animation is paused.
      const difference=last?(now-last)/1000:0;
      if(dirty||!last||difference>=1/30-.001) {
        draw(motionEnabled?Math.min(difference,.12):0);last=now;dirty=false;
      }
      if(motionEnabled||zoomTween)raf=requestAnimationFrame(frame);
    }
    function requestDraw() {
      dirty=true;
      if(!disposed&&!document.hidden&&!raf)raf=requestAnimationFrame(frame);
    }
    function cameraChanged() {fit();requestDraw();}
    function settleCamera() {
      send('camera',{yaw,elev,zoom});
      clearTimeout(thumbnailTimer);thumbnailTimer=setTimeout(()=>{thumbDue=true;requestDraw();},110);
    }
    function reset() {
      zoomTween=null;cameraBias.set(0,0,0);yaw=spec.yaw*Math.PI/180;elev=spec.elev*Math.PI/180;zoom=1;
      if(selected)select(null);cameraChanged();settleCamera();
    }
    function scaleBy(factor,animate=false) {
      const target=clamp((zoomTween?.to||zoom)*factor,.70,2.65);
      if(animate&&!preference.matches&&target!==zoom) {
        zoomTween={from:zoom,to:target,start:performance.now()};requestDraw();
      } else {
        zoomTween=null;zoom=target;cameraChanged();if(animate)settleCamera();
      }
    }
    function setMotion(enabled) {
      motionEnabled=!!enabled;last=0;cancelAnimationFrame(raf);raf=0;requestDraw();
    }
    const fingers=new Map();let pinch=0,lastTap=null;
    function distance() {const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y);}
    listen(canvas,'pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse')return;
      zoomTween=null;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,drag:false});
      canvas.setPointerCapture(e.pointerId);
      if(fingers.size===2){pinch=distance();for(const p of fingers.values())p.drag=true;}
    });
    listen(canvas,'pointermove',e=>{
      const p=fingers.get(e.pointerId);if(!p)return;
      const oldX=p.x,oldY=p.y;p.x=e.clientX;p.y=e.clientY;
      if(fingers.size===2) {
        const next=distance();if(pinch>0&&next>0)scaleBy(next/pinch);pinch=next;return;
      }
      if(!p.drag&&Math.hypot(p.x-p.sx,p.y-p.sy)<4)return;
      p.drag=true;canvas.style.cursor='grabbing';
      yaw-=(p.x-oldX)*.007;
      elev=clamp(elev+(p.y-oldY)*.006,20*Math.PI/180,70*Math.PI/180);cameraChanged();
    });
    function release(e) {
      const p=fingers.get(e.pointerId);if(!p)return;
      fingers.delete(e.pointerId);if(!fingers.size)canvas.style.cursor='grab';
      if(e.type!=='pointerup'||p.drag){if(!fingers.size)settleCamera();return;}
      const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,now=performance.now();
      if(e.pointerType!=='mouse'&&lastTap&&now-lastTap.at<300&&Math.hypot(x-lastTap.x,y-lastTap.y)<18) {
        lastTap=null;reset();return;
      }
      lastTap={x,y,at:now};const h=hit(x,y);select(h?.entry||null,h?.point);
    }
    listen(canvas,'pointerup',release);listen(canvas,'pointercancel',release);listen(canvas,'lostpointercapture',release);
    listen(canvas,'dblclick',e=>{e.preventDefault();reset();});
    listen(canvas,'wheel',e=>{
      e.preventDefault();const units=e.deltaMode===1?16:e.deltaMode===2?R.cssH:1;
      scaleBy(Math.exp(-clamp(e.deltaY*units,-350,350)*.0016),true);
    },{passive:false});
    listen(preference,'change',()=>{if(!explicitMotion)setMotion(!preference.matches);});
    listen(document,'visibilitychange',()=>{last=0;cancelAnimationFrame(raf);raf=0;requestDraw();});
    listen(window,'resize',resize);
    observer=new ResizeObserver(resize);observer.observe(canvas);
    listen(window,'pagehide',dispose);
    listen(canvas,'webglcontextlost',e=>{e.preventDefault();send('error',{name:'三维画面已中断，请重新载入战场。'});dispose();});
    listen(window,'message',e=>{
      const m=e.data;
      if(e.source!==parent||!m||m.channel!==channel||(m.map&&m.map!==spec.id))return;
      if(origin!=='*'&&e.origin!==origin)return;
      switch(m.type){
        case 'capture': {
          draw(0);
          const still=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(R.dw,R.dh));
          still.width=Math.round(R.dw*scale);still.height=Math.round(R.dh*scale);
          still.getContext('2d').drawImage(canvas,0,0,still.width,still.height);
          send('backdrop',{image:still.toDataURL('image/jpeg',.90)});
          break;
        }
        case 'motion':explicitMotion=true;setMotion(m.enabled);break;
        case 'insets':
          if(Number.isFinite(m.top)&&Number.isFinite(m.bottom)){
            topInset=clamp(m.top,0,R.cssH*.30);bottomInset=clamp(m.bottom,0,R.cssH*.38);cameraChanged();
          }
          break;
        case 'zoom':if(Number.isFinite(m.delta))scaleBy(1.22**Math.sign(m.delta),true);break;
        case 'reset':reset();break;
        case 'landmark-next':select(entries[(entries.indexOf(selected)+1)%entries.length]);break;
        case 'dispose':dispose();break;
      }
    });
    function screenLandmark(entry) {
      const projected=localToScreen(sample.copy(entry.center));
      const candidates=entry.samples.map(({mesh,local})=>localToScreen(sample.copy(local).applyMatrix4(mesh.matrixWorld)));
      candidates.sort((a,b)=>Math.hypot(a.x-projected.x,a.y-projected.y)-Math.hypot(b.x-projected.x,b.y-projected.y));
      for(const p of [projected,...candidates.filter((_,i)=>i%Math.max(1,Math.floor(candidates.length/22))===0)]) {
        if(p.x>1&&p.x<R.cssW-1&&p.y>1&&p.y<R.cssH-1&&hit(p.x,p.y)?.entry===entry)return {name:entry.name,...p,visible:true};
      }
      return {name:entry.name,x:null,y:null,visible:false};
    }
    function inspect() {
      return {map:spec.id,disposed,yaw,elev,zoom,elapsed,motionEnabled,selected:selected?.name||null,frames:draws,
        focusBlend,selectionScreen:anchor?localToScreen(sample.copy(anchor)):null,
        css:{width:R.cssW,height:R.cssH},buffer:{width:canvas.width,height:canvas.height},internal:{width:R.iw,height:R.ih},
        landmarks:disposed?[]:entries.map(screenLandmark)};
    }
    window.duoPreview=Object.freeze({inspect});
    resize();LT.moon.shadow.needsUpdate=true;draw(0);dirty=false;send('ready');
  } catch(error) {
    send('error',{name:String(error?.message||error)});dispose();throw error;
  }
}
