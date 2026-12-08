import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const load=(name,require)=>{const text=fs.readFileSync(new URL('../app/tube-cut-designer/'+name+'.ts',import.meta.url),'utf8');const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const module={exports:{}};new Function('module','exports','require',js)(module,module.exports,require);return module.exports;};
const model=load('model',()=>{throw Error('import')});const guide=load('guide',n=>{assert.equal(n,'./model');return model;});const fab=load('fabrication',n=>{assert.equal(n,'./guide');return guide;});
test('elbow marking sleeve and angle gauge are closed, scaled, printable models',()=>{const p=fab.ELBOW_DEFAULT,a=fab.elbowParts(p);assert.ok(Math.abs(a.arcLength-p.radius*Math.PI/4)<1e-8);assert.ok(Math.abs(a.actualGrip-15)<1e-8);assert.ok(a.sleeve.volume>0&&a.gauge.volume>0);assert.equal(a.gauge.height,3);assert.ok(Math.abs(a.sleeve.vertices[0][0]-(p.diameter/2+p.clearance/2+p.thickness))<1e-8);assert.ok(guide.guideStl(a.sleeve).byteLength>84);assert.ok(guide.guide3mf(a.gauge).byteLength>1000);const v=fab.elbowPreview(p);assert.ok(v.vertices.every(v=>v.every(Number.isFinite)));assert.throws(()=>fab.elbowParts({...p,radius:20}));assert.throws(()=>fab.elbowParts({...p,cut:100}));});
test('pie cut geometry and adjacent miter planes match',()=>{const p=fab.PIE_DEFAULT,v=fab.pieParts(p),parts=fab.piePreview(p);assert.equal(parts.length,9);assert.equal(v.delta,10);assert.equal(v.half,5);assert.ok(Math.abs(v.center-2*p.radius*Math.tan(Math.PI/36))<1e-8);assert.ok(v.short<v.center&&v.center<v.long);for(let i=0;i<parts.length-1;i++)for(let j=0;j<720;j++){const a=parts[i].vertices[720+j],b=parts[i+1].vertices[j];assert.ok(Math.hypot(...a.map((v,k)=>v-b[k]))<1e-7);}assert.throws(()=>fab.pieParts({...p,radius:20}));});
test('fabrication panel and hub parse',()=>{for(const name of ['fabrication-panel','page','guide-scene','y-panel','x-panel','bend-x-panel','bounded-field','guide-panel','y-reducer-panel']){const source=fs.readFileSync(new URL('../app/tube-cut-designer/'+name+'.tsx',import.meta.url),'utf8');const result=ts.transpileModule(source,{fileName:name+'.tsx',compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});assert.deepEqual((result.diagnostics??[]).filter(d=>d.category===ts.DiagnosticCategory.Error),[]);}});

test('equal diameter symmetric Y uses common bisector planes and matching tube surface intersections',()=>{const p=fab.Y_DEFAULT,parts=fab.yParts(p),axes=fab.yAxes(p),pieces=fab.yPreview(p),N=1440,r=p.diameter/2,dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);assert.equal(pieces.length,3);assert.equal(parts.included,70);assert.ok(parts.branch.volume>0&&parts.outlet.volume>0);for(let k=0;k<3;k++)for(let i=0;i<N;i++){const v=pieces[k].vertices[i],axial=dot(v,axes[k]),others=axes.map((a,j)=>[j,dot(v,a)]).filter(([j])=>j!==k);assert.ok(others.every(([,s])=>axial>=s-1e-7));const [j,s]=others.sort((a,b)=>b[1]-a[1])[0];assert.ok(Math.abs(axial-s)<1e-7);assert.ok(Math.abs(Math.hypot(...v.map((x,l)=>x-s*axes[j][l]))-r)<1e-7);const jig=k===2?parts.outlet:parts.branch,idx=k===1?(i+N/2)%N:i;assert.ok(Math.abs((jig.profile[idx]-jig.profile[k===1?N/2:0])+(axial-dot(pieces[k].vertices[0],axes[k])))<1e-7);}assert.throws(()=>fab.yParts({...p,angle:0}));assert.equal(fab.yPreview(p,0).length,1);});

