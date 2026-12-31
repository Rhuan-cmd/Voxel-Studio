'use strict';
const assert=require('node:assert/strict');
const {VoxelStore}=require('./voxel-store.js');
const {encodeVox}=require('./vox-format.js');
const {layerOnFace,enclosedGround}=require('./voxel-fill.js');
const {rotatePoint}=require('./voxel-rotate.js');
const {frontKeysInRect}=require('./voxel-visible.js');
const {mergeFaces}=require('./voxel-mesh.js');
const {reflectVoxel}=require('./voxel-mirror.js');
const store=new VoxelStore();
store.set('0,0,0','#ff0000').set('16,0,0','#00ff00');
const copy=store.clone();
store.set('0,0,0','#0000ff');copy.delete('16,0,0');
assert.equal(copy.get('0,0,0'),'#ff0000');
assert.equal(store.get('16,0,0'),'#00ff00');
assert.equal(copy.size,1);
store.dirty.clear();store.delete('15,0,0');store.set('15,0,0','#ffffff');
assert(store.dirty.has('1,0,0'));
const model=new VoxelStore();
model.set('-20,0,4','#ff0000').set('600,2,-300','#00ff00').set('0,0,0','#0000ff');
const data=Buffer.concat(encodeVox(model).map(p=>Buffer.from(p)));
assert.equal(data.toString('ascii',0,4),'VOX ');
assert.equal(data.readUInt32LE(4),150);
assert.equal(data.toString('ascii',8,12),'MAIN');
assert.equal(data.readUInt32LE(16),data.length-20);
const chunks=[];
for(let offset=20;offset<data.length;){
  const id=data.toString('ascii',offset,offset+4),size=data.readUInt32LE(offset+4),children=data.readUInt32LE(offset+8);
  chunks.push({id,body:data.subarray(offset+12,offset+12+size)});
  offset+=12+size+children;
}
assert.equal(chunks.filter(c=>c.id==='XYZI').length,2);
assert.equal(chunks.filter(c=>c.id==='nSHP').length,2);
assert.equal(chunks.filter(c=>c.id==='XYZI').reduce((n,c)=>n+c.body.readUInt32LE(0),0),3);
for(const c of chunks.filter(c=>c.id==='SIZE'))for(let i=0;i<3;i++)assert(c.body.readInt32LE(i*4)<=256);
assert.equal(chunks.find(c=>c.id==='RGBA').body.length,1024);
const slab=new VoxelStore();
for(let x=0;x<3;x++)for(let z=0;z<3;z++)slab.set([x,0,z].join(','),'#ffffff');
let added=0;
for(const p of layerOnFace(slab,{p:[1,0,1],n:[0,1,0]})){slab.set(p.join(','),'#ff0000');added++;}
assert.equal(added,9);
const fence=new VoxelStore();
for(let x=0;x<5;x++)for(let z=0;z<5;z++)if(x===0||x===4||z===0||z===4)fence.set([x,0,z].join(','),'#ffffff');
added=0;
for(const p of enclosedGround(fence,[2,0,2])){fence.set(p.join(','),'#ff0000');added++;}
assert.equal(added,9);
fence.delete('2,0,0');fence.delete('2,0,1');fence.delete('2,0,2');
assert.throws(()=>[...enclosedGround(fence,[2,0,2])],err=>err.openRegion===true);
for(let axis=0;axis<3;axis++){
  const p=[3,-2,7],pivot=[1,4,2];
  assert.deepEqual(rotatePoint(rotatePoint(p,pivot,axis,1),pivot,axis,-1),p);
  let q=p;for(let n=0;n<4;n++)q=rotatePoint(q,pivot,axis,1);
  assert.deepEqual(q,p);
}
const square=(z)=>[[0,0,z],[10,0,z],[10,10,z],[0,10,z]];
const visible=frontKeysInRect([{k:'front',points:square(2)},{k:'back',points:square(1)}],[0,0,10,10],10,10);
assert.deepEqual([...visible],['front']);
const partial=frontKeysInRect([{k:'front',points:[[0,0,2],[5,0,2],[5,10,2],[0,10,2]]},{k:'back',points:square(1)}],[0,0,10,10],10,10);
assert(partial.has('front')&&partial.has('back'));
const plane=[];
for(let x=0;x<16;x++)for(let z=0;z<16;z++)plane.push({
  p:[x,0,z],n:[0,1,0],c:'#ffffff',k:[x,0,z].join(','),
  verts:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]
});
assert.equal(mergeFaces(plane).length,1);
const split=mergeFaces(plane,16,new Set(['0,0,0']));
assert(split.some(f=>f.selected)&&split.some(f=>!f.selected));
for(let axis=0;axis<3;axis++)for(const plane of [-3,-.5,0,2.5]){
  const p=[-4,2,9],q=reflectVoxel(p,axis,plane);
  assert.deepEqual(reflectVoxel(q,axis,plane),p);
}
assert.deepEqual(reflectVoxel([0,1,2],0,0),[-1,1,2]);
assert.throws(()=>reflectVoxel([0,0,0],0,.1));
console.log('Testes de armazenamento, VOX, preenchimento e rotação passaram.');
