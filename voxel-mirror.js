(function(root){
  'use strict';
  function reflectVoxel(p,axis,plane){
    if(![0,1,2].includes(axis)||!Number.isSafeInteger(plane*2))throw Error('Plano inválido');
    const q=[...p];q[axis]=Math.round(2*plane-p[axis]-1);return q;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={reflectVoxel};
  else root.reflectVoxel=reflectVoxel;
})(typeof globalThis!=='undefined'?globalThis:this);
