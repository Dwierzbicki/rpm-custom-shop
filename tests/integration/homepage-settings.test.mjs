import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {Pool} from 'pg';
const load=(path,deps={})=>{const code=ts.transpileModule(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,n=>{if(!(n in deps))throw Error('Unexpected dependency '+n);return deps[n]});return m.exports};
const routing=load('app/category-routing.ts',{'./fmic-categories':load('app/fmic-categories.ts')});
const model=load('app/lib/homepage-settings.ts',{'../category-routing':routing});
const history=load('app/lib/homepage-history.ts',{'./homepage-settings':model});
test('real PostgreSQL homepage publication persists settings and rejects stale concurrent edits',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const db=load('app/lib/homepage-settings-db.ts',{'./db':{getDbPool:()=>client},'./homepage-settings':model,'./homepage-history':history});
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
  const db=load('app/lib/homepage-settings-db.ts',{'./db':{getDbPool:()=>client},'./homepage-settings':model,'./homepage-history':history});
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

test('homepage history archives exact snapshots atomically, supports pagination and safe restore',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const db=load('app/lib/homepage-settings-db.ts',{'./db':{getDbPool:()=>client},'./homepage-settings':model,'./homepage-history':history});
  assert.deepEqual(await db.getHomepageHistory(),{entries:[],nextBefore:null});
  const old=structuredClone(model.DEFAULT_HOMEPAGE);delete old.media;old.revision=7;old.hero.titlePl='Wersja przed wdrożeniem';
  const date='2026-12-01T10:00:00.000Z';
  await client.query("INSERT INTO rpm_shop_settings(key,data,updated_at) VALUES('homepage-v1',$1::jsonb,$2)",[JSON.stringify(old),date]);
  await client.query("INSERT INTO rpm_shop_settings(key,data) VALUES('unrelated-settings',$1::jsonb)",[JSON.stringify({revision:'not-a-number'})]);
  const existing=(await db.getHomepageHistory()).entries[0];
  assert.equal(existing.current,true);assert.equal(existing.publishedAt,date);
  assert.deepEqual(existing.homepage,model.parseHomepage(old));
  let current=await db.saveHomepageSettings({...existing.homepage,hero:{...existing.homepage.hero,titlePl:'Nowa wersja'}});
  assert.equal(current.revision,8);
  assert.equal(await db.saveHomepageSettings(existing.homepage),null);
  const two=(await db.getHomepageHistory()).entries;
  assert.deepEqual(two.map(e=>[e.homepage.revision,e.current]),[[8,true],[7,false]]);
  assert.equal(two[1].publishedAt,date);assert.deepEqual(two[1].homepage,existing.homepage);
  const restored=history.homepageRestoreDraft(two[1].homepage,current.revision);assert.equal(restored.revision,8);
  assert.equal((await db.getHomepageSettings()).hero.titlePl,'Nowa wersja');
  current=await db.saveHomepageSettings(restored);assert.equal(current.revision,9);assert.equal(current.hero.titlePl,old.hero.titlePl);
  assert.deepEqual((await db.getHomepageHistory()).entries.map(e=>e.homepage.revision),[9,8,7]);
  // A failure in the archive INSERT must roll back the current-row update too.
  await client.query("INSERT INTO rpm_shop_settings(key,data) VALUES('homepage-history-v1:9',$1::jsonb)",[JSON.stringify(current)]);
  await client.query('SAVEPOINT before_collision');
  await assert.rejects(db.saveHomepageSettings({...current,hero:{...current.hero,titlePl:'Must not publish'}}),{code:'23505'});
  await client.query('ROLLBACK TO SAVEPOINT before_collision');
  assert.deepEqual(await db.getHomepageSettings(),current);
  await client.query("DELETE FROM rpm_shop_settings WHERE key='homepage-history-v1:9'");
  for(let i=0;i<22;i++)current=await db.saveHomepageSettings({...current,hero:{...current.hero,titlePl:'Historia '+i}});
  const first=await db.getHomepageHistory();assert.equal(first.entries.length,20);assert.equal(first.entries[0].homepage.revision,31);assert.equal(first.nextBefore,12);
  const last=await db.getHomepageHistory(first.nextBefore);assert.deepEqual(last.entries.map(e=>e.homepage.revision),[11,10,9,8,7]);assert.equal(last.nextBefore,null);
  assert.equal(last.entries.some(e=>e.current),false);
  assert.deepEqual(await db.getHomepageHistory(7),{entries:[],nextBefore:null});
 }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});