const limits=load('limits',n=>{assert.equal(n,'./guide');return guide;});
test('dynamic collector outlet bounds retain real merge and minimum height',()=>{for(const count of [2,3,4,5,6,8]){const p={...guide.DEFAULT_GUIDE,count},b=limits.mergeLimits(p);assert.ok(guide.mergeCoverage({...p,outletPlane:b.outlet.max})>=.05);assert.ok(b.outlet.max<=200);assert.ok(b.target.min>=p.grip);assert.ok(b.target.max>=b.target.min);}const b=limits.mergeLimits({...guide.DEFAULT_GUIDE,count:2});assert.ok(b.outlet.max<90);});
test('dependent input ranges protect elbow, pie, saddle, paper and Y geometry',()=>{const p=fab.ELBOW_DEFAULT;const r=limits.elbowRange(p,'radius',{min:10,max:300});assert.doesNotThrow(()=>fab.elbowParts({...p,radius:r.min}));const b=limits.elbowRange(p,'diameter',{min:15,max:150});assert.doesNotThrow(()=>fab.elbowParts({...p,diameter:b.max}));assert.equal(limits.elbowRange(p,'cut',{min:5,max:180}).max,90);assert.equal(limits.pieRange({...fab.PIE_DEFAULT,angle:180},'count',{min:2,max:24}).min,4);assert.equal(limits.pieRange({...fab.PIE_DEFAULT,count:2},'angle',{min:10,max:180}).max,90);const saddle={...guide.DEFAULT_GUIDE,mode:'saddle',main:60.3,diameter:42.4,angle:90,offset:0};const o=limits.guideRange(saddle,'offset',{min:-150,max:150});assert.ok(o.max<=8.95);assert.doesNotThrow(()=>guide.createGuide({...saddle,offset:o.max}));const w=limits.yRange({...fab.Y_DEFAULT,diameter:15},'wall',{min:.5,max:8});assert.ok(w.max<7.5);assert.doesNotThrow(()=>fab.yParts({...fab.Y_DEFAULT,diameter:15,wall:w.max}));assert.equal(limits.bounded(999,{min:0,max:10},5),10);assert.equal(limits.bounded(NaN,{min:0,max:10},5),5);});

test('minimum feasible collector height is attainable even at the turning point',()=>{for(const count of [2,3,4,5,6,8])for(const angle of [5,20,45]){const p={...guide.DEFAULT_GUIDE,count,angle};const b=limits.mergeLimits(p),z=guide.compactOutlet(p,b.target.min);assert.notEqual(z,null);assert.ok(guide.createGuide({...p,outletPlane:z}).height<=b.target.min+1e-7);}});

test('X-pipe four equal-OD arms share exact cut planes and one clocked HQ jig',()=>{
 const N=1440,dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 for(const angle of [15,40,90]){
  const p={...fab.X_DEFAULT,angle},parts=fab.xParts(p),axes=fab.xAxes(p),pieces=fab.xPreview(p),r=p.diameter/2;
  assert.equal(pieces.length,4);assert.equal(parts.jig.triangles.length,8*N);assert.ok(parts.jig.volume>0);
  assert.equal(parts.acute+parts.obtuse,180);
  for(let k=0;k<4;k++)for(let i=0;i<N;i++){
   const v=pieces[k].vertices[i],axial=dot(v,axes[k]),others=axes.map((a,j)=>[j,dot(v,a)]).filter(([j])=>j!==k);
   assert.ok(others.every(([,s])=>axial>=s-1e-7));
   const [j,s]=others.sort((a,b)=>b[1]-a[1])[0];
   assert.ok(Math.abs(axial-s)<1e-7);
   assert.ok(Math.abs(Math.hypot(...v.map((x,l)=>x-s*axes[j][l]))-r)<1e-7);
   const shift=k%2?N/2:0,idx=(i+shift)%N;
   assert.ok(Math.abs(parts.jig.profile[idx]-parts.jig.profile[shift]+axial-dot(pieces[k].vertices[0],axes[k]))<1e-7);
  }
  assert.ok(guide.guideStl(parts.jig).byteLength===84+50*8*N);
  assert.ok(guide.guide3mf(parts.jig).byteLength>1000);
 }
 assert.throws(()=>fab.xParts({...fab.X_DEFAULT,angle:0}));
 assert.throws(()=>fab.xParts({...fab.X_DEFAULT,diameter:15,wall:8}));
 assert.equal(fab.xPreview(fab.X_DEFAULT,0).length,1);
});

