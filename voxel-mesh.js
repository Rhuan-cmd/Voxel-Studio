(function(root){
  'use strict';
  // Merge adjacent coplanar faces of the same material within each chunk.
  function mergeFaces(surface,size=16,selection=null){
    const groups=new Map(),out=[];
    for(const f of surface){
      const axis=f.n.findIndex(v=>v!==0),u=(axis+1)%3,v=(axis+2)%3;
      const plane=f.p[axis]+(f.n[axis]>0?1:0);
      const cu=((f.p[u]%size)+size)%size,cv=((f.p[v]%size)+size)%size;
      const selected=!!selection?.has(f.k);
      const id=[axis,f.n[axis],plane,f.c,selected,Math.floor(f.p[u]/size),Math.floor(f.p[v]/size)].join(',');
      let g=groups.get(id);
      if(!g){g={axis,u,v,plane,n:f.n,c:f.c,selected,verts:f.verts,baseU:f.p[u]-cu,baseV:f.p[v]-cv,mask:new Uint8Array(size*size)};groups.set(id,g);}
      g.mask[cv*size+cu]=1;
    }
    for(const g of groups.values()){
      const {axis,u,v,plane,mask}=g;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        if(!mask[y*size+x])continue;
        let w=1,h=1;
        while(x+w<size&&mask[y*size+x+w])w++;
        outer:while(y+h<size){
          for(let j=0;j<w;j++)if(!mask[(y+h)*size+x+j])break outer;
          h++;
        }
        for(let j=0;j<h;j++)mask.fill(0,(y+j)*size+x,(y+j)*size+x+w);
        const points=g.verts.map(corner=>{
          const p=[0,0,0];p[axis]=plane;p[u]=g.baseU+x+corner[u]*w;p[v]=g.baseV+y+corner[v]*h;return p;
        });
        out.push({points,n:g.n,c:g.c,selected:g.selected});
      }
    }
    return out;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={mergeFaces};
  else root.mergeFaces=mergeFaces;
})(typeof globalThis!=='undefined'?globalThis:this);
