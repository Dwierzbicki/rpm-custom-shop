export function surfacePlan(positions,p){
 const {width,length,height,bottom,diameter,step,clearance,feed,plunge,rpm,origin}=p;
 const rough=p.strategy==='rough',ball=p.strategy==='ball',allowance=rough?p.allowance:0,stepDown=rough?p.stepDown:0;
 if(rough&&(!Number.isFinite(allowance)||allowance<0||!Number.isFinite(stepDown)||stepDown<=0||Math.ceil(height/stepDown)>120))throw Error('Ustaw naddatek ≥ 0 i dodatni krok Z (maks. 120 warstw).');
 if([width,length,height,bottom,diameter,step,clearance,feed,plunge,rpm].some(v=>!Number.isFinite(v))||width<=0||length<=0||height<=0||bottom<0||diameter<=0||step<=0||clearance<=0||feed<=0||plunge<=0||rpm<=0||step>diameter||diameter>=Math.min(width,length)||!['center','corner'].includes(origin))throw Error('Sprawdź parametry. Krok nie może przekraczać średnicy frezu.');
 if(positions.length<9||positions.length%9||positions.length>2700000)throw Error('Nieobsługiwana liczba trójkątów.');
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<positions.length;i++){const v=positions[i];if(!Number.isFinite(v))throw Error('Nieprawidłowa geometria.');const j=i%3;min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v);}
 const size=max.map((v,j)=>v-min[j]),r=diameter/2;
 if(size.some(v=>v<=0)||size[0]>width||size[1]>length||size[2]+bottom>height)throw Error('Model nie mieści się w półfabrykacie. Sprawdź jednostki STL (mm).');
 const nx=Math.ceil(width/step),ny=Math.ceil(length/step);
 if(nx>240||ny>240||nx*ny>36000)throw Error('Siatka za gęsta. Zwiększ krok (limit 36 000 komórek).');
 const dx=width/nx,dy=length/ny,ox=origin==='center'?-width/2:0,oy=origin==='center'?-length/2:0;
 const shift=[ox+(width-size[0])/2-min[0],oy+(length-size[1])/2-min[1],-height+bottom-min[2]];
 const top=new Float64Array(nx*ny).fill(-Infinity);
 let budget=0;
 const clamp=(v,n)=>Math.max(0,Math.min(n-1,v));
 for(let k=0;k<positions.length;k+=9){
  const a=[positions[k],positions[k+3],positions[k+6]],b=[positions[k+1],positions[k+4],positions[k+7]],c=[positions[k+2],positions[k+5],positions[k+8]];
  const x0=clamp(Math.floor((Math.min(...a)+shift[0]-ox)/dx),nx),x1=clamp(Math.floor((Math.max(...a)+shift[0]-ox)/dx),nx);
  const y0=clamp(Math.floor((Math.min(...b)+shift[1]-oy)/dy),ny),y1=clamp(Math.floor((Math.max(...b)+shift[1]-oy)/dy),ny);
  const z=Math.max(...c)+shift[2];budget+=(x1-x0+1)*(y1-y0+1);if(budget>12000000)throw Error('Model za złożony. Uprość siatkę STL.');
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*nx+x;top[i]=Math.max(top[i],z);}
 }
 const rx=Math.ceil((r+allowance)/dx)+1,ry=Math.ceil((r+allowance)/dy)+1;
 if(nx*ny*(2*rx+1)*(2*ry+1)>20000000)throw Error('Za duża średnica frezu względem kroku siatki.');
 const rows=[];
 for(let y=0;y<ny;y++){
  const py=oy+(y+.5)*dy;if(py-r<oy||py+r>oy+length)continue;
  const row=[];
  for(let x=0;x<nx;x++){
   const px=ox+(x+.5)*dx;if(px-r<ox||px+r>ox+width)continue;
   let z=-Infinity;
   for(let j=Math.max(0,y-ry);j<=Math.min(ny-1,y+ry);j++)for(let i=Math.max(0,x-rx);i<=Math.min(nx-1,x+rx);i++){
    if(!ball){z=Math.max(z,top[j*nx+i]);continue;}
    const d=Math.hypot(Math.max(0,Math.abs(i-x)*dx-dx/2),Math.max(0,Math.abs(j-y)*dy-dy/2));
    if(d<=r)z=Math.max(z,top[j*nx+i]-(r-Math.sqrt(Math.max(0,r*r-d*d))));
   }
   row.push([px,py,Number.isFinite(z)?Math.min(0,z+allowance):rough||ball?Math.min(0,-height+bottom+allowance):0]);
  }
  if(row.length)rows.push(y%2?row.reverse():row);
 }
 if(!rows.length)throw Error('Brak dostępnych ścieżek.');
 const paths=[];
 let layers=0;
 if(rough){
  const deepest=Math.min(0,...rows.map(row=>Math.min(...row.map(pt=>pt[2]))));
  const n=Math.ceil(-deepest/stepDown);
  for(let k=1;k<=n;k++){
   const z=Math.max(deepest,-k*stepDown);let count=0;
   for(const row of rows){let run=[];const flush=()=>{if(run.length){paths.push({layer:k,points:run.length===1?run:[run[0],run[run.length-1]]});count++;run=[];}};
    for(const pt of row){if(pt[2]<=z+1e-8)run.push([pt[0],pt[1],z]);else flush();}flush();
   }
   if(count)layers++;
   if(paths.length>20000)throw Error('Za dużo przejazdów warstwowych. Zwiększ krok Z lub XY.');
  }
  if(!paths.length)throw Error('Brak obszaru do obróbki zgrubnej dla tych parametrów.');
 }else for(const row of rows)paths.push({layer:1,points:ball?row.map(pt=>[pt[0],pt[1],Math.max(-height+bottom,pt[2])]):row});
 const round=v=>(Math.abs(v)<0.00005?0:v).toFixed(4);
 const g=['(RPM CAM - SIMULATION ONLY - NOT FOR MACHINE)','(Experimental upper-envelope raster; stock top Z0; no spindle start)',rough?'(Layered roughing preview; no holder, fixture or collision verification)':'(Requires pre-roughed stock; no holder, fixture or collision verification)','G21 G17 G90 G94 G54','M5',`G0 Z${round(clearance)}`];
 const segments=[];let last=null,cutDistance=0,activeLayer=0;
 const push=(pt,rapid)=>{if(last){segments.push({a:last,b:pt,rapid,diameter,tool:ball?'ball':'flat',feed:rapid?undefined:(last[0]===pt[0]&&last[1]===pt[1]?plunge:feed)});if(!rapid)cutDistance+=Math.hypot(...pt.map((v,i)=>v-last[i]));}last=pt;};
 for(const path of paths){
  const row=path.points;
  if(path.layer!==activeLayer){activeLayer=path.layer;g.push('(LAYER '+activeLayer+')');}
  const [x,y,z]=row[0];
  g.push(`G0 Z${round(clearance)}`,`G0 X${round(x)} Y${round(y)}`,`G1 Z${round(z)} F${round(plunge)}`);
  if(last)push([last[0],last[1],clearance],true);push([x,y,clearance],true);push([x,y,z],false);
  for(const [a,b,c] of row.slice(1)){g.push(`G1 X${round(a)} Y${round(b)} Z${round(c)} F${round(feed)}`);push([a,b,c],false);}
 }
 g.push(`G0 Z${round(clearance)}`,'M5','M30');push([last[0],last[1],clearance],true);
 return {gcode:g.join('\n')+'\n',segments,shift,size,rows:paths.length,layers:rough?layers:1,strategy:rough?'rough':ball?'ball':'surface',cutDistance,stockCenter:[ox+width/2,oy+length/2,-height/2]};
}
