// Build one shared, connected walking grid for this board. A commanded hero reuses
// its waypoints until its target changes cells (especially useful when chasing).
function makeArenaNavigation(canWalk, bridge) {
  const cell=.4, half=16.8, size=Math.round(half*2/cell)+1, count=size*size;
  const valid=new Uint8Array(count), links=new Uint8Array(count), component=new Uint8Array(count);
  const dirs=[[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[1,-1],[1,1],[-1,1]];
  const step=dirs.map(([dx,dz])=>dx+dz*size);
  const coord=i=>({x:(i%size)*cell-half,z:Math.floor(i/size)*cell-half});
  const ix=x=>Math.max(0,Math.min(size-1,Math.round((x+half)/cell)));
  const nearestIndex=p=>ix(p.x)+size*ix(p.z);
  function line(a,b) {
    const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.15);
    for(let i=1;i<=n;i++) {
      const t=i/n;
      if(!canWalk(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
    }
    return true;
  }
  for(let i=0;i<count;i++){const p=coord(i);valid[i]=canWalk(p.x,p.z)?1:0;}
  for(let i=0;i<count;i++) {
    if(!valid[i])continue;
    const x=i%size,z=Math.floor(i/size),a=coord(i);
    for(let d=0;d<8;d++) {
      const [dx,dz]=dirs[d],xx=x+dx,zz=z+dz,j=i+step[d];
      if(xx<0||xx>=size||zz<0||zz>=size||!valid[j])continue;
      if(dx&&dz&&(!valid[i+dx]||!valid[i+dz*size]))continue;
      const b=coord(j);
      if(canWalk((a.x+b.x)/2,(a.z+b.z)/2))links[i]|=1<<d;
    }
  }
  function nearest(p,mask) {
    const x=ix(p.x),z=ix(p.z);let best=-1,bestDistance=Infinity;
    for(let r=0;r<size;r++) {
      for(let zz=Math.max(0,z-r);zz<=Math.min(size-1,z+r);zz++) {
        for(let xx=Math.max(0,x-r);xx<=Math.min(size-1,x+r);xx++) {
          if(Math.max(Math.abs(zz-z),Math.abs(xx-x))!==r)continue;
          const i=xx+zz*size;
          if(!mask[i])continue;
          const a=coord(i),d=(a.x-p.x)**2+(a.z-p.z)**2;
          if(d<bestDistance){best=i;bestDistance=d;}
        }
      }
      // A complete extra ring also covers the diagonals of the closest square.
      if(best>=0 && (r*cell-.3)**2>bestDistance && r>0)break;
    }
    return best;
  }
  const initial=nearest(bridge,valid);
  if(initial<0)throw Error('The bridge is disconnected');
  const todo=[initial];component[initial]=1;
  for(let n=0;n<todo.length;n++) {
    const i=todo[n];
    for(let k=0;k<8;k++)if(links[i]&(1<<k)){
      const j=i+step[k];
      if(!component[j]) {component[j]=1;todo.push(j);}
    }
  }
  function snap(p) {
    const near=nearest(p,component),center=coord(near);
    if(canWalk(p.x,p.z)&&line(center,p))return {x:p.x,z:p.z};
    return center;
  }
  function search(start,goal) {
    const parent=new Int32Array(count).fill(-1),cost=new Float32Array(count).fill(Infinity);
    const closed=new Uint8Array(count),heap=[],weights=[];
    const gx=goal%size,gz=Math.floor(goal/size);
    function push(i,f){
      let k=heap.length;
      while(k>0){
        const up=(k-1)>>1;
        if(weights[up]<=f)break;
        heap[k]=heap[up];weights[k]=weights[up];k=up;
      }
      heap[k]=i;weights[k]=f;
    }
    function pop(){
      const first=heap[0],last=heap.pop(),weight=weights.pop();
      if(!heap.length)return first;
      let k=0;
      while(k*2+1<heap.length){
        let low=k*2+1;
        if(low+1<heap.length&&weights[low+1]<weights[low])low++;
        if(weights[low]>=weight)break;
        heap[k]=heap[low];weights[k]=weights[low];k=low;
      }
      heap[k]=last;weights[k]=weight;return first;
    }
    push(start,0);cost[start]=0;
    while(heap.length) {
      const i=pop();if(i===goal)break;
      if(closed[i])continue;closed[i]=1;
      for(let d=0;d<8;d++) {
        if(!(links[i]&(1<<d)))continue;
        const j=i+step[d],g=cost[i]+(d<4?1:Math.SQRT2);
        if(closed[j]||g>=cost[j])continue;
        cost[j]=g;parent[j]=i;
        const dx=Math.abs(j%size-gx),dz=Math.abs(Math.floor(j/size)-gz);
        push(j,g+Math.max(dx,dz)+.4142*Math.min(dx,dz));
      }
    }
    if(start!==goal&&parent[goal]<0)return [];
    const reversed=[];
    for(let i=goal;i!==start;i=parent[i])reversed.push(coord(i));
    return [coord(start),...reversed.reverse()];
  }
  const routes=new Map();
  function advance(id,p,target,budget) {
    if(!target||!Number.isFinite(target.x+target.z+budget)||budget<0)return p;
    const rawCell=nearestIndex(target);
    let route=routes.get(id);
    if(!route||route.rawCell!==rawCell||Math.hypot(target.x-route.request.x,target.z-route.request.z)>.27) {
      const end=snap(target);
      let points;
      if(line(p,end))points=[end];
      else {
        const from=nearest(p,component),to=nearest(end,component);
        const chain=search(from,to);
        if(!chain.length){p.arrived=true;return p;}
        chain.push(end);
        points=[];
        let anchor=p, i=0;
        while(i<chain.length) {
          let j=i;
          while(j+1<chain.length&&line(anchor,chain[j+1]))j++;
          if(!line(anchor,chain[j]))break;
          points.push(chain[j]);anchor=chain[j];i=j+1;
        }
      }
      route={points,index:0,rawCell,request:{x:target.x,z:target.z}};
      routes.set(id,route);
    }
    while(route.index<route.points.length) {
      const next=route.points[route.index], dx=next.x-p.x,dz=next.z-p.z,dist=Math.hypot(dx,dz);
      if(dist>budget && dist>.00001) {p.x+=dx*budget/dist;p.z+=dz*budget/dist;break;}
      p.x=next.x;p.z=next.z;budget-=dist;route.index++;
    }
    p.arrived=route.index>=route.points.length;
    return p;
  }
  function dash(id,p,target,budget) {
    routes.delete(id);
    if(!target||!Number.isFinite(target.x+target.z+budget)||budget<=0)return p;
    const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
    if(dist<.0001)return p;
    const len=Math.min(budget,dist),n=Math.ceil(len/.12), x=p.x,z=p.z;
    for(let k=1;k<=n;k++){
      const t=k*len/(n*dist), xx=x+dx*t,zz=z+dz*t;
      if(!canWalk(xx,zz))break;
      p.x=xx;p.z=zz;
    }
    p.arrived=Math.hypot(target.x-p.x,target.z-p.z)<.05;
    return p;
  }
  return {snap,advance,dash,clear:id=>routes.delete(id)};
}
