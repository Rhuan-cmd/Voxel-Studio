(function(root){
  'use strict';
  const SIZE=16;
  const parse=k=>k.split(',').map(Number);
  const chunkAt=(x,y,z)=>[Math.floor(x/SIZE),Math.floor(y/SIZE),Math.floor(z/SIZE)].join(',');
  class VoxelStore {
    constructor(entries){
      this.chunks=new Map();this.owner={};this.dirty=new Set();this.size=0;this.revision=0;
      if(entries)for(const [k,v] of entries)this.set(k,v);
    }
    get(k){const p=parse(k);return this.chunks.get(chunkAt(...p))?.data.get(k);}
    has(k){return this.get(k)!==undefined;}
    writable(id){
      let c=this.chunks.get(id);
      if(!c||c.owner!==this.owner){c={owner:this.owner,data:new Map(c?.data)};this.chunks.set(id,c);}
      return c.data;
    }
    mark(p,id,occupancy){
      this.dirty.add(id);
      if(occupancy){
        const c=p.map(v=>Math.floor(v/SIZE));
        for(let i=0;i<3;i++){
          const local=p[i]-c[i]*SIZE;
          if(local===0||local===SIZE-1){const n=[...c];n[i]+=local===0?-1:1;this.dirty.add(n.join(','));}
        }
      }
      this.revision++;
    }
    set(k,v){
      const p=parse(k),id=chunkAt(...p),old=this.chunks.get(id)?.data.get(k);
      if(old===v)return this;
      this.writable(id).set(k,v);if(old===undefined)this.size++;
      this.mark(p,id,old===undefined);return this;
    }
    delete(k){
      const p=parse(k),id=chunkAt(...p);
      if(!this.chunks.get(id)?.data.has(k))return false;
      const data=this.writable(id);data.delete(k);if(!data.size)this.chunks.delete(id);
      this.size--;this.mark(p,id,true);return true;
    }
    clear(){for(const id of this.chunks.keys())this.dirty.add(id);this.chunks.clear();this.size=0;this.revision++;}
    clone(){
      const copy=new VoxelStore();copy.chunks=new Map(this.chunks);copy.size=this.size;copy.revision=this.revision;
      // Both stores must copy a shared chunk before changing it.
      this.owner={};return copy;
    }
    *entries(){for(const c of this.chunks.values())yield* c.data.entries();}
    *keys(){for(const [k] of this.entries())yield k;}
    [Symbol.iterator](){return this.entries();}
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={VoxelStore,chunkAt,SIZE};
  else Object.assign(root,{VoxelStore,chunkAt});
})(typeof globalThis!=='undefined'?globalThis:this);
