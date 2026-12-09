import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps={})=>{const code=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,n=>{if(!(n in deps))throw Error('Unexpected dependency '+n);return deps[n]});return m.exports};
const routing=load('app/category-routing.ts',{'./fmic-categories':load('app/fmic-categories.ts')});
const model=load('app/lib/homepage-settings.ts',{'../category-routing':routing});
const {DEFAULT_HOMEPAGE,parseHomepage}=model;
const fresh=()=>structuredClone(DEFAULT_HOMEPAGE);
test('default homepage preserves current published layout and bilingual copy',()=>{
 assert.deepEqual(parseHomepage(fresh()),DEFAULT_HOMEPAGE);
 assert.deepEqual(DEFAULT_HOMEPAGE.sections.map(s=>s.id),['brands','categories','manifolds','motolab','featured','catcams','custom','partners','community']);
});
test('homepage settings accept an explicit order and strip unknown properties, but reject malformed or unsafe settings',()=>{
 const changed=fresh();changed.sections.reverse();changed.sections.find(s=>s.id==='featured').enabled=false;changed.hero.titlePl=' Nowy tytuł ';changed.extra='private';
 const parsed=parseHomepage(changed);
 assert.equal(parsed.sections[0].id,'community');assert.equal(parsed.hero.titlePl,'Nowy tytuł');assert.equal(parsed.sections.find(s=>s.id==='featured').enabled,false);assert.equal('extra' in parsed,false);
 for(const mutate of [
  s=>s.sections.pop(),s=>s.sections[0]=s.sections[1],s=>s.sections[0].id='invalid',s=>s.sections.find(x=>x.id==='motolab').enabled=false,s=>s.sections.find(x=>x.id==='manifolds').enabled=false,s=>s.sections.find(x=>x.id==='custom').enabled=false,
  s=>s.revision=-1,s=>s.revision='0',s=>s.hero.titleEn='',s=>s.hero.titleEn='x'.repeat(76),s=>s.hero.titlePl='<img src=x>',s=>s.hero.descriptionPl='x'.repeat(261)
 ]){const s=fresh();mutate(s);assert.equal(parseHomepage(s),null)}
 assert.equal(parseHomepage(null),null);
});
test('admin publication rejects invalid bodies, origins and stale revisions without writes',async()=>{
 let writes=0;
 const {GET,PUT}=load('app/api/admin/settings/homepage/route.ts',{
  'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},
  '../../../../lib/homepage-settings-db':{getHomepageSettings:async()=>fresh(),saveHomepageSettings:async()=>{writes++;return null}},
  '../../../../lib/homepage-settings':model,
  '../../../../lib/native-auth-security':{trustedOrigin:r=>r.headers.get('origin')==='https://rpmcustom.pl',boundedAuthBody:async (r,max)=>{const t=await r.text();return Buffer.byteLength(t)>max?null:t}}
 });
 const req=(body,origin='https://rpmcustom.pl',type='application/json')=>new Request('https://rpmcustom.pl/api/admin/settings/homepage',{method:'PUT',headers:{origin,'content-type':type},body});
 assert.equal((await GET()).headers.get('Cache-Control'),'no-store');
 assert.equal((await PUT(req(JSON.stringify({homepage:fresh()}),'https://evil.invalid'))).status,403);
 assert.equal((await PUT(req('{}','https://rpmcustom.pl','text/plain'))).status,415);
 assert.equal((await PUT(req('x'.repeat(17000)))).status,413);
 assert.equal((await PUT(req('{'))).status,400);
 assert.equal((await PUT(req('{}'))).status,400);
 assert.equal(writes,0);
 assert.equal((await PUT(req(JSON.stringify({homepage:fresh()})))).status,409);
 assert.equal(writes,1);
});

test('V1 publication upgrades without losing revision, copy or section order',()=>{
 const old=fresh();delete old.featured;delete old.categories;old.revision=12;old.sections.reverse();
 const upgraded=parseHomepage(old);assert.equal(upgraded.revision,12);assert.deepEqual(upgraded.sections,old.sections);assert.deepEqual(upgraded.hero,old.hero);assert.deepEqual(upgraded.categories,DEFAULT_HOMEPAGE.categories);assert.deepEqual(upgraded.featured,{mode:'auto',skus:[]});
});
test('curated products and category tiles validate identifiers, bounds, uniqueness and local image choices',()=>{
 const s=fresh();s.featured={mode:'manual',skus:['RPM-00032','FMIC/42']};s.categories.reverse();
 assert.deepEqual(parseHomepage(s),s);
 for(const mutate of [
  s=>s.featured={mode:'manual',skus:[]},s=>s.featured={mode:'manual',skus:['a','a']},s=>s.featured={mode:'manual',skus:Array.from({length:7},(_,i)=>'sku'+i)},s=>s.featured={mode:'invalid',skus:[]},
  s=>s.featured={mode:'manual',skus:[' '+ 'a']},s=>s.categories.pop(),s=>s.categories[0]=s.categories[1],s=>s.categories[0].path=['Not a category'],s=>s.categories[0].image='https://invalid.example/a',s=>s.categories[0].en='',s=>s.categories[0].pl='x'.repeat(41)
 ]){const v=fresh();mutate(v);assert.equal(parseHomepage(v),null)}
});

