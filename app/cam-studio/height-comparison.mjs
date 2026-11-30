// Compare only the sampled top-facing height field, not a 3D tolerance certificate.
export function compareHeights(positions,shift,sim,frame,tolerance=.5){
 const target=new Float32Array(sim.nx*sim.ny).fill(NaN),colors=new Uint8Array(target.length);
 const {nx,ny,dx,dy,ox,oy}=sim;let budget=0;
 const clamp=(v,n)=>Math.max(0,Math.min(n-1,v));
 for(let k=0;k<positions.length;k+=9){
  const ax=positions[k]+shift[0],ay=positions[k+1]+shift[1],az=positions[k+2]+shift[2],bx=positions[k+3]+shift[0],by=positions[k+4]+shift[1],bz=positions[k+5]+shift[2],cx=positions[k+6]+shift[0],cy=positions[k+7]+shift[1],cz=positions[k+8]+shift[2];
  const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-10)continue;
  const x0=clamp(Math.floor((Math.min(ax,bx,cx)-ox)/dx),nx),x1=clamp(Math.floor((Math.max(ax,bx,cx)-ox)/dx),nx),y0=clamp(Math.floor((Math.min(ay,by,cy)-oy)/dy),ny),y1=clamp(Math.floor((Math.max(ay,by,cy)-oy)/dy),ny);
  budget+=(x1-x0+1)*(y1-y0+1);if(budget>12000000)throw Error('Model za złożony dla mapy wysokości.');
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const px=ox+(x+.5)*dx,py=oy+(y+.5)*dy,u=((by-cy)*(px-cx)+(cx-bx)*(py-cy))/den,v=((cy-ay)*(px-cx)+(ax-cx)*(py-cy))/den,w=1-u-v;
   if(Math.min(u,v,w)<-1e-7)continue;const z=u*az+v*bz+w*cz,i=y*nx+x;
   if(!Number.isFinite(target[i])||z>target[i])target[i]=z;
  }
 }
 const counts=[0,0,0,0];let maxExtra=0,maxBelow=0;
 for(let i=0;i<target.length;i++){const d=frame.heights[i]-target[i];const c=!Number.isFinite(d)?0:d>tolerance?2:d<-tolerance?3:1;colors[i]=c;counts[c]++;if(Number.isFinite(d)){maxExtra=Math.max(maxExtra,d);maxBelow=Math.max(maxBelow,-d);}}
 return {colors,counts,maxExtra,maxBelow,tolerance};
}