const bx=load('bend-x',()=>{throw Error('unexpected import')});
test('mandrel X cradle is closed, flat, on retained side and follows exact torus groove',()=>{
 const p=bx.BEND_X_DEFAULT,m=bx.bendXJig(p),C=p.radius+p.diameter/2-p.cut,rc=(p.diameter+p.clearance)/2;
 assert.ok(m.volume>0&&m.triangles.length>10000);assert.equal(Math.min(...m.vertices.slice(0,100).map(v=>v[2])),0);
 for(const [x,y,z] of m.vertices){assert.ok(x>=-1e-8);const u=Math.hypot(C-x,y)-p.radius;if(z>0&&Math.abs(u)<rc-1e-6)assert.ok(Math.abs((z-p.base-rc)**2+u*u-rc*rc)<1e-5);}
 assert.ok(guide.guideStl(m).byteLength===84+50*m.triangles.length);
});
test('mandrel X nominal cut mirrors exactly and internal opening is positive',()=>{
 const p=bx.BEND_X_DEFAULT,t=bx.bendXTube(p),l=bx.mirrorBendX(t),m=bx.bendXMetrics(p);
 assert.ok(m.area>0&&m.length>0&&m.height>0);
 for(let i=0;i<t.vertices.length;i++){assert.ok(t.vertices[i][0]>=-1e-7);assert.equal(l.vertices[i][0],-t.vertices[i][0]);}
 const d=bx.bendXRange(p,'cut');assert.ok(d.min>p.wall&&d.max<p.diameter/2);
 assert.throws(()=>bx.bendXJig({...p,cut:0}));assert.throws(()=>bx.bendXJig({...p,cut:100}));
 const a=bx.updateBendX(p,'bend',60);assert.ok(a.cut<=bx.bendXRange(a,'cut').max);assert.ok(bx.bendXMetrics(a).area>0);
});

test('mandrel X groove remains manifold at minimum and maximum permitted cut',()=>{for(const cut of [bx.bendXRange(bx.BEND_X_DEFAULT,'cut').min,bx.bendXRange(bx.BEND_X_DEFAULT,'cut').max]){const p={...bx.BEND_X_DEFAULT,cut},m=bx.bendXJig(p);assert.ok(m.volume>0);assert.ok(Math.abs(m.height-(p.base+(p.diameter+p.clearance)/2))<1e-7);}});

const printFit=load('print-fit',()=>{throw Error('unexpected import')});
test('mandrel X 76.1 mm CLR 152.2 fits P1S after rotation without scaling',()=>{const p={...bx.BEND_X_DEFAULT,diameter:76.1,radius:152.2},m=bx.bendXJig(p),f=printFit.flatPrintFit(m),q=printFit.orientForPrint(m,f);assert.ok(m.depth>256);assert.ok(f.fits);assert.ok(Math.abs(f.angle-45)<.26);assert.ok(f.width<197&&f.depth<197);assert.equal(q.vertices.length,m.vertices.length);assert.equal(q.triangles,m.triangles);const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));assert.ok(Math.abs(dist(m.vertices[0],m.vertices[1000])-dist(q.vertices[0],q.vertices[1000]))<1e-7);assert.equal(printFit.flatPrintFit({vertices:[[0,0,0],[300,0,0],[300,300,10],[0,300,10]],triangles:[]}).fits,false);assert.equal(printFit.flatPrintFit({vertices:[[0,0,0],[20,20,257]],triangles:[]}).fits,false);});

test('collector limits follow actual steel wall and reject undersized height requests',()=>{for(const count of [2,3,4,5,6,8])for(const mergeWall of [1,2,4,8]){const p={...guide.DEFAULT_GUIDE,count,mergeWall},b=limits.mergeLimits(p),z=guide.compactOutlet(p,b.target.min);assert.notEqual(z,null);assert.ok(b.outlet.max<=guide.mergeBoreLimit(p));assert.ok(z*Math.sin(p.angle*Math.PI/180)<=p.diameter/2-mergeWall-.5+1e-7);assert.ok(guide.createGuide({...p,outletPlane:z}).height<=b.target.min+1e-7);}});

