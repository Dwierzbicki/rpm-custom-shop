import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),__dirname=fileURLToPath(new URL('.',import.meta.url));
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript");
const root=path.resolve(__dirname,"../app/itb-designer"),cache=new Map();
function load(file){
 file=path.resolve(root,file);if(cache.has(file))return cache.get(file).exports;
 const module={exports:{}};cache.set(file,module);
 const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 new Function("require","module","exports",js)(name=>name.startsWith(".")?load(path.resolve(path.dirname(file),name+".ts")):require(name),module,module.exports);
 return module.exports;
}
const {DEFAULT_ITB,normalizeItbParams,withSafeMount}=load("lib/itb-design.ts");
const {createItbGeometry}=load("lib/itb-geometry.ts");
function verify(p){
 const g=createItbGeometry(p),pos=g.getAttribute("position"),idx=g.getIndex(),edges=new Map();
 const edge=(a,b)=>{const k=Math.min(a,b)+":"+Math.max(a,b),v=edges.get(k)||[0,0];v[0]++;v[1]+=a<b?1:-1;edges.set(k,v);};
 for(let i=0;i<pos.count;i++)assert([pos.getX(i),pos.getY(i),pos.getZ(i)].every(Number.isFinite));
 let volume=0;
 for(let i=0;i<idx.count;i+=3){
  const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);assert(new Set([a,b,c]).size===3);
  edge(a,b);edge(b,c);edge(c,a);
  const ax=pos.getX(a),ay=pos.getY(a),az=pos.getZ(a),bx=pos.getX(b),by=pos.getY(b),bz=pos.getZ(b),cx=pos.getX(c),cy=pos.getY(c),cz=pos.getZ(c);
  const u=[bx-ax,by-ay,bz-az],v=[cx-ax,cy-ay,cz-az];
  assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,"degenerate triangle");
  volume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
 }
 for(const v of edges.values())assert(v[0]===2&&v[1]===0,"non-manifold or incorrectly oriented edge");
 assert(volume>0,"invalid orientation/volume");
 g.computeBoundingBox();const m=p.mountType===1?p.sleeveLength:p.mountType===2?p.flangeThickness:0;
 assert(Math.abs(g.boundingBox.min.z+p.length/2+m)<1e-4,"mounting height");
 g.dispose();return volume;
}
const old={...DEFAULT_ITB};for(const k of ["mountType","sleeveLength","flangeThickness","flangeDiameter","boltCircle","boltDiameter","boltCount"])delete old[k];
assert.equal(normalizeItbParams(old).mountType,0);
for(const bendAngle of [0,30,60]){
 const p=normalizeItbParams({...DEFAULT_ITB,bendAngle,bendDirection:45,lipRoll:4,lipRecess:2});
 const body=verify(p);
 assert(verify({...p,mountType:1})>body);
 for(const boltCount of [2,3,4,5,6]){
  const m=withSafeMount({...p,mountType:2,boltCount});
  assert(verify(m)>body);
 }
}
verify(normalizeItbParams({...DEFAULT_ITB,mountType:2,diameter:110,wall:6,flangeDiameter:35,boltCircle:25,boltDiameter:12,boltCount:6,bendAngle:30}));
console.log("ITB: legacy, sleeve, flange, 2–6 holes and straight/curved manifold regression tests passed.");

// Both renderers use the same drawing primitives. Check generated vector exports
// and finite coordinates across straight, curved and mounted variants.
const {createDrawing,drawingSvg,drawingPdf}=load("lib/technical-drawing.ts");
(async()=>{
 for(const patch of [{},{bendAngle:30,lipRoll:4,mountType:2},{bendAngle:60,bendDirection:90,mountType:1},{diameter:110,bell:220,length:150,mountType:2,boltCount:6,bendAngle:30}]){
  const p=normalizeItbParams({...DEFAULT_ITB,...patch}),g=createItbGeometry(p);
  const marks=createDrawing(p,g);
  assert(marks.length>30);
  for(const mark of marks){
   const points=mark.kind==="path"?mark.points:[mark.at];
   for(const [x,y] of points)assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=420&&y>=0&&y<=297,"drawing outside A3");
  }
  const svg=drawingSvg(p,g);assert(svg.includes('width="420mm"')&&!svg.includes("NaN"));
  const pdf=await drawingPdf(p,g).text();assert(pdf.startsWith("%PDF-1.4")&&pdf.includes("/MediaBox")&&!pdf.includes("/Subtype /Image"));
  const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),"xref");
  g.dispose();
 }
 console.log("ITB: A3 vector drawing SVG/PDF checks passed.");
})().catch(err=>{console.error(err);process.exitCode=1;});

