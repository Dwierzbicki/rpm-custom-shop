export type CutParams={main:number;branch:number;angle:number;offset:number;allowance:number;wall:number;mode:"saddle"|"miter"};
export const DEFAULT_CUT:CutParams={main:60.3,branch:42.4,angle:90,offset:0,allowance:0,wall:2,mode:"saddle"};
export function calculateCut(p:CutParams){
 if(!["saddle","miter"].includes(p.mode)||![p.main,p.branch,p.angle,p.offset,p.allowance,p.wall].every(Number.isFinite)||p.main<10||p.main>300||p.branch<10||p.branch>300||p.angle<15||p.angle>90||p.allowance<0||p.allowance>10||p.wall<.5||2*p.wall>=p.branch||Math.abs(p.offset)>150)throw Error("PARAMETERS");
 const R=p.main/2,r=p.branch/2,a=p.angle*Math.PI/180;
 if(p.mode==="saddle"&&Math.abs(p.offset)+r>R+1e-8)throw Error("INTERSECTION");
 const perimeter=Math.PI*p.branch;
 const raw=Array.from({length:721},(_,i)=>{
  const theta=i*Math.PI/360,y=p.offset+r*Math.sin(theta);
  const s=p.mode==="miter"?-r*Math.cos(theta)*Math.cos(a)/Math.sin(a):(Math.sqrt(Math.max(0,R*R-y*y))-r*Math.cos(theta)*Math.cos(a))/Math.sin(a);
  return {x:perimeter*i/720,s,theta};
 });
 const min=Math.min(...raw.map(v=>v.s)),max=Math.max(...raw.map(v=>v.s));
 const points=raw.map(v=>({...v,y:10+max-v.s+p.allowance}));
 return {points,perimeter,depth:max-min,height:20+max-min+p.allowance,min,max};
}
const f=(x:number)=>Number(x.toFixed(5));
export function templateSvg(p:CutParams){
 const c=calculateCut(p),w=c.perimeter+10,h=c.height;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+f(w)+'mm" height="'+f(h)+'mm" viewBox="0 0 '+f(w)+' '+f(h)+'"><rect width="'+f(w)+'" height="'+f(h)+'" fill="white" stroke="#777" stroke-width=".2"/><polyline points="'+c.points.map(v=>f(v.x)+","+f(v.y)).join(" ")+'" fill="none" stroke="#111" stroke-width=".25"/><path d="M'+f(c.perimeter)+' 0V'+f(h)+'" stroke="#777" stroke-width=".2" stroke-dasharray="2 1"/><text x="2" y="5" font-size="2.7" font-family="sans-serif">RPM CUSTOM | OD '+p.branch+' mm | 1:1 | KEEP ABOVE</text></svg>';
}
export function tileLayout(p:CutParams,format:"A4"|"A3"){
 if(format!=="A4"&&format!=="A3")throw Error("PARAMETERS");
 const c=calculateCut(p),width=format==="A3"?420:297,height=format==="A3"?297:210,usableW=width-20,usableH=height-35,overlap=10;
 const count=(size:number,usable:number)=>Math.max(1,Math.ceil((size-overlap)/(usable-overlap)));
 const cols=count(c.perimeter+10,usableW),rows=count(c.height,usableH);
 return {width,height,usableW,usableH,overlap,cols,rows,pages:cols*rows};
}
export function templatePdf(p:CutParams,format:"A4"|"A3"){
 const c=calculateCut(p),t=tileLayout(p,format),k=72/25.4,objects:string[]=[];
 const add=(v:string)=>{objects.push(v);return objects.length;};
 add("<< /Type /Catalog /Pages 2 0 R >>");add("");add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
 const kids:number[]=[];
 for(let row=0;row<t.rows;row++)for(let col=0;col<t.cols;col++){
  const ox=col*(t.usableW-t.overlap),oy=row*(t.usableH-t.overlap);
  const xy=(x:number,y:number)=>f((10+x-ox)*k)+" "+f((t.height-15-y+oy)*k);
  const cmd=["0 G 0.6 w","q",f(10*k)+" "+f(20*k)+" "+f(t.usableW*k)+" "+f(t.usableH*k)+" re W n"];
  cmd.push(xy(0,0)+" m "+xy(c.perimeter+10,0)+" l "+xy(c.perimeter+10,c.height)+" l "+xy(0,c.height)+" l h S");
  cmd.push("[3 2] 0 d "+xy(c.perimeter,0)+" m "+xy(c.perimeter,c.height)+" l S [] 0 d");
  // Registration guides at tile overlap boundaries, clipped to the printable frame.
  cmd.push("0.65 G 0.3 w [2 2] 0 d");
  if(col>0)cmd.push(xy(ox+10,oy)+" m "+xy(ox+10,oy+t.usableH)+" l S");
  if(col<t.cols-1)cmd.push(xy(ox+t.usableW-10,oy)+" m "+xy(ox+t.usableW-10,oy+t.usableH)+" l S");
  if(row>0)cmd.push(xy(ox,oy+10)+" m "+xy(ox+t.usableW,oy+10)+" l S");
  if(row<t.rows-1)cmd.push(xy(ox,oy+t.usableH-10)+" m "+xy(ox+t.usableW,oy+t.usableH-10)+" l S");
  cmd.push("0 G 0.6 w [] 0 d");
  cmd.push(c.points.map((v,i)=>xy(v.x,v.y)+(i?" l":" m")).join("\n")+" S Q");
  const text=(x:number,y:number,v:string)=>"BT /F1 9 Tf "+f(x*k)+" "+f(y*k)+" Td ("+v+") Tj ET";
  cmd.push(text(10,t.height-9,"RPM CUSTOM | "+p.mode.toUpperCase()+" | "+format+" | OD "+p.branch+" mm | "+p.angle+" deg | R"+(row+1)+"/"+t.rows+" C"+(col+1)+"/"+t.cols));
  cmd.push(text(10,14,"Print actual size 100% - no fit. Keep above cut line. Tab: 10 mm. Tile overlap: 10 mm."));
  cmd.push(f(10*k)+" "+f(7*k)+" m "+f(60*k)+" "+f(7*k)+" l S",text(65,5,"50 mm check"));
  const stream=cmd.join("\n")+"\n";
  const sid=add("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");
  kids.push(add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+f(t.width*k)+" "+f(t.height*k)+"] /Resources << /Font << /F1 3 0 R >> >> /Contents "+sid+" 0 R >>"));
 }
 objects[1]="<< /Type /Pages /Kids ["+kids.map(v=>v+" 0 R").join(" ")+"] /Count "+kids.length+" >>";
 let out="%PDF-1.4\n";const offsets=[0];objects.forEach((v,i)=>{offsets.push(out.length);out+=(i+1)+" 0 obj\n"+v+"\nendobj\n";});const xref=out.length;
 out+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(v=>String(v).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return out;
}
type V=[number,number,number];
export function previewFaces(p:CutParams,rotation:number){
 const c=calculateCut(p),a=p.angle*Math.PI/180,r=p.branch/2,R=p.main/2;
 const yaw=rotation*Math.PI/180,pitch=.48;
 const project=(v:V):V=>{const x=v[0]*Math.cos(yaw)-v[1]*Math.sin(yaw),y=v[0]*Math.sin(yaw)+v[1]*Math.cos(yaw);return [x,y*Math.sin(pitch)-v[2]*Math.cos(pitch),y*Math.cos(pitch)+v[2]*Math.sin(pitch)]};
 const faces:{v:V[];color:string;depth:number}[]=[];
 const add=(v:V[],color:string)=>{const pv=v.map(project);faces.push({v:pv,color,depth:pv.reduce((a,b)=>a+b[2],0)/pv.length});};
 const main=(x:number,t:number):V=>[x,R*Math.sin(t),R*Math.cos(t)];
 const intersections=c.points.map(v=>v.s*Math.cos(a)-r*Math.cos(v.theta)*Math.sin(a));
 const left=Math.min(...intersections)-p.main*.75,right=Math.max(...intersections)+p.main*.75,length=right-left;
 const branch=(s:number,t:number,rad=r):V=>[s*Math.cos(a)-rad*Math.cos(t)*Math.sin(a),p.offset+rad*Math.sin(t),s*Math.sin(a)+rad*Math.cos(t)*Math.cos(a)];
 const finish=c.max+Math.max(p.branch*.8,20);
 for(let i=0;i<72;i++){
  const t=i*Math.PI/36,u=(i+1)*Math.PI/36,shade=Math.round(85+65*(.5+.5*Math.cos(t+yaw)));
  const color="rgb("+shade+","+(shade+8)+","+(shade+18)+")";
  if(p.mode==="saddle")for(let j=0;j<12;j++){const x=left+j*length/12,X=x+length/12;add([main(x,t),main(X,t),main(X,u),main(x,u)],color);}
  const s=c.points[i*10].s-p.allowance,e=c.points[(i+1)*10].s-p.allowance;
  add([branch(s,t),branch(finish,t),branch(finish,u),branch(e,u)],color);
  add([branch(finish,t),branch(finish,u),branch(finish,u,r-p.wall),branch(finish,t,r-p.wall)],"#b4bbc5");
  add([branch(finish,t,r-p.wall),branch(finish,u,r-p.wall),branch(e,u,r-p.wall),branch(s,t,r-p.wall)],"#343941");
 }
 const flat=faces.flatMap(x=>x.v),minX=Math.min(...flat.map(v=>v[0])),maxX=Math.max(...flat.map(v=>v[0])),minY=Math.min(...flat.map(v=>v[1])),maxY=Math.max(...flat.map(v=>v[1]));
 const scale=Math.min(440/(maxX-minX),260/(maxY-minY)),map=(v:V)=>[250+(v[0]-(minX+maxX)/2)*scale,150+(v[1]-(minY+maxY)/2)*scale].map(f).join(",");
 return faces.sort((a,b)=>a.depth-b.depth).map(x=>({points:x.v.map(map).join(" "),color:x.color}));
}
