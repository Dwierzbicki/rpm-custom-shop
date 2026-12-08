import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports}
const schema=load('../app/lib/dyno-review.ts'),partner=load('../app/lib/partner-jobs.ts');
const technical={engine:'M54B30',turbo:'GTX3076',fuel:'E50',ar:.82},permission={basis:'consent',ref:'REF-001'};
test('technical normalization strips unrelated personal/financial fields; filters validate ranges',()=>{
 const t=schema.normalizeReviewTechnical({...technical,email:'x@example.invalid',powerPs:900});assert.equal(t.email,undefined);assert.equal(t.powerPs,undefined);assert.equal(t.ar,.82);
 assert.equal(schema.normalizeReviewTechnical({...technical,engine:'x@example.invalid'}),null);assert.equal(schema.normalizeReviewTechnical({...technical,ar:99}),null);
 assert.equal(schema.normalizeReviewFilters(new URLSearchParams('minPower=800&maxPower=500')),null);assert.equal(schema.normalizeReviewFilters(new URLSearchParams('basis=unknown')),null);assert.equal(schema.normalizeReviewFilters(new URLSearchParams('ar=0.82&minTorque=500')).minTorque,500);
 assert.equal(schema.canApproveReview({hasChart:false,hasCsv:false,inconsistentPoints:null}),false);assert.equal(schema.canApproveReview({hasChart:true,hasCsv:true,inconsistentPoints:1}),false);assert.equal(schema.canApproveReview({hasChart:true,hasCsv:false,inconsistentPoints:null}),true);
});
test('review API requires authorization attestation and explicit review, refuses evidence failures',async()=>{
 const calls=[];let origin=true;const route=load('../app/api/admin/dyno-review/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/native-auth-security':{boundedAuthBody:async r=>r.text(),trustedOrigin:()=>origin},'../../../lib/partner-jobs':partner,'../../../lib/dyno-review':schema,'../../../lib/dyno-review-db':{getDynoReview:async()=>null,listDynoReviews:async()=>({rows:[]}),submitDynoReview:async(...a)=>{calls.push(a);return true},decideDynoReview:async()=> 'evidence',withdrawDynoReview:async()=>true}});
 const post=b=>route.POST(new Request('https://rpmcustom.pl/api/admin/dyno-review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}));
 origin=false;assert.equal((await post({action:'submit',jobId:'7',technical,permission,permissionConfirmed:true})).status,403);origin=true;assert.equal((await post({action:'submit',jobId:'7',technical})).status,400);assert.equal(calls.length,0);
 assert.equal((await post({action:'submit',jobId:'7',technical,permission,permissionConfirmed:true})).status,200);assert.equal(calls[0][0],'7');
 assert.equal((await post({action:'decide',jobId:'7',decision:'approved',reason:'checked'})).status,400);assert.equal((await post({action:'decide',jobId:'7',decision:'approved',reason:'checked',checked:true})).status,409);
 assert.equal((await route.GET(new Request('https://rpmcustom.pl/api/admin/dyno-review'))).headers.get('cache-control'),'private, no-store');
});
test('database refuses approval without evidence and only changes pending records',async()=>{
 const calls=[];let evidence=false;const db={query:async(sql,args)=>{calls.push([sql,args]);if(sql.startsWith('SELECT customer_id'))return {rowCount:1,rows:[{customer_id:null}]};if(sql.startsWith('SELECT'))return {rowCount:1,rows:[{hasChart:evidence,hasCsv:false,inconsistentPoints:null,permissionRef:'REF-001',permissionVersion:'internal-technical-v1',sourceRevision:1}]};return {rowCount:1}},release(){}};
 const mod=load('../app/lib/dyno-review-db.ts',{'./db':{getDbPool:()=>({connect:async()=>db,query:async()=>({rowCount:1})})},'./partner-jobs-db':{ensurePartnerJobs:async()=>{}},'./dyno-review':schema});
 assert.equal(await mod.decideDynoReview('7','approved','checked'),'evidence');assert.equal(calls.at(-1)[0],'ROLLBACK');assert.equal(calls.some(([s])=>s.startsWith('UPDATE')),false);evidence=true;calls.length=0;
 assert.equal(await mod.decideDynoReview('7','approved','checked'),'ok');assert.match(calls.find(([s])=>s.includes('FOR UPDATE OF d'))[0],/d.state='pending'.*FOR UPDATE/);assert.deepEqual(calls.find(([s])=>s.startsWith('UPDATE rpm_dyno_reviews'))[1],['7','approved','checked']);assert.equal(calls.at(-1)[0],'COMMIT');
});

test('permission references are explicit and cannot include email or arbitrary purpose',()=>{assert.equal(schema.normalizeReviewPermission({basis:'consent',ref:'a@b.com'}),null);assert.deepEqual(schema.normalizeReviewPermission({...permission,version:'public'}),{...permission,version:'internal-technical-v1'})});
