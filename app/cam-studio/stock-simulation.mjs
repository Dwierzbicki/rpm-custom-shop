// Height-field approximation of a flat cutter: cells are sampled at their centres.
// No holder, shank, fixtures, undercuts, physical cutting or collision verification.
export function simulateStock(segments,timeline,p,frameCount=61,resolution=44){
 const nx=Math.max(2,Math.round(resolution*p.width/Math.max(p.width,p.length))),ny=Math.max(2,Math.round(resolution*p.length/Math.max(p.width,p.length)));
 const dx=p.width/nx,dy=p.length/ny,ox=p.origin==='center'?-p.width/2:0,oy=p.origin==='center'?-p.length/2:0;
 const heights=new Float32Array(nx*ny),frames=[];let removed=0,segment=0,previous=0,budget=0;
 const clamp=(v,n)=>Math.max(0,Math.min(n-1,v));
 function sweep(a,b,s){
  const r=(s.diameter??p.diameter)/2,ball=s.tool==='ball';
  if(Math.min(a[2],b[2])>=0)return;
  const vx=b[0]-a[0],vy=b[1]-a[1],v2=vx*vx+vy*vy;
  const x0=clamp(Math.floor((Math.min(a[0],b[0])-r-ox)/dx),nx),x1=clamp(Math.floor((Math.max(a[0],b[0])+r-ox)/dx),nx);
  const y0=clamp(Math.floor((Math.min(a[1],b[1])-r-oy)/dy),ny),y1=clamp(Math.floor((Math.max(a[1],b[1])+r-oy)/dy),ny);
  budget+=(x1-x0+1)*(y1-y0+1);if(budget>12000000)throw Error('Symulacja materiału przekracza limit obliczeń.');
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const wx=ox+(x+.5)*dx-a[0],wy=oy+(y+.5)*dy-a[1];
   let u0=0,u1=1;
   if(v2>1e-12){const u=(wx*vx+wy*vy)/v2;const d2=(wx-u*vx)**2+(wy-u*vy)**2;if(d2>r*r)continue;const du=Math.sqrt(Math.max(0,r*r-d2)/v2);u0=Math.max(0,u-du);u1=Math.min(1,u+du);if(u0>u1)continue;}
   else if(wx*wx+wy*wy>r*r)continue;
   let tip=a[2]+(b[2]-a[2])*(b[2]<a[2]?u1:u0);
   if(ball){
    const value=u=>{const d2=(wx-vx*u)**2+(wy-vy*u)**2;return a[2]+(b[2]-a[2])*u+r-Math.sqrt(Math.max(0,r*r-d2));};
    // Convex one-dimensional minimization of the swept lower hemisphere.
    let lo=u0,hi=u1;
    for(let k=0;k<12;k++){const l=(2*lo+hi)/3,h=(lo+2*hi)/3;if(value(l)<value(h))hi=h;else lo=l;}
    tip=Math.min(value(u0),value(u1),value((lo+hi)/2));
   }
   const z=Math.max(-p.height,Math.min(0,tip));
   const i=y*nx+x;if(z<heights[i]){removed+=(heights[i]-z)*dx*dy;heights[i]=z;}
  }
 }
 const lerp=(s,f)=>s.a.map((v,i)=>v+(s.b[i]-v)*f);
 for(let f=0;f<frameCount;f++){
  const t=timeline.seconds*f/(frameCount-1);
  while(segment<segments.length&&previous<t){
   const s=segments[segment],start=segment?timeline.ends[segment-1]:0,end=timeline.ends[segment];
   if(end<=previous||end<=start){segment++;continue;}
   const next=Math.min(t,end);
   if(!s.rapid)sweep(lerp(s,Math.max(0,(previous-start)/(end-start))),lerp(s,(next-start)/(end-start)),s);
   previous=next;if(next>=end)segment++;
  }
  frames.push({heights:heights.slice(),removed});
 }
 return {nx,ny,dx,dy,ox,oy,frames,volume:p.width*p.length*p.height};
}
export function stockFrame(sim,time,total){
 if(!sim)return null;
 return sim.frames[Math.max(0,Math.min(sim.frames.length-1,Math.floor((total>0?time/total:0)*(sim.frames.length-1)+1e-9)))];
}
