(function(root){
  'use strict';
  const encoder=new TextEncoder();
  const bytes=s=>encoder.encode(s);
  function i32(n){const a=new Uint8Array(4);new DataView(a.buffer).setInt32(0,n,true);return a;}
  function u32(n){const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n,true);return a;}
  const str=s=>{const b=bytes(s);return [i32(b.length),b];};
  function dict(obj){
    const pairs=Object.entries(obj),parts=[i32(pairs.length)];
    for(const [k,v] of pairs)parts.push(...str(k),...str(String(v)));
    return parts;
  }
  const length=parts=>parts.reduce((n,p)=>n+p.byteLength,0);
  function chunk(id,body,children=[]){
    const a=length(body),b=length(children);
    if(a>0xffffffff||b>0xffffffff)throw Error('O arquivo excede o tamanho suportado pelo formato VOX.');
    return [bytes(id),u32(a),u32(b),...body,...children];
  }
  class ByteSink {
    constructor(){this.parts=[];this.buffer=new Uint8Array(256);this.used=0;}
    write(a,b,c,d){
      if(this.used===this.buffer.length){
        this.parts.push(this.buffer);this.buffer=new Uint8Array(Math.min(65536,this.buffer.length*2));this.used=0;
      }
      this.buffer.set([a,b,c,d],this.used);this.used+=4;
    }
    finish(){return [...this.parts,this.buffer.subarray(0,this.used)];}
  }
  function paletteFor(counts){
    const entries=[...counts].map(([c,count])=>{const n=parseInt(c.slice(1),16);return {c,count,rgb:[n>>16,(n>>8)&255,n&255]};});
    let palette;
    if(entries.length<=255)palette=entries.map(e=>e.rgb);
    else{
      const boxes=[entries];
      function range(box){
        const lo=[255,255,255],hi=[0,0,0];
        for(const e of box)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],e.rgb[i]);hi[i]=Math.max(hi[i],e.rgb[i]);}
        return hi.map((v,i)=>v-lo[i]);
      }
      while(boxes.length<255){
        let best=-1,axis=0,score=-1;
        for(let j=0;j<boxes.length;j++){
          if(boxes[j].length<2)continue;
          const r=range(boxes[j]),m=Math.max(...r);
          if(m>score){best=j;axis=r.indexOf(m);score=m;}
        }
        if(best<0)break;
        const box=boxes[best].sort((a,b)=>a.rgb[axis]-b.rgb[axis]);
        const half=box.reduce((s,e)=>s+e.count,0)/2;
        let n=0,cut=0;while(cut<box.length-1&&n<half)n+=box[cut++].count;
        cut=Math.max(1,cut);boxes.splice(best,1,box.slice(0,cut),box.slice(cut));
      }
      palette=boxes.map(box=>{
        const total=box.reduce((s,e)=>s+e.count,0);
        return [0,1,2].map(i=>Math.round(box.reduce((s,e)=>s+e.rgb[i]*e.count,0)/total));
      });
    }
    const indices=new Map();
    for(const e of entries){
      let best=0,distance=Infinity;
      palette.forEach((p,i)=>{const d=p.reduce((s,v,j)=>s+(v-e.rgb[j])**2,0);if(d<distance){distance=d;best=i;}});
      indices.set(e.c,best+1);
    }
    return {palette,indices};
  }
  function transform(id,child,t){
    return chunk('nTRN',[i32(id),...dict({}),i32(child),i32(-1),i32(-1),i32(1),...dict({_t:t.join(' ')})]);
  }
  function encodeVox(vox){
    if(!vox.size)throw Error('A cena está vazia.');
    const min=[Infinity,Infinity,Infinity],counts=new Map();
    const convert=k=>{const [x,y,z]=k.split(',').map(Number);return [x,-z-1,y];};
    for(const [k,c] of vox){
      const p=convert(k);for(let i=0;i<3;i++)min[i]=Math.min(min[i],p[i]);
      counts.set(c,(counts.get(c)||0)+1);
    }
    const {palette,indices}=paletteFor(counts),tiles=new Map();
    const max=[0,0,0];
    for(const [k,c] of vox){
      const p=convert(k).map((v,i)=>v-min[i]);for(let i=0;i<3;i++)max[i]=Math.max(max[i],p[i]);
      const tile=p.map(v=>Math.floor(v/256)),id=tile.join(',');
      let t=tiles.get(id);if(!t){t={origin:tile.map(v=>v*256),size:[0,0,0],count:0,sink:new ByteSink()};tiles.set(id,t);}
      const q=p.map((v,i)=>v-t.origin[i]);for(let i=0;i<3;i++)t.size[i]=Math.max(t.size[i],q[i]+1);
      t.sink.write(q[0],q[1],q[2],indices.get(c));t.count++;
    }
    const models=[...tiles.values()],children=[];
    if(models.length>1)children.push(...chunk('PACK',[i32(models.length)]));
    for(const t of models){
      children.push(...chunk('SIZE',t.size.map(i32)));
      children.push(...chunk('XYZI',[i32(t.count),...t.sink.finish()]));
    }
    const rgba=new Uint8Array(1024);
    palette.forEach((rgb,i)=>rgba.set([...rgb,255],i*4));
    children.push(...chunk('RGBA',[rgba]));
    // Scene graph positions each 256-cell tile in a common coordinate system.
    children.push(...transform(0,1,[0,0,0]));
    const ids=models.map((_,i)=>2+i*2);
    children.push(...chunk('nGRP',[i32(1),...dict({}),i32(ids.length),...ids.map(i32)]));
    const center=[Math.floor((max[0]+1)/2),Math.floor((max[1]+1)/2),0];
    models.forEach((t,i)=>{
      const id=ids[i],translation=t.origin.map((v,j)=>v+Math.floor(t.size[j]/2)-center[j]);
      children.push(...transform(id,id+1,translation));
      children.push(...chunk('nSHP',[i32(id+1),...dict({}),i32(1),i32(i),...dict({})]));
    });
    return [bytes('VOX '),u32(150),...chunk('MAIN',[],children)];
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={encodeVox};
  else root.encodeVox=encodeVox;
})(typeof globalThis!=='undefined'?globalThis:this);
