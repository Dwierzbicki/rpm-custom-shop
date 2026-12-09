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

test('media assets publish atomically, and unused library entries stay out of public settings',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const db=load('app/lib/homepage-settings-db.ts',{'./db':{getDbPool:()=>client},'./homepage-settings':model});
  const initial=structuredClone(model.DEFAULT_HOMEPAGE);
  const old=structuredClone(initial);delete old.media;old.revision=3;
  await client.query("INSERT INTO rpm_shop_settings(key,data) VALUES('homepage-v1',$1::jsonb)",[JSON.stringify(old)]);
  assert.deepEqual((await db.getHomepageSettings()).media,initial.media);
  const used='https://res.cloudinary.com/fixture/image/upload/v1/rpm-custom/homepage/hero.webp';
  const unused='https://res.cloudinary.com/fixture/image/upload/v1/rpm-custom/homepage/unused.png';
  const settings=await db.getHomepageSettings();settings.media.library=[used,unused];settings.media.hero={...settings.media.hero,src:used,desktopX:20,mobileX:80};
  const saved=await db.saveHomepageSettings(settings);assert.equal(saved.revision,4);
  assert.deepEqual((await db.getHomepageSettings()).media.library,[used,unused]);
  const publicSettings=await db.getPublicHomepageSettings();assert.deepEqual(publicSettings.media.library,[used]);assert.equal(publicSettings.media.hero.src,used);assert.equal(publicSettings.media.hero.mobileX,80);assert.deepEqual(model.parseHomepage(publicSettings),publicSettings);
  assert.equal(await db.saveHomepageSettings(settings),null);
 }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});
