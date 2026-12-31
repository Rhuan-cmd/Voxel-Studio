(function(root){
  'use strict';
  // Rasterize projected faces at screen-pixel centers to find the front surface.
  function frontKeysInRect(faces,rect,width,height,resolveKey=null){
    const left=Math.max(0,Math.floor(Math.min(rect[0],rect[2]))),right=Math.min(Math.ceil(width),Math.ceil(Math.max(rect[0],rect[2])));
    const top=Math.max(0,Math.floor(Math.min(rect[1],rect[3]))),bottom=Math.min(Math.ceil(height),Math.ceil(Math.max(rect[1],rect[3])));
    const w=right-left,h=bottom-top,result=new Set();
    if(w<=0||h<=0)return result;
    const depth=new Float64Array(w*h),owner=new Int32Array(w*h);depth.fill(-Infinity);
    faces.forEach((f,index)=>{
      const p=f.points,[a,b,c]=p,dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=c[0]-a[0],dy2=c[1]-a[1];
      const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-9)return;
      const zx=((b[2]-a[2])*dy2-(c[2]-a[2])*dy1)/det;
      const zy=(dx1*(c[2]-a[2])-dx2*(b[2]-a[2]))/det;
      const y0=Math.max(top,Math.ceil(Math.min(...p.map(q=>q[1]))-.5));
      const y1=Math.min(bottom-1,Math.floor(Math.max(...p.map(q=>q[1]))-.5));
      for(let y=y0;y<=y1;y++){
        const cy=y+.5,intersections=[];
        for(let j=0;j<p.length;j++){
          const u=p[j],v=p[(j+1)%p.length];
          if((u[1]<=cy&&v[1]>cy)||(v[1]<=cy&&u[1]>cy))intersections.push(u[0]+(cy-u[1])*(v[0]-u[0])/(v[1]-u[1]));
        }
        if(intersections.length<2)continue;
        const x0=Math.max(left,Math.ceil(Math.min(...intersections)-.5)),x1=Math.min(right-1,Math.floor(Math.max(...intersections)-.5));
        for(let x=x0;x<=x1;x++){
          const z=a[2]+zx*(x+.5-a[0])+zy*(cy-a[1]),i=(y-top)*w+x-left;
          if(z>=depth[i]){depth[i]=z;owner[i]=index+1;}
        }
      }
    });
    for(let i=0;i<owner.length;i++){
      const id=owner[i];if(!id)continue;
      const f=faces[id-1];
      result.add(resolveKey?resolveKey(f,left+i%w+.5,top+Math.floor(i/w)+.5):f.k);
    }
    return result;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={frontKeysInRect};
  else root.frontKeysInRect=frontKeysInRect;
})(typeof globalThis!=='undefined'?globalThis:this);