const {bendFrame,bendDimensions,MESH_PRESETS}=load("lib/itb-design.ts");
const {validateMesh}=load("lib/mesh-validation.ts");
const {historyReducer,initialHistory}=load("lib/project-history.ts");
const legacy={...DEFAULT_ITB};delete legacy.bendStart;delete legacy.bendEnd;delete legacy.meshQuality;
const restored=normalizeItbParams(legacy);assert.equal(restored.bendStart,0);assert.equal(restored.bendEnd,100);assert.equal(restored.meshQuality,1);
for(const [start,end] of [[0,100],[20,80],[0,70],[30,100]]){
 for(const meshQuality of [0,1,2]){
  const p=normalizeItbParams({...DEFAULT_ITB,length:120,bendAngle:30,bendStart:start,bendEnd:end,meshQuality,lipRoll:3});
  const g=createItbGeometry(p);const result=validateMesh(g);assert(result.triangles>0);
  assert.equal(g.getAttribute("position").count,2*(MESH_PRESETS[meshQuality].axial+1)*MESH_PRESETS[meshQuality].radial+(MESH_PRESETS[meshQuality].cap-1)*MESH_PRESETS[meshQuality].radial);
  const a=bendFrame(p,p.bendStart/100),b=bendFrame(p,p.bendEnd/100),tip=bendFrame(p,1);
  assert(Math.abs(a.x)<1e-8&&Math.abs(a.z-p.length*p.bendStart/100)<1e-8);
  assert(Math.abs(b.theta-p.bendAngle*Math.PI/180)<1e-8);
  assert(Math.abs(tip.x-bendDimensions(p).offset)<1e-8);
  const marks=createDrawing(p,g);assert(marks.length>30);
  g.dispose();
 }
}
let h=initialHistory(DEFAULT_ITB);
h=historyReducer(h,{type:"change",value:p=>({...p,length:75}),group:"length",at:100});
h=historyReducer(h,{type:"change",value:p=>({...p,length:80}),group:"length",at:150});
assert.equal(h.past.length,1);h=historyReducer(h,{type:"undo"});assert.equal(h.present.length,70);
h=historyReducer(h,{type:"redo"});assert.equal(h.present.length,80);
h=historyReducer(h,{type:"undo"});h=historyReducer(h,{type:"change",value:p=>({...p,length:90}),at:1000});assert.equal(h.future.length,0);
const invalid=createItbGeometry(DEFAULT_ITB);invalid.setIndex([0,1,2]);assert.throws(()=>validateMesh(invalid));invalid.dispose();
console.log("ITB: partial bends, mesh presets, export validation and undo/redo checks passed.");

// Verify the migrated 3MF exporter actually emits a millimetre mesh and valid ZIP directory.
const {export3MF}=load("lib/export-3mf.ts");
const exported=createItbGeometry(normalizeItbParams({...DEFAULT_ITB,meshQuality:0}));
try {
 const blob=export3MF(exported);assert.equal(blob.type,"model/3mf");
 const bytes=Buffer.from(await blob.arrayBuffer());
 let offset=0;const files=new Map();
 while(bytes.readUInt32LE(offset)===0x04034b50){
  const size=bytes.readUInt32LE(offset+18),nameLength=bytes.readUInt16LE(offset+26),extra=bytes.readUInt16LE(offset+28);
  const name=bytes.subarray(offset+30,offset+30+nameLength).toString();
  const dataStart=offset+30+nameLength+extra;
  files.set(name,bytes.subarray(dataStart,dataStart+size).toString());offset=dataStart+size;
 }
 assert.equal(bytes.readUInt32LE(offset),0x02014b50);
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 assert.equal(bytes.readUInt16LE(bytes.length-12),3);
 assert.deepEqual([...files.keys()],["[Content_Types].xml","_rels/.rels","3D/3dmodel.model"]);
 assert.match(files.get("3D/3dmodel.model"),/unit="millimeter"/);
 assert.match(files.get("3D/3dmodel.model"),/ z="0"/);
 exported.setIndex([0,1,2]);assert.throws(()=>export3MF(exported));
} finally {exported.dispose()}
