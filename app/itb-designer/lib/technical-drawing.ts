import type * as THREE from "three";
import {bendDimensions,bendFrame,type ItbParams} from "./itb-design";
import {innerLipRadius,outerWallRadius,lipAxialDepth} from "./itb-geometry";

// A3 landscape, all drawing coordinates expressed in physical paper millimetres.
type P=[number,number];
type Style={stroke?:string;fill?:string;width?:number;dash?:number[];hatch?:boolean};
type Path={kind:"path";points:P[];closed:boolean;style:Style};
type Text={kind:"text";at:P;value:string;size:number;bold:boolean;align:"left"|"center"|"right";color:string;angle:number};
type Mark=Path|Text;
const W=420,H=297, ink="#18222d",dim="#485563",red="#a8213d",gray="#a3aab1";
const n=(x:number)=>Number(x.toFixed(4));
const fmt=(x:number)=>Number(x.toFixed(2)).toString();
const seq=(count:number,fn:(t:number)=>P)=>Array.from({length:count+1},(_,i)=>fn(i/count));
const scales=[5,2,1,0.5,0.2,0.1];
const chooseScale=(availableW:number,availableH:number,w:number,h:number)=>scales.find(s=>s*w<=availableW&&s*h<=availableH)??Math.min(availableW/Math.max(w,1),availableH/Math.max(h,1));
const scaleLabel=(s:number)=>s>=1?fmt(s)+":1":"1:"+fmt(1/s);
const circlePts=(x:number,y:number,r:number)=>seq(128,t=>[x+r*Math.cos(t*2*Math.PI),y+r*Math.sin(t*2*Math.PI)]).slice(0,-1);
export function createDrawing(p:ItbParams,g:THREE.BufferGeometry):Mark[]{
 const marks:Mark[]=[];
 const path=(points:P[],style:Style={},closed=false)=>marks.push({kind:"path",points,closed,style:{stroke:ink,width:.3,...style}});
 const line=(a:P,b:P,style:Style={})=>path([a,b],style);
 const rect=(x:number,y:number,w:number,h:number,style:Style={})=>path([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],style,true);
 const text=(value:string,x:number,y:number,size=3,bold=false,align:Text["align"]="left",color=ink,angle=0)=>marks.push({kind:"text",at:[x,y],value,size,bold,align,color,angle});
 const arrow=(tip:P,a:number)=>path([tip,[tip[0]+2.7*Math.cos(a+.24),tip[1]+2.7*Math.sin(a+.24)],[tip[0]+2.7*Math.cos(a-.24),tip[1]+2.7*Math.sin(a-.24)]],{fill:dim,stroke:dim,width:.13},true);
 const thin={stroke:dim,width:.17}, center={stroke:dim,width:.16,dash:[4,1,1,1]}, hidden={stroke:gray,width:.15,dash:[2,1.5]};
 const dimension=(a:P,b:P,offset:number,value:string)=>{
   const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<.001)return;
   const ux=dx/l,uy=dy/l,nx=-uy,ny=ux;
   const A:P=[a[0]+nx*offset,a[1]+ny*offset],B:P=[b[0]+nx*offset,b[1]+ny*offset];
   const sign=offset>=0?1:-1;
   line([a[0]+nx*sign,a[1]+ny*sign],[A[0]+nx*sign*1.6,A[1]+ny*sign*1.6],thin);
   line([b[0]+nx*sign,b[1]+ny*sign],[B[0]+nx*sign*1.6,B[1]+ny*sign*1.6],thin);
   line(A,B,thin);const angle=Math.atan2(dy,dx);
   const outside=l<12;
   if(outside){line([A[0]-ux*5,A[1]-uy*5],A,thin);line(B,[B[0]+ux*5,B[1]+uy*5],thin);}
   arrow(A,angle+(outside?Math.PI:0));arrow(B,angle+(outside?0:Math.PI));
   const rotation=angle*180/Math.PI;const readable=rotation>90?rotation-180:rotation< -90?rotation+180:rotation;
   text(value,(A[0]+B[0])/2+nx*(readable!==rotation?2.1:-2.1),(A[1]+B[1])/2+ny*(readable!==rotation?2.1:-2.1),3,false,"center",dim,readable);
 };
 const leader=(a:P,b:P,value:string,align:Text["align"]="left")=>{
   const dx=b[0]-a[0],dy=b[1]-a[1];arrow(a,Math.atan2(dy,dx));line(a,b,thin);
   text(value,b[0]+(align==="right"?-1.5:1.5),b[1]-1.2,3,false,align,dim);
 };
 const circle=(x:number,y:number,r:number,style:Style={})=>path(circlePts(x,y,r),style,true);
 const cross=(x:number,y:number,r:number)=>{line([x-r,y],[x+r,y],center);line([x,y-r],[x,y+r],center);};
 const panelTitle=(title:string,x:number,y:number,scale:number)=>{text(title,x,y,4.1,true);text("SKALA "+scaleLabel(scale),x,y+5,2.6,false,"left",dim);};
 rect(7,7,406,283,{width:.55});line([7,24],[413,24],{width:.35});
 text("RPM CUSTOM",12,15,5.6,true,"left",red);text("ITB DESIGNER  /  DOKUMENTACJA TECHNICZNA",12,21,3,true);
 text("ARKUSZ A3  |  mm  |  PROTOTYP",408,15,3.2,true,"right");text("Wymiary nominalne - nie odmierzać z ekranu",408,21,2.8,false,"right",dim);
 line([248,24],[248,239],{width:.25});line([248,132],[413,132],{width:.25});
 const b=bendDimensions(p),a=p.bendAngle*Math.PI/180,az=p.bendDirection*Math.PI/180;
 const m=p.mountType===1?p.sleeveLength:p.mountType===2?p.flangeThickness:0;
 const r0=p.diameter/2,ro=r0+p.wall,r1=outerWallRadius(p,1),ri=innerLipRadius(p,1),bulge=lipAxialDepth(p);
 const mountR=p.mountType===2?p.flangeDiameter/2:ro;
 const local=(t:number,r:number,side:number,depth=0):P=>{
  const {theta:q,x:cx,z:cz}=bendFrame(p,t);
  return [cx+side*r*Math.cos(q)+depth*Math.sin(q),cz-side*r*Math.sin(q)+depth*Math.cos(q)];
 };
 const walls:P[][]=[];
 for(const side of [-1,1]){
   const outer=seq(160,t=>local(t,outerWallRadius(p,t),side));
   const inner=seq(160,t=>local(t,innerLipRadius(p,t),side)).reverse();
   const cap=bulge?seq(32,t=>local(1,ri+(r1-ri)*(1+Math.cos(Math.PI*t))/2,side,bulge*Math.sin(Math.PI*t))).slice(1,-1):[];
   walls.push([...outer,...cap,...inner]);
 }
 const all=walls.flat().concat([[-mountR,-m],[mountR,-m],[-mountR,0],[mountR,0]] as P[]);
 const minX=Math.min(...all.map(v=>v[0])),maxX=Math.max(...all.map(v=>v[0])),minZ=Math.min(...all.map(v=>v[1])),maxZ=Math.max(...all.map(v=>v[1]));
 const s=chooseScale(150,125,maxX-minX,maxZ-minZ);
 const ox=124-(minX+maxX)*s/2,oy=120+(minZ+maxZ)*s/2;
 const map=(v:P):P=>[ox+v[0]*s,oy-v[1]*s];
 const sec=(t:number,r:number,side:number,depth=0)=>map(local(t,r,side,depth));
 panelTitle("A-A  PRZEKRÓJ NOMINALNY",13,32,s);
 text("Płaszczyzna gięcia; profil bez żeber wewnętrznych.",13,43,2.8,false,"left",dim);
 // Nominal profile hatch, with mounting holes cut out where the plane intersects them.
 walls.forEach(w=>path(w.map(map),{hatch:true,width:.42},true));
 if(m>0){
   const cutIntervals:[number,number][]=[];
   if(p.mountType===2){
    for(let i=0;i<p.boltCount;i++){
     const angle=i*2*Math.PI/p.boltCount-az;
     const u=p.boltCircle/2*Math.cos(angle),v=p.boltCircle/2*Math.sin(angle),hr=p.boltDiameter/2;
     if(Math.abs(v)<hr){const half=Math.sqrt(hr*hr-v*v);cutIntervals.push([u-half,u+half]);}
    }
   }
   for(const [lo,hi] of [[-mountR,-r0],[r0,mountR]]){
    const cuts=cutIntervals.map(([a,b])=>[Math.max(a,lo),Math.min(b,hi)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
    let at=lo;for(const [a,b] of [...cuts,[hi,hi]]){if(a>at+1e-6)path([[at,0],[a,0],[a,-m],[at,-m]].map(v=>map(v as P)),{hatch:true,width:.35},true);at=Math.max(at,b);}
   }
 }
 path(seq(160,t=>sec(t,0,1)),center);
 line(map([0,-m-5/s]),map([0,5/s]),center);
 const mouth=sec(1,0,1),q1=sec(1,r1,-1),q2=sec(1,r1,1);
 line(sec(1,0,1,-7/s),sec(1,0,1,12/s),center);
 line(q1,q2,hidden);
 dimension(q1,q2,-10,"Ø "+fmt(r1*2));
 dimension(map([-r0,-m]),map([r0,-m]),12,"Ø "+fmt(p.diameter));
 if(m>0)dimension(map([-mountR,-m]),map([-mountR,0]),-8,fmt(m));
 const top=map([maxX,maxZ]),bottom=map([maxX,minZ]);
 dimension(top,bottom,-12,"H "+fmt(maxZ-minZ));
 const left=map([minX,minZ]),right=map([maxX,minZ]);
 dimension(left,right,23,"B "+fmt(maxX-minX));
 if(p.bendAngle>0){
   const tangentStart:P=[mouth[0],mouth[1]-16],tangentEnd:P=[mouth[0]+16*Math.sin(a),mouth[1]-16*Math.cos(a)];
   line(mouth,tangentStart,hidden);line(mouth,tangentEnd,center);
   path(seq(36,t=>[mouth[0]+11*Math.sin(a*t),mouth[1]-11*Math.cos(a*t)]),thin);
   text(fmt(p.bendAngle)+"°",mouth[0]+12, mouth[1]-17,3.2,true,"left",red);
 }
 // A separate reference strip prevents dimension leaders colliding on small models.
 text("L osi = "+fmt(p.length)+" mm",13,218,3.6,true,"left",red);
 text("R osi = "+(p.bendAngle?fmt(b.radius)+" mm":"prosta")+"    |    kąt "+fmt(p.bendAngle)+"°    |    przesunięcie "+fmt(b.offset)+" mm",13,225,3.1);
 text("Ścianka nominalna "+fmt(p.wall)+" mm  |  Ø wlotu wew. "+fmt(ri*2)+" mm  |  kierunek "+fmt(p.bendDirection)+"° | łuk "+fmt(p.bendStart)+"–"+fmt(p.bendEnd)+"%",13,232,2.7);
 // Mounting detail, viewed along the base normal in the project XY frame.
 const sb=chooseScale(94,60,mountR*2,mountR*2), bx=329,by=83,br=mountR*sb;
 panelTitle(p.mountType>0?"B  /  PLAN MOCOWANIA (+Z)":"B  /  WIDOK PODSTAWY (+Z)",254,32,sb);
 circle(bx,by,br,{width:.42});circle(bx,by,r0*sb,{width:.35});cross(bx,by,br+4);
 if(p.mountType===2){
   circle(bx,by,p.boltCircle/2*sb,center);
   for(let i=0;i<p.boltCount;i++){const t=i*2*Math.PI/p.boltCount,x=bx+Math.cos(t)*p.boltCircle/2*sb,y=by-Math.sin(t)*p.boltCircle/2*sb;circle(x,y,p.boltDiameter/2*sb,{width:.34});cross(x,y,p.boltDiameter/2*sb+1.5);}
   text(p.boltCount+" × Ø "+fmt(p.boltDiameter)+" PRZELOT",254,122,3.2,true);text("PCD Ø "+fmt(p.boltCircle),406,122,3.2,true,"right");
 }
 const ca=Pfrom(bx,by,br+7,az),cb=Pfrom(bx,by,br+7,az+Math.PI);
 line(ca,cb,{stroke:red,width:.22,dash:[5,1,1,1]});text("A",ca[0]+2,ca[1]-2,3,true,"left",red);text("A",cb[0]-2,cb[1]+3,3,true,"right",red);
 text("Ø podstawy "+fmt(mountR*2)+"  |  "+(m?("gr. / L "+fmt(m)+" mm"):"Ø kanału "+fmt(p.diameter)+" mm"),254,128,2.9);
 // Normal view of the local inlet plane, not a projected view of the tilted body.
 const si=chooseScale(100,65,r1*2,r1*2),ix=329,iy=181,ir=r1*si;
 panelTitle("C  /  WIDOK WLOTU (NORMALNY)",254,140,si);
 circle(ix,iy,ir,{width:.42});circle(ix,iy,ri*si,{width:.35});cross(ix,iy,ir+4);
 dimension([ix-ir,iy],[ix+ir,iy],ir+6,"Ø "+fmt(r1*2));
 text("Ø wewn. "+fmt(ri*2)+" mm   |   warga "+fmt(p.lipRoll)+" mm",254,232,3);
 // Drawing title block and real mesh extents.
 line([7,239],[413,239],{width:.5});line([248,239],[248,290],{width:.3});
 g.computeBoundingBox();const size=g.boundingBox!.getSize(g.boundingBox!.min.clone());
 text("PARAMETRY / KONTROLA GABARYTÓW",12,246,3.5,true);
 const data=[
  ["Gabaryty siatki XYZ", [size.x,size.y,size.z].map(fmt).join(" × ")+" mm"],
  ["Korpus / kielich",fmt(p.length)+" / "+fmt(p.bell)+" mm"],
  ["Prowadnice",p.ribs+" szt. | h "+fmt(p.ribHeight)+" | szer. "+fmt(p.ribWidth)+" | skręt "+fmt(p.twist)+"°"],
  ["Profil / warga",fmt(p.flareStart)+"% / "+fmt(p.flareCurve)+" | przejście "+fmt(p.lipBlendLength)+" mm"],
 ];
 data.forEach(([k,v],i)=>{const y=253+i*7;text(k,12,y,2.9,false,"left",dim);text(v,79,y,3.1,true);line([12,y+2],[243,y+2],{stroke:"#c2c7cc",width:.13});});
 text("Sprawdzić pasowanie, grubość, materiał i wytrzymałość. Brak tolerancji wykonawczych.",12,285,2.6,false,"left",dim);
 text("RPM CUSTOM  /  ITB",254,246,4.1,true,"left",red);text("TRĄBKA DOLOTOWA",254,253,4.5,true);
 line([248,257],[413,257],{width:.25});line([248,274],[413,274],{width:.25});line([345,257],[345,290],{width:.25});
 text("NR RYSUNKU",254,262,2.5,false,"left",dim);text("RPM-ITB-"+fmt(p.diameter)+"-"+fmt(p.length),254,269,3.8,true);
 text("REWIZJA",351,262,2.5,false,"left",dim);text("PROTOTYP",351,269,3.3,true);
 text("JEDNOSTKI: mm  |  SKALE WG WIDOKÓW",254,280,2.8,true);text("Wydruk 100% (bez dopasowania)",254,286,2.6,false,"left",dim);
 text("FORMAT A3",351,280,3,true);text("ARKUSZ 1 / 1",351,286,3);
 return marks;
}
function Pfrom(x:number,y:number,r:number,a:number):P{return [x+r*Math.cos(a),y-r*Math.sin(a)];}
const esc=(x:string)=>x.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
export function drawingSvg(p:ItbParams,g:THREE.BufferGeometry):string {
 const marks=createDrawing(p,g);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297"><defs><pattern id="section" width="2.5" height="2.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.5" stroke="#85919a" stroke-width=".13"/></pattern></defs><rect width="420" height="297" fill="white"/>'+marks.map(m=>{
  if(m.kind==="text")return '<text x="'+n(m.at[0])+'" y="'+n(m.at[1])+'" font-family="Arial, Helvetica, sans-serif" font-size="'+m.size+'" font-weight="'+(m.bold?700:400)+'" text-anchor="'+({left:"start",center:"middle",right:"end"}[m.align])+'" fill="'+m.color+'" transform="rotate('+n(m.angle)+' '+n(m.at[0])+' '+n(m.at[1])+')">'+esc(m.value)+'</text>';
  return '<path d="M'+m.points.map(v=>v.map(n).join(" ")).join(" L")+(m.closed?" Z":"")+'" fill="'+(m.style.hatch?"url(#section)":m.style.fill??"none")+'" stroke="'+(m.style.stroke??"none")+'" stroke-width="'+(m.style.width??.3)+'" stroke-linejoin="round"'+(m.style.dash?' stroke-dasharray="'+m.style.dash.join(" ")+'"':'')+'/>';
 }).join("")+'</svg>';
}
// Core PDF fonts with WinAnsi: transliterate Polish letters, retain diameter and degrees.
function pdfText(s:string):string{return s.replace(/[łŁ]/g,c=>c==="ł"?"l":"L").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\x7e°Ø×]/g,"-").replace(/[\\()]/g,c=>"\\"+c).replace(/°/g,"\\260").replace(/Ø/g,"\\330").replace(/×/g,"\\327");}
const rgb=(hex:string)=>[1,3,5].map(i=>n(parseInt(hex.slice(i,i+2),16)/255)).join(" ");
export function drawingPdf(p:ItbParams,g:THREE.BufferGeometry):Blob {
 const marks=createDrawing(p,g),k=72/25.4,cmd:string[]=["1 J 1 j"];
 const xy=(v:P)=>n(v[0]*k)+" "+n((H-v[1])*k);
 const shape=(m:Path)=>xy(m.points[0])+" m\n"+m.points.slice(1).map(v=>xy(v)+" l").join("\n")+(m.closed?"\nh":"");
 for(const m of marks){
  if(m.kind==="path"){
   const st=m.style,outline=shape(m);
   if(st.hatch){
    cmd.push("q",outline,"W n",rgb("#85919a")+" RG",n(.13*k)+" w","[] 0 d");
    const xs=m.points.map(v=>v[0]),ys=m.points.map(v=>v[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    for(let x=x0-(y1-y0);x<x1+3;x+=2.5)cmd.push(xy([x,y1])+" m "+xy([x+y1-y0,y0])+" l S");
    cmd.push("Q");
   }
   cmd.push(rgb(st.stroke??ink)+" RG",rgb(st.fill??ink)+" rg",n((st.width??.3)*k)+" w","["+(st.dash??[]).map(x=>n(x*k)).join(" ")+"] 0 d",outline,st.fill?"B":"S");
  }else{
   const value=pdfText(m.value),font=m.bold?"F2":"F1",size=m.size*k;
   // Helvetica widths approximated for alignment (text is true PDF text).
   const width=Array.from(m.value).reduce((sum,c)=>sum+(" ilI.,:;|!'".includes(c)?.26:"MW@%".includes(c)?.85:.54),0)*size;
   const shift=m.align==="right"?width:m.align==="center"?width/2:0;
   const angle=-m.angle*Math.PI/180,co=Math.cos(angle),sn=Math.sin(angle);
   cmd.push("BT /"+font+" "+n(size)+" Tf "+rgb(m.color)+" rg",n(co)+" "+n(sn)+" "+n(-sn)+" "+n(co)+" "+n(m.at[0]*k-co*shift)+" "+n((H-m.at[1])*k-sn*shift)+" Tm ("+value+") Tj ET");
  }
 }
 const stream=cmd.join("\n")+"\n";
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+n(W*k)+" "+n(H*k)+"] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream"];
 let out="%PDF-1.4\n",offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(out.length);out+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n";}
 const xref=out.length;out+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(v=>String(v).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return new Blob([out],{type:"application/pdf"});
}
