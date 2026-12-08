import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const url=process.env.DATABASE_URL??'';
// This suite inserts synthetic rows and analyzes tables. Never run on production.
const isolated=url==='postgres://rpm_test:test_password@127.0.0.1:5432/rpm_test';
test('account index migration and representative queue query plans on isolated PostgreSQL',{skip:!isolated},async(t)=>{
 const pool=new Pool({connectionString:url,max:2});
 const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../app/lib/'+p+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
 const conn={'./db':{getDbPool:()=>pool},'node:crypto':crypto};
 const sec=load('native-auth-security',conn),auth=load('native-customer-db',{...conn,'./native-auth-security':sec}),dash=load('customer-dashboard',{...conn,'./native-auth-security':sec,'./native-customer-db':auth});
 const outbox=load('order-notifications',{...conn,'./order-status-mail':{orderStatusMail:()=>({})}});
 let client;try{
 await dash.ensureDashboard();await outbox.ensureOrderNotifications();
 client=await pool.connect();await client.query('BEGIN');await client.query("SET LOCAL statement_timeout='30s'");
 const names=['rpm_partner_jobs_setup_idx','rpm_partner_results_run_idx','rpm_dyno_reviews_setup_idx','rpm_customer_privacy_history_idx','rpm_customer_privacy_open_date_idx','rpm_order_notifications_queue_idx','rpm_order_notifications_recent_idx'];
 const indexes=await client.query('SELECT c.relname AS name,i.indisvalid,i.indisready FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=current_schema() AND c.relname=ANY($1)',[names]);assert.equal(indexes.rowCount,names.length);assert.ok(indexes.rows.every(r=>r.indisvalid&&r.indisready));
 await client.query(`INSERT INTO rpm_order_notifications(order_id,revision,payload,state,created_at,delivery_mode) SELECT -1000000-g,0,'{"kind":"new"}'::jsonb,CASE WHEN g%100=0 THEN 'failed' WHEN g%100=1 THEN 'pending' ELSE 'accepted' END,NOW()-g*interval '1 second','mock' FROM generate_series(1,20000) g`);
 await client.query(`INSERT INTO rpm_customer_privacy_requests(customer_id,kind,created_at,resolved_at) SELECT -1000000-g,'access',NOW()-g*interval '1 second',CASE WHEN g%100=0 THEN NULL ELSE NOW() END FROM generate_series(1,10000) g`);
 await client.query('ANALYZE rpm_order_notifications');await client.query('ANALYZE rpm_customer_privacy_requests');
 function indexesIn(plan){return [plan['Index Name'],...(plan.Plans??[]).flatMap(indexesIn)].filter(Boolean)}
 const cases=[
 ['queue_failed',"SELECT id,created_at FROM rpm_order_notifications WHERE state=$1 ORDER BY created_at DESC,id DESC LIMIT 50",['failed'],'rpm_order_notifications_queue_idx'],
 ['queue_all','SELECT id,created_at FROM rpm_order_notifications ORDER BY created_at DESC,id DESC LIMIT 50',[],'rpm_order_notifications_recent_idx'],
 ['privacy_history','SELECT id FROM rpm_customer_privacy_requests WHERE customer_id=$1 ORDER BY id DESC LIMIT 20',[-1000050],'rpm_customer_privacy_history_idx'],
 ['privacy_open','SELECT id FROM rpm_customer_privacy_requests WHERE resolved_at IS NULL ORDER BY created_at,id LIMIT 100',[],'rpm_customer_privacy_open_date_idx']
 ];
 for(const [label,sql,args,expected] of cases){
  const r=await client.query('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+sql,args);const plan=r.rows[0]['QUERY PLAN'][0];
  const selected=indexesIn(plan.Plan);t.diagnostic(JSON.stringify({fixture:label,rows:plan.Plan['Actual Rows'],executionMs:plan['Execution Time'],sharedHit:plan.Plan['Shared Hit Blocks'],sharedRead:plan.Plan['Shared Read Blocks'],indexes:selected}));
  assert.ok(selected.includes(expected),label+' expected '+expected+' got '+selected.join(','));
 }
 // Verify FK lookup indexes are usable without relying on cost estimates for empty tables.
 await client.query('SET LOCAL enable_seqscan=off');const uuid='00000000-0000-4000-8000-000000000001';
 for(const [table,column,index] of [['rpm_partner_jobs','setup_id',names[0]],['rpm_partner_results','run_id',names[1]],['rpm_dyno_reviews','setup_id',names[2]]]){
  const r=await client.query('EXPLAIN (FORMAT JSON) SELECT 1 FROM '+table+' WHERE '+column+'=$1',[uuid]);assert.ok(indexesIn(r.rows[0]['QUERY PLAN'][0].Plan).includes(index),index);
 }
 }finally{if(client){await client.query('ROLLBACK').catch(()=>{});client.release()}await pool.end()}
});
