(function(root){
  'use strict';
  const key=p=>p.join(',');
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  function* layerOnFace(vox,f){
    const axis=f.n.findIndex(n=>n!==0),tangents=[0,1,2].filter(i=>i!==axis);
    const queue=[[...f.p]],seen=new Set([key(f.p)]);
    while(queue.length){
      const p=queue.pop(),out=add(p,f.n);
      if(!vox.has(key(p))||vox.has(key(out)))continue;
      yield out;
      for(const i of tangents)for(const sign of [-1,1]){
        const q=[...p];q[i]+=sign;const k=key(q);
        if(!seen.has(k)&&vox.has(k)&&!vox.has(key(add(q,f.n)))){seen.add(k);queue.push(q);}
      }
    }
  }
  function* enclosedGround(vox,start){
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(const [id,chunk] of vox.chunks){
      if(Number(id.split(',')[1])!==0)continue;
      for(const [k] of chunk.data){
        const [x,y,z]=k.split(',').map(Number);if(y!==0)continue;
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      }
    }
    function open(){const err=new Error('Área aberta');err.openRegion=true;throw err;}
    if(start[0]<=minX||start[0]>=maxX||start[2]<=minZ||start[2]>=maxZ)open();
    const queue=[start],seen=new Set([key(start)]);
    while(queue.length){
      const p=queue.pop();
      if(p[0]<=minX||p[0]>=maxX||p[2]<=minZ||p[2]>=maxZ)open();
      yield p;
      for(const d of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
        const q=add(p,d),k=key(q);
        if(!seen.has(k)&&!vox.has(k)){seen.add(k);queue.push(q);}
      }
    }
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={layerOnFace,enclosedGround};
  else Object.assign(root,{layerOnFace,enclosedGround});
})(typeof globalThis!=='undefined'?globalThis:this);