const runner=load('runner',()=>{throw Error('unexpected import')});
test('runner 90 and 45 degrees snap exactly with local axial roll and correct material lengths',()=>{
 const p={diameter:42.4,wall:2,segments:[{kind:'straight',length:40,roll:0,radius:63.6},{kind:'90',length:40,roll:0,radius:60},{kind:'45',length:40,roll:90,radius:60}]},r=runner.buildRunner(p);
 assert.ok(Math.abs(r.length-(40+60*Math.PI/2+60*Math.PI/4))<1e-8);
 assert.deepEqual(r.segments[0].end.p,[0,0,40]);
 const near=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-7);
 near(r.segments[1].end.p,[60,0,100]);near(r.segments[1].end.t,[1,0,0]);
 near(r.end.p,[60+60*Math.SQRT1_2,60*(1-Math.SQRT1_2),100]);near(r.end.t,[Math.SQRT1_2,Math.SQRT1_2,0]);
 for(let i=1;i<r.segments.length;i++){near(r.segments[i-1].end.p,r.segments[i].start.p);near(r.segments[i-1].end.t,r.segments[i].start.t);}
 assert.equal(r.straight,40);assert.equal(r.stock.length,3);assert.equal(r.possibleContacts.length,0);
});
test('runner mockup parts have finite closed outward oriented HQ meshes and exact bore',()=>{
 const p=runner.DEFAULT_RUNNER;
 for(let k=0;k<p.segments.length;k++){
  const m=runner.standaloneRunnerPart(p,k),edges=new Map();let volume=0;
  for(const [a,b,c] of m.triangles){const A=m.vertices[a],B=m.vertices[b],C=m.vertices[c];assert.ok([...A,...B,...C].every(Number.isFinite));const u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]);assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10);volume+=(A[0]*(B[1]*C[2]-B[2]*C[1])+A[1]*(B[2]*C[0]-B[0]*C[2])+A[2]*(B[0]*C[1]-B[1]*C[0]))/6;for(const [i,j] of [[a,b],[b,c],[c,a]]){const key=Math.min(i,j)*m.vertices.length+Math.max(i,j);edges.set(key,(edges.get(key)??0)+(i<j?5:3));}}
  assert.ok(volume>0);assert.ok([...edges.values()].every(v=>v===8));assert.ok(Math.abs(Math.hypot(...m.vertices[0].slice(0,2))-p.diameter/2)<1e-8);assert.ok(Math.abs(Math.hypot(...m.vertices[m.vertices.length/2].slice(0,2))-(p.diameter/2-p.wall))<1e-8);
  assert.equal(guide.guideStl(m).byteLength,84+50*m.triangles.length);
 }
 assert.equal(runner.validRunner({...p,segments:Array(13).fill(p.segments[0])}),false);
 assert.equal(runner.validRunner({...p,wall:30}),false);
 assert.ok(runner.validRunner(runner.normalizeRunner({...p,diameter:150})));
 assert.equal(runner.buildRunner({...p,segments:[]}).length,0);
});
test('runner TSX parses',()=>{const source=fs.readFileSync(new URL('../app/tube-cut-designer/runner-panel.tsx',import.meta.url),'utf8');const r=ts.transpileModule(source,{fileName:'runner-panel.tsx',compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});assert.deepEqual((r.diagnostics??[]).filter(d=>d.category===ts.DiagnosticCategory.Error),[]);});

