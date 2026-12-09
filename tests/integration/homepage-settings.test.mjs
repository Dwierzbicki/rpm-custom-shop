import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {Pool} from 'pg';
const load=(path,deps={})=>{const code=ts.transpileModule(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,n=>{if(!(n in deps))throw Error('Unexpected dependency '+n);return deps[n]});return m.exports};
const routing=load('app/category-routing.ts',{'./fmic-categories':load('app/fmic-categories.ts')});
const model=load('app/lib/homepage-settings.ts',{'../category-routing':routing});
test('real PostgreSQL homepage publication persists settings and rejects stale concurrent edits',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const db=load('app/lib/homepage-settings-db.ts',{'./db':{getDbPool:()=>client},'./homepage-settings':model});
  assert.deepEqual(await db.getHomepageSettings(),model.DEFAULT_HOMEPAGE);
  const initial=structuredClone(model.DEFAULT_HOMEPAGE);initial.sections.reverse();initial.hero.titlePl='Test publikacji';initial.sections.find(s=>s.id==='featured').enabled=false;
  const first=await db.saveHomepageSettings(initial);assert.equal(first.revision,1);
  assert.deepEqual(await db.getHomepageSettings(),first);assert.deepEqual(await db.getPublicHomepageSettings(),first);
  assert.equal(await db.saveHomepageSettings(initial),null);
  const second=await db.saveHomepageSettings({...first,hero:{...first.hero,titleEn:'Updated'}});
  assert.equal(second.revision,2);assert.equal(await db.saveHomepageSettings(first),null);
  assert.deepEqual(await db.getHomepageSettings(),second);
 }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});
