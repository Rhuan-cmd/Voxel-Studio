(function(root){
  'use strict';
  function rotatePoint(p,pivot,axis,turn){
    const [x,y,z]=p.map((v,i)=>v-pivot[i]);
    let q;
    if(axis===0)q=[x,-turn*z,turn*y];
    else if(axis===1)q=[turn*z,y,-turn*x];
    else q=[-turn*y,turn*x,z];
    return q.map((v,i)=>v+pivot[i]);
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={rotatePoint};
  else root.rotatePoint=rotatePoint;
})(typeof globalThis!=='undefined'?globalThis:this);