test('V2 media defaults preserve the original hero and section images',()=>{
 const old=fresh();delete old.media;old.revision=23;
 const upgraded=parseHomepage(old);assert.equal(upgraded.revision,23);assert.deepEqual(upgraded.media,model.DEFAULT_HOMEPAGE_MEDIA);
 assert.deepEqual(upgraded.categories,old.categories);assert.deepEqual(upgraded.featured,old.featured);
});
test('media library limits and assignments reject unsafe URLs and invalid focus positions',()=>{
 const url='https://res.cloudinary.com/fixture/image/upload/v123/rpm-custom/homepage/banner.webp';
 const valid=fresh();valid.media.library=[url];valid.media.hero={...valid.media.hero,src:url,desktopX:0,desktopY:100,mobileX:100,mobileY:0};
 assert.deepEqual(parseHomepage(valid),valid);
 for(const mutate of [
  s=>s.media.hero.src='https://example.invalid/a.webp',s=>s.media.hero.src=url,
  s=>s.media.workshop='/admin/settings',s=>s.media.motolab='//example.invalid/a',
  s=>s.media.hero.desktopX=-1,s=>s.media.hero.mobileY=101,s=>s.media.hero.mobileX=4.5,s=>s.media.hero.desktopY='50',
  s=>s.media.library=[url,url],s=>s.media.library=Array.from({length:13},(_,i)=>url.replace('banner','banner'+i)),
  s=>s.media.library=[url+'?x=1'],s=>s.media.library=[url+'\n'],s=>s.media.library=[url.replace('.webp','.svg')],
  s=>s.media.library=[url.replace('res.cloudinary.com','res.cloudinary.com.evil.invalid')],
  s=>s.media.library=[url.replace('/v123/','/fetch/')],
  s=>s.media.library=[url.replace('banner','banner%22%29')],s=>s.media.library=[url.replace('/v123/','/v123/../')]
 ]){const s=fresh();mutate(s);assert.equal(parseHomepage(s),null)}
});

test('preview message checks origin, source and the complete settings schema',()=>{
 const preview=load('app/lib/homepage-preview.ts',{'./homepage-settings':model});
 const origin='https://rpmcustom.pl',parent={};
 assert.equal(preview.trustedPreviewEvent({origin,source:parent},origin,parent),true);
 assert.equal(preview.trustedPreviewEvent({origin:'https://evil.invalid',source:parent},origin,parent),false);
 assert.equal(preview.trustedPreviewEvent({origin,source:{}},origin,parent),false);
 assert.equal(preview.trustedPreviewEvent({origin,source:null},origin,null),false);
 const homepage=fresh();homepage.hero.titlePl='Draft only';
 assert.deepEqual(preview.parsePreviewMessage({type:'rpm-homepage-preview-draft-v1',homepage,lang:'pl'}).homepage,homepage);
 assert.equal(preview.parsePreviewMessage({type:'rpm-homepage-preview-draft-v1',homepage,lang:'de'}),null);
 assert.equal(preview.parsePreviewMessage({type:'bad',homepage,lang:'pl'}),null);
 homepage.media.hero.src='javascript:alert(1)';
 assert.equal(preview.parsePreviewMessage({type:'rpm-homepage-preview-draft-v1',homepage,lang:'en'}),null);
});
test('admin preview products endpoint accepts only bounded valid selections and never saves settings',async()=>{
 const reads=[];
 const {GET}=load('app/api/admin/settings/homepage/preview-products/route.ts',{'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},'../../../../../lib/homepage-featured-db':{readHomepageFeatured:async value=>{reads.push(value);return []}}});
 const get=q=>GET(new Request('https://rpmcustom.pl/api/admin/settings/homepage/preview-products?'+q));
 for(const q of ['', 'mode=manual','mode=auto&sku=abc','mode=manual&sku=a&sku=a','mode=manual&sku=%0A','mode=auto&mode=manual','mode=bad','mode=manual&'+Array.from({length:7},(_,i)=>'sku='+i).join('&')])assert.equal((await get(q)).status,400,q);
 assert.equal(reads.length,0);
 const manual=await get('mode=manual&sku=RPM-00032&sku=FMIC%2F42');assert.equal(manual.status,200);assert.equal(manual.headers.get('cache-control'),'private, no-store');
 assert.equal((await get('mode=auto')).status,200);
 assert.deepEqual(reads,[{mode:'manual',skus:['RPM-00032','FMIC/42']},{mode:'auto',skus:[]}]);
});

test('homepage history validates pagination and restores only an older snapshot as a current-revision draft',()=>{
 const history=load('app/lib/homepage-history.ts',{'./homepage-settings':model});
 for(const value of ['','0','-1','1.2','01','1e2','9007199254740991','1\n','99999999999999999'])assert.equal(history.parseHomepageHistoryBefore(value),null,value);
 assert.equal(history.parseHomepageHistoryBefore('20'),20);
 const old=fresh();old.revision=2;old.hero.titlePl='Stara wersja';
 const result=history.homepageRestoreDraft(old,5);assert.equal(result.revision,5);assert.equal(result.hero.titlePl,old.hero.titlePl);assert.equal(old.revision,2);
 assert.equal(history.homepageRestoreDraft(old,2),null);assert.equal(history.homepageRestoreDraft(old,1),null);assert.equal(history.homepageRestoreDraft({},5),null);
});
test('homepage history endpoint is read-only, private and rejects invalid cursors',async()=>{
 const history=load('app/lib/homepage-history.ts',{'./homepage-settings':model});
 const calls=[];
 const {GET}=load('app/api/admin/settings/homepage/history/route.ts',{'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},'../../../../../lib/homepage-settings-db':{getHomepageHistory:async before=>{calls.push(before);return {entries:[],nextBefore:null}}},'../../../../../lib/homepage-history':history});
 const get=q=>GET(new Request('https://rpmcustom.pl/api/admin/settings/homepage/history?'+q));
 for(const q of ['before=','before=0','before=-1','before=1&before=2','before=9007199254740991','before=1%0A'])assert.equal((await get(q)).status,400);
 assert.equal(calls.length,0);
 const result=await get('');assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'private, no-store');assert.equal(result.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.equal((await get('before=20')).status,200);assert.deepEqual(calls,[undefined,20]);
});