test('mixed Y collector has matching nominal merge seams, oval and circular rims',()=>{
 const p=fab.Y_REDUCER_DEFAULT,N=1440,r=p.diameter/2,R=p.outlet/2,a=p.angle*Math.PI/180,c=Math.cos(a);
 const m=fab.yReducerParts(p),[right,left,transition,outlet]=fab.yReducerPreview(p);
 assert.ok(m.branch.volume>0&&m.gauge.volume>0);
 assert.ok(Math.abs(m.ellipseWidth-p.diameter/c)<1e-8);
 assert.equal(m.ellipseHeight,p.diameter);
 assert.ok(m.pattern.width>0&&m.pattern.height>0&&m.pattern.maxError<1e-5);
 for(let i=0;i<N;i++)for(const ring of [0,2]){
  const rr=ring===0?r:r-p.wall,RR=ring===0?R:R-p.wall;
  const [x,y,z]=right.vertices[ring*N+i];
  assert.ok(x>=-1e-7&&z>=-1e-7);
  assert.ok(Math.abs(x)<1e-7||Math.abs(z)<1e-7);
  if(Math.abs(z)<1e-7)assert.ok(Math.abs((x*c/rr)**2+(y/rr)**2-1)<1e-7);
  const v=left.vertices[ring*N+(N-i)%N];
  if(Math.abs(x)<1e-7)assert.ok(Math.hypot(x-v[0],y-v[1],z-v[2])<1e-7);
  const [X,Y,Z]=transition.vertices[(ring+1)*N+i];
  assert.ok(Math.abs(Z)<1e-7&&Math.abs((X*c/rr)**2+(Y/rr)**2-1)<1e-7);
  const q=transition.vertices[ring*N+i],o=outlet.vertices[(ring+1)*N+i];
  assert.ok(Math.abs(Math.hypot(q[0],q[1])-RR)<1e-7&&Math.hypot(...q.map((v,k)=>v-o[k]))<1e-7);
 }
 assert.throws(()=>fab.yReducerParts({...p,outlet:30}));
 assert.throws(()=>fab.yReducerParts({...p,length:5}));
 assert.ok(fab.yReducerSvg(p).includes('CUT 2'));
 for(const [diameter,outlet] of [[42.4,63.5],[50.8,76.1],[60.3,88.9]])for(const angle of [15,30,60]){
  const q={...p,diameter,outlet,angle},length=Math.max(40,fab.yReducerMinLength(q));
  const parts=fab.yReducerParts({...q,length});
  assert.ok(parts.pattern.maxError<1e-5&&parts.branch.volume>0);
 }
});

test('already fitting translated mesh is placed at origin without rescaling even at zero rotation',()=>{const m={vertices:[[-20,10,-7],[30,10,-7],[-20,50,5]],triangles:[]},fit=printFit.flatPrintFit(m),q=printFit.orientForPrint(m,fit);assert.equal(fit.angle,0);assert.equal(fit.fits,true);assert.deepEqual(q.vertices,[[0,0,0],[50,0,0],[0,40,12]]);assert.equal(q.triangles,m.triangles);});

test('print placement preserves mesh dimensions, topology and distances at nominal bed boundaries',()=>{
 const vertices=[[0,0,0],[280,0,0],[280,20,0],[0,20,0],[0,0,25],[280,0,25],[280,20,25],[0,20,25]];
 const mesh={vertices,triangles:[[0,1,2],[0,2,3]]},snapshot=JSON.stringify(mesh);
 const fit=printFit.flatPrintFit(mesh,256);assert.ok(fit.fits&&fit.angle>0);
 const placed=printFit.orientForPrint(mesh,fit);
 for(let axis=0;axis<3;axis++){
  const values=placed.vertices.map(v=>v[axis]);assert.ok(Math.abs(Math.min(...values))<1e-8);
  assert.ok(Math.max(...values)<=256+1e-8);
  assert.ok(Math.abs(Math.max(...values)-[fit.width,fit.depth,fit.height][axis])<1e-8);
 }
 for(let i=0;i<vertices.length;i++)for(let j=0;j<vertices.length;j++){
  const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
  assert.ok(Math.abs(dist(vertices[i],vertices[j])-dist(placed.vertices[i],placed.vertices[j]))<1e-8);
 }
 assert.equal(placed.triangles,mesh.triangles);assert.equal(JSON.stringify(mesh),snapshot);
 const exact={vertices:[[0,0,0],[256,0,0],[256,256,256],[0,256,256]],triangles:[]};
 assert.equal(printFit.flatPrintFit(exact).fits,true);
 const tall={...exact,vertices:exact.vertices.map(([x,y,z])=>[x,y,z?256.01:0])};
 const rejected=printFit.flatPrintFit(tall);assert.equal(rejected.fits,false);assert.equal(printFit.orientForPrint(tall,rejected),tall);
 for(const bed of [0,-1,NaN,Infinity])assert.throws(()=>printFit.flatPrintFit(mesh,bed),/PARAMETERS/);
 assert.throws(()=>printFit.flatPrintFit({vertices:[[NaN,0,0]],triangles:[]}),/PARAMETERS/);
});
