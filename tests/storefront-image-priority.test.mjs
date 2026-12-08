import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('ProductImage only prioritizes explicitly critical images and preserves fallback',()=>{
 const exports={};
 let failed=null;
 const jsx=(type,props)=>({type,props});
 new Function('exports','require',ts.transpileModule(read('app/components/storefront/ProductImage.tsx'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText)(exports,name=>{
  if(name==='react/jsx-runtime')return {jsx,jsxs:jsx};
  if(name==='react')return {useState:()=>[failed,v=>{failed=v}]};
  if(name==='lucide-react')return {PackageOpen:'icon'};
  if(name==='./hooks/useStorefrontLanguage')return {useStorefrontLanguage:()=>({t:v=>v})};
  throw Error('Unexpected dependency '+name);
 });
 const render=exports.default;
 const src='https://res.cloudinary.com/if1bnaya/image/upload/v123/example.jpg';
 const list=render({src,alt:'Fixture'});
 assert.equal(list.props.loading,'lazy');
 assert.equal(list.props.fetchPriority,undefined);
 const main=render({src,alt:'Fixture',priority:true});
 assert.equal(main.props.loading,'eager');
 assert.equal(main.props.fetchPriority,'high');
 assert.equal(main.props.decoding,'async');
 assert.equal(main.props.src,'https://res.cloudinary.com/if1bnaya/image/upload/f_auto,q_auto,c_limit,w_640/v123/example.jpg');
 assert.equal(main.props.referrerPolicy,'no-referrer');
 main.props.onError();
 assert.equal(render({src,alt:'Fixture',priority:true}).props.role,'img');
 assert.equal(render({src:'https://example.invalid/another.jpg',alt:'Other'}).type,'img');
});
test('PDP critical image is prioritized, full-size image is conditional, category photos are lazy',()=>{
 const source=read('app/components/storefront/FmicProductPreview.tsx');
 assert.match(source,/<ProductImage priority className="detail-photo"/);
 assert.match(source,/onClick=\{openZoom\}/);
 assert.match(source,/dialog\.showModal\(\);setZoomOpen\(true\)/);
 assert.match(source,/onClose=\{e=>\{if\(!e.currentTarget.open\)setZoomOpen\(false\)\}\}/);
 assert.match(source,/zoomOpen&&images.length>0&&<div className="rpm-fmic-lightbox-media"><img/);
 assert.match(source,/setZoomOpen\(false\);zoom.current\?\.close\(\)/);
 const home=read('app/components/storefront/HomeSections.tsx');
 assert.match(home,/width=\{356\} height=\{215\} loading="lazy"/);
 assert.match(home,/rel="preload" as="image" href="\/optimized\/hero.webp" fetchPriority="high"/);
});
