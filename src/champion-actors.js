// The mesh, bind pose and animation channels belong to the same classic-skin rig.
const championSources=new Map();
async function prepareChampionActors(team){
  await Promise.all(team.map(id=>{
    if(!championSources.has(id)){
      const job=(async()=>{
        const bytes=Uint8Array.from(atob(duoRigData[id]),c=>c.charCodeAt(0));
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        const asset=await decodeChampionGLB(await new Response(stream).arrayBuffer());
        if(!asset.scene||!asset.animations.length)throw Error('英雄动画缺失 '+id);
        return asset;
      })();
      championSources.set(id,{job});
      job.then(asset=>{championSources.get(id).asset=asset;},()=>{championSources.delete(id);});
    }
    return championSources.get(id).job;
  }));
}
const championPoses={
  lux:{idle:'Idle1',run:'Run',attack:['Attack1','Attack2'],Q:'Spell1',W:'Spell2',E:'Spell3',R:'Spell4'},
  ashe:{idle:'Idle1',run:'Run',attack:['Attack1','Attack2'],Q:'Spell1_In',W:'Spell2',E:'Spell3',R:'Spell4'},
  lee:{idle:'Idle_Active',run:'Run_Base.ASU_LeeSin.anm',attack:['Attack1','Attack2'],Q:'Spell1',Q2:'Spell1_B.ASU_LeeSin.anm',
    W:'Spell2',W2:'Spell2b_Idle.ASU_LeeSin.anm',E:'Spell3',E2:'Spell3_b_idle.ASU_LeeSin.anm',R:'Spell4'},
  yasuo:{idle:'Idle1_Raw',run:'Run1_Raw',attack:['Attack1','Attack2'],Q:'Spell1A',W:'Spell2_BASE',E:'Spell3',R:'Spell4'},
  riven:{idle:'Idle1',run:'Run',attack:['Attack1','Attack2'],Q:'Spell1A',Q2:'Spell1B',Q3:'Spell1C',
    W:'Spell2',E:'Spell3',R:'Spell4A',R2:'Spell4B'},
  zed:{idle:'Zed_idle1.anm',run:'Zed_run.anm',attack:['Zed_attack1.anm','Zed_attack2.anm'],
    Q:'Zed_spell1.anm',W:'Zed_spell2_cast.anm',W2:'Spell2',E:'Zed_spell3.anm',R:'Spell4',R2:'Spell2'}
};
function makeChampionActor(id,shadeColor=null){
  const asset=championSources.get(id)?.asset;
  if(!asset)return null; // Synchronous simulation callers can run the arena without loading artwork.
  const clips=new Map(asset.animations.map(c=>[c.name.toLowerCase(),c]));
  const mesh=asset.scene.clone(true),src=[],dst=[];
  asset.scene.traverse(n=>src.push(n));mesh.traverse(n=>dst.push(n));
  const pairs=new Map(src.map((n,i)=>[n,dst[i]])),bones=new Map();
  const shade=shadeColor!==null;
  dst.forEach((part,i)=>{
    if(part.isBone)bones.set(part.name.toLowerCase(),part);
    if(!part.isSkinnedMesh)return;
    const original=src[i],skeleton=original.skeleton.clone();
    skeleton.bones=original.skeleton.bones.map(b=>pairs.get(b));part.bind(skeleton,original.bindMatrix);
    part.frustumCulled=false;part.castShadow=!shade;part.receiveShadow=false;
    const finish=mat=>{
      if(shade)return new THREE.MeshBasicMaterial({color:shadeColor,transparent:true,opacity:.62,depthWrite:false});
      const m=mat.clone();
      if(m.isMeshStandardMaterial&&m.map){m.emissive.setHex(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.36;m.metalness=0;m.roughness=.85;}
      return m;
    };
    part.material=Array.isArray(part.material)?part.material.map(finish):finish(part.material);
  });
  const wrapper=new THREE.Group(),orientation=new THREE.Group();
  wrapper.add(orientation);orientation.add(mesh);mesh.updateWorldMatrix(true,true);
  const anchor=(...names)=>names.map(n=>bones.get(n.toLowerCase())).find(Boolean);
  const pos=n=>n.getWorldPosition(new THREE.Vector3());
  const head=anchor('head'),foot=anchor('l_foot'),otherFoot=anchor('r_foot'),toe=anchor('l_toe'),otherToe=anchor('r_toe');
  const base=pos(foot).add(pos(otherFoot)).multiplyScalar(.5);
  const heading=pos(toe).add(pos(otherToe)).multiplyScalar(.5).sub(base);
  const figureHeight=Math.max(.1,Math.abs(pos(head).y-base.y));
  const factor=2.40/figureHeight;
  orientation.scale.setScalar(factor);
  orientation.rotation.y=-Math.atan2(heading.x,heading.z);
  // Keep the root's horizontal origin so footsteps, leaps and weapon swings survive normalization.
  orientation.position.y=-Math.min(0,base.y)*factor;
  const mixer=new THREE.AnimationMixer(mesh),poses=championPoses[id];
  let action=null,held=0,kind='',attackIndex=0,thrustIndex=0,empowered=false,clock=0;
  const tails=new Map();
  function play(name,duration,loop=false){
    const clip=clips.get(name.toLowerCase());
    if(!clip)throw Error('缺少动作 '+id+' / '+name);
    if(loop&&action?.getClip()===clip&&kind==='base')return;
    const next=mixer.clipAction(clip),previous=action;
    tails.delete(next);
    next.reset().setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);
    next.clampWhenFinished=!loop;
    next.setEffectiveTimeScale(duration?clip.duration/duration:1).setEffectiveWeight(1).play();
    if(previous&&previous!==next){
      const blend=loop?.12:.055;previous.crossFadeTo(next,blend,false);
      tails.set(previous,clock+blend+.025);
    }
    action=next;kind=loop?'base':'cast';held=loop?0:(duration||clip.duration);
  }
  play(poses.idle,0,true);mixer.update(0);
  const lengths={lux:{Q:.64,W:.74,E:.68,R:1.38},ashe:{Q:.28,W:.57,E:.66,R:.73},
    lee:{Q:.52,Q2:.30,W:.45,W2:.42,E:.66,E2:.43,R:.37},yasuo:{Q:.47,W:.49,E:.36,R:1.05},
    riven:{Q:.41,Q2:.41,Q3:.57,W:.39,E:.28,R:.53,R2:.62},zed:{Q:.54,W:.52,W2:.24,E:.45,R:.65,R2:.25}};
  function cast(e){
    if(e.type==='basic'){
      if(kind==='cast'&&held>.04)return;
      let name=poses.attack[attackIndex++%poses.attack.length];
      if(id==='ashe'&&e.flurry)name='Spell1';
      if(id==='riven'&&empowered&&clips.has((name+'_Ult').toLowerCase()))name+='_Ult';
      if(id==='zed'&&e.contempt)name='Zed_attack_passive.anm';
      play(name,.42);return;
    }
    if(e.type==='bladeArrival'){play('Spell4_Strike',.45);return;}
    if(id==='lux'&&e.slot==='E'&&e.stage===2)return;
    const stage=e.stage||1,key=e.slot+(stage>1?stage:'');
    let name=poses[key]||poses[e.slot];
    if(id==='yasuo'&&e.slot==='Q'){
      name=e.variant?.includes('circle')?'Spell1_Dash':e.variant==='yasuo-whirlwind'?'Spell1_Wind':(++thrustIndex%2?'Spell1A':'Spell1B');
    }
    if(id==='riven'&&e.slot==='E'&&empowered)name='Spell3_ULT';
    play(name,lengths[id][key]||lengths[id][e.slot]);
  }
  function update(dt,moving,empower){
    empowered=!!empower;clock+=dt;held-=dt;
    if(held<=0){
      let name=moving?poses.run:poses.idle;
      if(id==='riven'&&empowered)name+='_Ult';
      play(name,0,true);
    }
    mixer.update(dt);
    for(const [old,end] of tails)if(end<=clock){old.stop();tails.delete(old);}
  }
  const hand=anchor('r_hand','r_foot');
  const tipBones={lux:['BUFFBONE_CSTM_WEAPON_3','WEAPON'],ashe:['bow_03','bow_pull'],riven:['BUFFBONE_CSTM_WEAPONTIP'],
    lee:['r_foot'],yasuo:['Cstm_Buffbone_Weapon_Tip','SwordBlade4'],zed:['R_Hand_blade2','R_Arm_blade1']};
  const end=anchor(...tipBones[id])||hand;
  function weapon(fraction){
    const v=pos(hand);return v.lerp(pos(end),fraction);
  }
  return {model:wrapper,cast,update,weapon,get clip(){return action?.getClip().name;}};
}
